
package com.nexaplayer.app;
import android.content.ClipData;
import android.content.pm.PackageManager;
import android.Manifest;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.provider.MediaStore;
import android.webkit.MimeTypeMap;
import android.media.MediaMetadataRetriever;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import android.app.Activity;
import android.app.PictureInPictureParams;
import android.app.PendingIntent;
import android.app.RemoteAction;
import android.util.Rational;
import android.os.Build;
import android.content.pm.ActivityInfo;
import android.media.AudioManager;
import android.view.View;
import android.view.WindowManager;
import android.view.WindowInsets;
import android.view.WindowInsetsController;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "MediaScanner",
    permissions = {
        @Permission(
            alias = "audio",
            strings = { Manifest.permission.READ_MEDIA_AUDIO }
        ),
        @Permission(
            alias = "video",
            strings = { Manifest.permission.READ_MEDIA_VIDEO }
        ),
        @Permission(
            alias = "legacy",
            strings = { Manifest.permission.READ_EXTERNAL_STORAGE }
        ),
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        )
    }
)
public class MediaScannerPlugin extends Plugin {

    private static MediaScannerPlugin activePlugin;
    private Float previousWindowBrightness = null;

    @Override
    public void load() {
        super.load();
        activePlugin = this;
    }

  @PluginMethod
public void shareMedia(PluginCall call) {
    String uriString = call.getString("uri");

    if (uriString == null || uriString.isEmpty()) {
        call.reject("Media URI missing");
        return;
    }

    try {
        Uri mediaUri = Uri.parse(uriString);

        String resolvedMime = getContext()
            .getContentResolver()
            .getType(mediaUri);

        String requestedMime = call.getString("mimeType");

        Intent shareIntent = new Intent(Intent.ACTION_SEND);
        shareIntent.setType(
            resolvedMime != null
                ? resolvedMime
                : (requestedMime != null && !requestedMime.isEmpty()
                    ? requestedMime
                    : "application/octet-stream")
        );

        shareIntent.putExtra(Intent.EXTRA_STREAM, mediaUri);
        shareIntent.setClipData(
            ClipData.newUri(
                getContext().getContentResolver(),
                "Nexa Player Media",
                mediaUri
            )
        );
        shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

        Intent chooser = Intent.createChooser(
            shareIntent,
            "গান শেয়ার করুন"
        );

        getActivity().runOnUiThread(() ->
            getActivity().startActivity(chooser)
        );

        call.resolve();

    } catch (Exception error) {
        call.reject("গান শেয়ার করা যায়নি", error);
    }
}
    public static boolean emitMediaAction(String action, long position) {
        MediaScannerPlugin plugin = activePlugin;
        if (plugin == null || MediaPlaybackService.isAppTaskRemoved()) return false;

        Activity activity = plugin.getActivity();
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) return false;

        try {
            JSObject data = new JSObject();
            data.put("action", action);
            if (position >= 0) data.put("position", position);
            plugin.notifyListeners("mediaAction", data);
            return true;
        } catch (Exception error) {
            android.util.Log.w(
                "NexaMediaScanner",
                "Could not forward media action to WebView",
                error
            );
            return false;
        }
    }

    private final ExecutorService executor =
        Executors.newSingleThreadExecutor();

    @PluginMethod
    public void scanAudio(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33) {
            if (getPermissionState("audio") != PermissionState.GRANTED) {
                requestPermissionForAlias("audio", call, "audioPermissionResult");
                return;
            }
        } else {
            if (getPermissionState("legacy") != PermissionState.GRANTED) {
                requestPermissionForAlias("legacy", call, "legacyAudioPermissionResult");
                return;
            }
        }

        executor.execute(() -> scanMedia(call, true));
    }

    @PluginMethod
    public void scanVideo(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33) {
            if (getPermissionState("video") != PermissionState.GRANTED) {
                requestPermissionForAlias("video", call, "videoPermissionResult");
                return;
            }
        } else {
            if (getPermissionState("legacy") != PermissionState.GRANTED) {
                requestPermissionForAlias("legacy", call, "legacyVideoPermissionResult");
                return;
            }
        }

        executor.execute(() -> scanMedia(call, false));
    }

    @PermissionCallback
    private void audioPermissionResult(PluginCall call) {
        if (getPermissionState("audio") == PermissionState.GRANTED) {
            executor.execute(() -> scanMedia(call, true));
        } else {
            call.reject("Audio permission denied");
        }
    }

    @PermissionCallback
    private void videoPermissionResult(PluginCall call) {
        if (getPermissionState("video") == PermissionState.GRANTED) {
            executor.execute(() -> scanMedia(call, false));
        } else {
            call.reject("Video permission denied");
        }
    }

    @PermissionCallback
    private void legacyAudioPermissionResult(PluginCall call) {
        if (getPermissionState("legacy") == PermissionState.GRANTED) {
            executor.execute(() -> scanMedia(call, true));
        } else {
            call.reject("Storage permission denied");
        }
    }

    @PermissionCallback
    private void legacyVideoPermissionResult(PluginCall call) {
        if (getPermissionState("legacy") == PermissionState.GRANTED) {
            executor.execute(() -> scanMedia(call, false));
        } else {
            call.reject("Storage permission denied");
        }
    }

    
