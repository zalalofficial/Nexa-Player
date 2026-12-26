package com.nexaplayer.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.MediaMetadata;
import android.media.MediaPlayer;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.util.Base64;
import android.util.Log;
import org.json.JSONArray;
import org.json.JSONObject;

public class MediaPlaybackService extends Service {
    public static final String ACTION_UPDATE = "com.nexaplayer.app.MEDIA_UPDATE";
    public static final String ACTION_STATE = "com.nexaplayer.app.MEDIA_STATE";
    public static final String ACTION_STOP = "com.nexaplayer.app.MEDIA_STOP";
    public static final String ACTION_SOURCE = "com.nexaplayer.app.MEDIA_SOURCE";
    public static final String ACTION_QUEUE = "com.nexaplayer.app.MEDIA_QUEUE";
    private static final String CHANNEL_ID = "nexa_media_playback";
    private static final int NOTIFICATION_ID = 7401;
    private static final String PREFS = "nexa_native_playback";
    private static final String KEY_URI = "source_uri";
    private static final String KEY_QUEUE = "playback_queue";
    private static final String KEY_QUEUE_INDEX = "playback_queue_index";
    public static final String ACTION_WIDGET_REFRESH = "com.nexaplayer.app.WIDGET_REFRESH";
    public static final String KEY_TITLE = "source_title";
    public static final String KEY_ARTIST = "source_artist";
    public static final String KEY_PLAYING = "source_playing";
    private JSONArray playbackQueue = new JSONArray();
    private int queueIndex = -1;
    private MediaSession session;
    private MediaPlayer nativePlayer;
    private String sourceUri = "";
    private String title = "Nexa Player";
    private String artist = "Your music";
    private String album = "Nexa Player";
    private Bitmap artwork;
    private boolean playing = false;
    private boolean nativePrepared = false;
    private boolean pendingNativePlay = false;
    private long position = 0;
    private long duration = 0;
    private static volatile boolean appTaskRemoved = false;
    private static volatile MediaPlaybackService activeInstance;

    /** A small copy of the current cover for the home-screen widgets. */
    public static Bitmap widgetArtwork() {
        MediaPlaybackService service = activeInstance;
        if (service == null || service.artwork == null || service.artwork.isRecycled()) return null;
        return Bitmap.createScaledBitmap(service.artwork, 320, 320, true);
    }

    public static boolean isAppTaskRemoved() { return appTaskRemoved; }
    public static void markAppTaskStarted(Context context) {
        appTaskRemoved = false;
        context.getSharedPreferences(PREFS, MODE_PRIVATE).edit()
            .putBoolean("app_task_removed", false).apply();
    }

    public static JSONObject getPlaybackSnapshot() {
        JSONObject snapshot = new JSONObject();
        MediaPlaybackService service = activeInstance;
        if (service == null) return snapshot;
        try {
            boolean actualPlaying = service.nativePlayer != null && service.nativePlayer.isPlaying();
            long actualPosition = service.position;
            if (service.nativePlayer != null) {
                try { actualPosition = service.nativePlayer.getCurrentPosition(); } catch (Exception ignored) {}
            }
            snapshot.put("uri", service.sourceUri);
            snapshot.put("title", service.title);
            snapshot.put("artist", service.artist);
            snapshot.put("album", service.album);
            snapshot.put("position", actualPosition);
            snapshot.put("duration", service.duration);
            snapshot.put("playing", actualPlaying);
            snapshot.put("taskRemoved", appTaskRemoved);
        } catch (Exception ignored) {}
        return snapshot;
    }

