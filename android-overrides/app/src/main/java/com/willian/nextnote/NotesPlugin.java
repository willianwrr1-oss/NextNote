package com.willian.nextnote;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Window;

import androidx.activity.result.ActivityResult;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.documentfile.provider.DocumentFile;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.BufferedWriter;
import java.io.Writer;
import java.nio.charset.StandardCharsets;

/** Ponte entre o app web e os recursos do Android: backup, arquivos, alarmes, widgets e barras. */
@CapacitorPlugin(
        name = "NotesNative",
        permissions = {@Permission(alias = "notif", strings = {Manifest.permission.POST_NOTIFICATIONS})}
)
public class NotesPlugin extends Plugin {
    private JSONObject firstLaunch;
    private Writer mirrorOut;
    private Uri exportUri;
    private OutputStream exportOut;
    private String exportName;

    @Override
    public void load() {
        firstLaunch = NN.launchFrom(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        JSONObject l = NN.launchFrom(intent);
        if (l != null) {
            try {
                notifyListeners("launch", new JSObject(l.toString()), true);
            } catch (Exception ignored) {
            }
        }
    }

    // ------------------------------------------------------------------ informações
    @PluginMethod
    public void getInfo(PluginCall call) {
        try {
            Context c = getContext();
            PackageInfo pi = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            JSObject r = new JSObject();
            r.put("model", Build.MANUFACTURER + " " + Build.MODEL);
            r.put("release", Build.VERSION.RELEASE);
            r.put("sdk", Build.VERSION.SDK_INT);
            r.put("version", pi.versionName);
            r.put("lastUpdate", pi.lastUpdateTime);
            r.put("firstInstall", pi.firstInstallTime);
            call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    // ------------------------------------------------------------------ cópia dos dados para o backup agendado
    @PluginMethod
    public void mirrorBegin(PluginCall call) {
        try {
            if (mirrorOut != null) mirrorOut.close();
            File tmp = new File(getContext().getFilesDir(), "mirror.tmp");
            mirrorOut = new BufferedWriter(new OutputStreamWriter(new FileOutputStream(tmp), StandardCharsets.UTF_8), 64 * 1024);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void mirrorAppend(PluginCall call) {
        try {
            String d = call.getString("data", "");
            mirrorOut.write(d);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void mirrorEnd(PluginCall call) {
        try {
            mirrorOut.close();
            mirrorOut = null;
            File dir = getContext().getFilesDir();
            File tmp = new File(dir, "mirror.tmp"), dst = new File(dir, "mirror.json");
            if (dst.exists()) dst.delete();
            if (!tmp.renameTo(dst)) throw new Exception("não foi possível gravar a cópia");
            NN.sp(getContext()).edit().putLong("mirror_at", System.currentTimeMillis()).apply();
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    // ------------------------------------------------------------------ backup
    @PluginMethod
    public void backupStatus(PluginCall call) {
        android.content.SharedPreferences sp = NN.sp(getContext());
        JSObject r = new JSObject();
        r.put("lastAt", sp.getLong("bk_last", 0));
        r.put("lastMsg", sp.getString("bk_msg", ""));
        r.put("folderName", BackupCore.folderName(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void backupPickFolder(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
        startActivityForResult(call, i, "pickResult");
    }

    @ActivityCallback
    private void pickResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("cancelado");
            return;
        }
        try {
            Uri tree = result.getData().getData();
            getContext().getContentResolver().takePersistableUriPermission(tree,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            NN.sp(getContext()).edit().putString("bk_tree", tree.toString()).apply();
            JSObject r = new JSObject();
            r.put("uri", tree.toString());
            r.put("name", BackupCore.folderName(getContext()));
            call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void backupUseDefault(PluginCall call) {
        NN.sp(getContext()).edit().remove("bk_tree").apply();
        call.resolve();
    }

    @PluginMethod
    public void backupConfigure(PluginCall call) {
        android.content.SharedPreferences.Editor e = NN.sp(getContext()).edit();
        e.putBoolean("bk_on", Boolean.TRUE.equals(call.getBoolean("enabled", false)));
        e.putString("bk_mode", call.getString("mode", "interval"));
        e.putInt("bk_hours", Math.max(1, call.getInt("hours", 6)));
        e.putString("bk_time", call.getString("time", "22:00"));
        e.putInt("bk_keep", Math.max(1, call.getInt("keep", 10)));
        e.apply();
        BackupCore.schedule(getContext());
        call.resolve();
    }

    @PluginMethod
    public void backupRun(PluginCall call) {
        final PluginCall c = call;
        getBridge().execute(() -> {
            BackupCore.Result r = BackupCore.run(getContext());
            JSObject o = new JSObject();
            o.put("ok", r.ok);
            o.put("msg", r.msg);
            o.put("at", r.at);
            c.resolve(o);
        });
    }

    // ------------------------------------------------------------------ exportar arquivo (PDF, JSON...) para Documentos/NextNote
    @PluginMethod
    public void exportBegin(PluginCall call) {
        try {
            closeExportQuietly();
            exportName = call.getString("name", "arquivo");
            String mime = call.getString("mime", "application/octet-stream");
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, exportName);
            v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, "Documents/NextNote");
            v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            ContentResolver cr = getContext().getContentResolver();
            exportUri = cr.insert(MediaStore.Files.getContentUri("external"), v);
            if (exportUri == null) throw new Exception("não foi possível criar o arquivo");
            exportOut = cr.openOutputStream(exportUri);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void exportAppend(PluginCall call) {
        try {
            byte[] b = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
            exportOut.write(b);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void exportEnd(PluginCall call) {
        try {
            exportOut.flush();
            exportOut.close();
            exportOut = null;
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.IS_PENDING, 0);
            ContentResolver cr = getContext().getContentResolver();
            cr.update(exportUri, v, null, null);
            JSObject r = new JSObject();
            r.put("uri", exportUri.toString());
            r.put("where", "Documentos/NextNote/" + exportName);
            if (Boolean.TRUE.equals(call.getBoolean("share", false))) {
                String type = cr.getType(exportUri);
                Intent s = new Intent(Intent.ACTION_SEND);
                s.setType(type == null ? "*/*" : type);
                s.putExtra(Intent.EXTRA_STREAM, exportUri);
                s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                Intent ch = Intent.createChooser(s, "Compartilhar");
                ch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(ch);
            }
            exportUri = null;
            call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    private void closeExportQuietly() {
        try {
            if (exportOut != null) exportOut.close();
        } catch (Exception ignored) {
        }
        exportOut = null;
    }

    // ------------------------------------------------------------------ lembretes e notificações
    @PluginMethod
    public void remindersSync(PluginCall call) {
        try {
            JSArray items = call.getArray("items");
            ReminderScheduler.sync(getContext(), items == null ? new org.json.JSONArray() : items);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void notifPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notif") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("notif", call, "notifResult");
        } else {
            resolveNotif(call);
        }
    }

    @PermissionCallback
    private void notifResult(PluginCall call) {
        resolveNotif(call);
    }

    private void resolveNotif(PluginCall call) {
        JSObject r = new JSObject();
        boolean ok = Build.VERSION.SDK_INT < 33 || getPermissionState("notif") == com.getcapacitor.PermissionState.GRANTED;
        r.put("granted", ok);
        if (Build.VERSION.SDK_INT >= 31) {
            AlarmManager am = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
            r.put("exactAlarms", am.canScheduleExactAlarms());
        }
        call.resolve(r);
    }

    @PluginMethod
    public void takePending(PluginCall call) {
        JSObject r = new JSObject();
        try {
            r.put("actions", new JSArray(NN.takePending(getContext()).toString()));
            if (firstLaunch != null) r.put("launch", new JSObject(firstLaunch.toString()));
        } catch (Exception ignored) {
        }
        firstLaunch = null;
        call.resolve(r);
    }

    // ------------------------------------------------------------------ widgets
    @PluginMethod
    public void widgetsSync(PluginCall call) {
        NN.sp(getContext()).edit().putString("wd_snapshot", call.getString("json", "{}")).apply();
        WidgetBase.refreshAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void pinWidget(PluginCall call) {
        Class<?> cls = WidgetBase.classFor(call.getString("kind", "agenda"));
        AppWidgetManager m = AppWidgetManager.getInstance(getContext());
        if (cls == null || !m.isRequestPinAppWidgetSupported()) {
            call.reject("O seu launcher não permite adicionar widgets por aqui");
            return;
        }
        m.requestPinAppWidget(new ComponentName(getContext(), cls), null, null);
        call.resolve();
    }

    // ------------------------------------------------------------------ barras do sistema
    @PluginMethod
    public void setBars(PluginCall call) {
        final String bg = call.getString("bg", "#ffffff");
        final boolean darkIcons = Boolean.TRUE.equals(call.getBoolean("darkIcons", true));
        getActivity().runOnUiThread(() -> {
            try {
                Window w = getActivity().getWindow();
                w.getDecorView().setBackgroundColor(Color.parseColor(bg));
                WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
                c.setAppearanceLightStatusBars(darkIcons);
                c.setAppearanceLightNavigationBars(darkIcons);
            } catch (Exception ignored) {
            }
        });
        call.resolve();
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(call.getString("url", "")));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }
}
