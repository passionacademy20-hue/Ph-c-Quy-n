package vn.cotuong3d;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

/** Vỏ Android: mở game nằm sẵn trong app, toàn màn hình, không cần mạng. */
public class MainActivity extends Activity {
  private static final String HOST = "appassets.androidplatform.net"; // tên miền Google dành riêng cho tệp trong app
  private static final int PICK = 1;
  private WebView web;
  private ValueCallback<Uri[]> chosen;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    web = new WebView(this);
    web.setBackgroundColor(0xff3b3a68);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(true);
    s.setTextZoom(100);
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return serve(r.getUrl()); }
      @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return !HOST.equals(Uri.parse(url).getHost()); }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (chosen != null) chosen.onReceiveValue(null);
        chosen = cb;
        Intent i = new Intent(Intent.ACTION_GET_CONTENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("audio/*");
        try { startActivityForResult(i, PICK); } catch (ActivityNotFoundException e) { chosen = null; return false; }
        return true;
      }
    });
    setContentView(web);
    web.loadUrl("https://" + HOST + "/index.html");
  }

  /** Trả tệp trong app; mọi địa chỉ khác đều bị từ chối. */
  private WebResourceResponse serve(Uri u) {
    if ("blob".equals(u.getScheme()) || "data".equals(u.getScheme())) return null;
    String p = u.getPath();
    if (HOST.equals(u.getHost()) && p != null && p.length() > 1 && !p.contains("..")) {
      try { return new WebResourceResponse(type(p), "utf-8", getAssets().open("www" + p)); } catch (IOException e) { /* không có tệp */ }
    }
    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
  }

  private static String type(String p) {
    if (p.endsWith(".html")) return "text/html";
    if (p.endsWith(".js")) return "text/javascript";
    if (p.endsWith(".css")) return "text/css";
    if (p.endsWith(".woff2")) return "font/woff2";
    return "application/octet-stream";
  }

  @Override protected void onActivityResult(int req, int res, Intent data) {
    if (req != PICK || chosen == null) return;
    chosen.onReceiveValue(res == RESULT_OK && data != null && data.getData() != null ? new Uri[] { data.getData() } : null);
    chosen = null;
  }

  @Override public void onWindowFocusChanged(boolean focus) {
    super.onWindowFocusChanged(focus);
    if (focus) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  /** Nút Quay lại: đóng bảng đang mở, nếu không có thì thu app xuống (ván cờ vẫn giữ). */
  @Override public void onBackPressed() {
    web.evaluateJavascript("(function(){for(const i of ['ask','set','rec','end']){const e=document.getElementById(i);if(e&&!e.hidden){e.hidden=true;return 1}}return 0})()", new ValueCallback<String>() {
      @Override public void onReceiveValue(String v) { if (!"1".equals(v)) moveTaskToBack(true); }
    });
  }

  @Override protected void onPause() { super.onPause(); web.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
