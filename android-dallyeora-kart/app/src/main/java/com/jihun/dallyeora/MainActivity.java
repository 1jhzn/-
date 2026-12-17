package com.jihun.dallyeora;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.DownloadListener;
import android.webkit.SslErrorHandler;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * 📱 달려라카트 — WebView 앱 (v1.2).
 *
 * 설계 원칙: 삼성 갤럭시 등 어떤 기기에서도 죽지 않는다.
 *  - android.app.Activity + 플랫폼 테마만 쓴다(androidx/AppCompat 없음 → NoClassDefFoundError 없음).
 *  - API 30 전용 클래스(WindowInsetsController 등)를 아예 참조하지 않는다(구형 기기 VerifyError 방지).
 *  - onCreate 전체를 try/catch(Throwable)로 감싸고, 무슨 일이 있어도 화면에 글자를 띄운다.
 *  - 이전 실행에서 죽었다면 그 이유(스택트레이스)를 다음 실행 때 화면에 보여 준다.
 */
public class MainActivity extends Activity {

    private static final String TAG = "DallyeoraKart";
    private static final String PREFS = "dallyeora";
    private static final String KEY_CRASH = "last_crash";

    private static final String LIVE_URL = "https://1jhzn.github.io/-/f1-racing/";
    private static final String SITE_HOST = "1jhzn.github.io";
    private static final String ASSET_HOST = "appassets.androidplatform.net";
    private static final String ASSET_BASE = "/assets/www/";
    private static final String OFFLINE_URL = "https://" + ASSET_HOST + ASSET_BASE + "index.html";
    private static final int LOAD_TIMEOUT_MS = 8000;

    private WebView web;
    private FrameLayout overlay;
    private LinearLayout errorBox;
    private TextView errorText;
    private ProgressBar spinner;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private long lastBackPress = 0L;
    private boolean pageReady = false;
    private boolean offlineMode = false;

