package de.camperapp.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.os.SystemClock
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

/**
 * Camper App – die Oberfläche ist eine Web-Seite (assets/www) in einer eingebauten Web-Ansicht.
 * Android übernimmt: Standort-Freigabe, Links zu anderen Apps (Navi, Telefon, Browser)
 * und das Nachladen von Kartenbildern, die ohne Freigabe (CORS) ausgeliefert werden.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var web: WebView
    private var geoCallback: GeolocationPermissions.Callback? = null
    private var geoOrigin: String? = null
    private var lastBack = 0L

    private val locLauncher = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { res ->
        val ok = res.values.any { it }
        geoCallback?.invoke(geoOrigin, ok, false)
        geoCallback = null
        if (!ok) toast("Ohne Standortfreigabe zeigt die Karte deinen Standort nicht")
    }

    // Kartenbilder dieser Dienste kommen ohne Freigabe (CORS): die App lädt sie selbst und gibt sie weiter
    private val proxyHosts = setOf("tilecache.rainviewer.com", "tile.waymarkedtrails.org")
    // Ortsdaten-Server (Overpass): Anfragen stellt Android selbst, per POST mit Kennung und Referer
    private val overpassHosts = setOf("overpass-api.de", "overpass.private.coffee", "overpass.kumi.systems")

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
            userAgentString = "$userAgentString CamperApp/${appVersion()}"
        }

        web.addJavascriptInterface(Bridge(), "CamperBridge")

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest): WebResourceResponse? {
                if (req.method == "GET" && req.url.host in proxyHosts) return proxy(req.url.toString())
                return loader.shouldInterceptRequest(req.url)
            }

            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                if (req.url.host == "appassets.androidplatform.net") return false
                openExternal(req.url)
                return true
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

        // Nach einem Update den Zwischenspeicher leeren, damit sicher die neue Seite geladen wird
        val ver = appVersion()
        val prefs = getSharedPreferences("camper", MODE_PRIVATE)
        if (prefs.getString("ver", "") != ver) {
            web.clearCache(true)
            prefs.edit().putString("ver", ver).apply()
        }
        web.loadUrl("https://appassets.androidplatform.net/assets/www/index.html?v=$ver")
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    private fun appVersion(): String = try {
        packageManager.getPackageInfo(packageName, 0).versionName ?: ""
    } catch (_: Exception) { "" }

    private fun ua() = "CamperApp/" + appVersion() + " (Android; +https://github.com/Burkhard144/camper-app)"

    /** Wird aus der Web-Seite als window.CamperBridge aufgerufen */
    inner class Bridge {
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
    }

    private fun toast(msg: String) = runOnUiThread { Toast.makeText(this, msg, Toast.LENGTH_SHORT).show() }

    /** Telefon, Navi (geo:), Webseiten usw. in der passenden App öffnen */
    private fun openExternal(u: Uri) {
        val i = if (u.scheme == "tel") Intent(Intent.ACTION_DIAL, u) else Intent(Intent.ACTION_VIEW, u)
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            startActivity(i)
        } catch (e: ActivityNotFoundException) {
            toast(if (u.scheme == "geo") "Keine Navi-App gefunden" else "Keine passende App gefunden")
        } catch (e: Exception) {
            toast("Öffnen nicht möglich")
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
