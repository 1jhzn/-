// 달려라카트 — 앱 모듈 (외부 라이브러리 없이 WebView + 사이트/로컬 assets)
plugins {
    id("com.android.application")
}

android {
    namespace = "com.jihun.dallyeora"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.jihun.dallyeora"
        minSdk = 26
        targetSdk = 34
        versionCode = 2
        versionName = "1.1"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    // 게임 파일·APK는 압축 없이 그대로 담는다(WebView가 바로 읽도록).
    androidResources {
        noCompress += listOf("html", "js", "css", "apk")
    }

    lint {
        abortOnError = true
        checkReleaseBuilds = false
    }
}
