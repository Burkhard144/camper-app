import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Passwort des Signierschlüssels: beim Bau auf GitHub aus den Secrets (KEYSTORE_PASSWORD),
// sonst aus app/keystore/keystore.properties (nur auf dem eigenen Rechner, nicht im Repository)
val ks = Properties().also { p -> file("keystore/keystore.properties").takeIf { it.exists() }?.inputStream()?.use { p.load(it) } }
val ksPass: String? = System.getenv("KEYSTORE_PASSWORD")?.takeIf { it.isNotEmpty() } ?: ks.getProperty("storePassword")

// Jeder Bau auf GitHub zählt die Versionsnummer hoch, damit sich neue Versionen als Update installieren
val runNumber = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()

android {
    namespace = "de.camperapp.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "de.camperapp.app"
        minSdk = 26
        targetSdk = 34
        versionCode = runNumber
        versionName = "1.0.$runNumber"
    }

    // Signierschlüssel app/keystore/camperapp.jks – kommt beim Bau aus dem Secret KEYSTORE_BASE64.
    // Immer derselbe Schlüssel, damit sich neue Versionen als Update installieren lassen
    signingConfigs {
        create("release") {
            storeFile = file("keystore/camperapp.jks")
            storePassword = ksPass
            keyAlias = ks.getProperty("keyAlias") ?: "camperapp"
            keyPassword = ksPass
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    lint { abortOnError = false; checkReleaseBuilds = false }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.11.0")
}