    private final Runnable watchdog = new Runnable() {
        @Override
        public void run() {
            if (!pageReady && !offlineMode) {
                Toast.makeText(MainActivity.this,
                        "인터넷이 느려 앱에 들어 있는 버전으로 시작합니다", Toast.LENGTH_SHORT).show();
                loadOffline();
            }
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        installCrashCatcher();
        try {
            buildUi();
        } catch (Throwable t) {
            Log.e(TAG, "UI 빌드 실패", t);
            buildEmergencyUi(t);
            return;
        }
        String lastCrash = readLastCrash();
        if (lastCrash != null && lastCrash.length() > 0) {
            showError("이전 실행에서 오류가 있었어요.\n아래 내용을 지훈 님이 보내 주시면 바로 고칠 수 있어요.\n\n"
                    + shortCrash(lastCrash));
            return;
        }
        loadLive();
    }

    /* ---------------- 화면 만들기 ---------------- */

    @SuppressLint("SetJavaScriptEnabled")
    private void buildUi() {
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        goImmersive();

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0A0C0F"));

        final WebView w = new WebView(this);
        w.setBackgroundColor(Color.parseColor("#0A0C0F"));
        web = w;

        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);       // localStorage — 친구 목록 / 닉네임 / 최고 기록
        s.setDatabaseEnabled(true);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setSupportMultipleWindows(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setTextZoom(100);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);

        w.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                try {
                    Uri uri = request.getUrl();
                    if (uri == null || !ASSET_HOST.equals(uri.getHost())) return null;
                    String path = uri.getPath();
                    if (path == null || !path.startsWith(ASSET_BASE)) return null;
                    String assetPath = "www/" + path.substring(ASSET_BASE.length());
                    if (assetPath.endsWith("/")) assetPath = assetPath + "index.html";
                    InputStream in = getAssets().open(assetPath);
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Cache-Control", "no-cache");
                    WebResourceResponse res = new WebResourceResponse(mimeOf(assetPath), "UTF-8", in);
                    res.setResponseHeaders(headers);
                    return res;
                } catch (Throwable t) {
                    return null;
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                try {
                    Uri uri = request.getUrl();
                    if (uri == null) return true;
                    String host = uri.getHost();
                    String scheme = uri.getScheme();
                    if (SITE_HOST.equals(host) || ASSET_HOST.equals(host)) return false;
                    if ("https".equals(scheme) || "http".equals(scheme)) {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    }
                    return true;
                } catch (Throwable t) {
                    return true;
                }
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                showLoading();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                pageReady = true;
                hideLoading();
                goImmersive();
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
                try { handler.cancel(); } catch (Throwable ignored) { }
                showError("보안 연결(SSL)에 실패했어요.\n인터넷 상태를 확인한 뒤 다시 시도해 주세요.");
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request == null || !request.isForMainFrame()) return;
                String desc = "";
                try { desc = String.valueOf(error.getDescription()); } catch (Throwable ignored) { }
                Log.e(TAG, "load error: " + desc);
                if (!offlineMode) loadOffline();
                else showError("화면을 불러오지 못했어요.\n" + desc);
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
                if (request == null || !request.isForMainFrame()) return;
                if (!offlineMode) loadOffline();
            }
        });

        w.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (newProgress >= 100) hideLoading();
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage msg) {
                try { Log.d(TAG, "console: " + msg.message() + " @" + msg.lineNumber()); } catch (Throwable ignored) { }
                return true;
            }
        });

        w.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition,
                                        String mimetype, long contentLength) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "브라우저를 열 수 없습니다", Toast.LENGTH_SHORT).show();
                } catch (Throwable ignored) { }
            }
        });

        root.addView(w, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // ---- 로딩 표시 ----
        overlay = new FrameLayout(this);
        overlay.setBackgroundColor(Color.parseColor("#0A0C0F"));
        LinearLayout loadingBox = new LinearLayout(this);
        loadingBox.setOrientation(LinearLayout.VERTICAL);
        loadingBox.setGravity(Gravity.CENTER);
        spinner = new ProgressBar(this);
        TextView loadingText = new TextView(this);
        loadingText.setText("달려라카트 불러오는 중…");
        loadingText.setTextColor(Color.parseColor("#C9D2DE"));
        loadingText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        loadingText.setGravity(Gravity.CENTER);
        loadingText.setPadding(0, dp(14), 0, 0);
        loadingBox.addView(spinner);
        loadingBox.addView(loadingText);
        overlay.addView(loadingBox, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        root.addView(overlay, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // ---- 오류 화면 ----
        errorBox = new LinearLayout(this);
        errorBox.setOrientation(LinearLayout.VERTICAL);
        errorBox.setGravity(Gravity.CENTER);
        errorBox.setBackgroundColor(Color.parseColor("#0A0C0F"));
        errorBox.setPadding(dp(22), dp(22), dp(22), dp(22));
        errorBox.setVisibility(View.GONE);

        TextView title = new TextView(this);
        title.setText("달려라카트를 열지 못했어요");
        title.setTextColor(Color.WHITE);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        title.setGravity(Gravity.CENTER);

        errorText = new TextView(this);
        errorText.setTextColor(Color.parseColor("#9AA4B2"));
        errorText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        errorText.setGravity(Gravity.CENTER);
        errorText.setPadding(0, dp(12), 0, dp(18));

        Button retry = new Button(this);
        retry.setText("다시 시도");
        retry.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { clearLastCrash(); loadLive(); }
        });

        Button offlineBtn = new Button(this);
        offlineBtn.setText("앱에 들어 있는 버전으로 열기");
        offlineBtn.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { clearLastCrash(); loadOffline(); }
        });

        errorBox.addView(title);
        errorBox.addView(errorText);
        errorBox.addView(retry);
        errorBox.addView(offlineBtn);
        root.addView(errorBox, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setContentView(root);
        goImmersive();
    }

    /** 어떤 이유로든 화면을 못 만들었을 때: 글자만이라도 보여 준다. */
    private void buildEmergencyUi(Throwable t) {
        try {
            LinearLayout box = new LinearLayout(this);
            box.setOrientation(LinearLayout.VERTICAL);
            box.setBackgroundColor(Color.WHITE);
            box.setPadding(dp(18), dp(40), dp(18), dp(18));
            TextView tv = new TextView(this);
            tv.setTextColor(Color.BLACK);
            tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
            tv.setText("달려라카트를 시작하지 못했어요.\n\n" + shortCrash(Log.getStackTraceString(t)));
            box.addView(tv);
            setContentView(box);
        } catch (Throwable ignored) { }
    }

    private int dp(int v) {
        try {
            return Math.round(v * getResources().getDisplayMetrics().density);
        } catch (Throwable t) {
            return v * 2;
        }
    }

    /* ---------------- 상태 표시 ---------------- */

    private void showLoading() {
        try {
            if (overlay != null) overlay.setVisibility(View.VISIBLE);
            if (errorBox != null) errorBox.setVisibility(View.GONE);
        } catch (Throwable ignored) { }
    }

    private void hideLoading() {
        try {
            if (overlay != null) overlay.setVisibility(View.GONE);
        } catch (Throwable ignored) { }
    }

    private void showError(String msg) {
        pageReady = false;
        hideLoading();
        ui.removeCallbacksAndMessages(null);
        try {
            if (errorText != null) errorText.setText(msg);
            if (errorBox != null) errorBox.setVisibility(View.VISIBLE);
            if (web != null) web.setVisibility(View.INVISIBLE);
        } catch (Throwable ignored) { }
    }

    private void loadLive() {
        try {
            offlineMode = false;
            pageReady = false;
            if (web != null) web.setVisibility(View.VISIBLE);
            if (errorBox != null) errorBox.setVisibility(View.GONE);
            showLoading();
            if (web != null) web.loadUrl(LIVE_URL);
            ui.removeCallbacks(watchdog);
            ui.postDelayed(watchdog, LOAD_TIMEOUT_MS);
        } catch (Throwable t) {
            showError("앱을 시작하지 못했어요.\n" + t);
        }
    }

    private void loadOffline() {
        try {
            ui.removeCallbacks(watchdog);
            offlineMode = true;
            pageReady = false;
            if (web != null) web.setVisibility(View.VISIBLE);
            if (errorBox != null) errorBox.setVisibility(View.GONE);
            showLoading();
            if (web != null) web.loadUrl(OFFLINE_URL);
            ui.postDelayed(new Runnable() {
                @Override public void run() {
                    if (!pageReady) showError("앱에 들어 있는 버전도 열지 못했어요.\n폰을 다시 시작한 뒤 다시 시도해 주세요.");
                }
            }, LOAD_TIMEOUT_MS);
        } catch (Throwable t) {
            showError("앱에 들어 있는 버전을 열지 못했어요.\n" + t);
        }
    }

    /* ---------------- 크래시 기록 ---------------- */

    private void installCrashCatcher() {
        try {
            final Context app = getApplicationContext();
            final Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
            Thread.setDefaultUncaughtExceptionHandler(new Thread.UncaughtExceptionHandler() {
                @Override
                public void uncaughtException(Thread thread, Throwable e) {
                    try {
                        app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                                .putString(KEY_CRASH, Log.getStackTraceString(e)).commit();
                    } catch (Throwable ignored) { }
                    if (prev != null) prev.uncaughtException(thread, e);
                }
            });
        } catch (Throwable ignored) { }
    }

    private String readLastCrash() {
        try {
            return getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_CRASH, null);
        } catch (Throwable t) {
            return null;
        }
    }

    private void clearLastCrash() {
        try {
            getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(KEY_CRASH).commit();
        } catch (Throwable ignored) { }
    }

    private static String shortCrash(String s) {
        if (s == null) return "";
        String[] lines = s.split("\n");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < lines.length && i < 8; i++) {
            sb.append(lines[i]).append('\n');
        }
        return sb.toString().trim();
    }

    private static String mimeOf(String path) {
        String p = path.toLowerCase(Locale.ROOT);
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".apk")) return "application/vnd.android.package-archive";
        return "application/octet-stream";
    }

    /** 상태바·내비게이션바를 숨긴다. API 19부터 있는 SYSTEM_UI_FLAG만 사용한다. */
    @SuppressWarnings("deprecation")
    private void goImmersive() {
        try {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        } catch (Throwable ignored) { }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) goImmersive();
    }

    @Override
    public void onConfigurationChanged(android.content.res.Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        goImmersive();
    }

    @Override
    public void onBackPressed() {
        try {
            if (errorBox != null && errorBox.getVisibility() == View.VISIBLE) {
                super.onBackPressed();
                return;
            }
        } catch (Throwable ignored) { }
        long now = System.currentTimeMillis();
        if (now - lastBackPress < 2000) {
            super.onBackPressed();
            return;
        }
        lastBackPress = now;
        Toast.makeText(this, "한 번 더 누르면 종료합니다", Toast.LENGTH_SHORT).show();
    }

    @Override
    protected void onPause() {
        super.onPause();
        try { if (web != null) web.onPause(); } catch (Throwable ignored) { }
    }

    @Override
    protected void onResume() {
        super.onResume();
        try { if (web != null) web.onResume(); } catch (Throwable ignored) { }
        goImmersive();
    }

    @Override
    protected void onDestroy() {
        ui.removeCallbacksAndMessages(null);
        try {
            if (web != null) {
                ViewGroup parent = (ViewGroup) web.getParent();
                if (parent != null) parent.removeView(web);
                web.destroy();
                web = null;
            }
        } catch (Throwable ignored) { }
        super.onDestroy();
    }
}
