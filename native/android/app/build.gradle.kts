plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "app.chip"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.chip"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        // -PchipDev=true → load the bundle from the rspeedy dev server instead of assets.
        val chipDev = (project.findProperty("chipDev") as String?) == "true"
        buildConfigField("boolean", "CHIP_DEV_SERVER", chipDev.toString())
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    buildFeatures {
        buildConfig = true
    }

    packaging {
        jniLibs.useLegacyPackaging = true
    }
}

dependencies {
    // Lynx engine
    implementation("org.lynxsdk.lynx:lynx:4.1.0")
    implementation("org.lynxsdk.lynx:lynx-jssdk:4.1.0")
    implementation("org.lynxsdk.lynx:lynx-trace:4.1.0")
    implementation("org.lynxsdk.lynx:primjs:4.1.1")

    // XElements used by the templates: <svg> (icons, logo) and <input> (album names).
    implementation("org.lynxsdk.lynx:xelement:4.1.0")
    implementation("org.lynxsdk.lynx:xelement-input:4.1.0")
    implementation("org.lynxsdk.lynx:xelement-svg:4.1.0")
    // <video> (ExoPlayer); XElementBehaviors does not load it, ChipApplication registers it.
    implementation("org.lynxsdk.lynx:xelement-video:4.1.0")
    implementation("org.lynxsdk.lynx:servalsvg:0.0.1-alpha.3")

    // Lynx services: image (Fresco), log, http
    implementation("org.lynxsdk.lynx:lynx-service-image:4.1.0")
    implementation("org.lynxsdk.lynx:lynx-service-log:4.1.0")
    implementation("org.lynxsdk.lynx:lynx-service-http:4.1.0")
    implementation("com.facebook.fresco:fresco:2.3.0")
    implementation("com.facebook.fresco:animated-gif:2.3.0")
    implementation("com.facebook.fresco:animated-webp:2.3.0")
    implementation("com.facebook.fresco:webpsupport:2.3.0")
    implementation("com.facebook.fresco:animated-base:2.3.0")
    implementation("com.squareup.okhttp3:okhttp:4.9.0")

    // Photo metadata
    implementation("androidx.exifinterface:exifinterface:1.3.7")
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.appcompat:appcompat:1.7.0")
}
