package com.xiaomei.taiwanmandarin;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity implements TextToSpeech.OnInitListener {

    private static final int REQ_VOICE_INPUT = 2026;
    private static final String PREFS_NAME = "xiaomei_secure_prefs";

    private WebView webView;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private ExecutorService networkExecutor;
    private Handler mainHandler;
    private SharedPreferences prefs;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        mainHandler = new Handler(Looper.getMainLooper());
        networkExecutor = Executors.newCachedThreadPool();
        prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        tts = new TextToSpeech(this, this);

        configureSystemBars();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#FBF8F3"));
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setAllowUniversalAccessFromFileURLs(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setTextZoom(100);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith("file://")) {
                    return false;
                }
                // Open external links in system browser
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, request.getUrl());
                    startActivity(intent);
                } catch (Exception ignored) {
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage consoleMessage) {
                return super.onConsoleMessage(consoleMessage);
            }
        });

        webView.addJavascriptInterface(new AndroidBridge(), "XiaoMeiAndroid");
        webView.loadUrl("file:///android_asset/www/index.html");
    }

    private void configureSystemBars() {
        Window window = getWindow();
        window.setStatusBarColor(Color.parseColor("#FBF8F3"));
        window.setNavigationBarColor(Color.WHITE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            View decor = window.getDecorView();
            int flags = decor.getSystemUiVisibility() | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
            decor.setSystemUiVisibility(flags);
        }
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS) {
            ttsReady = true;
            int res = tts.setLanguage(Locale.TAIWAN);
            if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts.setLanguage(Locale.TRADITIONAL_CHINESE);
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_VOICE_INPUT) {
            if (resultCode == RESULT_OK && data != null) {
                ArrayList<String> results = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                String text = (results != null && !results.isEmpty()) ? results.get(0) : "";
                deliverVoiceResult(text, "");
            } else {
                deliverVoiceResult("", "");
            }
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript(
                "(function(){ return (window.__xmHandleBack && window.__xmHandleBack()) ? 'handled' : 'exit'; })()",
                value -> {
                    if (value == null || !value.contains("handled")) {
                        MainActivity.super.onBackPressed();
                    }
                }
            );
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
        if (networkExecutor != null) {
            networkExecutor.shutdownNow();
        }
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }

    private String toB64(String text) {
        if (text == null || text.isEmpty()) return "";
        return Base64.encodeToString(text.getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP);
    }

    private void evalJs(String js) {
        mainHandler.post(() -> {
            if (webView != null) {
                webView.evaluateJavascript(js, null);
            }
        });
    }

    private void deliverVoiceResult(String text, String error) {
        String js = "window.__xmNativeVoiceResult && window.__xmNativeVoiceResult('"
            + toB64(text) + "','" + toB64(error) + "');";
        evalJs(js);
    }

    private void applyHeaders(HttpURLConnection conn, String headersJson) {
        if (headersJson == null || headersJson.trim().isEmpty()) return;
        try {
            JSONObject obj = new JSONObject(headersJson);
            Iterator<String> keys = obj.keys();
            while (keys.hasNext()) {
                String k = keys.next();
                String v = obj.optString(k, "");
                if (!k.isEmpty() && !v.isEmpty()) {
                    conn.setRequestProperty(k, v);
                }
            }
        } catch (Exception ignored) {
        }
    }

    private String readAll(InputStream is) throws Exception {
        if (is == null) return "";
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        byte[] chunk = new byte[4096];
        int n;
        while ((n = is.read(chunk)) != -1) {
            buffer.write(chunk, 0, n);
        }
        return buffer.toString(StandardCharsets.UTF_8.name());
    }

    private class AndroidBridge {

        @JavascriptInterface
        public boolean isNativeAndroid() {
            return true;
        }

        @JavascriptInterface
        public String getAppVersion() {
            return "1.0.0";
        }

        @JavascriptInterface
        public void saveConfig(String key, String value) {
            if (key == null) return;
            prefs.edit().putString(key, value != null ? value : "").apply();
        }

        @JavascriptInterface
        public String loadConfig(String key) {
            if (key == null) return "";
            return prefs.getString(key, "");
        }

        @JavascriptInterface
        public void vibrateLight() {
            try {
                Vibrator vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (vibrator != null && vibrator.hasVibrator()) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        vibrator.vibrate(VibrationEffect.createOneShot(14, VibrationEffect.DEFAULT_AMPLITUDE));
                    } else {
                        vibrator.vibrate(14);
                    }
                }
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void speak(String text, String accent, float rate) {
            if (!ttsReady || text == null || text.trim().isEmpty()) return;
            mainHandler.post(() -> {
                try {
                    Locale targetLocale = "zh-CN".equalsIgnoreCase(accent)
                        ? Locale.SIMPLIFIED_CHINESE
                        : Locale.TAIWAN;
                    int res = tts.setLanguage(targetLocale);
                    if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                        tts.setLanguage(Locale.CHINESE);
                    }
                    float clamped = Math.max(0.55f, Math.min(1.4f, rate));
                    tts.setSpeechRate(clamped);
                    tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "xm_" + System.currentTimeMillis());
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void stopSpeak() {
            if (tts != null) {
                mainHandler.post(() -> tts.stop());
            }
        }

        @JavascriptInterface
        public void startVoiceInput(String accent) {
            mainHandler.post(() -> {
                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                String lang = (accent != null && !accent.isEmpty()) ? accent : "zh-TW";
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
                intent.putExtra(RecognizerIntent.EXTRA_ONLY_RETURN_LANGUAGE_PREFERENCE, false);
                intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "請說中文 · Hãy nói tiếng Trung Phồn thể...");
                try {
                    startActivityForResult(intent, REQ_VOICE_INPUT);
                } catch (ActivityNotFoundException e) {
                    deliverVoiceResult("", "Máy chưa cài dịch vụ nhận diện giọng nói Google. Bạn có thể gõ trực tiếp nhé!");
                }
            });
        }

        @JavascriptInterface
        public void httpRequest(String reqId, String method, String urlStr, String headersJson, String body) {
            networkExecutor.execute(() -> {
                HttpURLConnection conn = null;
                try {
                    URL url = new URL(urlStr);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setRequestMethod(method != null ? method : "GET");
                    conn.setConnectTimeout(25000);
                    conn.setReadTimeout(45000);
                    applyHeaders(conn, headersJson);

                    if (body != null && !body.isEmpty() && ("POST".equalsIgnoreCase(method) || "PUT".equalsIgnoreCase(method) || "PATCH".equalsIgnoreCase(method))) {
                        conn.setDoOutput(true);
                        byte[] payload = body.getBytes(StandardCharsets.UTF_8);
                        try (OutputStream os = conn.getOutputStream()) {
                            os.write(payload);
                            os.flush();
                        }
                    }

                    int status = conn.getResponseCode();
                    InputStream stream = (status >= 200 && status < 400)
                        ? conn.getInputStream()
                        : conn.getErrorStream();
                    String respBody = readAll(stream);

                    String safeId = reqId.replace("'", "");
                    evalJs("window.__xmNativeHttpCallback && window.__xmNativeHttpCallback('"
                        + safeId + "'," + status + ",'" + toB64(respBody) + "','');");
                } catch (Exception e) {
                    String safeId = reqId.replace("'", "");
                    String msg = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
                    evalJs("window.__xmNativeHttpCallback && window.__xmNativeHttpCallback('"
                        + safeId + "',0,'','" + toB64(msg) + "');");
                } finally {
                    if (conn != null) conn.disconnect();
                }
            });
        }

        @JavascriptInterface
        public void streamChat(String reqId, String urlStr, String headersJson, String body) {
            networkExecutor.execute(() -> {
                HttpURLConnection conn = null;
                String safeId = reqId.replace("'", "");
                try {
                    URL url = new URL(urlStr);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setRequestMethod("POST");
                    conn.setConnectTimeout(25000);
                    conn.setReadTimeout(60000);
                    conn.setDoOutput(true);
                    applyHeaders(conn, headersJson);

                    byte[] payload = (body != null ? body : "").getBytes(StandardCharsets.UTF_8);
                    try (OutputStream os = conn.getOutputStream()) {
                        os.write(payload);
                        os.flush();
                    }

                    int status = conn.getResponseCode();
                    if (status < 200 || status >= 400) {
                        String errBody = readAll(conn.getErrorStream());
                        evalJs("window.__xmNativeStreamDone && window.__xmNativeStreamDone('"
                            + safeId + "'," + status + ",'" + toB64(errBody) + "');");
                        return;
                    }

                    try (BufferedReader reader = new BufferedReader(
                        new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8)
                    )) {
                        String line;
                        while ((line = reader.readLine()) != null) {
                            if (line.startsWith("data:")) {
                                evalJs("window.__xmNativeStreamLine && window.__xmNativeStreamLine('"
                                    + safeId + "','" + toB64(line) + "');");
                            }
                        }
                    }

                    evalJs("window.__xmNativeStreamDone && window.__xmNativeStreamDone('"
                        + safeId + "'," + status + ",'');");
                } catch (Exception e) {
                    String msg = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
                    evalJs("window.__xmNativeStreamDone && window.__xmNativeStreamDone('"
                        + safeId + "',0,'" + toB64(msg) + "');");
                } finally {
                    if (conn != null) conn.disconnect();
                }
            });
        }
    }
}
