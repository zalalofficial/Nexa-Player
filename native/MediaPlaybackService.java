package com.nexaplayer.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;
import android.util.Base64;

public class MediaPlaybackService extends Service {
    public static final String ACTION_UPDATE = "com.nexaplayer.app.MEDIA_UPDATE";
    public static final String ACTION_STATE = "com.nexaplayer.app.MEDIA_STATE";
    public static final String ACTION_STOP = "com.nexaplayer.app.MEDIA_STOP";

    private static final String CHANNEL_ID = "nexa_media_playback";
    private static final int NOTIFICATION_ID = 7401;

    private MediaSession session;
    private String title = "Nexa Player";
    private String artist = "Your music";
    private String album = "Nexa Player";
    private Bitmap artwork;
    private boolean playing = false;
    private long position = 0;
    private long duration = 0;

    @Override
    public void onCreate() {
        super.onCreate();
        createChannel();
        session = new MediaSession(this, "NexaPlayerSession");
        session.setFlags(
            MediaSession.FLAG_HANDLES_MEDIA_BUTTONS |
            MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS
        );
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
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            String action = intent.getAction();
            if (action != null && action.startsWith("com.nexaplayer.app.MEDIA_BUTTON_")) {
                emit(action.substring("com.nexaplayer.app.MEDIA_BUTTON_".length()).toLowerCase());
            } else if (ACTION_UPDATE.equals(action)) {
                title = value(intent.getStringExtra("title"), "Nexa Player");
                artist = value(intent.getStringExtra("artist"), "Your music");
                album = value(intent.getStringExtra("album"), "Nexa Player");
                String art = intent.getStringExtra("artwork");
                if (art != null && !art.isEmpty()) {
                    try {
                        String encoded = art.contains(",") ? art.substring(art.indexOf(',') + 1) : art;
                        byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
                        Bitmap decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                        if (artwork != null && !artwork.isRecycled()) artwork.recycle();
                        artwork = decoded;
                    } catch (Exception ignored) {
                        artwork = null;
                    }
                }
                updateMetadata();
                updateNotification();
            } else if (ACTION_STATE.equals(action)) {
                playing = intent.getBooleanExtra("playing", false);
                position = intent.getLongExtra("position", position);
                duration = intent.getLongExtra("duration", duration);
                updatePlaybackState();
                updateNotification();
            } else if (ACTION_STOP.equals(action)) {
                stopForeground(true);
                if (session != null) session.setActive(false);
                stopSelf();
                return START_NOT_STICKY;
            }
        }

        startForeground(NOTIFICATION_ID, buildNotification());
        return START_NOT_STICKY;
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID, "Music playback", NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Nexa Player playback controls");
            channel.setShowBadge(false);
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) manager.createNotificationChannel(channel);
        }
    }

    private Notification buildNotification() {
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);

        builder.setSmallIcon(R.drawable.ic_stat_nexa)
            .setLargeIcon(artwork != null ? artwork : loadAppIcon())
            .setContentTitle(title)
            .setContentText(artist)
            .setSubText(album)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(playing)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setContentIntent(launchPendingIntent());

        builder.addAction(action(android.R.drawable.ic_media_previous, "Previous", "PREVIOUS"));
        builder.addAction(action(
            playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
            playing ? "Pause" : "Play",
            playing ? "PAUSE" : "PLAY"
        ));
        builder.addAction(action(android.R.drawable.ic_media_next, "Next", "NEXT"));

        builder.setStyle(new Notification.MediaStyle()
            .setMediaSession(session.getSessionToken())
            .setShowActionsInCompactView(0, 1, 2));
        return builder.build();
    }

    private Bitmap loadAppIcon() {
        try {
            Drawable drawable;
            if (Build.VERSION.SDK_INT >= 21) {
                drawable = getDrawable(R.mipmap.ic_launcher);
            } else {
                drawable = getResources().getDrawable(R.mipmap.ic_launcher);
            }
            if (drawable == null) return null;
            int width = Math.max(1, drawable.getIntrinsicWidth());
            int height = Math.max(1, drawable.getIntrinsicHeight());
            Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);
            drawable.setBounds(0, 0, canvas.getWidth(), canvas.getHeight());
            drawable.draw(canvas);
            return bitmap;
        } catch (Exception ignored) {
            return null;
        }
    }

    private Notification.Action action(int icon, String label, String action) {
        Intent intent = new Intent(this, MediaPlaybackService.class)
            .setAction("com.nexaplayer.app.MEDIA_BUTTON_" + action);
        PendingIntent pending = PendingIntent.getService(
            this, action.hashCode(), intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        return new Notification.Action.Builder(icon, label, pending).build();
    }

    private PendingIntent launchPendingIntent() {
        Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (launch == null) return null;
        return PendingIntent.getActivity(
            this, 0, launch,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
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
        long actions = PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE |
            PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_SKIP_TO_NEXT |
            PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_SEEK_TO |
            PlaybackState.ACTION_FAST_FORWARD | PlaybackState.ACTION_REWIND;
        PlaybackState state = new PlaybackState.Builder()
            .setActions(actions)
            .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, position, 1f)
            .build();
        session.setPlaybackState(state);
    }

    private void updateNotification() {
        updateMetadata();
        updatePlaybackState();
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.notify(NOTIFICATION_ID, buildNotification());
    }

    private void emit(String action) {
        MediaScannerPlugin.emitMediaAction(action, -1);
    }

    private void emitSeek(long pos) {
        MediaScannerPlugin.emitMediaAction("seek", pos);
    }

    private String value(String text, String fallback) {
        return text == null || text.trim().isEmpty() ? fallback : text;
    }

    @Override
    public void onDestroy() {
        if (session != null) {
            session.setActive(false);
            session.release();
            session = null;
        }
        if (artwork != null && !artwork.isRecycled()) artwork.recycle();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
