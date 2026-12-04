package com.kinetix.fitness;

import android.app.Activity;
import android.app.Dialog;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.LinearLayout;
import android.widget.TextView;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Collections;

@CapacitorPlugin(name = "TutorialPlayer")
public class TutorialPlayerPlugin extends Plugin {
    @PluginMethod
    public void open(PluginCall call) {
        String videoId = call.getString("videoId", "");
        if (!videoId.matches("[A-Za-z0-9_-]{11}")) {
            call.reject("ID video YouTube tidak valid.");
            return;
        }

        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            call.reject("Aplikasi tidak tersedia untuk membuka video.");
            return;
        }

        activity.runOnUiThread(() -> showPlayer(activity, videoId, call));
    }

    private void showPlayer(Activity activity, String videoId, PluginCall call) {
        int margin = dp(activity, 24);
        int headerHeight = dp(activity, 52);
        int screenWidth = activity.getResources().getDisplayMetrics().widthPixels;
        int screenHeight = activity.getResources().getDisplayMetrics().heightPixels;
        int playerWidth = Math.min(screenWidth - margin * 2, (screenHeight - margin * 2 - headerHeight) * 16 / 9);
        int playerHeight = playerWidth * 9 / 16;

        Dialog dialog = new Dialog(activity);
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);

        LinearLayout layout = new LinearLayout(activity);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setBackgroundColor(Color.BLACK);

        TextView close = new TextView(activity);
        close.setText("Tutup video  ✕");
        close.setTextColor(Color.WHITE);
        close.setTextSize(15);
        close.setGravity(Gravity.CENTER_VERTICAL | Gravity.END);
        close.setPadding(dp(activity, 16), 0, dp(activity, 20), 0);
        layout.addView(close, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, headerHeight));

        WebView webView = new WebView(activity);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        webView.setWebChromeClient(new WebChromeClient());
        webView.setBackgroundColor(Color.BLACK);
        layout.addView(webView, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, playerHeight
        ));

        dialog.setContentView(layout);
        dialog.setCancelable(true);
        close.setOnClickListener(view -> dialog.dismiss());
        dialog.setOnDismissListener(ignored -> {
            webView.stopLoading();
            ViewGroup parent = (ViewGroup) webView.getParent();
            if (parent != null) parent.removeView(webView);
            webView.destroy();
        });
        dialog.show();

        Window window = dialog.getWindow();
        if (window != null) {
            window.setLayout(playerWidth, playerHeight + headerHeight);
            window.setBackgroundDrawable(new ColorDrawable(Color.BLACK));
            window.setDimAmount(0.55f);
        }

        String url = "https://www.youtube.com/embed/" + videoId + "?playsinline=1&rel=0";
        webView.loadUrl(url, Collections.singletonMap("Referer", "https://com.kinetix.fitness"));
        call.resolve();
    }

    private static int dp(Activity activity, int value) {
        return Math.round(value * activity.getResources().getDisplayMetrics().density);
    }
}