    @Override public void onCreate() {
        super.onCreate();
        activeInstance = this;
        createChannel();
        session = new MediaSession(this, "NexaPlayerSession");
        session.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS | MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { emit("play"); }
            @Override public void onPause() { emit("pause"); }
            @Override public void onSkipToNext() { emit("next"); }
            @Override public void onSkipToPrevious() { emit("previous"); }
            @Override public void onSeekTo(long pos) { emitSeek(pos); }
            @Override public void onFastForward() { emit("forward"); }
            @Override public void onRewind() { emit("rewind"); }
        });
        session.setActive(true);
        SharedPreferences saved = getSharedPreferences(PREFS, MODE_PRIVATE);
        appTaskRemoved = saved.getBoolean("app_task_removed", false);
        sourceUri = saved.getString(KEY_URI, "");
        title = saved.getString(KEY_TITLE, "Nexa Player");
        artist = saved.getString(KEY_ARTIST, "Your music");
        queueIndex = saved.getInt(KEY_QUEUE_INDEX, -1);
        try { playbackQueue = new JSONArray(saved.getString(KEY_QUEUE, "[]")); }
        catch (Exception ignored) { playbackQueue = new JSONArray(); }
        if (!sourceUri.isEmpty()) prepareNativePlayer(sourceUri);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            String action = intent.getAction();
            if (action != null && action.startsWith("com.nexaplayer.app.MEDIA_BUTTON_")) {
                emit(action.substring("com.nexaplayer.app.MEDIA_BUTTON_".length()).toLowerCase());
            } else if (ACTION_SOURCE.equals(action)) {
                sourceUri = value(intent.getStringExtra("uri"), "");
                title = value(intent.getStringExtra("title"), "Nexa Player");
                artist = value(intent.getStringExtra("artist"), "Your music");
                album = value(intent.getStringExtra("album"), "Nexa Player");
                getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                    .putString(KEY_URI, sourceUri)
                    .putString(KEY_TITLE, title)
                    .putString(KEY_ARTIST, artist)
                    .putBoolean(KEY_PLAYING, false).apply();
                artwork = null;
                prepareNativePlayer(sourceUri);
                updateMetadata();
            } else if (ACTION_QUEUE.equals(action)) {
                String rawQueue = intent.getStringExtra("queue");
                try {
                    playbackQueue = new JSONArray(rawQueue == null ? "[]" : rawQueue);
                    queueIndex = intent.getIntExtra("index", -1);
                    getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                        .putString(KEY_QUEUE, playbackQueue.toString())
                        .putInt(KEY_QUEUE_INDEX, queueIndex).apply();
                } catch (Exception error) {
                    Log.w("NexaPlayback", "Could not save playback queue", error);
                }
            } else if (ACTION_UPDATE.equals(action)) {
                title = value(intent.getStringExtra("title"), "Nexa Player");
                artist = value(intent.getStringExtra("artist"), "Your music");
                album = value(intent.getStringExtra("album"), "Nexa Player");
                String art = intent.getStringExtra("artwork");
                if (art != null && !art.isEmpty()) {
                    try {
                        String encoded = art.contains(",") ? art.substring(art.indexOf(',') + 1) : art;
                        byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
                        artwork = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                    } catch (Exception ignored) { artwork = null; }
                }
                getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                    .putString(KEY_TITLE, title)
                    .putString(KEY_ARTIST, artist).apply();
                updateMetadata();
                updateNotification();
            } else if (ACTION_STATE.equals(action)) {
                if (!appTaskRemoved) {
                    try { if (nativePlayer != null && nativePlayer.isPlaying()) nativePlayer.pause(); } catch (Exception ignored) {}
                    playing = intent.getBooleanExtra("playing", false);
                    position = intent.getLongExtra("position", position);
                    duration = intent.getLongExtra("duration", duration);
                }
                updatePlaybackState();
                updateNotification();
            } else if (ACTION_STOP.equals(action)) {
                stopForeground(true);
                if (session != null) session.setActive(false);
                releaseNativePlayer();
                stopSelf();
                return START_NOT_STICKY;
            }
        }
        startForeground(NOTIFICATION_ID, buildNotification());
        Intent widgetRefresh = new Intent(this, NexaPlayerWidgetProvider.class);
        widgetRefresh.setAction(ACTION_WIDGET_REFRESH);
        sendBroadcast(widgetRefresh);
        return START_STICKY;
    }

    private void prepareNativePlayer(String uri) {
        releaseNativePlayer();
        if (uri == null || uri.isEmpty()) return;
        try {
            nativePlayer = new MediaPlayer();
            nativePlayer.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build());
            nativePlayer.setWakeMode(getApplicationContext(), android.os.PowerManager.PARTIAL_WAKE_LOCK);
            nativePlayer.setOnPreparedListener(player -> {
                nativePrepared = true;
                duration = player.getDuration();
                if (pendingNativePlay) {
                    pendingNativePlay = false;
                    startNativePlayback();
                }
            });
            nativePlayer.setOnCompletionListener(player -> {
                playing = false;
                position = 0;
                updatePlaybackState();
                updateNotification();
            });
            nativePlayer.setOnErrorListener((player, what, extra) -> {
                Log.e("NexaPlayback", "Native MediaPlayer error: " + what + "/" + extra);
                nativePrepared = false;
                playing = false;
                updateNotification();
                return true;
            });
            nativePlayer.setDataSource(this, Uri.parse(uri));
            nativePlayer.prepareAsync();
        } catch (Exception error) {
            Log.e("NexaPlayback", "Could not prepare native track", error);
            releaseNativePlayer();
        }
    }

    private void releaseNativePlayer() {
        nativePrepared = false;
        pendingNativePlay = false;
        if (nativePlayer != null) {
            try { nativePlayer.reset(); } catch (Exception ignored) {}
            try { nativePlayer.release(); } catch (Exception ignored) {}
            nativePlayer = null;
        }
    }

    private void changeNativeQueueTrack(int direction) {
        int count = playbackQueue == null ? 0 : playbackQueue.length();
        if (count == 0) return;
        int next = queueIndex < 0 ? 0 : (queueIndex + direction + count) % count;
        JSONObject track = playbackQueue.optJSONObject(next);
        if (track == null) return;
        String nextUri = track.optString("uri", "");
        if (nextUri.isEmpty()) return;
        queueIndex = next;
        sourceUri = nextUri;
        title = value(track.optString("title", ""), "Nexa Player");
        artist = value(track.optString("artist", ""), "Your music");
        album = value(track.optString("album", ""), "Nexa Player");
        position = 0;
        duration = 0;
        getSharedPreferences(PREFS, MODE_PRIVATE).edit()
            .putString(KEY_URI, sourceUri)
            .putInt(KEY_QUEUE_INDEX, queueIndex).apply();
        updateMetadata();
        prepareNativePlayer(sourceUri);
        pendingNativePlay = true;
        updateNotification();
    }

    private void startNativePlayback() {
        if (!nativePrepared || nativePlayer == null) {
            pendingNativePlay = true;
            if (nativePlayer == null && !sourceUri.isEmpty()) prepareNativePlayer(sourceUri);
            return;
        }
        try {
            // Carry on from where the web player stopped.
            if (position > 0 && nativePlayer.getCurrentPosition() == 0) nativePlayer.seekTo((int) position);
            nativePlayer.start();
            playing = true;
            position = nativePlayer.getCurrentPosition();
            duration = nativePlayer.getDuration();
            updatePlaybackState();
            updateNotification();
        } catch (Exception error) {
            Log.e("NexaPlayback", "Native playback could not start", error);
        }
    }

    private void pauseNativePlayback() {
        pendingNativePlay = false;
        try {
            if (nativePlayer != null && nativePlayer.isPlaying()) {
                nativePlayer.pause();
                position = nativePlayer.getCurrentPosition();
            }
        } catch (Exception ignored) {}
        playing = false;
        updatePlaybackState();
        updateNotification();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Music playback", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Nexa Player playback controls");
            channel.setShowBadge(false);
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) manager.createNotificationChannel(channel);
        }
    }

    private Notification buildNotification() {
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(this, CHANNEL_ID) : new Notification.Builder(this);
        builder.setSmallIcon(R.drawable.ic_stat_nexa)
            .setCategory(Notification.CATEGORY_TRANSPORT)
            .setContentTitle(title).setContentText(artist).setSubText(album)
            .setVisibility(Notification.VISIBILITY_PUBLIC).setOngoing(playing)
            .setOnlyAlertOnce(true).setShowWhen(false).setContentIntent(launchPendingIntent());
        if (artwork != null) builder.setLargeIcon(artwork);
        builder.addAction(action(android.R.drawable.ic_media_previous, "Previous", "PREVIOUS"));
        builder.addAction(action(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, playing ? "Pause" : "Play", playing ? "PAUSE" : "PLAY"));
        builder.addAction(action(android.R.drawable.ic_media_next, "Next", "NEXT"));
        builder.setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2));
        return builder.build();
    }

    private Notification.Action action(int icon, String label, String action) {
        return new Notification.Action.Builder(icon, label, playerActionPendingIntent(action.toLowerCase())).build();
    }

    private PendingIntent playerActionPendingIntent(String action) {
        Intent command = new Intent(this, MediaPlaybackService.class);
        command.setAction("com.nexaplayer.app.MEDIA_BUTTON_" + action.toUpperCase());
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        int code = ("nexa_" + action).hashCode();
        // A plain service start is refused when the app is in the background.
        return Build.VERSION.SDK_INT >= 26
            ? PendingIntent.getForegroundService(this, code, command, flags)
            : PendingIntent.getService(this, code, command, flags);
    }

    private PendingIntent launchPendingIntent() {
        Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (launch == null) return null;
        return PendingIntent.getActivity(this, 0, launch,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private void updateMetadata() {
        if (session == null) return;
        MediaMetadata.Builder metadata = new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_TITLE, title)
            .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
            .putString(MediaMetadata.METADATA_KEY_ALBUM, album);
        if (duration > 0) metadata.putLong(MediaMetadata.METADATA_KEY_DURATION, duration);
        if (artwork != null) metadata.putBitmap(MediaMetadata.METADATA_KEY_ART, artwork);
        session.setMetadata(metadata.build());
    }

    private void updatePlaybackState() {
        if (session == null) return;
        long actions = PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE |
            PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_SEEK_TO |
            PlaybackState.ACTION_FAST_FORWARD | PlaybackState.ACTION_REWIND;
        PlaybackState state = new PlaybackState.Builder().setActions(actions)
            .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, position, 1f).build();
        session.setPlaybackState(state);
    }

    private void updateNotification() {
        updateMetadata();
        updatePlaybackState();
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.notify(NOTIFICATION_ID, buildNotification());
        getSharedPreferences(PREFS, MODE_PRIVATE).edit()
            .putString(KEY_TITLE, title)
            .putString(KEY_ARTIST, artist)
            .putBoolean(KEY_PLAYING, playing).apply();
        Intent refresh = new Intent(this, NexaPlayerWidgetProvider.class);
        refresh.setAction(ACTION_WIDGET_REFRESH);
        sendBroadcast(refresh);
    }

    private void emit(String action) {
        // Control the web player when it is alive; otherwise play natively.
        boolean handled = !appTaskRemoved && MediaScannerPlugin.emitMediaAction(action, -1);
        if (!handled) {
            if ("play".equals(action)) startNativePlayback();
            else if ("pause".equals(action)) pauseNativePlayback();
            else if ("next".equals(action)) changeNativeQueueTrack(1);
            else if ("previous".equals(action)) changeNativeQueueTrack(-1);
            else if ("seek".equals(action) && nativePrepared && nativePlayer != null) {
                try { nativePlayer.seekTo((int) position); } catch (Exception ignored) {}
            } else if ("forward".equals(action) && nativePrepared && nativePlayer != null) {
                try { nativePlayer.seekTo(Math.min(nativePlayer.getDuration(), nativePlayer.getCurrentPosition() + 10000)); } catch (Exception ignored) {}
            } else if ("rewind".equals(action) && nativePrepared && nativePlayer != null) {
                try { nativePlayer.seekTo(Math.max(0, nativePlayer.getCurrentPosition() - 10000)); } catch (Exception ignored) {}
            } else if ("stop".equals(action)) pauseNativePlayback();
        }
    }

    private void emitSeek(long pos) {
        if (appTaskRemoved && nativePrepared && nativePlayer != null) {
            try { nativePlayer.seekTo((int) pos); } catch (Exception ignored) {}
            return;
        }
        if (!MediaScannerPlugin.emitMediaAction("seek", pos)) launchPlayerForAction("play");
    }

    private void launchPlayerForAction(String action) {
        try {
            Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
            if (launch == null) return;
            launch.setAction("com.nexaplayer.app.NOTIFICATION_MEDIA_ACTION");
            launch.putExtra("nexaMediaAction", action);
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            startActivity(launch);
        } catch (Exception error) {
            Log.w("NexaPlayback", "Could not route media action", error);
        }
    }

    private String value(String text, String fallback) {
        return text == null || text.trim().isEmpty() ? fallback : text;
    }

    @Override public void onTaskRemoved(Intent rootIntent) {
        appTaskRemoved = true;
        getSharedPreferences(PREFS, MODE_PRIVATE).edit()
            .putBoolean("app_task_removed", true).apply();
        playing = false;
        updatePlaybackState();
        updateNotification();
        super.onTaskRemoved(rootIntent);
    }

    @Override public void onDestroy() {
        if (activeInstance == this) activeInstance = null;
        releaseNativePlayer();
        if (session != null) { session.setActive(false); session.release(); session = null; }
        if (artwork != null && !artwork.isRecycled()) artwork.recycle();
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
