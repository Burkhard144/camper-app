import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Passwort des Signierschlüssels (app/keystore/keystore.properties)
val ks = Properties().also { p -> file("keystore/keystore.properties").inputStream().use { p.load(it) } }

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

    // Signierschlüssel liegt im (privaten) Repository unter app/keystore/ – immer derselbe Schlüssel,
    // damit sich neue Versionen als Update installieren lassen
    signingConfigs {
        create("release") {
            storeFile = file("keystore/camperapp.jks")
            storePassword = ks.getProperty("storePassword")
            keyAlias = ks.getProperty("keyAlias")
            keyPassword = ks.getProperty("storePassword")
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
