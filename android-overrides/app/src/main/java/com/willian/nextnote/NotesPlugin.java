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
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.DocumentsContract;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import java.util.ArrayList;
import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.common.model.RemoteModelManager;
import com.google.mlkit.vision.digitalink.DigitalInkRecognition;
import com.google.mlkit.vision.digitalink.DigitalInkRecognitionModel;
import com.google.mlkit.vision.digitalink.DigitalInkRecognitionModelIdentifier;
import com.google.mlkit.vision.digitalink.DigitalInkRecognizer;
import com.google.mlkit.vision.digitalink.DigitalInkRecognizerOptions;
import com.google.mlkit.vision.digitalink.Ink;
import com.google.mlkit.vision.digitalink.RecognitionContext;
import com.google.mlkit.vision.digitalink.WritingArea;
import org.json.JSONArray;
import org.json.JSONObject;
import android.provider.MediaStore;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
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
        permissions = {
                @Permission(alias = "notif", strings = {Manifest.permission.POST_NOTIFICATIONS}),
                @Permission(alias = "mic", strings = {Manifest.permission.RECORD_AUDIO})
        }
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


    // ------------------------------------------------------------------ ditado por voz (reconhecimento do Android, em português)
    private SpeechRecognizer sr;
    private Intent speechIntent;
    private boolean speechOn;
    private int speechErrors;
    private final Handler main = new Handler(Looper.getMainLooper());

    @PluginMethod
    public void speechStart(PluginCall call) {
        if (getPermissionState("mic") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("mic", call, "micResult");
            return;
        }
        beginSpeech(call);
    }

    @PermissionCallback
    private void micResult(PluginCall call) {
        if (getPermissionState("mic") == com.getcapacitor.PermissionState.GRANTED) beginSpeech(call);
        else call.reject("Permita o microfone nas configurações do Android para ditar");
    }

    private void beginSpeech(PluginCall call) {
        if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
            call.reject("Este aparelho não tem reconhecimento de voz. Instale ou ative o app Google");
            return;
        }
        speechOn = true;
        speechErrors = 0;
        getActivity().runOnUiThread(() -> {
            makeRecognizer();
            listenNow();
        });
        call.resolve();
    }

    @PluginMethod
    public void speechStop(PluginCall call) {
        speechOn = false;
        getActivity().runOnUiThread(() -> {
            try {
                if (sr != null) sr.stopListening();
            } catch (Exception ignored) {
            }
            main.postDelayed(this::killRecognizer, 1500);
        });
        call.resolve();
    }

    private void killRecognizer() {
        if (speechOn) return;
        try {
            if (sr != null) {
                sr.cancel();
                sr.destroy();
            }
        } catch (Exception ignored) {
        }
        sr = null;
        notifyListeners("speechState", new JSObject().put("on", false));
    }

    private void makeRecognizer() {
        try {
            if (sr != null) sr.destroy();
        } catch (Exception ignored) {
        }
        sr = SpeechRecognizer.createSpeechRecognizer(getContext());
        speechIntent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        speechIntent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        speechIntent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "pt-BR");
        speechIntent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "pt-BR");
        speechIntent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        speechIntent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        speechIntent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
        speechIntent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L);
        speechIntent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L);
        sr.setRecognitionListener(new RecognitionListener() {
            @Override
            public void onReadyForSpeech(Bundle p) {
                notifyListeners("speechState", new JSObject().put("on", true));
            }

            @Override
            public void onBeginningOfSpeech() {}

            @Override
            public void onRmsChanged(float v) {}

            @Override
            public void onBufferReceived(byte[] b) {}

            @Override
            public void onEndOfSpeech() {}

            @Override
            public void onPartialResults(Bundle b) {
                ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (l != null && !l.isEmpty()) notifyListeners("speechPartial", new JSObject().put("text", l.get(0)));
            }

            @Override
            public void onResults(Bundle b) {
                speechErrors = 0;
                ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (l != null && !l.isEmpty()) notifyListeners("speechFinal", new JSObject().put("text", l.get(0)));
                if (speechOn) main.postDelayed(NotesPlugin.this::listenNow, 120);
                else killRecognizer();
            }

            @Override
            public void onError(int code) {
                if (!speechOn) {
                    killRecognizer();
                    return;
                }
                if (code == SpeechRecognizer.ERROR_NO_MATCH || code == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                    main.postDelayed(NotesPlugin.this::listenNow, 150);
                } else if (code == SpeechRecognizer.ERROR_RECOGNIZER_BUSY) {
                    main.postDelayed(() -> {
                        makeRecognizer();
                        listenNow();
                    }, 600);
                } else if (code == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                    speechOn = false;
                    notifyListeners("speechError", new JSObject().put("message", "Permita o microfone nas configurações do Android"));
                    killRecognizer();
                } else if (++speechErrors > 4) {
                    speechOn = false;
                    notifyListeners("speechError", new JSObject().put("message", "O reconhecimento de voz parou (código " + code + "). Confira a internet ou o pacote de português do Google"));
                    killRecognizer();
                } else {
                    main.postDelayed(() -> {
                        makeRecognizer();
                        listenNow();
                    }, 700);
                }
            }

            @Override
            public void onEvent(int t, Bundle b) {}
        });
    }

    private void listenNow() {
        if (!speechOn || sr == null) return;
        try {
            sr.startListening(speechIntent);
        } catch (Exception e) {
            notifyListeners("speechError", new JSObject().put("message", "Não foi possível iniciar o microfone"));
        }
    }

    @Override
    protected void handleOnDestroy() {
        speechOn = false;
        try {
            if (sr != null) sr.destroy();
        } catch (Exception ignored) {
        }
    }


    // ------------------------------------------------------------------ escrita à mão -> texto (ML Kit Digital Ink)
    private DigitalInkRecognizer inkRec;
    private String inkLang = "";

    @PluginMethod
    public void inkRecognize(PluginCall call) {
        final String lang = call.getString("lang", "pt-BR");
        final JSArray lines = call.getArray("lines");
        if (lines == null || lines.length() == 0) {
            call.reject("Sem escrita para reconhecer");
            return;
        }
        try {
            final DigitalInkRecognitionModelIdentifier id = DigitalInkRecognitionModelIdentifier.fromLanguageTag(lang);
            if (id == null) {
                call.reject("Idioma não suportado: " + lang);
                return;
            }
            final DigitalInkRecognitionModel model = DigitalInkRecognitionModel.builder(id).build();
            final RemoteModelManager mm = RemoteModelManager.getInstance();
            mm.isModelDownloaded(model).addOnSuccessListener(downloaded -> {
                if (downloaded) {
                    runInk(call, lines, model, lang);
                } else {
                    mm.download(model, new DownloadConditions.Builder().build())
                            .addOnSuccessListener(v -> runInk(call, lines, model, lang))
                            .addOnFailureListener(e -> call.reject("Não consegui baixar o idioma português. Conecte à internet e tente de novo."));
                }
            }).addOnFailureListener(e -> call.reject("Falha ao verificar o idioma: " + e.getMessage()));
        } catch (Exception e) {
            call.reject("Falha ao iniciar o reconhecimento: " + e.getMessage());
        }
    }

    private void runInk(PluginCall call, JSArray lines, DigitalInkRecognitionModel model, String lang) {
        try {
            if (inkRec == null || !lang.equals(inkLang)) {
                if (inkRec != null) inkRec.close();
                inkRec = DigitalInkRecognition.getClient(DigitalInkRecognizerOptions.builder(model).build());
                inkLang = lang;
            }
            final int n = lines.length();
            final String[] out = new String[n];
            inkLine(call, lines, 0, out, new JSArray());
        } catch (Exception e) {
            call.reject("Falha no reconhecimento: " + e.getMessage());
        }
    }

    private void inkLine(PluginCall call, JSArray lines, int idx, String[] out, JSArray cands) {
        try {
            if (idx >= lines.length()) {
                JSArray arr = new JSArray();
                for (String t : out) arr.put(t == null ? "" : t);
                JSObject r = new JSObject();
                r.put("lines", arr);
                r.put("cands", cands);
                call.resolve(r);
                return;
            }
            JSONObject line = lines.getJSONObject(idx);
            JSONArray strokes = line.getJSONArray("strokes");
            Ink.Builder ib = Ink.builder();
            for (int i = 0; i < strokes.length(); i++) {
                JSONArray flat = strokes.getJSONArray(i);
                Ink.Stroke.Builder sb = Ink.Stroke.builder();
                for (int k = 0; k + 2 < flat.length(); k += 3) {
                    sb.addPoint(Ink.Point.create((float) flat.getDouble(k), (float) flat.getDouble(k + 1), (long) flat.getDouble(k + 2)));
                }
                ib.addStroke(sb.build());
            }
            RecognitionContext ctx = RecognitionContext.builder()
                    .setPreContext(idx > 0 && out[idx - 1] != null ? (out[idx - 1].length() > 20 ? out[idx - 1].substring(out[idx - 1].length() - 20) : out[idx - 1]) : "")
                    .setWritingArea(new WritingArea((float) line.optDouble("w", 100), (float) line.optDouble("h", 40)))
                    .build();
            inkRec.recognize(ib.build(), ctx).addOnSuccessListener(result -> {
                out[idx] = result.getCandidates().isEmpty() ? "" : result.getCandidates().get(0).getText();
                JSArray cl = new JSArray();
                for (int ci = 0; ci < result.getCandidates().size() && ci < 6; ci++) cl.put(result.getCandidates().get(ci).getText());
                cands.put(cl);
                inkLine(call, lines, idx + 1, out, cands);
            }).addOnFailureListener(e -> call.reject("Falha no reconhecimento: " + e.getMessage()));
        } catch (Exception e) {
            call.reject("Falha ao montar a escrita: " + e.getMessage());
        }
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

    // ------------------------------------------------------------------ atualização do app (APK da Release)
    private volatile boolean updating = false;

    /** Apaga o APK baixado em atualizações anteriores. Chamado ao abrir o app (depois de instalar ou de descartar). */
    @PluginMethod
    public void updateCleanup(PluginCall call) {
        try {
            if (!updating) {
                File dir = new File(getContext().getCacheDir(), "update");
                File[] fs = dir.listFiles();
                if (fs != null) for (File f : fs) f.delete();
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    /** Baixa o APK dentro do app e abre o instalador do Android (a confirmação final é do sistema). */
    @PluginMethod
    public void updateInstall(final PluginCall call) {
        final String url = call.getString("url", "");
        if (url == null || !url.startsWith("https://")) {
            call.reject("Endereço da atualização inválido.");
            return;
        }
        final Context ctx = getContext();
        try {
            if (Build.VERSION.SDK_INT >= 26 && !ctx.getPackageManager().canRequestPackageInstalls()) {
                Intent st = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.getPackageName()));
                st.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(st);
                JSObject r = new JSObject();
                r.put("status", "need_permission");
                call.resolve(r);
                return;
            }
        } catch (Exception e) {
            call.reject("Não foi possível abrir a permissão de instalação: " + e.getMessage());
            return;
        }
        if (updating) {
            call.reject("Já existe um download em andamento.");
            return;
        }
        updating = true;
        new Thread(() -> {
            HttpURLConnection con = null;
            try {
                String cur = url;
                for (int hop = 0; hop < 6; hop++) {
                    con = (HttpURLConnection) new URL(cur).openConnection();
                    con.setInstanceFollowRedirects(false);
                    con.setConnectTimeout(20000);
                    con.setReadTimeout(30000);
                    con.setRequestProperty("Accept", "application/octet-stream");
                    int code = con.getResponseCode();
                    if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                        String loc = con.getHeaderField("Location");
                        con.disconnect();
                        if (loc == null || !loc.startsWith("https://")) throw new Exception("Redirecionamento inválido.");
                        cur = loc;
                        continue;
                    }
                    if (code != 200) throw new Exception("O servidor respondeu " + code + ".");
                    break;
                }
                final long total = con.getContentLengthLong();
                File dir = new File(ctx.getCacheDir(), "update");
                if (!dir.exists()) dir.mkdirs();
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) f.delete();
                File apk = new File(dir, "NextNote.apk");
                long done = 0;
                long lastTick = 0;
                try (InputStream in = con.getInputStream(); FileOutputStream out = new FileOutputStream(apk)) {
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        done += n;
                        long now = System.currentTimeMillis();
                        if (now - lastTick > 250) {
                            lastTick = now;
                            JSObject p = new JSObject();
                            p.put("done", done);
                            p.put("total", total);
                            notifyListeners("updProgress", p);
                        }
                    }
                }
                if (apk.length() < 1000000L) throw new Exception("O arquivo baixado está incompleto.");
                PackageInfo pi = ctx.getPackageManager().getPackageArchiveInfo(apk.getAbsolutePath(), 0);
                if (pi == null || !ctx.getPackageName().equals(pi.packageName)) {
                    apk.delete();
                    throw new Exception("O arquivo baixado não é uma atualização deste app.");
                }
                final Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".updates", apk);
                getActivity().runOnUiThread(() -> {
                    try {
                        Intent i = new Intent(Intent.ACTION_VIEW);
                        i.setDataAndType(uri, "application/vnd.android.package-archive");
                        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                        ctx.startActivity(i);
                        JSObject r = new JSObject();
                        r.put("status", "installing");
                        call.resolve(r);
                    } catch (Exception e) {
                        call.reject("Não foi possível abrir o instalador: " + e.getMessage());
                    }
                });
            } catch (final Exception e) {
                getActivity().runOnUiThread(() -> call.reject(e.getMessage() == null ? "Falha no download." : e.getMessage()));
            } finally {
                updating = false;
                if (con != null) con.disconnect();
            }
        }).start();
    }
}
