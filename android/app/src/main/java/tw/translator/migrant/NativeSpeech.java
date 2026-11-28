package tw.translator.migrant;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Locale;

/**
 * 提供網頁使用的語音辨識與朗讀。
 * 有 @JavascriptInterface 的方法會在背景執行緒被呼叫，操作辨識器前要切回主執行緒。
 * 結果透過網頁的 window.onNativeSpeech(編號, 類型, 內容) 傳回去。
 */
public class NativeSpeech {
    static final int PERMISSION_REQUEST = 1;

    private final Activity activity;
    private final WebView webView;
    private final TextToSpeech tts;
    private volatile boolean ttsReady = false;

    private SpeechRecognizer recognizer;
    private String pendingLanguage;
    private int pendingId;

    NativeSpeech(Activity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
        this.tts = new TextToSpeech(activity, status -> ttsReady = status == TextToSpeech.SUCCESS);
    }

    @JavascriptInterface
    public boolean isAvailable() {
        return SpeechRecognizer.isRecognitionAvailable(activity);
    }

    @JavascriptInterface
    public void start(String language, int id) {
        activity.runOnUiThread(() -> {
            release();
            if (activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO)
                    != PackageManager.PERMISSION_GRANTED) {
                pendingLanguage = language;
                pendingId = id;
                activity.requestPermissions(
                        new String[]{Manifest.permission.RECORD_AUDIO}, PERMISSION_REQUEST);
                return;
            }
            listen(language, id);
        });
    }

    /** 說完了：停止收音並等待結果 */
    @JavascriptInterface
    public void stop() {
        activity.runOnUiThread(() -> {
            if (recognizer != null) recognizer.stopListening();
        });
    }

    /** 放棄這次收音 */
    @JavascriptInterface
    public void cancel() {
        activity.runOnUiThread(() -> {
            pendingLanguage = null;
            release();
        });
    }

    /** 朗讀。手機沒有該語言的聲音時回傳 false */
    @JavascriptInterface
    public boolean speak(String text, String language) {
        if (!ttsReady) return false;
        Locale locale = Locale.forLanguageTag(language);
        if (tts.setLanguage(locale) < TextToSpeech.LANG_AVAILABLE) return false;
        tts.setSpeechRate(0.95f);
        return tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "translation")
                == TextToSpeech.SUCCESS;
    }

    @JavascriptInterface
    public void silence() {
        if (ttsReady) tts.stop();
    }

    void onPermissionResult(boolean granted) {
        String language = pendingLanguage;
        pendingLanguage = null;
        if (language == null) return;
        if (granted) listen(language, pendingId);
        else send(pendingId, "error", "not-allowed");
    }

    void shutdown() {
        release();
        tts.shutdown();
    }

    private void release() {
        if (recognizer == null) return;
        recognizer.cancel();
        recognizer.destroy();
        recognizer = null;
    }

    private void listen(String language, int id) {
        recognizer = SpeechRecognizer.createSpeechRecognizer(activity);
        recognizer.setRecognitionListener(new RecognitionListener() {
            private String partial = "";

            @Override
            public void onPartialResults(Bundle bundle) {
                String text = first(bundle);
                if (text.isEmpty()) return;
                partial = text;
                send(id, "partial", text);
            }

            @Override
            public void onResults(Bundle bundle) {
                String text = first(bundle);
                send(id, "done", text.isEmpty() ? partial : text);
            }

            @Override
            public void onError(int error) {
                if (error == SpeechRecognizer.ERROR_NO_MATCH
                        || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                    send(id, "done", partial);
                } else {
                    send(id, "error", errorName(error));
                }
            }

            @Override public void onReadyForSpeech(Bundle params) { }
            @Override public void onBeginningOfSpeech() { }
            @Override public void onRmsChanged(float rmsdB) { }
            @Override public void onBufferReceived(byte[] buffer) { }
            @Override public void onEndOfSpeech() { }
            @Override public void onEvent(int eventType, Bundle params) { }
        });

        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, language);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, language);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        recognizer.startListening(intent);
    }

    private static String first(Bundle bundle) {
        ArrayList<String> list =
                bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return list == null || list.isEmpty() || list.get(0) == null ? "" : list.get(0);
    }

    private static String errorName(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "not-allowed";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                return "network";
            case 12: // 不支援此語言
            case 13: // 語言資料尚未下載
                return "language-not-supported";
            default:
                return "error-" + error;
        }
    }

    private void send(int id, String type, String value) {
        // JSONObject.quote 會處理引號等特殊字元，避免內容被當成程式碼執行
        String script = "window.onNativeSpeech && window.onNativeSpeech("
                + id + "," + JSONObject.quote(type) + "," + JSONObject.quote(value) + ")";
        activity.runOnUiThread(() -> webView.evaluateJavascript(script, null));
    }
}
