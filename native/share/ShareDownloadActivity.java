package com.nexaplayer.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.widget.Toast;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Small popup shown over YouTube, Facebook etc. when a link is shared to Nexa Player. */
public class ShareDownloadActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        String text = getIntent().getStringExtra(Intent.EXTRA_TEXT);
        Matcher match = Pattern.compile("https?://\\S+").matcher(text == null ? "" : text);
        if (!match.find()) {
            Toast.makeText(this, "কোনো লিংক পাওয়া যায়নি", Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        String url = match.group();
        String[] labels = {"🎬  ভিডিও 360p", "🎬  ভিডিও 720p", "🎬  ভিডিও 1080p", "🎬  সেরা মানের ভিডিও",
            "🎵  অডিও M4A", "🎵  অডিও MP3"};
        String[] formats = {"360", "720", "1080", "best", "m4a", "mp3"};
        new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setTitle("Nexa Player দিয়ে ডাউনলোড")
            .setItems(labels, (dialog, which) -> {
                Intent job = new Intent(this, ShareDownloadService.class)
                    .putExtra("url", url).putExtra("format", formats[which]);
                if (Build.VERSION.SDK_INT >= 26) startForegroundService(job);
                else startService(job);
                Toast.makeText(this, "ডাউনলোড শুরু হয়েছে, নোটিফিকেশনে দেখুন", Toast.LENGTH_SHORT).show();
            })
            .setNegativeButton("বাতিল", null)
            .setOnDismissListener(dialog -> finish())
            .show();
    }
}
