package com.nexaplayer.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Receives Android Picture-in-Picture remote actions and forwards them to the WebView plugin. */
public class VideoPipActionReceiver extends BroadcastReceiver {
    public static final String ACTION_PLAY_PAUSE = "com.nexaplayer.app.PIP_VIDEO_PLAY_PAUSE";
    public static final String ACTION_REWIND = "com.nexaplayer.app.PIP_VIDEO_REWIND";
    public static final String ACTION_FORWARD = "com.nexaplayer.app.PIP_VIDEO_FORWARD";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String event;
        switch (intent.getAction()) {
            case ACTION_PLAY_PAUSE:
                event = "video_pip_play_pause";
                break;
            case ACTION_REWIND:
                event = "video_pip_rewind";
                break;
            case ACTION_FORWARD:
                event = "video_pip_forward";
                break;
            default:
                return;
        }
        MediaScannerPlugin.emitMediaAction(event, -1);
    }
}
