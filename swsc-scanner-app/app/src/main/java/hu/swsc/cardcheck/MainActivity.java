package hu.swsc.cardcheck;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.IntentFilter;
import android.os.Build;
import java.util.ArrayList;
import org.json.JSONObject;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewAssetLoader;

/* Card Check: a full-screen WebView that serves the scanner page from the app's assets
   over https://appassets.androidplatform.net, so the page runs in a secure context
   (Web Crypto for the PIN-encrypted register) and keeps its data in localStorage. */
public class MainActivity extends Activity {
    private static final int PICK = 41;
    private static final String SCAN_ACTION = "hu.swsc.cardcheck.SCAN";
    private boolean receiving = false;
    private final BroadcastReceiver scanReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            String data = intent.getStringExtra("com.symbol.datawedge.data_string");
            if (data == null || web == null) return;
            web.evaluateJavascript("window.onScan&&window.onScan(" + JSONObject.quote(data) + ")", null);
        }
    };

    /* Creates a DataWedge profile for this app: scanner on, Code 128 + QR,
       results sent to the app as a broadcast intent, keystroke output off. */
    private void setupDataWedge() {
        try {
            Intent create = new Intent("com.symbol.datawedge.api.ACTION");
            create.putExtra("com.symbol.datawedge.api.CREATE_PROFILE", "CardCheck");
            sendBroadcast(create);

            Bundle cfg = new Bundle();
            cfg.putString("PROFILE_NAME", "CardCheck");
            cfg.putString("PROFILE_ENABLED", "true");
            cfg.putString("CONFIG_MODE", "UPDATE");
            Bundle app = new Bundle();
            app.putString("PACKAGE_NAME", getPackageName());
            app.putStringArray("ACTIVITY_LIST", new String[]{"*"});
            cfg.putParcelableArray("APP_LIST", new Bundle[]{app});

            Bundle barcode = new Bundle();
            barcode.putString("PLUGIN_NAME", "BARCODE");
            barcode.putString("RESET_CONFIG", "true");
            Bundle bp = new Bundle();
            bp.putString("scanner_selection", "auto");
            bp.putString("scanner_input_enabled", "true");
            bp.putString("decoder_code128", "true");
            bp.putString("decoder_qrcode", "true");
            barcode.putBundle("PARAM_LIST", bp);

            Bundle out = new Bundle();
            out.putString("PLUGIN_NAME", "INTENT");
            out.putString("RESET_CONFIG", "true");
            Bundle ip = new Bundle();
            ip.putString("intent_output_enabled", "true");
            ip.putString("intent_action", SCAN_ACTION);
            ip.putString("intent_delivery", "2");
            out.putBundle("PARAM_LIST", ip);

            Bundle keys = new Bundle();
            keys.putString("PLUGIN_NAME", "KEYSTROKE");
            keys.putString("RESET_CONFIG", "true");
            Bundle kp = new Bundle();
            kp.putString("keystroke_output_enabled", "false");
            keys.putBundle("PARAM_LIST", kp);

            ArrayList<Bundle> plugins = new ArrayList<>();
            plugins.add(barcode);
            plugins.add(out);
            plugins.add(keys);
            cfg.putParcelableArrayList("PLUGIN_CONFIG", plugins);

            Intent set = new Intent("com.symbol.datawedge.api.ACTION");
            set.putExtra("com.symbol.datawedge.api.SET_CONFIG", cfg);
            sendBroadcast(set);
        } catch (Exception ignored) {
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        IntentFilter f = new IntentFilter(SCAN_ACTION);
        f.addCategory(Intent.CATEGORY_DEFAULT);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(scanReceiver, f, Context.RECEIVER_EXPORTED);
        else registerReceiver(scanReceiver, f);
        receiving = true;
        if (web != null) web.requestFocus();
    }

    @Override
    protected void onPause() {
        if (receiving) {
            unregisterReceiver(scanReceiver);
            receiving = false;
        }
        super.onPause();
    }
    private WebView web;
    private ValueCallback<Uri[]> pending;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_SECURE);
        getWindow().setStatusBarColor(Color.parseColor("#111111"));
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#0a0a0b"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !"appassets.androidplatform.net".equals(request.getUrl().getHost());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (pending != null) pending.onReceiveValue(null);
                pending = callback;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(Intent.createChooser(i, "Register file"), PICK);
                } catch (Exception e) {
                    pending = null;
                    return false;
                }
                return true;
            }
        });
        setContentView(web);
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        web.requestFocus();
        setupDataWedge();
        if (state != null) web.restoreState(state);
        else web.loadUrl("https://appassets.androidplatform.net/assets/index.html");
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == PICK && pending != null) {
            pending.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            pending = null;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
