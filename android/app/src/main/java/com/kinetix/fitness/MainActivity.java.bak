package com.kinetix.fitness;

import android.content.pm.ApplicationInfo;
import android.os.Bundle;
import android.os.Build;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(KinetixTimerPlugin.class);
        registerPlugin(KinetixDisk.class);
        registerPlugin(TutorialPlayerPlugin.class);
        registerPlugin(StreakReminderPlugin.class);
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT>=33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::navigateBack);
        }
        if(Build.VERSION.SDK_INT>=35) {
            View content=findViewById(android.R.id.content);
            content.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return WindowInsets.CONSUMED;
            });
            content.requestApplyInsets();
        }
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE)!=0);
    }
    @Override public void onBackPressed() {
        navigateBack();
    }
    private void navigateBack() {
        if (getBridge()==null) {moveTaskToBack(true);return;}
        getBridge().getWebView().evaluateJavascript("typeof androidBack==='function' && androidBack()", result -> {
            if (!"true".equals(result)) moveTaskToBack(true);
        });
    }
}
