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
    private final java.util.Set<Integer> cancelled = ConcurrentHashMap.newKeySet();
    private final java.util.Set<Integer> pending = ConcurrentHashMap.newKeySet();
    private int nextId = 9000;

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) { stopSelf(); return START_NOT_STICKY; }
        if (intent.hasExtra("cancel")) {
            int id = intent.getIntExtra("cancel", 0);
            cancelled.add(id);
            YoutubeDL.getInstance().destroyProcessById("share-" + id);
            return START_NOT_STICKY;
        }
        if (Build.VERSION.SDK_INT >= 26) {
            getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel(CHANNEL, "Share downloads", NotificationManager.IMPORTANCE_LOW));
        }
        int id = ++nextId;
        pending.add(id);
        startForeground(8999, build("ডাউনলোড চলছে", 0, false, 0));
        show(id, build("কিউতে আছে", 0, true, id));
        String url = intent.getStringExtra("url"), format = intent.getStringExtra("format");
        queue.execute(() -> run(id, url, format));
        return START_NOT_STICKY;
    }

    private void run(int id, String url, String format) {
        File work = new File(getCacheDir(), "share-" + id + "-" + System.currentTimeMillis());
        try {
            if (cancelled.contains(id)) return;
            show(id, build("প্রস্তুত হচ্ছে…", 0, true, id));
            YoutubeDL.getInstance().init(getApplicationContext());
            FFmpeg.getInstance().init(getApplicationContext());
            try {
                execute(id, url, format, work);
            } catch (Throwable first) {
                if (cancelled.contains(id)) return;
                // Sites change often: update yt-dlp once and try again.
                YoutubeDL.getInstance().updateYoutubeDL(getApplicationContext(), YoutubeDL.UpdateChannel.STABLE.INSTANCE);
                execute(id, url, format, work);
            }
            if (cancelled.contains(id)) return;
            File[] files = work.listFiles((dir, name) -> !name.endsWith(".part"));
            if (files == null || files.length == 0) throw new Exception("ফাইল পাওয়া যায়নি");
            for (File file : files) save(file, format);
            show(id, build("ডাউনলোড সম্পন্ন: " + files[0].getName(), 100, false, 0));
        } catch (Throwable error) {
            if (!cancelled.contains(id)) show(id, build("ডাউনলোড ব্যর্থ হয়েছে। লিংকটি পাবলিক কিনা দেখুন", 0, false, 0));
        } finally {
            File[] left = work.listFiles();
            if (left != null) for (File file : left) file.delete();
            work.delete();
            if (cancelled.contains(id)) getSystemService(NotificationManager.class).cancel(id);
            pending.remove(id);
            if (pending.isEmpty()) { stopForeground(true); stopSelf(); }
        }
    }

    private void execute(int id, String url, String format, File work) throws Exception {
        work.mkdirs();
        YoutubeDLRequest request = new YoutubeDLRequest(url);
        request.addOption("--no-playlist");
        request.addOption("--no-mtime");
        request.addOption("--newline");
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
        YoutubeDL.getInstance().execute(request, "share-" + id, (progress, eta, line) -> {
            int percent = Math.max(0, Math.min(100, Math.round(progress)));
            if (!cancelled.contains(id)) show(id, build("ডাউনলোড হচ্ছে… " + percent + "%", percent, true, id));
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

    private Notification build(String text, int percent, boolean running, int cancelId) {
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(running ? android.R.drawable.stat_sys_download : android.R.drawable.stat_sys_download_done)
            .setContentTitle("Nexa Player").setContentText(text).setOnlyAlertOnce(true).setOngoing(running);
        if (running) builder.setProgress(100, percent, percent == 0);
        if (cancelId > 0) builder.addAction(0, "বাতিল", PendingIntent.getService(this, cancelId,
            new Intent(this, ShareDownloadService.class).putExtra("cancel", cancelId),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return builder.build();
    }

    private void show(int id, Notification notification) {
        getSystemService(NotificationManager.class).notify(id, notification);
    }
}
