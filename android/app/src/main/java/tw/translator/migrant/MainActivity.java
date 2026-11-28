package tw.translator.migrant;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;

/** App 外殼：用 WebView 顯示伺服器上的翻譯網頁，語音功能交給手機原生處理。 */
public class MainActivity extends Activity {
    private static final String PREFS = "settings";
    private static final String KEY_URL = "server_url";

    private WebView webView;
    private NativeSpeech speech;
    private AlertDialog dialog;
    private Uri serverUri;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);

        speech = new NativeSpeech(this, webView);
        // 網頁裡可用 window.NativeSpeech 呼叫這些功能
        webView.addJavascriptInterface(speech, "NativeSpeech");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // 只允許停留在設定的伺服器，避免其他網站拿到麥克風功能
                return !isSameServer(request.getUrl());
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    askForServer("連不上伺服器：" + error.getDescription());
                }
            }
        });

        String saved = prefs().getString(KEY_URL, "");
        if (saved.isEmpty()) {
            askForServer(null);
        } else {
            open(saved);
        }
    }

    private SharedPreferences prefs() {
        return getSharedPreferences(PREFS, MODE_PRIVATE);
    }

    private void open(String url) {
        serverUri = Uri.parse(url);
        webView.loadUrl(url);
    }

    private boolean isSameServer(Uri uri) {
        return serverUri != null
                && String.valueOf(serverUri.getScheme()).equals(uri.getScheme())
                && String.valueOf(serverUri.getAuthority()).equals(uri.getAuthority());
    }

    /** 把使用者輸入整理成完整網址；格式不對回傳 null */
    private static String normalize(String input) {
        String url = input.trim();
        if (url.isEmpty()) return null;
        if (!url.contains("://")) url = "http://" + url;
        Uri uri = Uri.parse(url);
        String scheme = uri.getScheme();
        if (uri.getHost() == null || uri.getHost().isEmpty()) return null;
        if (!"http".equals(scheme) && !"https".equals(scheme)) return null;
        return url.endsWith("/") ? url : url + "/";
    }

    private void askForServer(String message) {
        if (isFinishing() || (dialog != null && dialog.isShowing())) return;

        EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setHint("例如 192.168.1.10:8000");
        input.setText(prefs().getString(KEY_URL, ""));

        dialog = new AlertDialog.Builder(this)
                .setTitle("翻譯伺服器網址")
                .setMessage(message != null ? message : "請輸入架設翻譯後端的網址")
                .setView(input)
                .setCancelable(false)
                .setPositiveButton("連線", (d, which) -> {
                    String url = normalize(input.getText().toString());
                    if (url == null) {
                        webView.post(() -> askForServer("網址格式不正確，請重新輸入"));
                        return;
                    }
                    prefs().edit().putString(KEY_URL, url).apply();
                    open(url);
                })
                .setNegativeButton("關閉 App", (d, which) -> finish())
                .show();
    }

    /** 按返回鍵：可以改伺服器網址或離開 */
    @Override
    public void onBackPressed() {
        new AlertDialog.Builder(this)
                .setItems(new String[]{"更改伺服器網址", "離開 App"}, (d, which) -> {
                    if (which == 0) askForServer(null);
                    else finish();
                })
                .show();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == NativeSpeech.PERMISSION_REQUEST) {
            speech.onPermissionResult(
                    results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED);
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        speech.silence();
    }

    @Override
    protected void onDestroy() {
        speech.shutdown();
        webView.destroy();
        super.onDestroy();
    }
}
