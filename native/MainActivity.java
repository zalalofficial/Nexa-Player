package com.nexaplayer.app;

import android.content.Intent;
import android.os.Bundle;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MediaScannerPlugin.class);
        super.onCreate(savedInstanceState);
        MediaPlaybackService.markAppTaskStarted();

        // Forward the Android system Back button to the web app's navigation handler.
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

        // Notification media actions are consumed by the native plugin.
        // The JS listener then restores the saved track and executes the command.
        if (getBridge() != null) {
            getBridge().triggerWindowJSEvent("nexaMediaActionIntent");
        }
    }
}
