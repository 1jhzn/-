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
        versionCode = 3
        versionName = "1.2"
    }

    signingConfigs {
        getByName("debug") {
            // v1+v2 둘 다 서명해 어떤 안드로이드에서도 설치·실행되게 한다
            enableV1Signing = true
            enableV2Signing = true
        }
    }

    buildTypes {
        debug {
            signingConfig = signingConfigs.getByName("debug")
        }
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
