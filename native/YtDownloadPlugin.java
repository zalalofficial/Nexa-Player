package com.nexaplayer.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ContentValues;
import android.content.Context;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.MimeTypeMap;

import androidx.core.app.NotificationCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.yausername.ffmpeg.FFmpeg;
import com.yausername.youtubedl_android.YoutubeDL;
import com.yausername.youtubedl_android.YoutubeDLRequest;
import com.yausername.youtubedl_android.mapper.VideoFormat;
import com.yausername.youtubedl_android.mapper.VideoInfo;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.Collections;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "YtDownload")
public class YtDownloadPlugin extends Plugin {
    private static final String CHANNEL = "nexa_yt_download";
    private final ExecutorService infoQueue = Executors.newSingleThreadExecutor();
    private final ExecutorService downloadQueue = Executors.newSingleThreadExecutor();
    private boolean ready = false;

    private synchronized void prepare() throws Exception {
        if (ready) return;
        Context app = getContext().getApplicationContext();
        YoutubeDL.getInstance().init(app);
        FFmpeg.getInstance().init(app);
        try {
            // YouTube প্রায়ই বদলায়, তাই নতুন yt-dlp নেওয়ার চেষ্টা
            YoutubeDL.getInstance().updateYoutubeDL(app, YoutubeDL.UpdateChannel.STABLE.INSTANCE);
        } catch (Exception ignored) { }
        ready = true;
    }

    private boolean isAllowed(String url) {
        if (url == null) return false;
        Uri uri = Uri.parse(url);
        String host = uri.getHost();
        if (host == null || !"https".equalsIgnoreCase(uri.getScheme())) return false;
        host = host.toLowerCase(java.util.Locale.ROOT);
        return host.equals("youtu.be") || host.equals("youtube.com") || host.endsWith(".youtube.com");
    }

    private static long sizeOf(VideoFormat f) {
        return f.getFileSize() > 0 ? f.getFileSize() : f.getFileSizeApproximate();
    }

    @PluginMethod
    public void getFormats(PluginCall call) {
        String url = call.getString("url");
        if (!isAllowed(url)) { call.reject("সঠিক YouTube লিংক দিন"); return; }
        infoQueue.execute(() -> {
            try {
                prepare();
                YoutubeDLRequest request = new YoutubeDLRequest(url);
                request.addOption("--no-playlist");
                VideoInfo info = YoutubeDL.getInstance().getInfo(request);

                long audioSize = 0;
                Map<Integer, Long> sizes = new TreeMap<>(Collections.reverseOrder());
                if (info.getFormats() != null) {
                    for (VideoFormat f : info.getFormats()) {
                        boolean video = f.getVcodec() != null && !"none".equals(f.getVcodec()) && f.getHeight() >= 144;
                        boolean audioOnly = !video && f.getAcodec() != null && !"none".equals(f.getAcodec());
                        if (audioOnly) audioSize = Math.max(audioSize, sizeOf(f));
                        if (video) sizes.merge(f.getHeight(), sizeOf(f), Math::max);
                    }
                }

                JSArray list = new JSArray();
                for (Map.Entry<Integer, Long> e : sizes.entrySet()) {
                    JSObject item = new JSObject();
                    item.put("height", e.getKey().intValue());
                    item.put("size", e.getValue() > 0 ? e.getValue() + audioSize : 0L);
                    list.put(item);
                }
                JSObject result = new JSObject();
                result.put("title", info.getTitle());
                result.put("formats", list);
                result.put("audioSize", audioSize);
                call.resolve(result);
            } catch (Exception error) {
                call.reject("ভিডিওর তথ্য পাওয়া যায়নি: " + error.getMessage());
            }
        });
    }

    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url");
        int height = call.getInt("height", 0); // 0 = শুধু অডিও
        if (!isAllowed(url)) { call.reject("সঠিক YouTube লিংক দিন"); return; }
        call.resolve();

        downloadQueue.execute(() -> {
            int id = (int) (System.currentTimeMillis() % 100000) + 5000;
            File work = new File(getContext().getCacheDir(), "yt-" + id);
            try {
                notifyUser(id, "ডাউনলোড হচ্ছে…", true);
                prepare();
                work.mkdirs();
                YoutubeDLRequest request = new YoutubeDLRequest(url);
                request.addOption("--no-playlist");
                request.addOption("--no-mtime");
                request.addOption("-o", work.getAbsolutePath() + "/%(title).80B.%(ext)s");
                if (height > 0) {
                    request.addOption("-f", "bv*[height<=" + height + "]+ba/b[height<=" + height + "]");
                    request.addOption("-S", "res,vcodec:h264,acodec:m4a");
                    request.addOption("--merge-output-format", "mp4/mkv");
                } else {
                    request.addOption("-f", "ba[ext=m4a]/ba");
                }
                YoutubeDL.getInstance().execute(request, "nexa-" + id);

                File[] files = work.listFiles();
                if (files == null || files.length == 0) throw new Exception("ফাইল তৈরি হয়নি");
                for (File file : files) save(file, height == 0);
                notifyUser(id, "ডাউনলোড সম্পন্ন: " + files[0].getName(), false);
                emit(true, "ডাউনলোড সম্পন্ন হয়েছে");
            } catch (Exception error) {
                notifyUser(id, "ডাউনলোড ব্যর্থ হয়েছে", false);
                emit(false, "ডাউনলোড ব্যর্থ: " + error.getMessage());
            } finally {
                File[] left = work.listFiles();
                if (left != null) for (File file : left) file.delete();
                work.delete();
            }
        });
    }

    private void save(File file, boolean audio) throws Exception {
        String name = file.getName();
        String ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT);
        String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
        if (audio && ext.equals("webm")) mime = "audio/webm";
        if (mime == null) mime = audio ? "audio/mp4" : "video/mp4";

        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Nexa Player");
            Uri target = getContext().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (target == null) throw new Exception("ফাইল সেভ করা যায়নি");
            try (InputStream in = new FileInputStream(file);
                 OutputStream out = getContext().getContentResolver().openOutputStream(target)) {
                byte[] buffer = new byte[65536];
                int read;
                while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
            }
        } else {
            File target = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), name);
            Files.copy(file.toPath(), target.toPath(), StandardCopyOption.REPLACE_EXISTING);
            MediaScannerConnection.scanFile(getContext(), new String[]{target.getAbsolutePath()}, null, null);
        }
    }

    private void notifyUser(int id, String text, boolean running) {
        NotificationManager manager = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Downloads", NotificationManager.IMPORTANCE_LOW));
        }
        manager.notify(id, new NotificationCompat.Builder(getContext(), CHANNEL)
            .setSmallIcon(running ? android.R.drawable.stat_sys_download : android.R.drawable.stat_sys_download_done)
            .setContentTitle("Nexa Player")
            .setContentText(text)
            .setOngoing(running)
            .setProgress(0, 0, running)
            .build());
    }

    private void emit(boolean ok, String message) {
        JSObject data = new JSObject();
        data.put("ok", ok);
        data.put("message", message);
        notifyListeners("ytDownloadState", data);
    }
}
