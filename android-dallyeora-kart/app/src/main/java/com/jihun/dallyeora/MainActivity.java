package com.jihun.dallyeora;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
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
 * 📱 달려라카트 — WebView 앱.
 *
 * 1) 평소에는 https://1jhzn.github.io/-/f1-racing/ 를 불러와서 항상 최신 버전(친구 초대 포함)이 뜬다.
 * 2) 인터넷이 없거나 9초 안에 화면이 안 뜨면 앱 안에 들어 있는 사본(assets/www)으로 자동 전환한다.
 *    → 앱이 검은 화면으로 멈추는 일이 없다.
 * 3) 그래도 안 되면 무엇이 문제인지 화면에 글자로 보여 주고 [다시 시도] 버튼을 준다.
 */
public class MainActivity extends Activity {

    private static final String LIVE_URL = "https://1jhzn.github.io/-/f1-racing/";
    private static final String SITE_HOST = "1jhzn.github.io";
    private static final String ASSET_HOST = "appassets.androidplatform.net";
    private static final String ASSET_BASE = "/assets/www/";
    private static final String OFFLINE_URL = "https://" + ASSET_HOST + ASSET_BASE + "index.html";
    private static final int LOAD_TIMEOUT_MS = 9000;

    private WebView web;
    private FrameLayout overlay;
    private LinearLayout errorBox;
    private TextView errorText;
    private ProgressBar spinner;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private long lastBackPress = 0L;
    private boolean pageReady = false;
    private boolean offlineMode = false;
    private boolean sawMainError = false;

