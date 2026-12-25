package com.planetreborn.game;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.pm.PackageInfo;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.RoundedCorner;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Locale;

/**
 * Casca do jogo: uma tela cheia deitada com o jogo guardado nos assets.
 * O endereço interno é https (domínio que o Google reserva para isso), então o salvamento funciona e fica no aparelho.
 * Sem lambdas: o conversor usado em build.mjs aceita só Java 8 básico.
 */
public class GameActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String HOME = "https://" + HOST + "/index.html";
    /** O jogo usa :has() e color-mix(), que chegaram ao WebView nesta versão. */
    static final int MIN_WEBVIEW = 111;
    private WebView web;
    private String insets = "";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = w.getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(p);
        }
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        open();
        hideBars();
    }

    private void open() {
        try {
            web = new WebView(this);
        } catch (RuntimeException e) { // aparelho sem WebView instalado ou no meio de uma atualização dele
            TextView t = new TextView(this);
            t.setText("O Planet Reborn precisa do Android System WebView. Instale ou atualize pela Play Store e abra o jogo de novo.");
            t.setGravity(Gravity.CENTER);
            t.setPadding(60, 60, 60, 60);
            setContentView(t);
            return;
        }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(Math.min(s.getTextZoom(), 112)); // letra grande do sistema vale, até onde a tela deitada comporta
        s.setUserAgentString(s.getUserAgentString() + " PlanetRebornApp");
        web.setBackgroundColor(0xFF05090D);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setWebViewClient(new Client());
        web.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                measure(in);
                return v.onApplyWindowInsets(in);
            }
        });
        setContentView(web, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.requestFocus();
        warnOld();
        web.loadUrl(HOME);
    }

    private void warnOld() {
        if (Build.VERSION.SDK_INT < 26) return;
        PackageInfo p = WebView.getCurrentWebViewPackage();
        if (p == null || p.versionName == null) return;
        int major;
        try { major = Integer.parseInt(p.versionName.split("\\.")[0]); } catch (NumberFormatException e) { return; }
        if (major >= MIN_WEBVIEW) return;
        new AlertDialog.Builder(this).setMessage("O Android System WebView deste aparelho está na versão " + major + ". Atualize pela Play Store: o jogo precisa da " + MIN_WEBVIEW + " ou mais nova para aparecer direito.").setPositiveButton("Entendi", null).show();
    }

    /** Afasta os botões do entalhe da câmera e dos cantos arredondados. O CSS lê estes valores em --nt, --nr, --nb e --nl. */
    private void measure(WindowInsets in) {
        if (Build.VERSION.SDK_INT < 28) return;
        int l = 0, t = 0, r = 0, b = 0;
        DisplayCutout c = in.getDisplayCutout();
        if (c != null) { l = c.getSafeInsetLeft(); t = c.getSafeInsetTop(); r = c.getSafeInsetRight(); b = c.getSafeInsetBottom(); }
        if (Build.VERSION.SDK_INT >= 31) {
            int left = Math.max(corner(in, RoundedCorner.POSITION_TOP_LEFT), corner(in, RoundedCorner.POSITION_BOTTOM_LEFT));
            int right = Math.max(corner(in, RoundedCorner.POSITION_TOP_RIGHT), corner(in, RoundedCorner.POSITION_BOTTOM_RIGHT));
            l = Math.max(l, left * 3 / 10);
            r = Math.max(r, right * 3 / 10);
        }
        float d = getResources().getDisplayMetrics().density;
        insets = String.format(Locale.US, "(function(s){s.setProperty('--nl','%.1fpx');s.setProperty('--nt','%.1fpx');s.setProperty('--nr','%.1fpx');s.setProperty('--nb','%.1fpx')})(document.documentElement.style)", l / d, t / d, r / d, b / d);
        if (web != null) web.evaluateJavascript(insets, null);
    }

    private static int corner(WindowInsets in, int where) {
        RoundedCorner c = in.getRoundedCorner(where);
        return c == null ? 0 : c.getRadius();
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        Window w = getWindow();
        View decor = w.getDecorView();
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            decor.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (has) hideBars();
    }

    /** Voltar fecha o que estiver aberto no jogo; na tela inicial, sai. */
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("!!window.planetReborn && planetReborn.back()", new ValueCallback<String>() {
            @Override public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) moveTaskToBack(true);
            }
        });
    }

    @Override protected void onPause() {
        if (web != null) {
            web.evaluateJavascript("window.planetReborn && planetReborn.hide()", null);
            web.onPause();
        }
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override protected void onDestroy() {
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }

    private final class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            String path = q.getUrl().getPath();
            if (HOST.equals(q.getUrl().getHost()) && ("/index.html".equals(path) || "/".equals(path))) {
                try { return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html")); } catch (IOException e) { /* cai no 404 */ }
            }
            WebResourceResponse none = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
            none.setStatusCodeAndReasonPhrase(404, "Not Found");
            return none;
        }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
            return !HOST.equals(q.getUrl().getHost());
        }

        @Override public void onPageFinished(WebView v, String url) {
            if (!insets.isEmpty()) v.evaluateJavascript(insets, null);
        }

        /** Sem memória, o Android derruba só o desenho da página: reabrimos no lugar de fechar o jogo. O salvamento automático cobre a partida. */
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            ((ViewGroup) v.getParent()).removeView(v);
            v.destroy();
            if (v == web) { web = null; open(); }
            return true;
        }
    }
}
