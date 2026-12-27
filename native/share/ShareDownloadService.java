package com.nexaplayer.app;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.webkit.MimeTypeMap;
import androidx.core.app.NotificationCompat;
import com.yausername.ffmpeg.FFmpeg;
import com.yausername.youtubedl_android.YoutubeDL;
import com.yausername.youtubedl_android.YoutubeDLRequest;
import java.io.*;
import java.util.concurrent.*;

/** Downloads links chosen in the share popup, with progress in the notification. */
public class ShareDownloadService extends Service {
    private static final String CHANNEL = "nexa_share_download";
    private final ExecutorService queue = Executors.newSingleThreadExecutor();
    // One state per job: "" running or queued, "paused", "cancelled".
    private final java.util.Map<Integer, java.util.concurrent.atomic.AtomicReference<String>> jobs = new ConcurrentHashMap<>();
    private volatile int activeId;
    private volatile Notification latest;

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) { stopSelf(); return START_NOT_STICKY; }
        if (Build.VERSION.SDK_INT >= 26) {
            getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel(CHANNEL, "Share downloads", NotificationManager.IMPORTANCE_LOW));
        }
        int id = intent.getIntExtra("id", 0);
        String action = intent.getAction();
        String url = intent.getStringExtra("url"), format = intent.getStringExtra("format");
        if ("pause".equals(action) || "cancel".equals(action)) {
            java.util.concurrent.atomic.AtomicReference<String> state = jobs.get(id);
            if (state != null) state.set("pause".equals(action) ? "paused" : "cancelled");
            YoutubeDL.getInstance().destroyProcessById("share-" + id);
            if ("pause".equals(action)) {
                show(id, paused(id, url, format));
            } else {
                removeWork(workFor(id));
                getSystemService(NotificationManager.class).cancel(id);
            }
            if (jobs.isEmpty()) stopSelf();
            return START_NOT_STICKY;
        }
        if (id == 0) id = (int) (System.currentTimeMillis() % 1000000) + 9000;
        final int job = id;
        java.util.concurrent.atomic.AtomicReference<String> state = new java.util.concurrent.atomic.AtomicReference<>("");
        jobs.put(job, state);
        Notification waiting = running(job, url, format, "কিউতে আছে", 0);
        // Android requires a foreground notification right away.
        if (activeId == 0) startForeground(job, waiting);
        else {
            startForeground(activeId, latest);
            show(job, waiting);
        }
        queue.execute(() -> run(job, url, format, state));
        return START_NOT_STICKY;
    }

    private File workFor(int id) { return new File(getCacheDir(), "share-" + id); }

    private static void removeWork(File work) {
        File[] left = work.listFiles();
        if (left != null) for (File file : left) file.delete();
        work.delete();
    }

    private void run(int id, String url, String format, java.util.concurrent.atomic.AtomicReference<String> state) {
        File work = workFor(id);
        Notification result = null;
        try {
            if (!state.get().isEmpty()) return;
            activeId = id;
            latest = running(id, url, format, "প্রস্তুত হচ্ছে…", 0);
            startForeground(id, latest);
            YoutubeDL.getInstance().init(getApplicationContext());
            FFmpeg.getInstance().init(getApplicationContext());
            try {
                execute(id, url, format, work, state);
            } catch (Throwable first) {
                if (!state.get().isEmpty()) return;
                // Sites change often: update yt-dlp once and try again.
                YoutubeDL.getInstance().updateYoutubeDL(getApplicationContext(), YoutubeDL.UpdateChannel.STABLE.INSTANCE);
                execute(id, url, format, work, state);
            }
            if (!state.get().isEmpty()) return;
            File[] files = work.listFiles((dir, name) -> !name.endsWith(".part"));
            if (files == null || files.length == 0) throw new Exception("ফাইল পাওয়া যায়নি");
            for (File file : files) save(file, format);
            result = finished("ডাউনলোড সম্পন্ন: " + files[0].getName());
        } catch (Throwable error) {
            if (state.get().isEmpty()) result = finished("ডাউনলোড ব্যর্থ হয়েছে। লিংকটি পাবলিক কিনা দেখুন");
        } finally {
            boolean isPaused = "paused".equals(state.get());
            // A paused job keeps its partial file so Continue can carry on.
            if (!isPaused) removeWork(work);
            // If Continue was pressed already, a newer run owns this id.
            boolean current = jobs.remove(id, state);
            if (activeId == id) {
                activeId = 0;
                stopForeground(isPaused ? STOP_FOREGROUND_DETACH : STOP_FOREGROUND_REMOVE);
            }
            if (result != null) show(id, result);
            else if (current && isPaused) show(id, paused(id, url, format));
            if (jobs.isEmpty()) stopSelf();
        }
    }

    private void execute(int id, String url, String format, File work,
            java.util.concurrent.atomic.AtomicReference<String> state) throws Exception {
        work.mkdirs();
        YoutubeDLRequest request = new YoutubeDLRequest(url);
        request.addOption("--no-playlist");
        request.addOption("--no-mtime");
        request.addOption("--newline");
        request.addOption("--continue");
        request.addOption("-o", work.getAbsolutePath() + "/%(title).80B.%(ext)s");
        if ("mp3".equals(format)) {
            request.addOption("-f", "ba/b");
            request.addOption("-x");
            request.addOption("--audio-format", "mp3");
        } else if ("m4a".equals(format)) {
            request.addOption("-f", "ba[ext=m4a]/ba/b");
        } else {
            String limit = "best".equals(format) ? "" : "[height<=" + format + "]";
            request.addOption("-f", "bv*" + limit + "+ba/b" + limit + "/b");
            request.addOption("-S", "res,vcodec:h264,acodec:m4a");
            request.addOption("--merge-output-format", "mp4");
        }
        final int[] shown = {-1};
        YoutubeDL.getInstance().execute(request, "share-" + id, (progress, eta, line) -> {
            if (!state.get().isEmpty()) {
                YoutubeDL.getInstance().destroyProcessById("share-" + id);
                return kotlin.Unit.INSTANCE;
            }
            float value = progress;
            java.util.regex.Matcher match = java.util.regex.Pattern.compile("(\\d+(?:\\.\\d+)?)%").matcher(String.valueOf(line));
            if (match.find()) value = Float.parseFloat(match.group(1));
            int percent = Math.max(0, Math.min(100, Math.round(value)));
            // Update only when the number changes; Android drops rapid updates.
            if (percent != shown[0]) {
                shown[0] = percent;
                latest = running(id, url, format, "ডাউনলোড হচ্ছে… " + percent + "%", percent);
                show(id, latest);
            }
            return kotlin.Unit.INSTANCE;
        });
    }

    private void save(File file, String format) throws Exception {
        String name = file.getName();
        String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substring(name.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT));
        if (mime == null) mime = "mp3".equals(format) || "m4a".equals(format) ? "audio/mp4" : "video/mp4";
        OutputStream target;
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Nexa Player");
            Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new Exception("save failed");
            target = getContentResolver().openOutputStream(uri);
        } else {
            target = new FileOutputStream(new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), name));
        }
        try (InputStream in = new FileInputStream(file); OutputStream out = target) {
            byte[] buffer = new byte[65536];
            int read;
            while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
        }
    }

    private NotificationCompat.Builder base(String text, int icon) {
        return new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(icon).setContentTitle("Nexa Player").setContentText(text).setOnlyAlertOnce(true);
    }

    private PendingIntent button(String action, int id, String url, String format) {
        Intent intent = new Intent(this, ShareDownloadService.class)
            .setAction(action).putExtra("id", id).putExtra("url", url).putExtra("format", format);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        int code = (action + id).hashCode();
        return "resume".equals(action) && Build.VERSION.SDK_INT >= 26
            ? PendingIntent.getForegroundService(this, code, intent, flags)
            : PendingIntent.getService(this, code, intent, flags);
    }

    private Notification running(int id, String url, String format, String text, int percent) {
        return base(text, android.R.drawable.stat_sys_download)
            .setOngoing(true)
            .setProgress(100, percent, percent == 0)
            .addAction(android.R.drawable.ic_media_pause, "Pause", button("pause", id, url, format))
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Cancel", button("cancel", id, url, format))
            .build();
    }

    private Notification paused(int id, String url, String format) {
        return base("ডাউনলোড থামানো আছে", android.R.drawable.ic_media_pause)
            .addAction(android.R.drawable.ic_media_play, "Continue", button("resume", id, url, format))
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Cancel", button("cancel", id, url, format))
            .build();
    }

    private Notification finished(String text) {
        return base(text, android.R.drawable.stat_sys_download_done).setAutoCancel(true).build();
    }

    private void show(int id, Notification notification) {
        getSystemService(NotificationManager.class).notify(id, notification);
    }
}