    private final Runnable watchdog = new Runnable() {
        @Override
        public void run() {
            if (!pageReady && !offlineMode) {
                // 9초 동안 화면이 안 떴다 → 앱에 들어 있는 사본으로 연다
                Toast.makeText(MainActivity.this,
                        "인터넷 연결이 느려 앱에 들어 있는 버전으로 시작합니다", Toast.LENGTH_SHORT).show();
                loadOffline();
            }
        }
    };

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            requestWindowFeature(Window.FEATURE_NO_TITLE);
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            if (Build.VERSION.SDK_INT >= 28) {
                WindowManager.LayoutParams lp = getWindow().getAttributes();
                lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                getWindow().setAttributes(lp);
            }
        } catch (Throwable ignored) { }
        goImmersive();

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0A0C0F"));

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#0A0C0F"));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // localStorage — 친구 목록 / 닉네임 / 최고 기록
        s.setDatabaseEnabled(true);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setSupportMultipleWindows(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);   // 서비스 워커(network-first)가 최신 버전을 받아 온다
        s.setTextZoom(100);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        try {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        } catch (Throwable ignored) { }

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null || !ASSET_HOST.equals(uri.getHost())) return null;
                String path = uri.getPath();
                if (path == null || !path.startsWith(ASSET_BASE)) return null;
                String assetPath = "www/" + path.substring(ASSET_BASE.length());
                if (assetPath.endsWith("/")) assetPath = assetPath + "index.html";
                try {
                    InputStream in = getAssets().open(assetPath);
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Cache-Control", "no-cache");
                    WebResourceResponse res = new WebResourceResponse(mimeOf(assetPath), "UTF-8", in);
                    res.setResponseHeaders(headers);
                    return res;
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return true;
                String host = uri.getHost();
                String scheme = uri.getScheme();
                if (SITE_HOST.equals(host) || ASSET_HOST.equals(host)) return false;   // 게임 화면은 그대로 연다
                if ("https".equals(scheme) || "http".equals(scheme)) {
                    // 게임 밖 링크(APK 내려받기 등)는 폰 브라우저로 넘긴다.
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (ActivityNotFoundException ignored) { }
                }
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                showLoading();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                pageReady = true;
                hideLoading();
                goImmersive();
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, android.net.http.SslError error) {
                handler.cancel();             // 보안 연결 실패는 진행하지 않는다
                showError("보안 연결(SSL)에 실패했어요.\n인터넷 상태를 확인한 뒤 다시 시도해 주세요.");
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request == null || !request.isForMainFrame()) return;
                sawMainError = true;
                String desc = "";
                try { desc = String.valueOf(error.getDescription()); } catch (Throwable ignored) { }
                if (!offlineMode) {
                    loadOffline();            // 앱 안 사본으로 자동 전환
                } else {
                    showError("화면을 불러오지 못했어요.\n" + desc);
                }
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
                if (request == null || !request.isForMainFrame()) return;
                if (!offlineMode) loadOffline();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (newProgress >= 100) hideLoading();
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage msg) {
                android.util.Log.d("DallyeoraKart", msg.message() + " @" + msg.lineNumber());
                return true;
            }
        });

        // APK 다운로드 링크는 폰 브라우저에서 처리한다(설치 화면).
        web.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition,
                                        String mimetype, long contentLength) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "브라우저를 열 수 없습니다", Toast.LENGTH_SHORT).show();
                }
            }
        });

        root.addView(web, new FrameLayout.LayoutParams(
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
        overlay.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { }
        });
        root.addView(overlay, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // ---- 오류 화면 ----
        errorBox = new LinearLayout(this);
        errorBox.setOrientation(LinearLayout.VERTICAL);
        errorBox.setGravity(Gravity.CENTER);
        errorBox.setBackgroundColor(Color.parseColor("#0A0C0F"));
        errorBox.setPadding(dp(24), dp(24), dp(24), dp(24));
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
        errorText.setPadding(0, dp(10), 0, dp(18));

        Button retry = new Button(this);
        retry.setText("다시 시도");
        retry.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { loadLive(); }
        });

        Button offlineBtn = new Button(this);
        offlineBtn.setText("앱에 들어 있는 버전으로 열기");
        offlineBtn.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { loadOffline(); }
        });

        errorBox.addView(title);
        errorBox.addView(errorText);
        errorBox.addView(retry);
        errorBox.addView(offlineBtn);
        root.addView(errorBox, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setContentView(root);

        loadLive();
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private void showLoading() {
        if (overlay != null) overlay.setVisibility(View.VISIBLE);
        if (errorBox != null) errorBox.setVisibility(View.GONE);
    }

    private void hideLoading() {
        if (overlay != null) overlay.setVisibility(View.GONE);
    }

    private void showError(String msg) {
        pageReady = false;
        hideLoading();
        ui.removeCallbacks(watchdog);
        if (errorText != null) errorText.setText(msg);
        if (errorBox != null) errorBox.setVisibility(View.VISIBLE);
        if (web != null) web.setVisibility(View.INVISIBLE);
    }

    private void loadLive() {
        offlineMode = false;
        pageReady = false;
        sawMainError = false;
        if (web != null) web.setVisibility(View.VISIBLE);
        if (errorBox != null) errorBox.setVisibility(View.GONE);
        showLoading();
        if (web != null) web.loadUrl(LIVE_URL);
        ui.removeCallbacks(watchdog);
        ui.postDelayed(watchdog, LOAD_TIMEOUT_MS);
    }

    private void loadOffline() {
        ui.removeCallbacks(watchdog);
        offlineMode = true;
        pageReady = false;
        if (web != null) web.setVisibility(View.VISIBLE);
        if (errorBox != null) errorBox.setVisibility(View.GONE);
        showLoading();
        if (web != null) web.loadUrl(OFFLINE_URL);
        ui.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (!pageReady) showError("앱에 들어 있는 버전도 열지 못했어요.\n폰을 다시 시작한 뒤 다시 시도해 주세요.");
            }
        }, LOAD_TIMEOUT_MS);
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

    /** 상태바·내비게이션바를 숨기고 화면 전체를 게임에 쓴다. */
    private void goImmersive() {
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                WindowInsetsController c = getWindow().getInsetsController();
                if (c != null) {
                    c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                    c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                }
            } else {
                getWindow().getDecorView().setSystemUiVisibility(
                        View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                                | View.SYSTEM_UI_FLAG_FULLSCREEN);
            }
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
        // 가로·세로를 돌려도 WebView는 새로 만들지 않는다(게임이 반응형으로 다시 그린다).
        goImmersive();
    }

    @Override
    public void onBackPressed() {
        if (errorBox != null && errorBox.getVisibility() == View.VISIBLE) {
            super.onBackPressed();
            return;
        }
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
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        goImmersive();
    }

    @Override
    protected void onDestroy() {
        ui.removeCallbacksAndMessages(null);
        if (web != null) {
            ViewGroup parent = (ViewGroup) web.getParent();
            if (parent != null) parent.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
