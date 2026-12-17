package com.willian.nextnote;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.provider.MediaStore;

import androidx.documentfile.provider.DocumentFile;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.TimeUnit;

/** Grava a cópia dos dados na pasta escolhida (ou em Documentos/NextNote/Backups) e agenda a repetição. */
final class BackupCore {
    static final String WORK = "nn_backup";
    static final String DEFAULT_PATH = "Documents/NextNote/Backups/";

    static final class Result {
        boolean ok;
        String msg;
        long at;
    }

    private BackupCore() {}

    static String folderName(Context c) {
        String t = NN.sp(c).getString("bk_tree", null);
        if (t == null) return "";
        try {
            DocumentFile d = DocumentFile.fromTreeUri(c, Uri.parse(t));
            return d != null && d.getName() != null ? d.getName() : "Pasta escolhida";
        } catch (Exception e) {
            return "Pasta escolhida";
        }
    }

    static Result run(Context c) {
        Result r = new Result();
        SharedPreferences sp = NN.sp(c);
        r.at = System.currentTimeMillis();
        File src = new File(c.getFilesDir(), "mirror.json");
        try {
            if (!src.exists() || src.length() == 0) throw new Exception("ainda não há dados para salvar");
            String name = "NextNote-" + new SimpleDateFormat("yyyy-MM-dd_HH-mm-ss", Locale.US).format(new Date(r.at)) + ".json";
            int keep = sp.getInt("bk_keep", 10);
            String tree = sp.getString("bk_tree", null);
            if (tree != null) saveToTree(c, Uri.parse(tree), name, src, keep);
            else saveToDocuments(c, name, src, keep);
            r.ok = true;
            r.msg = "Backup concluído";
        } catch (Exception e) {
            r.ok = false;
            r.msg = e.getMessage() == null ? "Falhou" : e.getMessage();
        }
        if (r.ok) sp.edit().putLong("bk_last", r.at).putString("bk_msg", r.msg).apply();
        else sp.edit().putString("bk_msg", "Falhou: " + r.msg).apply();
        return r;
    }

    private static void copy(InputStream in, OutputStream out) throws Exception {
        byte[] buf = new byte[64 * 1024];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        out.flush();
    }

    private static void saveToTree(Context c, Uri tree, String name, File src, int keep) throws Exception {
        DocumentFile dir = DocumentFile.fromTreeUri(c, tree);
        if (dir == null || !dir.canWrite()) throw new Exception("sem permissão na pasta; escolha a pasta de novo");
        DocumentFile f = dir.createFile("application/json", name);
        if (f == null) throw new Exception("não foi possível criar o arquivo na pasta");
        try (InputStream in = new FileInputStream(src); OutputStream out = c.getContentResolver().openOutputStream(f.getUri())) {
            if (out == null) throw new Exception("não foi possível gravar");
            copy(in, out);
        }
        List<DocumentFile> mine = new ArrayList<>();
        for (DocumentFile x : dir.listFiles()) {
            String n = x.getName();
            if (n != null && n.startsWith("NextNote-") && n.endsWith(".json")) mine.add(x);
        }
        Collections.sort(mine, (a, b) -> b.getName().compareTo(a.getName()));
        for (int i = keep; i < mine.size(); i++) {
            try {
                mine.get(i).delete();
            } catch (Exception ignored) {
            }
        }
    }

    private static void saveToDocuments(Context c, String name, File src, int keep) throws Exception {
        ContentResolver cr = c.getContentResolver();
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        v.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, DEFAULT_PATH);
        v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri files = MediaStore.Files.getContentUri("external");
        Uri u = cr.insert(files, v);
        if (u == null) throw new Exception("não foi possível criar o arquivo em Documentos");
        try (InputStream in = new FileInputStream(src); OutputStream out = cr.openOutputStream(u)) {
            if (out == null) throw new Exception("não foi possível gravar");
            copy(in, out);
        }
        ContentValues done = new ContentValues();
        done.put(MediaStore.MediaColumns.IS_PENDING, 0);
        cr.update(u, done, null, null);

        // mantém só as últimas cópias
        List<Long> ids = new ArrayList<>();
        try (Cursor q = cr.query(files, new String[]{MediaStore.MediaColumns._ID},
                MediaStore.MediaColumns.RELATIVE_PATH + "=? AND " + MediaStore.MediaColumns.DISPLAY_NAME + " LIKE ?",
                new String[]{DEFAULT_PATH, "NextNote-%.json"}, MediaStore.MediaColumns.DISPLAY_NAME + " DESC")) {
            while (q != null && q.moveToNext()) ids.add(q.getLong(0));
        }
        for (int i = keep; i < ids.size(); i++) {
            try {
                cr.delete(ContentUris.withAppendedId(files, ids.get(i)), null, null);
            } catch (Exception ignored) {
            }
        }
    }

    /** (Re)agenda a repetição conforme a configuração salva. */
    static void schedule(Context c) {
        SharedPreferences sp = NN.sp(c);
        WorkManager wm = WorkManager.getInstance(c);
        if (!sp.getBoolean("bk_on", false)) {
            wm.cancelUniqueWork(WORK);
            return;
        }
        long period, delay;
        if ("daily".equals(sp.getString("bk_mode", "interval"))) {
            period = TimeUnit.HOURS.toMillis(24);
            String[] t = sp.getString("bk_time", "22:00").split(":");
            Calendar cal = Calendar.getInstance();
            cal.set(Calendar.HOUR_OF_DAY, Integer.parseInt(t[0]));
            cal.set(Calendar.MINUTE, Integer.parseInt(t[1]));
            cal.set(Calendar.SECOND, 0);
            cal.set(Calendar.MILLISECOND, 0);
            if (cal.getTimeInMillis() <= System.currentTimeMillis() + 60000) cal.add(Calendar.DAY_OF_MONTH, 1);
            delay = cal.getTimeInMillis() - System.currentTimeMillis();
        } else {
            period = TimeUnit.HOURS.toMillis(Math.max(1, sp.getInt("bk_hours", 6)));
            long last = sp.getLong("bk_last", 0);
            delay = last == 0 ? period : Math.max(60000, last + period - System.currentTimeMillis());
        }
        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(BackupWorker.class, period, TimeUnit.MILLISECONDS)
                .setInitialDelay(delay, TimeUnit.MILLISECONDS).build();
        wm.enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.CANCEL_AND_REENQUEUE, req);
    }
}
