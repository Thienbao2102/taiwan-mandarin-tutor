package com.xiaomei.taiwanmandarin;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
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
    private static final int REQ_AUDIO_PERMISSION = 2027;
    private static final String PREFS_NAME = "xiaomei_secure_prefs";

    private WebView webView;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private SpeechRecognizer speechRecognizer;
    private String pendingContinuousAccent = null;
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

    private boolean selectChineseLocale(String accent) {
        if (tts == null) return false;
        Locale[] candidates = "zh-CN".equalsIgnoreCase(accent)
            ? new Locale[]{
                Locale.SIMPLIFIED_CHINESE,
                Locale.forLanguageTag("zh-CN"),
                Locale.CHINESE,
                Locale.TAIWAN,
                Locale.TRADITIONAL_CHINESE
            }
            : new Locale[]{
                Locale.TAIWAN,
                Locale.forLanguageTag("zh-TW"),
                Locale.TRADITIONAL_CHINESE,
                Locale.SIMPLIFIED_CHINESE,
                Locale.CHINESE
            };

        for (Locale loc : candidates) {
            int res = tts.setLanguage(loc);
            if (res != TextToSpeech.LANG_MISSING_DATA && res != TextToSpeech.LANG_NOT_SUPPORTED) {
                return true;
            }
        }
        return false;
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS) {
            ttsReady = true;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                tts.setAudioAttributes(
                    new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                );
            }
            selectChineseLocale("zh-TW");
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override
                public void onStart(String utteranceId) {
                    notifyTtsEvent(utteranceId, "start");
                }

                @Override
                public void onDone(String utteranceId) {
                    notifyTtsEvent(utteranceId, "done");
                }

                @Override
                public void onError(String utteranceId) {
                    notifyTtsEvent(utteranceId, "error");
                }

                @Override
                public void onStop(String utteranceId, boolean interrupted) {
                    notifyTtsEvent(utteranceId, "stop");
                }
            });
        }
    }

    private void notifyTtsEvent(String utteranceId, String event) {
        String safeId = utteranceId != null ? utteranceId.replace("'", "") : "";
        evalJs("window.__xmNativeTtsEvent && window.__xmNativeTtsEvent('"
            + safeId + "','" + event + "');");
    }

    private void destroySpeechRecognizer() {
        if (speechRecognizer != null) {
            try {
                speechRecognizer.cancel();
                speechRecognizer.destroy();
            } catch (Exception ignored) {
            }
            speechRecognizer = null;
        }
    }

    private void startNativeSpeechRecognizer(String accent) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
            checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            pendingContinuousAccent = accent;
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_AUDIO_PERMISSION);
            return;
        }

        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            deliverContinuousEvent("error", "", "Máy chưa bật dịch vụ nhận diện giọng nói Google. Hãy kiểm tra ứng dụng Google trên máy hoặc gõ trực tiếp.");
            return;
        }

        destroySpeechRecognizer();

        try {
            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
            speechRecognizer.setRecognitionListener(new RecognitionListener() {
                @Override
                public void onReadyForSpeech(Bundle params) {
                    deliverContinuousEvent("ready", "", "");
                }

                @Override
                public void onBeginningOfSpeech() {
                    deliverContinuousEvent("speech_start", "", "");
                }

                @Override
                public void onRmsChanged(float rmsdB) {
                    float normalized = Math.max(0f, Math.min(1f, (rmsdB + 2f) / 12f));
                    evalJs("window.__xmNativeListenRms && window.__xmNativeListenRms("
                        + String.format(Locale.US, "%.2f", normalized) + ");");
                }

                @Override
                public void onBufferReceived(byte[] buffer) {
                }

                @Override
                public void onEndOfSpeech() {
                    deliverContinuousEvent("speech_end", "", "");
                }

                @Override
                public void onError(int error) {
                    destroySpeechRecognizer();
                    if (error == SpeechRecognizer.ERROR_NO_MATCH ||
                        error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                        deliverContinuousEvent("no_speech", "", "");
                    } else if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                        deliverContinuousEvent("error", "", "Bạn cần cấp quyền Microphone cho Tiểu Mỹ trong Cài đặt ứng dụng.");
                    } else if (error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY) {
                        deliverContinuousEvent("no_speech", "", "");
                    } else if (error == SpeechRecognizer.ERROR_NETWORK ||
                        error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT) {
                        deliverContinuousEvent("error", "", "Mạng yếu, dịch vụ nhận diện giọng nói chưa phản hồi.");
                    } else {
                        deliverContinuousEvent("no_speech", "", "");
                    }
                }

                @Override
                public void onResults(Bundle results) {
                    ArrayList<String> matches = results != null
                        ? results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        : null;
                    String text = (matches != null && !matches.isEmpty()) ? matches.get(0) : "";
                    destroySpeechRecognizer();
                    if (text != null && !text.trim().isEmpty()) {
                        deliverContinuousEvent("final", text.trim(), "");
                    } else {
                        deliverContinuousEvent("no_speech", "", "");
                    }
                }

                @Override
                public void onPartialResults(Bundle partialResults) {
                    ArrayList<String> matches = partialResults != null
                        ? partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        : null;
                    if (matches != null && !matches.isEmpty()) {
                        String text = matches.get(0);
                        if (text != null && !text.trim().isEmpty()) {
                            deliverContinuousEvent("partial", text.trim(), "");
                        }
                    }
                }

                @Override
                public void onEvent(int eventType, Bundle params) {
                }
            });

            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            String lang = (accent != null && !accent.isEmpty()) ? accent : "zh-TW";
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1500L);
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1200L);

            speechRecognizer.startListening(intent);
        } catch (Exception e) {
            destroySpeechRecognizer();
            String msg = e.getMessage() != null ? e.getMessage() : "Không thể khởi động micro liên tục.";
            deliverContinuousEvent("error", "", msg);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_AUDIO_PERMISSION) {
            String accent = pendingContinuousAccent != null ? pendingContinuousAccent : "zh-TW";
            pendingContinuousAccent = null;
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                mainHandler.post(() -> startNativeSpeechRecognizer(accent));
            } else {
                deliverContinuousEvent("error", "", "Bạn cần cấp quyền Microphone trong Cài đặt ứng dụng để dùng giọng nói.");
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
        destroySpeechRecognizer();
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

    private void deliverContinuousEvent(String eventType, String text, String error) {
        String js = "window.__xmNativeListenEvent && window.__xmNativeListenEvent('"
            + eventType + "','" + toB64(text) + "','" + toB64(error) + "');";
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
            return "1.2.0";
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
        public void setKeepScreenOn(boolean enabled) {
            mainHandler.post(() -> {
                if (enabled) {
                    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                } else {
                    getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        @JavascriptInterface
        public void openTtsSettings() {
            mainHandler.post(() -> {
                try {
                    Intent install = new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA);
                    startActivity(install);
                } catch (Exception e) {
                    try {
                        Intent settings = new Intent("com.android.settings.TTS_SETTINGS");
                        startActivity(settings);
                    } catch (Exception ignored) {
                    }
                }
            });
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
            speakWithId("xm_" + System.currentTimeMillis(), text, accent, rate, false);
        }

        @JavascriptInterface
        public void speakWithId(String utteranceId, String text, String accent, float rate, boolean queueAdd) {
            if (text == null || text.trim().isEmpty()) {
                notifyTtsEvent(utteranceId, "done");
                return;
            }
            if (!ttsReady || tts == null) {
                notifyTtsEvent(utteranceId, "unavailable");
                return;
            }
            mainHandler.post(() -> {
                try {
                    boolean langOk = selectChineseLocale(accent);
                    if (!langOk) {
                        notifyTtsEvent(utteranceId, "unavailable");
                        return;
                    }
                    float clamped = Math.max(0.55f, Math.min(1.4f, rate));
                    tts.setSpeechRate(clamped);
                    int mode = queueAdd ? TextToSpeech.QUEUE_ADD : TextToSpeech.QUEUE_FLUSH;
                    int speakRes = tts.speak(text, mode, null, utteranceId);
                    if (speakRes == TextToSpeech.ERROR) {
                        notifyTtsEvent(utteranceId, "unavailable");
                    }
                } catch (Exception ignored) {
                    notifyTtsEvent(utteranceId, "unavailable");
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
        public void startContinuousListen(String accent) {
            mainHandler.post(() -> startNativeSpeechRecognizer(accent));
        }

        @JavascriptInterface
        public void stopContinuousListen() {
            mainHandler.post(MainActivity.this::destroySpeechRecognizer);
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
