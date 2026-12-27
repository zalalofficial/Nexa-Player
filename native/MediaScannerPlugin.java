
package com.nexaplayer.app;
import android.content.ClipData;
import android.content.ContentValues;
import android.media.RingtoneManager;
import android.os.Environment;
import android.content.pm.PackageManager;
import android.Manifest;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.provider.MediaStore;
import android.provider.DocumentsContract;
import android.content.SharedPreferences;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.annotation.ActivityCallback;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.HashSet;
import java.util.Set;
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
import android.media.AudioDeviceInfo;
import android.media.MediaRouter2;
import android.media.MediaRoute2Info;
import android.provider.Settings;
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


    private static final String STORAGE_FOLDERS_PREF = "nexa_storage_folders";

    @PluginMethod
    public void pickStorageFolder(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION |
            Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
        );
        startActivityForResult(call, intent, "handleStorageFolderResult");
    }

    @ActivityCallback
    private void handleStorageFolderResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result == null || result.getResultCode() != Activity.RESULT_OK ||
            result.getData() == null || result.getData().getData() == null) {
            call.resolve(new JSObject());
            return;
        }

        Intent data = result.getData();
        Uri treeUri = data.getData();
        try {
            int flags = data.getFlags() &
                (Intent.FLAG_GRANT_READ_URI_PERMISSION |
                 Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            getContext().getContentResolver().takePersistableUriPermission(treeUri, flags);

            String folderName = getTreeRootName(treeUri);
            JSONArray saved = readSavedStorageFolders();
            boolean exists = false;
            for (int i = 0; i < saved.length(); i++) {
                JSONObject entry = saved.optJSONObject(i);
                if (entry != null && treeUri.toString().equals(entry.optString("uri"))) {
                    exists = true;
                    break;
                }
            }
            if (!exists) {
                JSONObject entry = new JSONObject();
                entry.put("uri", treeUri.toString());
                entry.put("name", folderName);
                saved.put(entry);
                getContext().getSharedPreferences("NexaPlayer", Context.MODE_PRIVATE)
                    .edit().putString(STORAGE_FOLDERS_PREF, saved.toString()).apply();
            }

            JSObject response = new JSObject();
            response.put("uri", treeUri.toString());
            response.put("name", folderName);
            response.put("alreadyAdded", exists);
            call.resolve(response);
        } catch (Exception error) {
            call.reject("Storage folder permission could not be saved", error);
        }
    }

    private JSONArray readSavedStorageFolders() {
        String raw = getContext().getSharedPreferences(
            "NexaPlayer", Context.MODE_PRIVATE
        ).getString(STORAGE_FOLDERS_PREF, "[]");
        try {
            return new JSONArray(raw);
        } catch (Exception error) {
            return new JSONArray();
        }
    }

    private String getTreeRootName(Uri treeUri) {
        try {
            String documentId = DocumentsContract.getTreeDocumentId(treeUri);
            Uri documentUri = DocumentsContract.buildDocumentUriUsingTree(
                treeUri, documentId
            );
            try (Cursor cursor = getContext().getContentResolver().query(
                documentUri,
                new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME},
                null, null, null
            )) {
                if (cursor != null && cursor.moveToFirst()) {
                    String name = cursor.getString(0);
                    if (name != null && !name.trim().isEmpty()) return name;
                }
            }
            int colon = documentId.indexOf(':');
            String name = colon >= 0 ? documentId.substring(colon + 1) : documentId;
            return name.isEmpty() ? "Storage Folder" : name;
        } catch (Exception error) {
            return "Storage Folder";
        }
    }

    @PluginMethod
    public void getSavedStorageFolders(PluginCall call) {
        JSArray folders = new JSArray();
        JSONArray saved = readSavedStorageFolders();
        for (int i = 0; i < saved.length(); i++) {
            JSONObject entry = saved.optJSONObject(i);
            if (entry == null) continue;
            JSObject folder = new JSObject();
            folder.put("uri", entry.optString("uri"));
            folder.put("name", entry.optString("name", "Storage Folder"));
            folders.put(folder);
        }
        JSObject response = new JSObject();
        response.put("folders", folders);
        call.resolve(response);
    }

    @PluginMethod
    public void removeStorageFolder(PluginCall call) {
        String targetUri = call.getString("uri");
        if (targetUri == null || targetUri.trim().isEmpty()) {
            call.reject("Storage folder URI is missing");
            return;
        }
        JSONArray saved = readSavedStorageFolders();
        JSONArray updated = new JSONArray();
        try {
            for (int i = 0; i < saved.length(); i++) {
                JSONObject entry = saved.optJSONObject(i);
                if (entry == null) continue;
                if (!targetUri.equals(entry.optString("uri"))) updated.put(entry);
            }
            getContext().getSharedPreferences("NexaPlayer", Context.MODE_PRIVATE)
                .edit().putString(STORAGE_FOLDERS_PREF, updated.toString()).apply();
            try {
                getContext().getContentResolver().releasePersistableUriPermission(
                    Uri.parse(targetUri), Intent.FLAG_GRANT_READ_URI_PERMISSION
                );
            } catch (Exception ignored) {}
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not remove storage folder", error);
        }
    }

    @PluginMethod
    public void listStorageFolder(PluginCall call) {
        String uriString = call.getString("uri");
        if (uriString == null || uriString.trim().isEmpty()) {
            call.reject("Storage folder URI is missing");
            return;
        }
        executor.execute(() -> {
            try {
                Uri treeUri = Uri.parse(uriString);
                JSArray items = new JSArray();
                Set<String> visited = new HashSet<>();
                String rootId = DocumentsContract.getTreeDocumentId(treeUri);
                scanTreeDocuments(treeUri, rootId, "", items, visited, 0);
                JSObject response = new JSObject();
                response.put("items", items);
                call.resolve(response);
            } catch (Exception error) {
                call.reject("Could not read this storage folder. Please grant access again.", error);
            }
        });
    }

    private void scanTreeDocuments(
        Uri treeUri,
        String parentDocumentId,
        String relativePath,
        JSArray results,
        Set<String> visited,
        int depth
    ) throws Exception {
        if (depth > 18 || results.length() >= 10000) return;

        Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(
            treeUri, parentDocumentId
        );
        String[] projection = {
            DocumentsContract.Document.COLUMN_DOCUMENT_ID,
            DocumentsContract.Document.COLUMN_DISPLAY_NAME,
            DocumentsContract.Document.COLUMN_MIME_TYPE,
            DocumentsContract.Document.COLUMN_SIZE,
            DocumentsContract.Document.COLUMN_LAST_MODIFIED
        };

        try (Cursor cursor = getContext().getContentResolver().query(
            childrenUri, projection, null, null,
            DocumentsContract.Document.COLUMN_DISPLAY_NAME + " COLLATE NOCASE ASC"
        )) {
            if (cursor == null) return;

            int idIndex = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_DOCUMENT_ID);
            int nameIndex = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_DISPLAY_NAME);
            int mimeIndex = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_MIME_TYPE);
            int sizeIndex = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_SIZE);
            int modifiedIndex = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_LAST_MODIFIED);

            while (cursor.moveToNext() && results.length() < 10000) {
                String documentId = cursor.getString(idIndex);
                String name = cursor.getString(nameIndex);
                String mime = mimeIndex >= 0 ? cursor.getString(mimeIndex) : null;
                if (documentId == null || name == null) continue;

                String childPath = relativePath.isEmpty()
                    ? name : relativePath + "/" + name;

                if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)) {
                    if (visited.add(documentId)) {
                        scanTreeDocuments(
                            treeUri, documentId, childPath, results, visited, depth + 1
                        );
                    }
                    continue;
                }

                String resolvedMime = mime;
                if (resolvedMime == null || resolvedMime.isEmpty() ||
                    "application/octet-stream".equals(resolvedMime)) {
                    int dot = name.lastIndexOf('.');
                    if (dot >= 0 && dot < name.length() - 1) {
                        String guessed = MimeTypeMap.getSingleton()
                            .getMimeTypeFromExtension(name.substring(dot + 1).toLowerCase());
                        if (guessed != null) resolvedMime = guessed;
                    }
                }

                String lowerName = name.toLowerCase();
                boolean audioFile = resolvedMime != null && resolvedMime.startsWith("audio/");
                boolean videoFile = resolvedMime != null && resolvedMime.startsWith("video/");
                if (!audioFile) audioFile = lowerName.matches(".*\\.(mp3|m4a|aac|wav|ogg|opus|flac|amr|3gp|wma|aiff)$");
                if (!videoFile) videoFile = lowerName.matches(".*\\.(mp4|mkv|webm|avi|mov|3gp|m4v|mpeg|mpg|ts|wmv|flv)$");
                if (!audioFile && !videoFile) continue;

                Uri fileUri = DocumentsContract.buildDocumentUriUsingTree(
                    treeUri, documentId
                );
                JSObject item = new JSObject();
                item.put("uri", fileUri.toString());
                item.put("name", name);
                item.put("size", sizeIndex >= 0 && !cursor.isNull(sizeIndex)
                    ? cursor.getLong(sizeIndex) : 0L);
                item.put("dateAdded", modifiedIndex >= 0 && !cursor.isNull(modifiedIndex)
                    ? cursor.getLong(modifiedIndex) / 1000L : 0L);
                item.put("mimeType", resolvedMime == null
                    ? (audioFile ? "audio/*" : "video/*") : resolvedMime);
                item.put("folderPath", relativePath.isEmpty() ? "Storage" : relativePath);
                item.put("mediaType", audioFile ? "audio" : "video");
                results.put(item);
            }
        }
    }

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
    public void getNativePlaybackSnapshot(PluginCall call) {
        try {
            JSONObject snapshot = MediaPlaybackService.getPlaybackSnapshot();
            JSObject result = new JSObject();
            result.put("uri", snapshot.optString("uri", ""));
            result.put("title", snapshot.optString("title", "Nexa Player"));
            result.put("artist", snapshot.optString("artist", "Your music"));
            result.put("album", snapshot.optString("album", "Nexa Player"));
            result.put("position", snapshot.optLong("position", 0L));
            result.put("duration", snapshot.optLong("duration", 0L));
            result.put("playing", snapshot.optBoolean("playing", false));
            result.put("taskRemoved", snapshot.optBoolean("taskRemoved", false));
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not read native playback state", error);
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
    public void setNativePlaybackQueue(PluginCall call) {
        String queue = call.getString("queue", "[]");
        int index = call.getInt("index", -1);
        Intent intent = new Intent(getContext(), MediaPlaybackService.class);
        intent.setAction(MediaPlaybackService.ACTION_QUEUE);
        intent.putExtra("queue", queue);
        intent.putExtra("index", index);
        try {
            if (Build.VERSION.SDK_INT >= 26) getContext().startForegroundService(intent);
            else getContext().startService(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not update native playback queue", error);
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
                result.put("albumArtist", retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUMARTIST));
                result.put("genre", retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_GENRE));
                result.put("year", retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_YEAR));
                result.put("composer", retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_COMPOSER));
                result.put("track", retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_CD_TRACK_NUMBER));
                result.put("disc", retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DISC_NUMBER));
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

    private static final String UPDATE_CHANNEL = "nexa_app_update";
    private static final int UPDATE_NOTICE = 7702;
    private volatile long watching = -1;

    private android.content.SharedPreferences updatePrefs() {
        return getContext().getSharedPreferences("nexa_update", Context.MODE_PRIVATE);
    }

    private android.app.DownloadManager downloads() {
        return (android.app.DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
    }

    @PluginMethod
    public void downloadAppUpdate(PluginCall call) {
        String url = call.getString("url");
        String version = call.getString("version", "");
        if (url == null || !url.startsWith("https://github.com/")) {
            call.reject("Invalid APK download URL");
            return;
        }
        try {
            long old = updatePrefs().getLong("id", -1);
            if (old >= 0) downloads().remove(old);
            android.app.DownloadManager.Request request =
                new android.app.DownloadManager.Request(Uri.parse(url));
            request.setTitle("Nexa Player Update");
            request.setMimeType("application/vnd.android.package-archive");
            // The app posts its own notification with a progress bar.
            request.setNotificationVisibility(android.app.DownloadManager.Request.VISIBILITY_HIDDEN);
            request.setDestinationInExternalFilesDir(getContext(),
                android.os.Environment.DIRECTORY_DOWNLOADS, "Nexa-Player-" + System.currentTimeMillis() + ".apk");
            long id = downloads().enqueue(request);
            updatePrefs().edit().putLong("id", id).putString("version", version).apply();
            watch(id);
            JSObject result = new JSObject();
            result.put("downloadId", id);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not start APK download", error);
        }
    }

    private JSObject updateState(long id) {
        JSObject result = new JSObject();
        result.put("status", "none");
        result.put("progress", 0);
        if (id < 0) return result;
        try (android.database.Cursor cursor = downloads().query(
                new android.app.DownloadManager.Query().setFilterById(id))) {
            if (cursor == null || !cursor.moveToFirst()) return result;
            int status = cursor.getInt(cursor.getColumnIndexOrThrow(android.app.DownloadManager.COLUMN_STATUS));
            long done = cursor.getLong(cursor.getColumnIndexOrThrow(android.app.DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
            long total = cursor.getLong(cursor.getColumnIndexOrThrow(android.app.DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
            result.put("progress", total > 0 ? (int) (done * 100 / total) : 0);
            result.put("status", status == android.app.DownloadManager.STATUS_SUCCESSFUL ? "done"
                : status == android.app.DownloadManager.STATUS_FAILED ? "failed" : "downloading");
        }
        return result;
    }

    @PluginMethod
    public void getUpdateStatus(PluginCall call) {
        long id = updatePrefs().getLong("id", -1);
        JSObject result = updateState(id);
        result.put("version", updatePrefs().getString("version", ""));
        if ("downloading".equals(result.getString("status"))) watch(id);
        call.resolve(result);
    }

    /** Keeps the notification bar in step with the download. */
    private synchronized void watch(long id) {
        if (watching == id) return;
        watching = id;
        new Thread(() -> {
            android.app.NotificationManager manager =
                (android.app.NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            if (Build.VERSION.SDK_INT >= 26) {
                manager.createNotificationChannel(new android.app.NotificationChannel(
                    UPDATE_CHANNEL, "App update", android.app.NotificationManager.IMPORTANCE_LOW));
            }
            while (watching == id) {
                JSObject state = updateState(id);
                String status = state.getString("status");
                int percent = state.optInt("progress", 0);
                if ("none".equals(status)) { manager.cancel(UPDATE_NOTICE); break; }
                boolean running = "downloading".equals(status);
                androidx.core.app.NotificationCompat.Builder notice =
                    new androidx.core.app.NotificationCompat.Builder(getContext(), UPDATE_CHANNEL)
                        .setSmallIcon(running ? android.R.drawable.stat_sys_download : android.R.drawable.stat_sys_download_done)
                        .setContentTitle("Nexa Player আপডেট")
                        .setContentText(running ? "ডাউনলোড হচ্ছে… " + percent + "%"
                            : "done".equals(status) ? "ডাউনলোড সম্পন্ন, ইন্সটল করতে চাপুন" : "ডাউনলোড ব্যর্থ হয়েছে")
                        .setOnlyAlertOnce(true)
                        .setOngoing(running)
                        .setAutoCancel(!running);
                if (running) notice.setProgress(100, percent, percent == 0).setTimeoutAfter(60000);
                Intent open = getContext().getPackageManager().getLaunchIntentForPackage(getContext().getPackageName());
                notice.setContentIntent(android.app.PendingIntent.getActivity(getContext(), 0, open,
                    android.app.PendingIntent.FLAG_UPDATE_CURRENT | android.app.PendingIntent.FLAG_IMMUTABLE));
                manager.notify(UPDATE_NOTICE, notice.build());
                if (!running) break;
                try { Thread.sleep(800); } catch (InterruptedException stop) { break; }
            }
            if (watching == id) watching = -1;
        }, "Nexa-Update-Progress").start();
    }

    @PluginMethod
    public void installUpdate(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= 26 && !getContext().getPackageManager().canRequestPackageInstalls()) {
                getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName())));
                call.reject("অনুমতি চালু করে ফিরে এসে আবার Install চাপুন");
                return;
            }
            Uri apk = downloads().getUriForDownloadedFile(updatePrefs().getLong("id", -1));
            if (apk == null) {
                call.reject("ডাউনলোড করা ফাইল পাওয়া যায়নি");
                return;
            }
            Intent install = new Intent(Intent.ACTION_VIEW);
            install.setDataAndType(apk, "application/vnd.android.package-archive");
            install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(install);
            call.resolve();
        } catch (Exception error) {
            call.reject("ইন্সটল শুরু করা যায়নি", error);
        }
    }


    // Audio output discovery and Android system route controls.
    @PluginMethod
    public void getAudioOutputInfo(PluginCall call) {
        try {
            AudioManager manager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            JSObject result = new JSObject();
            JSArray outputs = new JSArray();
            String activeName = Build.VERSION.SDK_INT >= 30 ? "System-managed audio output" : "Check Android audio output";
            if (Build.VERSION.SDK_INT >= 30) {
                try {
                    MediaRouter2 router = MediaRouter2.getInstance(getContext());
                    List<MediaRoute2Info> selected = router.getSystemController().getSelectedRoutes();
                    if (selected != null && !selected.isEmpty()) {
                        CharSequence name = selected.get(0).getName();
                        if (name != null && name.length() > 0) activeName = name.toString();
                    }
                } catch (Exception ignored) {}
            }
            AudioDeviceInfo[] devices = manager.getDevices(AudioManager.GET_DEVICES_OUTPUTS);
            for (AudioDeviceInfo device : devices) {
                JSObject item = new JSObject();
                item.put("id", device.getId());
                item.put("name", device.getProductName() == null ? "Audio device" : device.getProductName().toString());
                item.put("type", audioDeviceTypeName(device.getType()));
                item.put("active", device.getProductName() != null && activeName.equalsIgnoreCase(device.getProductName().toString()));
                outputs.put(item);
            }
            result.put("activeName", activeName);
            result.put("outputs", outputs);
            result.put("volume", manager.getStreamVolume(AudioManager.STREAM_MUSIC));
            result.put("maxVolume", manager.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
            result.put("bluetoothSettingsAvailable", true);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not read audio output devices", error);
        }
    }

    private String audioDeviceTypeName(int type) {
        switch (type) {
            case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER: return "Phone speaker";
            case AudioDeviceInfo.TYPE_BUILTIN_EARPIECE: return "Earpiece";
            case AudioDeviceInfo.TYPE_WIRED_HEADPHONES: return "Wired headphones";
            case AudioDeviceInfo.TYPE_WIRED_HEADSET: return "Wired headset";
            case AudioDeviceInfo.TYPE_USB_DEVICE:
            case AudioDeviceInfo.TYPE_USB_HEADSET:
            case AudioDeviceInfo.TYPE_USB_ACCESSORY: return "USB audio";
            case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP: return "Bluetooth audio";
            case AudioDeviceInfo.TYPE_BLUETOOTH_SCO: return "Bluetooth headset";
            case AudioDeviceInfo.TYPE_BLE_HEADSET:
            case AudioDeviceInfo.TYPE_BLE_SPEAKER: return "Bluetooth LE audio";
            case AudioDeviceInfo.TYPE_HDMI:
            case AudioDeviceInfo.TYPE_HDMI_ARC:
            case AudioDeviceInfo.TYPE_HDMI_EARC: return "HDMI audio";
            case AudioDeviceInfo.TYPE_LINE_ANALOG:
            case AudioDeviceInfo.TYPE_LINE_DIGITAL: return "Line out";
            default: return "Other audio device";
        }
    }

    @PluginMethod
    public void showAudioOutputSwitcher(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                MediaRouter2 router = MediaRouter2.getInstance(getContext());
                boolean shown = router.showSystemOutputSwitcher();
                if (!shown) {
                    Intent fallback = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS);
                    fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(fallback);
                }
                JSObject result = new JSObject();
                result.put("shown", shown);
                result.put("systemSwitcher", true);
                call.resolve(result);
            } else {
                Intent intent = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
                JSObject result = new JSObject();
                result.put("shown", true);
                result.put("systemSwitcher", false);
                call.resolve(result);
            }
        } catch (Exception error) {
            call.reject("Could not open Android audio output selector", error);
        }
    }

    @PluginMethod
    public void openBluetoothSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not open Bluetooth settings", error);
        }
    }

    @PluginMethod
    public void setMusicStreamVolume(PluginCall call) {
        try {
            int value = call.getInt("value", -1);
            AudioManager manager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            int max = manager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            if (value < 0 || value > max) {
                call.reject("Volume value is outside the allowed range");
                return;
            }
            manager.setStreamVolume(AudioManager.STREAM_MUSIC, value, 0);
            JSObject result = new JSObject();
            result.put("volume", manager.getStreamVolume(AudioManager.STREAM_MUSIC));
            result.put("maxVolume", max);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not change media volume", error);
        }
    }


    @PluginMethod
    public void saveRingtone(PluginCall call) {
        String encoded = call.getString("base64");
        String requestedName = call.getString("name", "Nexa Ringtone");
        if (encoded == null || encoded.isEmpty()) {
            call.reject("Ringtone audio data is missing");
            return;
        }
        executor.execute(() -> {
            Uri savedUri = null;
            try {
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
                    call.reject("Ringtone export requires Android 10 or later");
                    return;
                }
                byte[] audioBytes = Base64.decode(encoded, Base64.DEFAULT);
                if (audioBytes.length < 44 || audioBytes.length > 20 * 1024 * 1024) {
                    call.reject("Ringtone file size is invalid");
                    return;
                }
                String safeName = requestedName.replaceAll("[^A-Za-z0-9._ -]", "_").trim();
                if (safeName.isEmpty()) safeName = "Nexa Ringtone";
                if (!safeName.toLowerCase().endsWith(".wav")) safeName += ".wav";

                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeName);
                values.put(MediaStore.MediaColumns.MIME_TYPE, "audio/wav");
                values.put(MediaStore.MediaColumns.RELATIVE_PATH,
                    Environment.DIRECTORY_RINGTONES + "/Nexa Player");
                values.put(MediaStore.MediaColumns.IS_PENDING, 1);
                values.put(MediaStore.Audio.Media.IS_RINGTONE, 1);
                values.put(MediaStore.Audio.Media.IS_NOTIFICATION, 0);
                values.put(MediaStore.Audio.Media.IS_ALARM, 0);
                values.put(MediaStore.Audio.Media.IS_MUSIC, 0);

                ContentResolver resolver = getContext().getContentResolver();
                savedUri = resolver.insert(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, values);
                if (savedUri == null) throw new IllegalStateException("Could not create ringtone file");
                try (java.io.OutputStream output = resolver.openOutputStream(savedUri, "w")) {
                    if (output == null) throw new IllegalStateException("Could not write ringtone file");
                    output.write(audioBytes);
                    output.flush();
                }
                ContentValues complete = new ContentValues();
                complete.put(MediaStore.MediaColumns.IS_PENDING, 0);
                resolver.update(savedUri, complete, null, null);

                JSObject result = new JSObject();
                result.put("uri", savedUri.toString());
                result.put("name", safeName);
                result.put("bytes", audioBytes.length);
                call.resolve(result);
            } catch (Exception error) {
                if (savedUri != null) {
                    try { getContext().getContentResolver().delete(savedUri, null, null); }
                    catch (Exception ignored) {}
                }
                call.reject("রিংটোন সংরক্ষণ করা যায়নি: " + error.getMessage(), error);
            }
        });
    }

    @PluginMethod
    public void setDefaultRingtone(PluginCall call) {
        String uriString = call.getString("uri");
        if (uriString == null || uriString.trim().isEmpty()) {
            call.reject("Saved ringtone URI is missing");
            return;
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
                !Settings.System.canWrite(getContext())) {
                Intent settingsIntent = new Intent(
                    Settings.ACTION_MANAGE_WRITE_SETTINGS,
                    Uri.parse("package:" + getContext().getPackageName())
                );
                settingsIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(settingsIntent);
                JSObject result = new JSObject();
                result.put("permissionRequired", true);
                call.resolve(result);
                return;
            }
            Uri ringtoneUri = Uri.parse(uriString);
            RingtoneManager.setActualDefaultRingtoneUri(
                getContext(), RingtoneManager.TYPE_RINGTONE, ringtoneUri
            );
            JSObject result = new JSObject();
            result.put("permissionRequired", false);
            result.put("success", true);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Default ringtone সেট করা যায়নি", error);
        }
    }

    @PluginMethod
    public void getAppVersion(PluginCall call) {
        try {
            android.content.pm.PackageInfo info;
            if (Build.VERSION.SDK_INT >= 33) {
                info = getContext().getPackageManager().getPackageInfo(
                    getContext().getPackageName(),
                    android.content.pm.PackageManager.PackageInfoFlags.of(0)
                );
            } else {
                info = getContext().getPackageManager().getPackageInfo(
                    getContext().getPackageName(), 0
                );
            }
            JSObject result = new JSObject();
            result.put("versionName", info.versionName == null ? "" : info.versionName);
            result.put("versionCode", Build.VERSION.SDK_INT >= 28
                ? info.getLongVersionCode()
                : info.versionCode);
            result.put("abi", Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "");
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not read installed app version", error);
        }
    }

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


    // Read one URL shared into Nexa Player from Android's Share Sheet.
    @PluginMethod
    public void getSharedUrl(PluginCall call) {
        try {
            Activity activity = getActivity();
            if (activity == null) {
                call.resolve(new JSObject());
                return;
            }
            Intent intent = activity.getIntent();
            String shared = null;
            if (intent != null) {
                Uri data = intent.getData();
                if (data != null && ("http".equalsIgnoreCase(data.getScheme()) ||
                    "https".equalsIgnoreCase(data.getScheme()))) {
                    shared = data.toString();
                }
                if (shared == null) {
                    String text = intent.getStringExtra(Intent.EXTRA_TEXT);
                    if (text != null) {
                        java.util.regex.Matcher matcher = java.util.regex.Pattern
                            .compile("https?://[^\\s<>\\\"']+", java.util.regex.Pattern.CASE_INSENSITIVE)
                            .matcher(text);
                        if (matcher.find()) shared = matcher.group();
                    }
                }
                intent.setData(null);
                intent.removeExtra(Intent.EXTRA_TEXT);
                intent.setAction(Intent.ACTION_MAIN);
                activity.setIntent(intent);
            }
            JSObject result = new JSObject();
            if (shared != null) result.put("url", shared);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not read shared URL", error);
        }
    }

    // Download only a direct, ordinary media file URL. No page scraping,
    // playlist/manifest extraction, authentication bypass or DRM handling.
    @PluginMethod
    public void downloadDirectMedia(PluginCall call) {
        String rawUrl = call.getString("url");
        if (rawUrl == null || rawUrl.trim().isEmpty()) {
            call.reject("ডাউনলোড লিংক দিন");
            return;
        }
        try {
            Uri uri = Uri.parse(rawUrl.trim());
            String scheme = uri.getScheme();
            if (!("https".equalsIgnoreCase(scheme) || "http".equalsIgnoreCase(scheme)) ||
                uri.getHost() == null) {
                call.reject("শুধু বৈধ HTTP বা HTTPS মিডিয়া লিংক ব্যবহার করুন");
                return;
            }
            String host = uri.getHost().toLowerCase(java.util.Locale.ROOT);
            if (host.equals("youtube.com") || host.endsWith(".youtube.com") ||
                host.equals("youtu.be") || host.equals("youtube-nocookie.com") ||
                host.endsWith(".youtube-nocookie.com")) {
                call.reject("YouTube লিংক থেকে Nexa Player দিয়ে সরাসরি ডাউনলোড সমর্থিত নয়");
                return;
            }

            String path = uri.getPath() == null ? "" : uri.getPath();
            int slash = path.lastIndexOf('/');
            String fileName = slash >= 0 ? path.substring(slash + 1) : path;
            try { fileName = Uri.decode(fileName); } catch (Exception ignored) {}
            fileName = fileName.replaceAll("[^A-Za-z0-9._ -]", "_");
            if (fileName.isEmpty() || fileName.equals(".") || fileName.equals("..")) {
                fileName = "Nexa_Media_" + System.currentTimeMillis();
            }
            String lower = fileName.toLowerCase(java.util.Locale.ROOT);
            String mime;
            if (lower.matches(".*\\.(mp3|m4a|aac|wav|ogg|opus|flac|amr|wma)$")) {
                mime = lower.endsWith(".mp3") ? "audio/mpeg" :
                    lower.endsWith(".m4a") ? "audio/mp4" :
                    lower.endsWith(".aac") ? "audio/aac" :
                    lower.endsWith(".wav") ? "audio/wav" :
                    lower.endsWith(".ogg") || lower.endsWith(".opus") ? "audio/ogg" :
                    lower.endsWith(".flac") ? "audio/flac" :
                    lower.endsWith(".amr") ? "audio/amr" :
                    "audio/x-ms-wma";
            } else if (lower.matches(".*\\.(mp4|webm|mkv|mov|m4v|mpeg|mpg|3gp|avi)$")) {
                mime = lower.endsWith(".webm") ? "video/webm" :
                    lower.endsWith(".mkv") ? "video/x-matroska" :
                    lower.endsWith(".mov") ? "video/quicktime" :
                    lower.endsWith(".3gp") ? "video/3gpp" :
                    "video/mp4";
            } else {
                // Extensionless/CDN URLs are allowed; DownloadManager will use
                // the server response headers to determine the content type.
                mime = "application/octet-stream";
                if (!lower.contains(".")) fileName += ".media";
            }

            android.app.DownloadManager manager = (android.app.DownloadManager)
                getContext().getSystemService(Context.DOWNLOAD_SERVICE);
            if (manager == null) {
                call.reject("Android Download Manager পাওয়া যায়নি");
                return;
            }
            android.app.DownloadManager.Request request =
                new android.app.DownloadManager.Request(uri);
            request.setTitle(fileName);
            request.setDescription("Nexa Player • Downloads");
            request.setMimeType(mime);
            request.setNotificationVisibility(
                android.app.DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED
            );
            File downloadFolder = new File(
                Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
                "Nexa Player"
            );
            if (!downloadFolder.exists() && !downloadFolder.mkdirs()) {
                call.reject("Downloads/Nexa Player ফোল্ডার তৈরি করা যায়নি");
                return;
            }
            request.setDestinationInExternalPublicDir(
                Environment.DIRECTORY_DOWNLOADS, "Nexa Player/" + fileName
            );
            request.setAllowedOverMetered(true);
            request.setAllowedOverRoaming(false);
            long id = manager.enqueue(request);
            JSObject result = new JSObject();
            result.put("downloadId", id);
            result.put("fileName", fileName);
            result.put("mimeType", mime);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("ডাউনলোড শুরু করা যায়নি: " + error.getMessage(), error);
        }
    }

}