private void scanMedia(PluginCall call, boolean audio) {
    Uri collection = audio
        ? MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
        : MediaStore.Video.Media.EXTERNAL_CONTENT_URI;

    String durationColumn = audio
        ? MediaStore.Audio.Media.DURATION
        : MediaStore.Video.Media.DURATION;

    ArrayList<String> projectionList = new ArrayList<>();

    projectionList.add(MediaStore.MediaColumns._ID);
    projectionList.add(MediaStore.MediaColumns.DISPLAY_NAME);
    projectionList.add(MediaStore.MediaColumns.SIZE);
    projectionList.add(MediaStore.MediaColumns.DATE_ADDED);
    projectionList.add(MediaStore.MediaColumns.MIME_TYPE);
    projectionList.add(durationColumn);

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        projectionList.add(MediaStore.MediaColumns.RELATIVE_PATH);
    } else {
        projectionList.add(MediaStore.MediaColumns.DATA);
    }

    String[] projection = projectionList.toArray(new String[0]);

    JSArray results = new JSArray();

    try {
        ContentResolver resolver =
            getContext().getContentResolver();

        try (Cursor cursor = resolver.query(
            collection,
            projection,
            null,
            null,
            MediaStore.MediaColumns.DATE_ADDED + " DESC"
        )) {
            if (cursor != null) {
                int idIndex = cursor.getColumnIndexOrThrow(
                    MediaStore.MediaColumns._ID
                );

                int nameIndex = cursor.getColumnIndexOrThrow(
                    MediaStore.MediaColumns.DISPLAY_NAME
                );

                int sizeIndex = cursor.getColumnIndexOrThrow(
                    MediaStore.MediaColumns.SIZE
                );

                int dateIndex = cursor.getColumnIndexOrThrow(
                    MediaStore.MediaColumns.DATE_ADDED
                );

                int mimeIndex = cursor.getColumnIndex(
                    MediaStore.MediaColumns.MIME_TYPE
                );

                int durationIndex = cursor.getColumnIndex(
                    durationColumn
                );

                int folderIndex = cursor.getColumnIndex(
                    Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                        ? MediaStore.MediaColumns.RELATIVE_PATH
                        : MediaStore.MediaColumns.DATA
                );

                while (cursor.moveToNext()) {
                    long id = cursor.getLong(idIndex);

                    Uri itemUri = Uri.withAppendedPath(
                        collection,
                        String.valueOf(id)
                    );

                    String folderPath = "";

                    if (folderIndex >= 0 &&
                        !cursor.isNull(folderIndex)) {

                        folderPath = cursor.getString(folderIndex);

                        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q &&
                            folderPath != null) {

                            int lastSlash = folderPath.lastIndexOf('/');

                            if (lastSlash >= 0) {
                                folderPath = folderPath.substring(
                                    0,
                                    lastSlash + 1
                                );
                            }
                        }
                    }

                    JSObject item = new JSObject();

                    item.put("uri", itemUri.toString());

                    item.put(
                        "name",
                        cursor.getString(nameIndex)
                    );

                    item.put(
                        "size",
                        cursor.getLong(sizeIndex)
                    );

                    item.put(
                        "dateAdded",
                        cursor.getLong(dateIndex)
                    );

                    item.put(
                        "mimeType",
                        mimeIndex >= 0
                            ? cursor.getString(mimeIndex)
                            : ""
                    );

                    item.put(
                        "duration",
                        durationIndex >= 0
                            ? cursor.getLong(durationIndex)
                            : 0
                    );

                    item.put(
                        "folderPath",
                        folderPath == null ? "" : folderPath
                    );

                    results.put(item);
                }
            }
        }

        JSObject response = new JSObject();
        response.put("items", results);

        call.resolve(response);

    } catch (Exception error) {
        call.reject(
            "Media scan failed: " + error.getMessage(),
            error
        );
    }
}

    @PluginMethod
    public void consumePendingMediaAction(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve(new JSObject());
            return;
        }

        Intent launchIntent = activity.getIntent();
        if (launchIntent == null) {
            call.resolve(new JSObject());
            return;
        }

        String action = launchIntent.getStringExtra("nexaMediaAction");
        long position = launchIntent.getLongExtra("nexaMediaPosition", -1L);

        JSObject result = new JSObject();
        if (action != null && !action.trim().isEmpty()) {
            result.put("action", action);
            if (position >= 0) result.put("position", position);

            // Consume the command so a later scan cannot execute it twice.
            launchIntent.removeExtra("nexaMediaAction");
            launchIntent.removeExtra("nexaMediaPosition");
        }

        call.resolve(result);
    }

    @PluginMethod
    public void startMediaSession(PluginCall call) {
        Intent intent = new Intent(getContext(), MediaPlaybackService.class);
        intent.setAction(MediaPlaybackService.ACTION_UPDATE);
        String title = call.getString("title");
        String artist = call.getString("artist");
        String album = call.getString("album");
        String artwork = call.getString("artwork");
        intent.putExtra("title", title == null ? "Nexa Player" : title);
        intent.putExtra("artist", artist == null ? "Your music" : artist);
        intent.putExtra("album", album == null ? "Nexa Player" : album);
        intent.putExtra("artwork", artwork == null ? "" : artwork);
        try {
            if (Build.VERSION.SDK_INT >= 26) getContext().startForegroundService(intent);
            else getContext().startService(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not start media notification", error);
        }
    }

    @PluginMethod
    public void setNativePlaybackSource(PluginCall call) {
        String uri = call.getString("uri");
        if (uri == null || uri.trim().isEmpty()) {
            call.reject("Audio URI is missing");
            return;
        }
        Intent intent = new Intent(getContext(), MediaPlaybackService.class);
        intent.setAction(MediaPlaybackService.ACTION_SOURCE);
        intent.putExtra("uri", uri);
        intent.putExtra("title", call.getString("title", "Nexa Player"));
        intent.putExtra("artist", call.getString("artist", "Your music"));
        intent.putExtra("album", call.getString("album", "Nexa Player"));
        try {
            if (Build.VERSION.SDK_INT >= 26) getContext().startForegroundService(intent);
            else getContext().startService(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not prepare native audio", error);
        }
    }

    @PluginMethod
    public void updateMediaPlaybackState(PluginCall call) {
        Intent intent = new Intent(getContext(), MediaPlaybackService.class);
        intent.setAction(MediaPlaybackService.ACTION_STATE);
        intent.putExtra("playing", call.getData().optBoolean("playing", false));
        intent.putExtra("position", call.getData().optLong("position", 0L));
        intent.putExtra("duration", call.getData().optLong("duration", 0L));
        try {
            getContext().startService(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not update media controls", error);
        }
    }

    @PluginMethod
    public void stopMediaSession(PluginCall call) {
        Intent intent = new Intent(getContext(), MediaPlaybackService.class);
        intent.setAction(MediaPlaybackService.ACTION_STOP);
        try { getContext().startService(intent); call.resolve(); }
        catch (Exception error) { call.reject("Could not stop media controls", error); }
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 ||
            getPermissionState("notifications") == PermissionState.GRANTED) {
            JSObject result = new JSObject();
            result.put("granted", true);
            call.resolve(result);
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationPermissionResult");
    }

    @PermissionCallback
    private void notificationPermissionResult(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", getPermissionState("notifications") == PermissionState.GRANTED);
        call.resolve(result);
    }

    @PluginMethod
    public void getMediaDetails(PluginCall call) {
        String uriString = call.getString("uri");
        String requestedType = call.getString("type");
        final String type = requestedType == null ? "audio" : requestedType;
        if (uriString == null || uriString.isEmpty()) {
            call.reject("Media URI is missing");
            return;
        }
        executor.execute(() -> {
            MediaMetadataRetriever retriever = new MediaMetadataRetriever();
            try {
                retriever.setDataSource(getContext(), Uri.parse(uriString));
                JSObject result = new JSObject();
                result.put("title", retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE));
                result.put("artist", retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST));
                result.put("album", retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM));
                result.put("duration", retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION));
                byte[] image = "video".equals(type)
                    ? bitmapBytes(retriever.getFrameAtTime(1000000, MediaMetadataRetriever.OPTION_CLOSEST_SYNC))
                    : optimizeImage(retriever.getEmbeddedPicture());
                if (image != null && image.length > 0) {
                    result.put("artwork", "data:image/jpeg;base64," + Base64.encodeToString(image, Base64.NO_WRAP));
                }
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Media details unavailable: " + error.getMessage(), error);
            } finally {
                try { retriever.release(); } catch (Exception ignored) {}
            }
        });
    }

    private byte[] bitmapBytes(Bitmap bitmap) {
        if (bitmap == null) return null;
        int max = 640;
        float scale = Math.min(1f, (float) max / Math.max(bitmap.getWidth(), bitmap.getHeight()));
        Bitmap scaled = scale < 1f
            ? Bitmap.createScaledBitmap(bitmap,
                Math.round(bitmap.getWidth() * scale),
                Math.round(bitmap.getHeight() * scale), true)
            : bitmap;
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        scaled.compress(Bitmap.CompressFormat.JPEG, 78, output);
        if (scaled != bitmap) scaled.recycle();
        bitmap.recycle();
        return output.toByteArray();
    }

    private byte[] optimizeImage(byte[] data) {
        if (data == null || data.length == 0) return null;
        Bitmap bitmap = BitmapFactory.decodeByteArray(data, 0, data.length);
        return bitmapBytes(bitmap);
    }

    @PluginMethod
    public void minimizeApp(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity is not available");
            return;
        }
        activity.runOnUiThread(() -> {
            activity.moveTaskToBack(true);
            call.resolve();
        });
    }

    private RemoteAction createPipAction(Activity activity, int iconResource,
                                         String title, String action, int requestCode) {
        Intent intent = new Intent(activity, VideoPipActionReceiver.class);
        intent.setAction(action);
        PendingIntent pendingIntent = PendingIntent.getBroadcast(
            activity,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        return new RemoteAction(
            Icon.createWithResource(activity, iconResource),
            title,
            title,
            pendingIntent
        );
    }

    private PictureInPictureParams createPictureInPictureParams(Activity activity, boolean playing) {
        List<RemoteAction> actions = new ArrayList<>();
        actions.add(createPipAction(
            activity,
            playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
            playing ? "Pause video" : "Play video",
            VideoPipActionReceiver.ACTION_PLAY_PAUSE,
            7411
        ));
        actions.add(createPipAction(
            activity,
            android.R.drawable.ic_media_rew,
            "Rewind 10 seconds",
            VideoPipActionReceiver.ACTION_REWIND,
            7412
        ));
        actions.add(createPipAction(
            activity,
            android.R.drawable.ic_media_ff,
            "Forward 10 seconds",
            VideoPipActionReceiver.ACTION_FORWARD,
            7413
        ));
        return new PictureInPictureParams.Builder()
            .setAspectRatio(new Rational(16, 9))
            .setActions(actions)
            .build();
    }

    @PluginMethod
    public void updatePictureInPictureActions(PluginCall call) {
        Activity activity = getActivity();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            call.reject("Picture-in-Picture requires Android 8.0 or later");
            return;
        }
        if (activity == null) {
            call.reject("Activity is not available");
            return;
        }
        final boolean playing = call.getData().optBoolean("playing", false);
        activity.runOnUiThread(() -> {
            try {
                activity.setPictureInPictureParams(
                    createPictureInPictureParams(activity, playing)
                );
                call.resolve();
            } catch (Exception error) {
                call.reject("Could not update Picture-in-Picture actions", error);
            }
        });
    }

    @PluginMethod
    public void enterPictureInPicture(PluginCall call) {
        Activity activity = getActivity();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            call.reject("Picture-in-Picture requires Android 8.0 or later");
            return;
        }
        if (activity == null) {
            call.reject("Activity is not available");
            return;
        }
        final boolean playing = call.getData().optBoolean("playing", false);
        activity.runOnUiThread(() -> {
            try {
                PictureInPictureParams params =
                    createPictureInPictureParams(activity, playing);
                activity.setPictureInPictureParams(params);
                activity.enterPictureInPictureMode(params);
                call.resolve();
            } catch (Exception error) {
                call.reject("Could not enter Picture-in-Picture", error);
            }
        });
    }

    @PluginMethod
    public void setVideoOrientation(PluginCall call) {
        final String orientation = call.getString("orientation") == null
            ? "portrait"
            : call.getString("orientation");
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity is not available");
            return;
        }
        activity.runOnUiThread(() -> {
            try {
                if ("landscape".equalsIgnoreCase(orientation)) {
                    activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                } else {
                    activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT);
                }
                call.resolve();
            } catch (Exception error) {
                call.reject("Could not change screen orientation", error);
            }
        });
    }

    @PluginMethod
    public void setVideoImmersive(PluginCall call){
        final boolean enabled=call.getData().optBoolean("enabled",false);Activity a=getActivity();if(a==null){call.reject("Activity is not available");return;}
        a.runOnUiThread(()->{try{View d=a.getWindow().getDecorView();if(Build.VERSION.SDK_INT>=Build.VERSION_CODES.R){WindowInsetsController c=d.getWindowInsetsController();if(c!=null){if(enabled){c.hide(WindowInsets.Type.statusBars()|WindowInsets.Type.navigationBars());c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);}else c.show(WindowInsets.Type.statusBars()|WindowInsets.Type.navigationBars());}}else{int f=View.SYSTEM_UI_FLAG_LAYOUT_STABLE|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;if(enabled)f|=View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;d.setSystemUiVisibility(f);}call.resolve();}catch(Exception e){call.reject("Could not change immersive mode",e);}});
    }
    @PluginMethod
    public void getVideoBrightness(PluginCall call){Activity a=getActivity();if(a==null){call.reject("Activity is not available");return;}float l=a.getWindow().getAttributes().screenBrightness;JSObject r=new JSObject();r.put("level",l<0?0.5:l);call.resolve(r);}
    @PluginMethod
    public void setVideoBrightness(PluginCall call){double requested=call.getData().optDouble("level",-1);Activity a=getActivity();if(a==null){call.reject("Activity is not available");return;}a.runOnUiThread(()->{try{WindowManager.LayoutParams p=a.getWindow().getAttributes();if(previousWindowBrightness==null)previousWindowBrightness=p.screenBrightness;if(requested<0){p.screenBrightness=previousWindowBrightness;previousWindowBrightness=null;}else p.screenBrightness=(float)Math.max(.02,Math.min(1,requested));a.getWindow().setAttributes(p);call.resolve();}catch(Exception e){call.reject("Could not change brightness",e);}});}
    @PluginMethod
    public void getMediaVolume(PluginCall call){AudioManager m=(AudioManager)getContext().getSystemService(Context.AUDIO_SERVICE);if(m==null){call.reject("Audio service unavailable");return;}int max=Math.max(1,m.getStreamMaxVolume(AudioManager.STREAM_MUSIC));JSObject r=new JSObject();r.put("level",(double)m.getStreamVolume(AudioManager.STREAM_MUSIC)/max);call.resolve(r);}
    @PluginMethod
    public void setMediaVolume(PluginCall call){double v=call.getData().optDouble("level",.5);AudioManager m=(AudioManager)getContext().getSystemService(Context.AUDIO_SERVICE);if(m==null){call.reject("Audio service unavailable");return;}int max=Math.max(1,m.getStreamMaxVolume(AudioManager.STREAM_MUSIC));m.setStreamVolume(AudioManager.STREAM_MUSIC,(int)Math.round(Math.max(0,Math.min(1,v))*max),0);call.resolve();}

    @PluginMethod
    public void getMediaFile(PluginCall call) {
        String uriString = call.getString("uri");

        if (uriString == null || uriString.isEmpty()) {
            call.reject("Media URI is missing");
            return;
        }

        executor.execute(() -> copyMediaFile(call, uriString));
    }

    private void copyMediaFile(PluginCall call, String uriString) {
        try {
            Uri uri = Uri.parse(uriString);
            ContentResolver resolver =
                getContext().getContentResolver();

            String mimeType = resolver.getType(uri);

            if (mimeType == null) {
                mimeType = "application/octet-stream";
            }

            String extension = MimeTypeMap.getSingleton()
                .getExtensionFromMimeType(mimeType);

            if (extension == null || extension.isEmpty()) {
                extension = "media";
            }

            File directory = new File(
                getContext().getCacheDir(),
                "nexa-media"
            );

            if (!directory.exists() && !directory.mkdirs()) {
                call.reject("Could not create media cache");
                return;
            }

            String fileName = "media_" +
                Integer.toHexString(uriString.hashCode()) +
                "." + extension;

            File output = new File(directory, fileName);

            if (!output.exists() || output.length() == 0) {
                try (
                    InputStream input = resolver.openInputStream(uri);
                    FileOutputStream stream = new FileOutputStream(output)
                ) {
                    if (input == null) {
                        call.reject("Could not open media file");
                        return;
                    }

                    byte[] buffer = new byte[16384];
                    int length;

                    while ((length = input.read(buffer)) != -1) {
                        stream.write(buffer, 0, length);
                    }

                    stream.flush();
                }
            }

            JSObject response = new JSObject();
            response.put("path", output.getAbsolutePath());
            response.put("mimeType", mimeType);
            call.resolve(response);

        } catch (Exception error) {
            call.reject(
                "Could not load media: " + error.getMessage(),
                error
            );
        }
    }
}
