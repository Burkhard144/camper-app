package de.camperapp.app

import android.Manifest
import android.app.ActivityOptions
import android.content.ComponentName
import android.graphics.Rect
import android.os.SystemClock
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.webkit.ValueCallback
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.IntentFilter
import android.content.ContentValues
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.print.PrintManager
import android.provider.MediaStore
import android.speech.tts.TextToSpeech
import android.util.Base64
import android.view.WindowManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.util.Locale

/**
 * Camper App – die Oberfläche ist eine Web-Seite (assets/www) in einer eingebauten Web-Ansicht.
 * Der Navi-Teil (assets/www/navi) ist eine Kopie der Reise-Navi und nutzt window.AndroidBridge
 * (Sprachansagen, Sprachbefehle, Dateien, andere Apps öffnen); die Camper-Karte nutzt window.CamperBridge.
 * Android übernimmt außerdem Standort-Freigabe, Links zu anderen Apps und Kartenbilder ohne CORS-Freigabe.
 */
class MainActivity : AppCompatActivity(), TextToSpeech.OnInitListener {

    private lateinit var web: WebView
    private var geoCallback: GeolocationPermissions.Callback? = null
    private var geoOrigin: String? = null
    private var lastBack = 0L
    private var tts: TextToSpeech? = null
    /** Sprache der App (aus i18n.js über setLang), z. B. "en-GB" – für Vorlesen und Spracherkennung */
    @Volatile private var appLang = "de-DE"
    private var ttsReady = false
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    @Volatile private var pendingTarget: String? = null
    private var recog: SpeechRecognizer? = null
    private val micLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        if (ok) startListening() else jsVoice(null, "Mikrofon nicht erlaubt")
    }
    private val fileLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val cb = fileCallback
        fileCallback = null
        // mehrere Dateien auf einmal (z. B. Platzlisten) kommen als ClipData, eine einzelne als data
        val clip = r.data?.clipData
        val uris = if (r.resultCode == android.app.Activity.RESULT_OK && clip != null && clip.itemCount > 0)
            Array(clip.itemCount) { clip.getItemAt(it).uri }
        else WebChromeClient.FileChooserParams.parseResult(r.resultCode, r.data)
        cb?.onReceiveValue(uris)
    }

    private val locLauncher = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { res ->
        val ok = res.values.any { it }
        geoCallback?.invoke(geoOrigin, ok, false)
        geoCallback = null
        if (!ok) toast("Ohne Standortfreigabe zeigt die Karte deinen Standort nicht")
    }

    // Kartenbilder dieser Dienste kommen ohne Freigabe (CORS): die App lädt sie selbst und gibt sie weiter
    private val proxyHosts = setOf("tilecache.rainviewer.com", "tile.waymarkedtrails.org", "api.brightsky.dev")
    // Ortsdaten-Server (Overpass): Anfragen stellt Android selbst, per POST mit Kennung und Referer
    private val overpassHosts = setOf("overpass-api.de", "overpass.private.coffee", "overpass.kumi.systems", "overpass.openstreetmap.fr")
    private val aiHosts = setOf("api.anthropic.com", "generativelanguage.googleapis.com")

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        setContentView(web)

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            setGeolocationEnabled(true)
            allowFileAccess = false
            allowContentAccess = false
            setSupportMultipleWindows(false)
            textZoom = 100
            // eigene Kennung, damit die freien Kartendienste die App erkennen (Nutzungsbedingungen)
            mediaPlaybackRequiresUserGesture = false
            userAgentString = "$userAgentString CamperApp/${appVersion()}"
        }

        web.addJavascriptInterface(Bridge(), "CamperBridge")
        web.addJavascriptInterface(NaviBridge(), "AndroidBridge")

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest): WebResourceResponse? {
                if (req.method == "GET" && req.url.host in proxyHosts) return proxy(req.url.toString())
                return loader.shouldInterceptRequest(req.url)
            }

            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                if (req.url.host == "appassets.androidplatform.net") return false
                openExternal(req.url.toString())
                return true
            }

            // Im Navi-Teil bleibt der Bildschirm an (wie in der Reise-Navi), auf der Camper-Karte nicht
            override fun onPageFinished(view: WebView, url: String) {
                if (url.contains("/www/navi/")) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
        }

        web.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                val fine = ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.ACCESS_FINE_LOCATION)
                if (fine == PackageManager.PERMISSION_GRANTED) {
                    callback.invoke(origin, true, false)
                } else {
                    geoOrigin = origin
                    geoCallback = callback
                    locLauncher.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
                }
            }

            // Dateien wählen (GPX-Routen, eigene Plätze, Sicherung)
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                val images = params.acceptTypes.any { it.startsWith("image/") }
                val i = Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = if (images) "image/*" else "*/*"
                    if (params.mode == FileChooserParams.MODE_OPEN_MULTIPLE) putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                }
                return try {
                    fileLauncher.launch(Intent.createChooser(i, tx("Datei wählen")))
                    true
                } catch (e: Exception) {
                    fileCallback = null
                    false
                }
            }
        }

        // Zurück-Taste: erst offene Fenster in der App schließen, dann zweimal drücken zum Beenden
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("window.camperBack ? window.camperBack() : false") { r ->
                    if (r == "true") return@evaluateJavascript
                    val now = SystemClock.elapsedRealtime()
                    if (now - lastBack < 2000) finish()
                    else { lastBack = now; toast("Zum Beenden nochmal zurück drücken") }
                }
            }
        })

        tts = TextToSpeech(this, this)

        // Nach einem Update den Zwischenspeicher leeren, damit sicher die neue Seite geladen wird
        val ver = appVersion()
        val prefs = getSharedPreferences("camper", MODE_PRIVATE)
        if (prefs.getString("ver", "") != ver) {
            web.clearCache(true)
            prefs.edit().putString("ver", ver).apply()
        }
        web.loadUrl("https://appassets.androidplatform.net/assets/www/index.html?v=$ver")
    }

    // ---------- Sprachbefehle (Android-Spracherkennung, Deutsch) ----------
    private fun jsVoice(text: String?, err: String?): Unit = runOnUiThread {
        val t = if (text == null) "null" else JSONObject.quote(text)
        val e = if (err == null) "null" else JSONObject.quote(err)
        web.evaluateJavascript("window.naviVoice && window.naviVoice($t, $e)", null)
    }
    private fun jsVoiceState(st: String): Unit = runOnUiThread { web.evaluateJavascript("window.naviVoiceState && window.naviVoiceState('$st')", null) }
    private fun recIntent(): Intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE, appLang)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, appLang)
        putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
            }

    /** Google-Spracherkennung (Dienst der Google-App), falls vorhanden */
    private fun googleRecognizer(): ComponentName? {
        val cn = ComponentName("com.google.android.googlequicksearchbox", "com.google.android.voicesearch.serviceapi.GoogleRecognitionService")
        return try {
            val svc = Intent(android.speech.RecognitionService.SERVICE_INTERFACE).setComponent(cn)
            if (packageManager.queryIntentServices(svc, 0).isNotEmpty()) cn else null
        } catch (_: Exception) { null }
    }

    // Nacheinander probieren, alles im Hintergrund ohne fremdes Fenster:
    // 1. Google-Dienst  2. Erkennung auf dem Gerät (Android 12+)  3. Standard-Dienst des Handys
    private var recTry = 0
    private val recErr = mutableListOf<String>()
    private fun recCandidates(): List<Pair<String, () -> SpeechRecognizer?>> {
        val l = mutableListOf<Pair<String, () -> SpeechRecognizer?>>()
        googleRecognizer()?.let { cn -> l.add("Google" to { SpeechRecognizer.createSpeechRecognizer(this, cn) }) }
        if (Build.VERSION.SDK_INT >= 31) {
            try { if (SpeechRecognizer.isOnDeviceRecognitionAvailable(this)) l.add("Gerät" to { SpeechRecognizer.createOnDeviceSpeechRecognizer(this) }) } catch (_: Exception) {}
        }
        if (SpeechRecognizer.isRecognitionAvailable(this)) l.add("Standard" to { SpeechRecognizer.createSpeechRecognizer(this) })
        return l
    }

    fun startListening(): Unit = runOnUiThread {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            micLauncher.launch(Manifest.permission.RECORD_AUDIO); return@runOnUiThread
        }
        try { tts?.stop() } catch (_: Exception) {}
        recTry = 0; recErr.clear()
        tryNextRecognizer()
    }

    private fun tryNextRecognizer(): Unit = runOnUiThread {
        try { recog?.destroy() } catch (_: Exception) {}
        recog = null
        val cands = recCandidates()
        if (recTry >= cands.size) {
            jsVoice(null, if (cands.isEmpty()) "Keine Spracherkennung auf diesem Handy gefunden" else "Spracherkennung klappt gerade nicht (" + recErr.joinToString(", ") + ")")
            return@runOnUiThread
        }
        val (label, make) = cands[recTry++]
        val r = try { make() } catch (_: Exception) { null }
        if (r == null) { recErr.add("$label: nicht startbar"); tryNextRecognizer(); return@runOnUiThread }
        recog = r
        r.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(p: Bundle?) { jsVoiceState("listen") }
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(v: Float) {}
            override fun onBufferReceived(b: ByteArray?) {}
            override fun onEndOfSpeech() { jsVoiceState("think") }
            override fun onError(code: Int) {
                when (code) {
                    SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> jsVoice(null, "Nichts verstanden")
                    SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> jsVoice(null, "Kein Netz für die Spracherkennung")
                    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> jsVoice(null, "Mikrofon nicht erlaubt")
                    else -> {   // z. B. 5 (Client), 8 (beschäftigt), 11–13 (Dienst/Sprache): nächsten Dienst probieren
                        recErr.add("$label: Fehler $code")
                        web.postDelayed({ tryNextRecognizer() }, 250)
                    }
                }
            }
            override fun onResults(b: Bundle?) {
                val l = b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                jsVoice(l?.joinToString("\n") ?: "", null)
            }
            override fun onPartialResults(b: Bundle?) {}
            override fun onEvent(t: Int, b: Bundle?) {}
        })
        // kurz warten, damit der Dienst sauber verbunden ist (sonst oft Fehler 5)
        web.postDelayed({ try { r.startListening(recIntent()) } catch (e: Exception) { recErr.add("$label: Startfehler"); tryNextRecognizer() } }, 120)
    }

    /** Stimme für eine Sprache wählen ("de", "en", "fr-FR" …; leer = Sprache der App); fehlt sie, Englisch, dann Deutsch */
    private fun setTtsLang(lang: String?): Boolean {
        val t = tts ?: return false
        val tag = if (lang.isNullOrBlank()) appLang else lang
        val loc = when {
            tag.startsWith("de") && tag.length <= 2 -> Locale.GERMANY
            tag == "en" -> Locale.UK
            tag == "nb" || tag == "no" -> Locale.forLanguageTag("nb-NO")
            else -> Locale.forLanguageTag(tag)
        }
        val r = t.setLanguage(loc)
        if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) {
            if (t.setLanguage(Locale.UK) < 0) t.setLanguage(Locale.GERMANY)
            return false
        }
        return true
    }

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            setTtsLang(null)
            tts?.setAudioAttributes(AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
            ttsReady = true
        }
    }

    override fun onDestroy() {
        try { recog?.destroy() } catch (_: Exception) {}
        tts?.stop(); tts?.shutdown()
        web.destroy()
        super.onDestroy()
    }

    /** Startet eine fremde App; auf Wunsch als schwebendes Fenster (rechte Bildhälfte), falls das System es erlaubt */
    private fun start(i: Intent, floating: Boolean) = runOnUiThread {
        if (floating) {
            try {
                val m = resources.displayMetrics
                val w = m.widthPixels; val h = m.heightPixels
                val r = if (w > h) Rect(w / 2, h / 12, w - w / 40, h - h / 12)
                        else Rect(w / 14, h / 3, w - w / 14, h - h / 16)
                val o = ActivityOptions.makeBasic().setLaunchBounds(r)
                try {   // freies Fenster anfordern (nicht öffentliche Android-Funktion, bei Xiaomi oft vorhanden)
                    ActivityOptions::class.java.getMethod("setLaunchWindowingMode", Int::class.javaPrimitiveType).invoke(o, 5)
                } catch (_: Throwable) {}
                startActivity(i, o.toBundle())
                return@runOnUiThread
            } catch (_: Throwable) {}
        }
        try { startActivity(i) } catch (_: Exception) { toast("App lässt sich nicht öffnen") }
    }

    fun appVersion(): String = try {
        packageManager.getPackageInfo(packageName, 0).versionName ?: ""
    } catch (_: Exception) { "" }

    private fun ua() = "CamperApp/" + appVersion() + " (Android; +https://github.com/Burkhard144/camper-app)"

    /** Wird aus der Web-Seite als window.CamperBridge aufgerufen */
    inner class Bridge {
        /** Sprachansage der Navigation (Audiokanal „Navigation“) */
        @JavascriptInterface
        fun speak(text: String?): Boolean {
            val t = tts ?: return false
            if (!ttsReady || text.isNullOrBlank()) return false
            setTtsLang(null); t.setSpeechRate(1.0f)
            t.speak(text, TextToSpeech.QUEUE_FLUSH, null, "camper")
            return true
        }

        /** Sprache der App melden (i18n.js), z. B. "en-GB" */
        @JavascriptInterface
        fun setLang(tag: String?) { if (!tag.isNullOrBlank()) { appLang = tag; if (ttsReady) runOnUiThread { setTtsLang(null) } } }

        /** Satz in einer anderen Sprache vorlesen (Sprachhilfe), z. B. lang = "fr-FR" */
        @JavascriptInterface
        fun speakLang(text: String?, lang: String?): Boolean {
            val t = tts ?: return false
            if (!ttsReady || text.isNullOrBlank()) return false
            val r = t.setLanguage(Locale.forLanguageTag(lang ?: appLang))
            if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) {
                val msg = tx("Diese Sprache fehlt in der Sprachausgabe des Handys")
                runOnUiThread { Toast.makeText(this@MainActivity, msg, Toast.LENGTH_LONG).show() }
                setTtsLang(null); return true
            }
            t.setSpeechRate(0.9f)
            t.speak(text, TextToSpeech.QUEUE_FLUSH, null, "phrase")
            return true
        }

        /** Bildschirm während der Navigation anlassen */
        @JavascriptInterface
        fun keepOn(on: Boolean) = runOnUiThread {
            if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }

        /** Druckt die Seite (nur der Druckbereich ist sichtbar) – auch „Als PDF speichern“ */
        @JavascriptInterface
        fun print() = runOnUiThread {
            try {
                val pm = getSystemService(PRINT_SERVICE) as PrintManager
                pm.print("Camper App Notfallkarte", web.createPrintDocumentAdapter("Notfallkarte"), null)
            } catch (e: Exception) { toast("Drucken nicht möglich") }
        }

        /** Speichert ein Bild (PNG, Base64) im Ordner „Download“ */
        @JavascriptInterface
        fun saveImage(b64: String, name: String) {
            try {
                val bytes = Base64.decode(b64, Base64.DEFAULT)
                val safe = name.replace(Regex("[^A-Za-z0-9._ -]"), "_").ifBlank { "Bild.png" }
                if (Build.VERSION.SDK_INT >= 29) {
                    val cv = ContentValues().apply {
                        put(MediaStore.Downloads.DISPLAY_NAME, safe)
                        put(MediaStore.Downloads.MIME_TYPE, "image/png")
                        put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    }
                    val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv) ?: throw Exception("kein Speicherplatz")
                    contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                    toast("Gespeichert im Ordner „Download“: $safe")
                } else {
                    val dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: filesDir
                    java.io.File(dir, safe).writeBytes(bytes)
                    toast("Gespeichert: " + java.io.File(dir, safe).absolutePath)
                }
            } catch (e: Exception) { toast("Speichern nicht möglich") }
        }

        /** Overpass-Abfrage im Hintergrund; das Ergebnis geht an window.camperNative(id, status, text) */
        @JavascriptInterface
        fun post(id: String, url: String, body: String) {
            Thread {
                var code = 0
                var text = ""
                try {
                    val u = java.net.URL(url)
                    if (u.protocol != "https" || u.host !in overpassHosts) throw IllegalArgumentException("Adresse nicht erlaubt")
                    val c = u.openConnection() as java.net.HttpURLConnection
                    c.requestMethod = "POST"
                    c.doOutput = true
                    c.connectTimeout = 12000; c.readTimeout = 40000
                    c.setRequestProperty("User-Agent", ua())
                    c.setRequestProperty("Referer", "https://github.com/Burkhard144/camper-app")
                    c.setRequestProperty("Accept", "application/json")
                    c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8")
                    c.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
                    code = c.responseCode
                    val bytes = (if (code in 200..299) c.inputStream else c.errorStream)?.use { it.readBytes() } ?: ByteArray(0)
                    text = String(bytes, Charsets.UTF_8)
                    c.disconnect()
                } catch (e: Exception) {
                    code = 0
                    text = e.javaClass.simpleName + (e.message?.let { ": $it" } ?: "")
                }
                val js = "window.camperNative && window.camperNative(" + JSONObject.quote(id) + "," + code + "," + JSONObject.quote(text) + ")"
                runOnUiThread { web.evaluateJavascript(js, null) }
            }.start()
        }

        /** Text über das Android-Teilen-Menü weitergeben (z. B. Frage an die kostenlose Gemini-, Claude- oder ChatGPT-App) */
        @JavascriptInterface
        fun shareText(text: String, title: String?) {
            runOnUiThread {
                try {
                    val i = Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, text) }
                    startActivity(Intent.createChooser(i, title ?: tx("Teilen")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (e: Exception) { toast("Teilen ist nicht möglich") }
            }
        }

        /** KI-Anfrage (Claude oder Gemini) mit dem eigenen Schlüssel des Nutzers; nur an die beiden KI-Adressen */
        @JavascriptInterface
        fun ai(id: String, url: String, headers: String, body: String) {
            Thread {
                var code = 0
                var text = ""
                try {
                    val u = java.net.URL(url)
                    if (u.protocol != "https" || u.host !in aiHosts) throw IllegalArgumentException("Adresse nicht erlaubt")
                    val c = u.openConnection() as java.net.HttpURLConnection
                    c.requestMethod = "POST"
                    c.doOutput = true
                    c.connectTimeout = 15000; c.readTimeout = 120000
                    val h = JSONObject(headers)
                    h.keys().forEach { k -> c.setRequestProperty(k, h.getString(k)) }
                    c.setRequestProperty("Content-Type", "application/json")
                    c.setRequestProperty("Accept", "application/json")
                    c.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
                    code = c.responseCode
                    val bytes = (if (code in 200..299) c.inputStream else c.errorStream)?.use { it.readBytes() } ?: ByteArray(0)
                    text = String(bytes, Charsets.UTF_8)
                    c.disconnect()
                } catch (e: Exception) {
                    code = 0
                    text = e.javaClass.simpleName + (e.message?.let { ": $it" } ?: "")
                }
                val js = "window.camperNative && window.camperNative(" + JSONObject.quote(id) + "," + code + "," + JSONObject.quote(text) + ")"
                runOnUiThread { web.evaluateJavascript(js, null) }
            }.start()
        }
    }

    private fun toast(msg: String) = runOnUiThread { Toast.makeText(this, tx(msg), Toast.LENGTH_SHORT).show() }

    /** Meldungen der App selbst in der gewählten Sprache (sonst Deutsch; Englisch für alle anderen Sprachen) */
    // Eigene Meldungen der App in der Sprache der App (die Weboberfläche übersetzt i18n.js)
    private val txKeys = listOf("Ohne Standortfreigabe zeigt die Karte deinen Standort nicht", "Datei wählen",
        "Zum Beenden nochmal zurück drücken", "App lässt sich nicht öffnen", "Drucken nicht möglich", "Speichern nicht möglich",
        "Teilen", "Teilen ist nicht möglich", "Keine passende App gefunden", "Öffnen nicht möglich", "Speichern oder teilen",
        "Teilen nicht möglich", "Diese Sprache fehlt in der Sprachausgabe des Handys", "Gespeichert im Ordner „Download“: ", "Gespeichert: ")
    private val txL = mapOf(
        "en" to listOf("Without location permission the map cannot show your location", "Choose file",
            "Press back again to exit", "The app cannot be opened", "Printing is not possible", "Saving is not possible",
            "Share", "Sharing is not possible", "No suitable app found", "Opening is not possible", "Save or share",
            "Sharing is not possible", "This language is missing in the phone's text-to-speech", "Saved in the \"Download\" folder: ", "Saved: "),
        "nl" to listOf("Zonder locatietoestemming kan de kaart je locatie niet tonen", "Bestand kiezen",
            "Druk nogmaals op terug om af te sluiten", "De app kan niet worden geopend", "Afdrukken is niet mogelijk", "Opslaan is niet mogelijk",
            "Delen", "Delen is niet mogelijk", "Geen geschikte app gevonden", "Openen is niet mogelijk", "Opslaan of delen",
            "Delen is niet mogelijk", "Deze taal ontbreekt in de spraakuitvoer van de telefoon", "Opgeslagen in de map „Download”: ", "Opgeslagen: "),
        "fr" to listOf("Sans autorisation de localisation, la carte ne peut pas afficher votre position", "Choisir un fichier",
            "Appuyez encore sur retour pour quitter", "Impossible d'ouvrir l'appli", "Impression impossible", "Enregistrement impossible",
            "Partager", "Partage impossible", "Aucune appli adaptée trouvée", "Ouverture impossible", "Enregistrer ou partager",
            "Partage impossible", "Cette langue manque dans la synthèse vocale du téléphone", "Enregistré dans le dossier « Download » : ", "Enregistré : "),
        "da" to listOf("Uden placeringstilladelse kan kortet ikke vise din position", "Vælg fil",
            "Tryk tilbage igen for at afslutte", "Appen kan ikke åbnes", "Udskrivning er ikke mulig", "Gemning er ikke mulig",
            "Del", "Deling er ikke mulig", "Ingen passende app fundet", "Åbning er ikke mulig", "Gem eller del",
            "Deling er ikke mulig", "Dette sprog mangler i telefonens taleoutput", "Gemt i mappen \"Download\": ", "Gemt: "),
        "it" to listOf("Senza autorizzazione alla posizione la mappa non può mostrare dove sei", "Scegli file",
            "Premi di nuovo indietro per uscire", "Impossibile aprire l'app", "Stampa non possibile", "Salvataggio non possibile",
            "Condividi", "Condivisione non possibile", "Nessuna app adatta trovata", "Apertura non possibile", "Salva o condividi",
            "Condivisione non possibile", "Questa lingua manca nella sintesi vocale del telefono", "Salvato nella cartella «Download»: ", "Salvato: "),
        "sv" to listOf("Utan platsbehörighet kan kartan inte visa var du är", "Välj fil",
            "Tryck tillbaka igen för att avsluta", "Appen kan inte öppnas", "Utskrift är inte möjlig", "Det går inte att spara",
            "Dela", "Det går inte att dela", "Ingen lämplig app hittades", "Det går inte att öppna", "Spara eller dela",
            "Det går inte att dela", "Det här språket saknas i telefonens talsyntes", "Sparad i mappen ”Download”: ", "Sparad: "),
        "nb" to listOf("Uten posisjonstillatelse kan kartet ikke vise hvor du er", "Velg fil",
            "Trykk tilbake igjen for å avslutte", "Appen kan ikke åpnes", "Utskrift er ikke mulig", "Lagring er ikke mulig",
            "Del", "Deling er ikke mulig", "Fant ingen passende app", "Åpning er ikke mulig", "Lagre eller del",
            "Deling er ikke mulig", "Dette språket mangler i telefonens talesyntese", "Lagret i mappen «Download»: ", "Lagret: "),
        "es" to listOf("Sin permiso de ubicación el mapa no puede mostrar dónde estás", "Elegir archivo",
            "Pulsa atrás otra vez para salir", "No se puede abrir la app", "No se puede imprimir", "No se puede guardar",
            "Compartir", "No se puede compartir", "No se encontró ninguna app adecuada", "No se puede abrir", "Guardar o compartir",
            "No se puede compartir", "Este idioma falta en la síntesis de voz del móvil", "Guardado en la carpeta «Download»: ", "Guardado: "),
        "pt" to listOf("Sem permissão de localização o mapa não pode mostrar onde estás", "Escolher ficheiro",
            "Prime voltar outra vez para sair", "Não é possível abrir a app", "Não é possível imprimir", "Não é possível guardar",
            "Partilhar", "Não é possível partilhar", "Nenhuma app adequada encontrada", "Não é possível abrir", "Guardar ou partilhar",
            "Não é possível partilhar", "Este idioma falta na síntese de voz do telemóvel", "Guardado na pasta «Download»: ", "Guardado: "),
        "fi" to listOf("Ilman sijaintilupaa kartta ei voi näyttää sijaintiasi", "Valitse tiedosto",
            "Paina takaisin uudelleen poistuaksesi", "Sovellusta ei voi avata", "Tulostus ei onnistu", "Tallennus ei onnistu",
            "Jaa", "Jakaminen ei onnistu", "Sopivaa sovellusta ei löytynyt", "Avaaminen ei onnistu", "Tallenna tai jaa",
            "Jakaminen ei onnistu", "Tämä kieli puuttuu puhelimen puhesynteesistä", "Tallennettu kansioon ”Download”: ", "Tallennettu: "),
        "hr" to listOf("Bez dopuštenja za lokaciju karta ne može prikazati gdje se nalaziš", "Odaberi datoteku",
            "Pritisni natrag još jednom za izlaz", "Aplikacija se ne može otvoriti", "Ispis nije moguć", "Spremanje nije moguće",
            "Podijeli", "Dijeljenje nije moguće", "Nije pronađena odgovarajuća aplikacija", "Otvaranje nije moguće", "Spremi ili podijeli",
            "Dijeljenje nije moguće", "Ovaj jezik nedostaje u sintezi govora telefona", "Spremljeno u mapu „Download”: ", "Spremljeno: "),
        "pl" to listOf("Bez zgody na lokalizację mapa nie pokaże, gdzie jesteś", "Wybierz plik",
            "Naciśnij wstecz jeszcze raz, aby wyjść", "Nie można otworzyć aplikacji", "Drukowanie nie jest możliwe", "Zapisywanie nie jest możliwe",
            "Udostępnij", "Udostępnianie nie jest możliwe", "Nie znaleziono odpowiedniej aplikacji", "Otwarcie nie jest możliwe", "Zapisz lub udostępnij",
            "Udostępnianie nie jest możliwe", "Tego języka brakuje w syntezie mowy telefonu", "Zapisano w folderze „Download”: ", "Zapisano: "),
        "cs" to listOf("Bez povolení polohy mapa nemůže ukázat, kde jsi", "Vybrat soubor",
            "Pro ukončení stiskni znovu zpět", "Aplikaci nelze otevřít", "Tisk není možný", "Uložení není možné",
            "Sdílet", "Sdílení není možné", "Nebyla nalezena vhodná aplikace", "Otevření není možné", "Uložit nebo sdílet",
            "Sdílení není možné", "Tento jazyk chybí v hlasovém výstupu telefonu", "Uloženo do složky „Download“: ", "Uloženo: "),
        "ru" to listOf("Без доступа к геолокации карта не может показать, где вы находитесь", "Выбрать файл",
            "Нажмите «Назад» ещё раз, чтобы выйти", "Не удаётся открыть приложение", "Печать невозможна", "Сохранение невозможно",
            "Поделиться", "Невозможно поделиться", "Подходящее приложение не найдено", "Не удаётся открыть", "Сохранить или поделиться",
            "Невозможно поделиться", "Этого языка нет в синтезе речи телефона", "Сохранено в папку «Download»: ", "Сохранено: "))
    private fun tx(s: String): String {
        if (appLang.startsWith("de")) return s
        val l = txL[appLang.take(2)] ?: txL.getValue("en")
        val i = txKeys.indexOf(s)
        if (i >= 0) return l[i]
        for (k in txKeys.size - 2 until txKeys.size) if (s.startsWith(txKeys[k])) return l[k] + s.removePrefix(txKeys[k])
        return s
    }

    /** Telefon, andere Navi (geo:), Webseiten, intent:-Links usw. in der passenden App öffnen */
    fun openExternal(url: String) = runOnUiThread {
        var intent: Intent? = null
        try {
            val i = if (url.startsWith("intent:")) Intent.parseUri(url, Intent.URI_INTENT_SCHEME)
                    else if (url.startsWith("tel:")) Intent(Intent.ACTION_DIAL, Uri.parse(url))
                    else Intent(Intent.ACTION_VIEW, Uri.parse(url))
            intent = i
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            startActivity(i)
        } catch (e: ActivityNotFoundException) {
            // App nicht installiert: Ersatz-Internetseite öffnen
            val fb = intent?.getStringExtra("browser_fallback_url")
            if (fb != null) {
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(fb)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    toast("Keine passende App gefunden")
                }
            } else toast("Keine passende App gefunden")
        } catch (e: Exception) {
            toast("Öffnen nicht möglich")
        }
    }

    /** Wird aus der Web-App als window.AndroidBridge aufgerufen */
    inner class NaviBridge {

        /** Sprache der App melden (i18n.js), z. B. "en-GB" */
        @JavascriptInterface
        fun setLang(tag: String?) { if (!tag.isNullOrBlank()) { appLang = tag; if (ttsReady) runOnUiThread { setTtsLang(null) } } }

        @JavascriptInterface
        fun speak(text: String?, lang: String?, rate: Float): Boolean {
            val t = tts ?: return false
            if (!ttsReady || text == null) return false
            setTtsLang(lang)
            t.setSpeechRate(if (rate > 0f) rate else 1.0f)
            t.speak(text, TextToSpeech.QUEUE_FLUSH, null, "navi")
            return true
        }

        /** Ansage mit eigener Lautstärke (0.1–1.0), unabhängig vom Radio */
        @JavascriptInterface
        fun speakV(text: String?, lang: String?, rate: Float, vol: Float): Boolean {
            val t = tts ?: return false
            if (!ttsReady || text == null) return false
            setTtsLang(lang)
            t.setSpeechRate(if (rate > 0f) rate else 1.0f)
            val p = Bundle()
            p.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, vol.coerceIn(0.05f, 1.0f))
            t.speak(text, TextToSpeech.QUEUE_FLUSH, p, "navi")
            return true
        }

        @JavascriptInterface
        fun stop() { tts?.stop() }

        @JavascriptInterface
        fun isSpeaking(): Boolean = tts?.isSpeaking ?: false

        @JavascriptInterface
        fun openUrl(url: String) { openExternal(url) }

        @JavascriptInterface
        fun version(): String = appVersion()

        // Bildschirm beim Navigieren hell (v < 0: wieder Systemhelligkeit)
        @JavascriptInterface
        fun setBright(v: Float) { runOnUiThread { window.attributes = window.attributes.apply { screenBrightness = if (v < 0f) WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE else v.coerceIn(0.05f, 1f) } } }

        // Akkustand für die Warnung unterwegs: "Prozent,lädt" (lädt = 1/0)
        @JavascriptInterface
        fun battery(): String {
            return try {
                val bi = registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
                val lvl = bi?.getIntExtra(android.os.BatteryManager.EXTRA_LEVEL, -1) ?: -1
                val sc = bi?.getIntExtra(android.os.BatteryManager.EXTRA_SCALE, 100) ?: 100
                val pl = bi?.getIntExtra(android.os.BatteryManager.EXTRA_PLUGGED, 0) ?: 0
                (if (lvl >= 0 && sc > 0) (lvl * 100 / sc) else -1).toString() + "," + (if (pl != 0) "1" else "0")
            } catch (e: Exception) { "-1,0" }
        }

        @JavascriptInterface
        fun listen() { startListening() }

        @JavascriptInterface
        fun stopListen() { runOnUiThread { try { recog?.cancel() } catch (_: Exception) {} } }

        /** Ziel vom Startbildschirm-Kurzbefehl abholen (einmalig), sonst leer */
        @JavascriptInterface
        fun takeTarget(): String { val t = pendingTarget ?: ""; pendingTarget = null; return t }

        /** Text in die Zwischenablage legen (z. B. Ortsname für park4night / Search for Sites) */
        @JavascriptInterface
        fun copyText(text: String) {
            runOnUiThread {
                try {
                    val cm = getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                    cm.setPrimaryClip(android.content.ClipData.newPlainText("Ort", text))
                } catch (_: Exception) {}
            }
        }

        /**
         * Ort bzw. Link direkt in einer bestimmten App öffnen (park4night, Search for Sites …),
         * damit man dort angemeldet bleibt. Reihenfolge: Links in der App anzeigen → App starten → Internetseite.
         * Antwort: "view", "launch", "web" oder "none".
         */
        @JavascriptInterface
        fun openApp(pkg: String, uris: String, fallback: String): String = openApp2(pkg, uris, fallback, false)

        /** wie openApp; mit floating=true wird versucht, die App als schwebendes Fenster zu starten */
        @JavascriptInterface
        fun openApp2(pkg: String, uris: String, fallback: String, floating: Boolean): String {
            val list = uris.split("\n").map { it.trim() }.filter { it.isNotEmpty() }
            for (u in list) {
                try {
                    val i = Intent(Intent.ACTION_VIEW, Uri.parse(u)).setPackage(pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    if (i.resolveActivity(packageManager) != null) { start(i, floating); return "view" }
                } catch (_: Exception) {}
            }
            try {
                val l = packageManager.getLaunchIntentForPackage(pkg)
                if (l != null) { l.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); start(l, floating); return "launch" }
            } catch (_: Exception) {}
            if (fallback.isNotEmpty()) { openExternal(fallback); return "web" }
            return "none"
        }

        @JavascriptInterface
        fun saveFile(name: String, mime: String, content: String): Boolean {
            return try {
                val data = content.toByteArray(Charsets.UTF_8)
                if (Build.VERSION.SDK_INT >= 29) {
                    val v = ContentValues().apply {
                        put(MediaStore.Downloads.DISPLAY_NAME, name)
                        put(MediaStore.Downloads.MIME_TYPE, mime)
                        put(MediaStore.Downloads.IS_PENDING, 1)
                    }
                    val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v) ?: return false
                    contentResolver.openOutputStream(uri)?.use { it.write(data) } ?: return false
                    v.clear()
                    v.put(MediaStore.Downloads.IS_PENDING, 0)
                    contentResolver.update(uri, v, null, null)
                } else {
                    val dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                    if (!dir.exists()) dir.mkdirs()
                    FileOutputStream(File(dir, name)).use { it.write(data) }
                }
                true
            } catch (e: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun shareFile(name: String, mime: String, content: String) {
            try {
                val dir = File(cacheDir, "share").apply { mkdirs() }
                val f = File(dir, name)
                FileOutputStream(f).use { it.write(content.toByteArray(Charsets.UTF_8)) }
                val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.files", f)
                val send = Intent(Intent.ACTION_SEND).apply {
                    type = mime
                    putExtra(Intent.EXTRA_STREAM, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                val chooser = Intent.createChooser(send, tx("Speichern oder teilen")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                runOnUiThread { startActivity(chooser) }
            } catch (e: Exception) {
                toast("Teilen nicht möglich")
            }
        }
        /** Text über das Android-Teilen-Menü weitergeben (z. B. Pannen-Zettel per SMS, WhatsApp, E-Mail) */
        @JavascriptInterface
        fun shareText(text: String, title: String?) {
            runOnUiThread {
                try {
                    val i = Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, text) }
                    startActivity(Intent.createChooser(i, title ?: tx("Teilen")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (e: Exception) { toast("Teilen ist nicht möglich") }
            }
        }

        /** Mobilfunk jetzt: Netzart (2G–5G), Stärke 0–4, dBm und Anbieter – für den Netz-Check, ohne zusätzliche Berechtigung */
        @JavascriptInterface
        fun netInfo(): String {
            val o = JSONObject()
            try {
                val tm = this@MainActivity.getSystemService(android.content.Context.TELEPHONY_SERVICE) as android.telephony.TelephonyManager
                o.put("op", tm.networkOperatorName ?: "")
                o.put("sim", tm.simState == android.telephony.TelephonyManager.SIM_STATE_READY)
                if (Build.VERSION.SDK_INT >= 28) {
                    val ss = tm.signalStrength
                    if (ss != null) {
                        o.put("level", ss.level)
                        if (Build.VERSION.SDK_INT >= 29) {
                            var tech = ""
                            var dbm = Int.MAX_VALUE
                            for (c in ss.cellSignalStrengths) {
                                val t = when (c) {
                                    is android.telephony.CellSignalStrengthNr -> "5G"
                                    is android.telephony.CellSignalStrengthLte -> "4G"
                                    is android.telephony.CellSignalStrengthWcdma, is android.telephony.CellSignalStrengthTdscdma -> "3G"
                                    is android.telephony.CellSignalStrengthGsm, is android.telephony.CellSignalStrengthCdma -> "2G"
                                    else -> ""
                                }
                                if (t.isNotEmpty() && (tech.isEmpty() || t == "5G")) { tech = t; dbm = c.dbm }
                            }
                            if (tech.isNotEmpty()) o.put("tech", tech)
                            if (dbm != Int.MAX_VALUE && dbm != android.telephony.CellInfo.UNAVAILABLE) o.put("dbm", dbm)
                        }
                    }
                }
            } catch (e: Exception) { }
            try {
                val cm = this@MainActivity.getSystemService(android.content.Context.CONNECTIVITY_SERVICE) as android.net.ConnectivityManager
                val caps = cm.getNetworkCapabilities(cm.activeNetwork)
                if (caps != null) {
                    o.put("wifi", caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI))
                    o.put("cell", caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_CELLULAR))
                    o.put("down", caps.linkDownstreamBandwidthKbps)
                }
            } catch (e: Exception) { }
            return o.toString()
        }
    }

    /** Lädt eine Adresse selbst aus dem Netz und gibt die Antwort mit Freigabe für die Web-Seite zurück */
    private fun proxy(url: String): WebResourceResponse? = try {
        val c = java.net.URL(url).openConnection() as java.net.HttpURLConnection
        c.connectTimeout = 12000; c.readTimeout = 40000
        c.setRequestProperty("User-Agent", ua())
        val code = c.responseCode
        val body = (if (code in 200..299) c.inputStream else c.errorStream)?.use { it.readBytes() } ?: ByteArray(0)
        val type = c.contentType?.substringBefore(';') ?: "image/png"
        val reason = c.responseMessage?.takeIf { it.isNotBlank() } ?: (if (code in 200..299) "OK" else "Error")
        c.disconnect()
        WebResourceResponse(type, null, code, reason,
            mapOf("Access-Control-Allow-Origin" to "*", "Cache-Control" to "public, max-age=600"),
            java.io.ByteArrayInputStream(body))
    } catch (e: Exception) { null }
}
