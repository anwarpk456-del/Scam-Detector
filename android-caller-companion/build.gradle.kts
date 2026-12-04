plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.scamcheckbd.callercompanion"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.scamcheckbd.callercompanion"
        minSdk = 29
        targetSdk = 35
        versionCode = 1
        versionName = "2.0.0"

        buildConfigField(
            "String",
            "SCAM_CHECK_API_BASE",
            "\"https://ais-pre-kkerzvyam6dhtc2im5nipx-86135183385.asia-southeast1.run.app\""
        )
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
