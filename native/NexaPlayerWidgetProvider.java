package com.nexaplayer.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

public class NexaPlayerWidgetProvider extends AppWidgetProvider {
    private static final String PREFS = "nexa_native_playback";
    private static final String ACTION_PLAY = "com.nexaplayer.app.WIDGET_PLAY";
    private static final String ACTION_PAUSE = "com.nexaplayer.app.WIDGET_PAUSE";
    private static final String ACTION_NEXT = "com.nexaplayer.app.WIDGET_NEXT";
    private static final String ACTION_PREVIOUS = "com.nexaplayer.app.WIDGET_PREVIOUS";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) updateOne(context, manager, id);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (MediaPlaybackService.ACTION_WIDGET_REFRESH.equals(action)) {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            String[] names = { "NexaPlayerWidgetProvider", "NexaVinylWidget", "NexaAuroraWidget", "NexaNeonWidget" };
            for (String name : names) {
                int[] ids = manager.getAppWidgetIds(new ComponentName(
                    context.getPackageName(), "com.nexaplayer.app." + name));
                onUpdate(context, manager, ids);
            }
            return;
        }
        String command = null;
        if (ACTION_PLAY.equals(action)) command = "play";
        else if (ACTION_PAUSE.equals(action)) command = "pause";
        else if (ACTION_NEXT.equals(action)) command = "next";
        else if (ACTION_PREVIOUS.equals(action)) command = "previous";
        if (command != null) {
            Intent service = new Intent(context, MediaPlaybackService.class);
            service.setAction("com.nexaplayer.app.MEDIA_BUTTON_" + command.toUpperCase());
            if (android.os.Build.VERSION.SDK_INT >= 26) context.startForegroundService(service);
            else context.startService(service);
        }
    }

    /** Extra widget styles return their own layout; 0 picks one by size. */
    protected int fixedLayout() { return 0; }

    private void updateOne(Context context, AppWidgetManager manager, int id) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String title = prefs.getString(MediaPlaybackService.KEY_TITLE, "Nexa Player");
        String artist = prefs.getString(MediaPlaybackService.KEY_ARTIST, "গান নির্বাচন করুন");
        boolean playing = prefs.getBoolean(MediaPlaybackService.KEY_PLAYING, false);

        android.os.Bundle options = manager.getAppWidgetOptions(id);
        int width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 180);
        int height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 80);
        int layout;
        if (width < 220 || height < 90) {
            layout = R.layout.nexa_player_widget_small;
        } else if (width >= 300 && height >= 145) {
            layout = R.layout.nexa_player_widget_large;
        } else {
            layout = R.layout.nexa_player_widget_medium;
        }
        if (fixedLayout() != 0) layout = fixedLayout();
        RemoteViews views = new RemoteViews(context.getPackageName(), layout);
        views.setTextViewText(R.id.widget_title, title);
        views.setTextViewText(R.id.widget_artist, artist);
        views.setTextViewText(R.id.widget_play_pause, playing ? "Ⅱ" : "▶");
        views.setOnClickPendingIntent(R.id.widget_previous, pending(context, ACTION_PREVIOUS, 7402));
        views.setOnClickPendingIntent(R.id.widget_play_pause, pending(context,
            playing ? ACTION_PAUSE : ACTION_PLAY, 7403));
        views.setOnClickPendingIntent(R.id.widget_next, pending(context, ACTION_NEXT, 7404));

        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (launch != null) {
            PendingIntent open = PendingIntent.getActivity(context, 7405, launch,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            views.setOnClickPendingIntent(R.id.widget_root, open);
        }
        manager.updateAppWidget(id, views);
    }

    private PendingIntent pending(Context context, String action, int requestCode) {
        Intent intent = new Intent(context, NexaPlayerWidgetProvider.class);
        intent.setAction(action);
        return PendingIntent.getBroadcast(context, requestCode, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
