package com.nexaplayer.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.Manifest;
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
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.yausername.ffmpeg.FFmpeg;
import com.yausername.youtubedl_android.YoutubeDL;
import com.yausername.youtubedl_android.YoutubeDLRequest;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Collections;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(
    name = "YtDownload",
    permissions = {
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class YtDownloadPlugin extends Plugin {
    private static final String CHANNEL = "nexa_yt_download";
    private final ExecutorService infoQueue = Executors.newSingleThreadExecutor();
    private final ExecutorService downloadQueue = Executors.newSingleThreadExecutor();
    // One flag per running download: "", "paused" or "cancelled".
    private final java.util.Map<Integer, java.util.concurrent.atomic.AtomicReference<String>> runs =
        new java.util.concurrent.ConcurrentHashMap<>();

    @PluginMethod
    public void pauseDownload(PluginCall call) { stopDownload(call, "paused"); }

    @PluginMethod
    public void cancelDownload(PluginCall call) { stopDownload(call, "cancelled"); }

    private void stopDownload(PluginCall call, String state) {
        int id = call.getInt("downloadId", 0);
        java.util.concurrent.atomic.AtomicReference<String> flag = runs.get(id);
        if (flag != null) flag.set(state);
        YoutubeDL.getInstance().destroyProcessById("nexa-" + id);
        if ("cancelled".equals(state)) removeWork(new File(getContext().getCacheDir(), "yt-" + id));
        announceStopped(id, state);
        call.resolve();
    }

    private void announceStopped(int id, String state) {
        boolean paused = "paused".equals(state);
        String text = paused ? "ডাউনলোড থামানো আছে" : "ডাউনলোড বাতিল হয়েছে";
        if (paused) notifyUser(id, text, false);
        else {
            NotificationManager manager = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) manager.cancel(id);
        }
        JSObject data = new JSObject();
        data.put("downloadId", id);
        data.put("status", state);
        data.put("message", text);
        notifyListeners("ytDownloadState", data);
    }

    private static void removeWork(File work) {
        File[] left = work.listFiles();
        if (left != null) for (File file : left) file.delete();
        work.delete();
    }
    private volatile boolean ready = false;
    private volatile boolean initialized = false;
    private volatile boolean updateAttempted = false;
    private volatile boolean updateInProgress = false;

    private synchronized void prepare() throws Exception {
        Context app = getContext().getApplicationContext();
        if (!initialized) {
            stage("ধাপ ১/৩: ডাউনলোডার চালু হচ্ছে…");
            YoutubeDL.getInstance().init(app);
            FFmpeg.getInstance().init(app);
            initialized = true;
        }
        if (ready) return;

        // yt-dlp binary update চলাকালে একই binary দিয়ে info/download চালানো যাবে না।
        // Update একবারই শুরু হয়; অপেক্ষার সময় শেষ হলেও thread চলতে থাকলে download reject
        // হবে, পরের অনুরোধে update শেষ হলে bundled/updated binary ব্যবহার হবে।
        if (!updateAttempted) {
            updateAttempted = true;
            updateInProgress = true;
            stage("ধাপ ২/৩: yt-dlp প্রস্তুত হচ্ছে…");
            Thread updater = new Thread(() -> {
                try {
                    YoutubeDL.getInstance().updateYoutubeDL(app, YoutubeDL.UpdateChannel.STABLE.INSTANCE);
                    stage("yt-dlp আপডেট সম্পন্ন");
                } catch (Throwable error) {
                    stage("আপডেট করা যায়নি; বিল্ট-ইন সংস্করণ দিয়ে চেষ্টা চলছে…");
                } finally {
                    synchronized (YtDownloadPlugin.this) {
                        updateInProgress = false;
                        ready = true;
                        YtDownloadPlugin.this.notifyAll();
                    }
                }
            }, "Nexa-YtDlp-Updater");
            updater.setDaemon(true);
            updater.start();
        }

        long deadline = System.currentTimeMillis() + 20000L;
        while (updateInProgress) {
            long remaining = deadline - System.currentTimeMillis();
            if (remaining <= 0) {
                throw new Exception("yt-dlp প্রস্তুত হতে সময় লাগছে। ২০ সেকেন্ড পরে আবার চেষ্টা করুন।");
            }
            wait(remaining);
        }
        ready = true;
    }

    private void stage(String message) {
        JSObject data = new JSObject();
        data.put("message", message);
        notifyListeners("ytStage", data);
    }

    private static String shortError(Throwable error) {
        String text = String.valueOf(error.getMessage() == null ? error.toString() : error.getMessage());
        return text.length() > 400 ? text.substring(text.length() - 400) : text;
    }

    private static void addNetworkOptions(YoutubeDLRequest request) {
        request.addOption("--no-playlist");
        request.addOption("--force-ipv4");
        request.addOption("--socket-timeout", "15");
        request.addOption("--retries", "2");
    }

    private boolean isAllowed(String url) {
        if (url == null) return false;
        Uri uri = Uri.parse(url);
        String host = uri.getHost();
        if (host == null || !"https".equalsIgnoreCase(uri.getScheme())) return false;
        host = host.toLowerCase(java.util.Locale.ROOT);
        return host.equals("youtu.be") || host.equals("youtube.com") || host.endsWith(".youtube.com");
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
            JSObject result = new JSObject();
            result.put("granted", true);
            call.resolve(result);
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationPermissionCallback");
    }

    @PermissionCallback
    private void notificationPermissionCallback(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", getPermissionState("notifications") == PermissionState.GRANTED);
        call.resolve(result);
    }

    @PluginMethod
    public void getFormats(PluginCall call) {
        String url = call.getString("url");
        if (!isAllowed(url)) { call.reject("সঠিক YouTube লিংক দিন"); return; }
        infoQueue.execute(() -> {
            ScheduledExecutorService timer = Executors.newSingleThreadScheduledExecutor();
            AtomicBoolean timedOut = new AtomicBoolean(false);
            try {
                prepare();
                stage("ধাপ ৩/৩: ভিডিওর তথ্য আনা হচ্ছে…");
                YoutubeDLRequest request = new YoutubeDLRequest(url);
                addNetworkOptions(request);
                request.addOption("-J");
                request.addOption("--no-warnings");
                request.addOption("--no-check-formats");
                request.addOption("--skip-download");
                request.addOption("--no-call-home");
                request.addOption("--extractor-retries", "1");
                String processId = "nexa-info-" + System.currentTimeMillis();
                timer.schedule(() -> {
                    timedOut.set(true);
                    YoutubeDL.getInstance().destroyProcessById(processId);
                }, 90, TimeUnit.SECONDS);
                JSONObject info = new JSONObject(YoutubeDL.getInstance().execute(request, processId).getOut());

                long audioSize = 0;
                Map<Integer, Long> sizes = new TreeMap<>(Collections.reverseOrder());
                JSONArray formats = info.optJSONArray("formats");

                // First pass: determine the best audio-only estimate before processing
                // video formats, because yt-dlp does not guarantee format ordering.
                for (int i = 0; formats != null && i < formats.length(); i++) {
                    JSONObject format = formats.getJSONObject(i);
                    boolean hasVideo = !"none".equals(format.optString("vcodec", "none"));
                    boolean hasAudio = !"none".equals(format.optString("acodec", "none"));
                    if (!hasVideo && hasAudio) {
                        long size = format.optLong("filesize", 0);
                        if (size <= 0) size = format.optLong("filesize_approx", 0);
                        audioSize = Math.max(audioSize, size);
                    }
                }

                // Second pass: combined formats already contain audio; video-only
                // formats need the separate audio estimate added once.
                for (int i = 0; formats != null && i < formats.length(); i++) {
                    JSONObject format = formats.getJSONObject(i);
                    long size = format.optLong("filesize", 0);
                    if (size <= 0) size = format.optLong("filesize_approx", 0);
                    int height = format.optInt("height", 0);
                    boolean hasVideo = !"none".equals(format.optString("vcodec", "none"));
                    boolean hasAudio = !"none".equals(format.optString("acodec", "none"));
                    if (hasVideo && height >= 144) {
                        long estimatedTotal = hasAudio ? size :
                            (size > 0 && audioSize > 0 ? size + audioSize : size);
                        sizes.merge(height, estimatedTotal, Math::max);
                    }
                }

                JSArray list = new JSArray();
                for (Map.Entry<Integer, Long> e : sizes.entrySet()) {
                    JSObject item = new JSObject();
                    item.put("height", e.getKey().intValue());
                    item.put("size", e.getValue());
                    list.put(item);
                }
                JSObject result = new JSObject();
                result.put("title", info.optString("title", "YouTube ভিডিও"));
                result.put("formats", list);
                result.put("audioSize", audioSize);
                call.resolve(result);
            } catch (Throwable error) {
                call.reject(timedOut.get()
                    ? "৯০ সেকেন্ডেও YouTube থেকে সাড়া পাওয়া যায়নি"
                    : "ভিডিওর তথ্য পাওয়া যায়নি: " + shortError(error));
            } finally {
                timer.shutdownNow();
            }
        });
    }

    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url");
        int height = call.getInt("height", 0); // 0 = শুধু অডিও
        String audioFormat = call.getString("audioFormat", "m4a");
        int requestedAudioQuality = call.getInt("audioQuality", 192);
        if (!"m4a".equals(audioFormat) && !"mp3".equals(audioFormat)) {
            call.reject("অসমর্থিত অডিও ফরম্যাট"); return;
        }
        final int audioQuality = (requestedAudioQuality == 128 || requestedAudioQuality == 192 || requestedAudioQuality == 320)
            ? requestedAudioQuality : 192;
        if (!isAllowed(url)) { call.reject("সঠিক YouTube লিংক দিন"); return; }
        int resumeId = call.getInt("resumeId", 0);
        final int id = resumeId > 0 ? resumeId : (int) (System.currentTimeMillis() % 100000) + 5000;
        final java.util.concurrent.atomic.AtomicReference<String> flag = new java.util.concurrent.atomic.AtomicReference<>("");
        runs.put(id, flag);
        JSObject accepted = new JSObject();
        accepted.put("downloadId", id);
        call.resolve(accepted);
        emitDownload(id, "queued", "ডাউনলোড কিউতে যোগ হয়েছে", 0, null, null);

        downloadQueue.execute(() -> {
            File work = new File(getContext().getCacheDir(), "yt-" + id);
            try {
                if (!flag.get().isEmpty()) return;
                emitDownload(id, "downloading", "ডাউনলোড হচ্ছে…", 0, null, null);
                notifyUser(id, "ডাউনলোড হচ্ছে…", true);
                prepare();
                if (!flag.get().isEmpty()) return;
                work.mkdirs();
                YoutubeDLRequest request = new YoutubeDLRequest(url);
                addNetworkOptions(request);
                request.addOption("--no-mtime");
                request.addOption("--newline");
                request.addOption("--progress");
                request.addOption("--continue");
                request.addOption("--no-write-info-json");
                request.addOption("--no-write-thumbnail");
                request.addOption("--no-write-description");
                request.addOption("--no-write-subs");
                request.addOption("-o", work.getAbsolutePath() + "/%(title).80B.%(ext)s");
                if (height > 0) {
                    request.addOption("-f", "bv*[height<=" + height + "]+ba/b[height<=" + height + "]");
                    request.addOption("-S", "res,vcodec:h264,acodec:m4a");
                    request.addOption("--merge-output-format", "mp4");
                } else if ("mp3".equals(audioFormat)) {
                    request.addOption("-f", "ba/b");
                    request.addOption("-x");
                    request.addOption("--audio-format", "mp3");
                    request.addOption("--audio-quality", audioQuality + "K");
                } else {
                    request.addOption("-f", "ba[ext=m4a]/ba");
                }
                YoutubeDL.getInstance().execute(request, "nexa-" + id,
                    (progress, etaSeconds, line) -> {
                        if (!flag.get().isEmpty()) {
                            YoutubeDL.getInstance().destroyProcessById("nexa-" + id);
                            return kotlin.Unit.INSTANCE;
                        }
                        float value = progress;
                        // Read the percentage from the raw line when the library reports none.
                        java.util.regex.Matcher match = java.util.regex.Pattern
                            .compile("(\\d+(?:\\.\\d+)?)%").matcher(String.valueOf(line));
                        if (match.find()) value = Float.parseFloat(match.group(1));
                        int percent = Math.max(0, Math.min(100, Math.round(value)));
                        notifyProgress(id, percent, etaSeconds);
                        return kotlin.Unit.INSTANCE;
                    });

                if (!flag.get().isEmpty()) return;
                File[] files = work.listFiles(file ->
                    file.isFile() && file.length() > 0 &&
                    !file.getName().endsWith(".part") &&
                    !file.getName().endsWith(".ytdl"));
                if (files == null || files.length == 0) throw new Exception("ডাউনলোড করা মিডিয়া ফাইল তৈরি হয়নি");
                Uri savedUri = save(files[0], height == 0);
                notifyUser(id, "ডাউনলোড সম্পন্ন: " + files[0].getName(), false);
                emitDownload(id, "completed", "ডাউনলোড সম্পন্ন হয়েছে", 100, files[0].getName(),
                    savedUri == null ? null : savedUri.toString());
            } catch (Throwable error) {
                if (!flag.get().isEmpty()) return;
                notifyUser(id, "ডাউনলোড ব্যর্থ হয়েছে", false);
                emitDownload(id, "failed", "ডাউনলোড ব্যর্থ: " + shortError(error), 0, null, null);
            } finally {
                // A paused download keeps its partial file for Continue.
                if (!"paused".equals(flag.get())) removeWork(work);
                runs.remove(id, flag);
            }
        });
    }

    private Uri save(File file, boolean audio) throws Exception {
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
                out.flush();
            }
            return target;
        } else {
            File directory = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (directory == null) throw new Exception("ডাউনলোড ফোল্ডার পাওয়া যায়নি");
            File target = new File(directory, name);
            try (InputStream in = new FileInputStream(file);
                 OutputStream out = new FileOutputStream(target, false)) {
                byte[] buffer = new byte[65536];
                int read;
                while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
                out.flush();
            }
            // Older Android versions save inside the app-specific Downloads folder.
            MediaScannerConnection.scanFile(getContext(), new String[]{target.getAbsolutePath()}, null, null);
            return null;
        }
    }

    @PluginMethod
    public void takeOpenedMedia(PluginCall call) {
        JSObject result = new JSObject();
        try {
            Intent intent = getActivity().getIntent();
            if (intent != null && Intent.ACTION_VIEW.equals(intent.getAction()) && intent.getData() != null
                    && (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) {
                Uri uri = intent.getData();
                String scheme = uri.getScheme();
                if ("content".equals(scheme) || "file".equals(scheme)) {
                    String name = uri.getLastPathSegment();
                    long size = 0;
                    if ("content".equals(scheme)) {
                        try (android.database.Cursor cursor = getContext().getContentResolver()
                                .query(uri, null, null, null, null)) {
                            if (cursor != null && cursor.moveToFirst()) {
                                int n = cursor.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME);
                                int z = cursor.getColumnIndex(android.provider.OpenableColumns.SIZE);
                                if (n >= 0) name = cursor.getString(n);
                                if (z >= 0) size = cursor.getLong(z);
                            }
                        }
                    }
                    String mime = getContext().getContentResolver().getType(uri);
                    if (mime == null) mime = intent.getType();
                    result.put("uri", uri.toString());
                    result.put("name", name);
                    result.put("size", size);
                    result.put("mime", mime == null ? "audio/*" : mime);
                    intent.setAction(Intent.ACTION_MAIN);
                    intent.setData(null);
                }
            }
            call.resolve(result);
        } catch (Throwable error) {
            call.reject("ফাইল পড়া যায়নি: " + shortError(error));
        }
    }

    @PluginMethod
    public void shareFile(PluginCall call) {
        try {
            Uri uri = Uri.parse(call.getString("uri", ""));
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType(call.getString("mime", "audio/*"));
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.setClipData(android.content.ClipData.newRawUri("audio", uri));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(Intent.createChooser(send, "গান শেয়ার করুন"));
            call.resolve();
        } catch (Throwable error) {
            call.reject("শেয়ার করা যায়নি: " + shortError(error));
        }
    }

    /** Writes title, artist and album into the audio file itself. */
    @PluginMethod
    public void editTags(PluginCall call) {
        Uri uri = Uri.parse(call.getString("uri", ""));
        String name = call.getString("name", "audio.mp3");
        infoQueue.execute(() -> {
            String ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT);
            File work = new File(getContext().getCacheDir(), "tag-edit." + ext);
            File backup = new File(getContext().getCacheDir(), "tag-backup." + ext);
            try {
                copy(getContext().getContentResolver().openInputStream(uri), new FileOutputStream(backup));
                copy(new FileInputStream(backup), new FileOutputStream(work));
                org.jaudiotagger.tag.TagOptionSingleton.getInstance().setAndroid(true);
                org.jaudiotagger.audio.AudioFile audio = org.jaudiotagger.audio.AudioFileIO.read(work);
                org.jaudiotagger.tag.Tag tag = audio.getTagOrCreateAndSetDefault();
                set(tag, org.jaudiotagger.tag.FieldKey.TITLE, call.getString("title", ""));
                set(tag, org.jaudiotagger.tag.FieldKey.ARTIST, call.getString("artist", ""));
                set(tag, org.jaudiotagger.tag.FieldKey.ALBUM, call.getString("album", ""));
                audio.commit();
                OutputStream target = getContext().getContentResolver().openOutputStream(uri, "wt");
                try {
                    copy(new FileInputStream(work), target);
                } catch (Exception failed) {
                    // Put the original back if writing stops halfway.
                    copy(new FileInputStream(backup), getContext().getContentResolver().openOutputStream(uri, "wt"));
                    throw failed;
                }
                call.resolve();
            } catch (SecurityException denied) {
                if (Build.VERSION.SDK_INT >= 30 && "media".equals(uri.getAuthority())) {
                    try {
                        getActivity().startIntentSenderForResult(MediaStore.createWriteRequest(
                            getContext().getContentResolver(), Collections.singletonList(uri)).getIntentSender(),
                            7601, null, 0, 0, 0);
                        call.reject("অনুমতি দিন, তারপর আবার সেভ চাপুন");
                        return;
                    } catch (Exception ignored) {}
                }
                call.reject("এই ফাইল বদলানোর অনুমতি নেই");
            } catch (Throwable error) {
                call.reject("সেভ করা যায়নি: " + shortError(error));
            } finally {
                work.delete();
                backup.delete();
            }
        });
    }

    private static void set(org.jaudiotagger.tag.Tag tag, org.jaudiotagger.tag.FieldKey key, String value) throws Exception {
        if (value == null || value.isEmpty()) tag.deleteField(key);
        else tag.setField(key, value);
    }

    private static void copy(InputStream input, OutputStream output) throws Exception {
        try (InputStream in = input; OutputStream out = output) {
            byte[] buffer = new byte[65536];
            int read;
            while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
        }
    }

    @PluginMethod
    public void openDownloaded(PluginCall call) {
        String uriText = call.getString("uri");
        String mime = call.getString("mime", "*/*");
        if (uriText == null || uriText.trim().isEmpty()) {
            call.reject("ফাইলের URI পাওয়া যায়নি"); return;
        }
        try {
            Uri uri = Uri.parse(uriText);
            String resolvedMime = getContext().getContentResolver().getType(uri);
            if (resolvedMime == null || resolvedMime.trim().isEmpty() || "*/*".equals(resolvedMime)) {
                resolvedMime = mime;
            }
            if (resolvedMime == null || resolvedMime.trim().isEmpty() || "*/*".equals(resolvedMime)) {
                String path = uri.getLastPathSegment();
                String ext = path != null && path.contains(".")
                    ? path.substring(path.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT) : "";
                resolvedMime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
            }
            if (resolvedMime == null || resolvedMime.trim().isEmpty()) resolvedMime = "*/*";
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, resolvedMime);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Throwable error) {
            call.reject("ফাইল খোলার জন্য উপযুক্ত অ্যাপ পাওয়া যায়নি: " + shortError(error));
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
            .setOnlyAlertOnce(true)
            .setOngoing(running)
            .setProgress(0, 0, running)
            .build());
    }

    private void notifyProgress(int id, int percent, long etaSeconds) {
        String text = "ডাউনলোড হচ্ছে… " + percent + "%";
        if (etaSeconds > 0) text += " · বাকি " + etaSeconds + " সেকেন্ড";
        NotificationManager manager = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        manager.notify(id, new NotificationCompat.Builder(getContext(), CHANNEL)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle("Nexa Player")
            .setContentText(text)
            .setOnlyAlertOnce(true)
            .setOngoing(true)
            .setProgress(100, percent, false)
            .build());
        JSObject data = new JSObject();
        data.put("ok", true);
        data.put("progress", percent);
        data.put("etaSeconds", etaSeconds);
        data.put("message", text);
        data.put("downloadId", id);
        data.put("status", "downloading");
        notifyListeners("ytDownloadState", data);
    }

    private void emitDownload(int id, String status, String message, int progress, String fileName, String uri) {
        JSObject data = new JSObject();
        data.put("downloadId", id);
        data.put("status", status);
        data.put("message", message);
        data.put("progress", progress);
        if (fileName != null) data.put("fileName", fileName);
        if (uri != null) data.put("uri", uri);
        notifyListeners("ytDownloadState", data);
    }

    private void emit(boolean ok, String message) {
        JSObject data = new JSObject();
        data.put("ok", ok);
        data.put("message", message);
        notifyListeners("ytDownloadState", data);
    }
}
