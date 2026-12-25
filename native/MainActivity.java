package com.nexaplayer.app;

import android.content.Intent;
import android.os.Bundle;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MediaScannerPlugin.class);
        registerPlugin(YtDownloadPlugin.class);
        super.onCreate(savedInstanceState);
        MediaPlaybackService.markAppTaskStarted(this);

        // Prevent Android WebView long-press text selection/copy menus in the app UI.
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setLongClickable(false);
            getBridge().getWebView().setOnLongClickListener(view -> true);
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null) {
                    getBridge().triggerWindowJSEvent("nexaAndroidBack");
                } else {
                    finish();
                }
            }
        });
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (getBridge() != null) {
            getBridge().triggerWindowJSEvent("nexaMediaActionIntent");
            getBridge().triggerWindowJSEvent("nexaSharedUrlReceived");
        }
    }
}
