package com.willian.nextnote;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.Spinner;
import android.widget.Switch;
import android.widget.TextView;

import java.util.Map;

/**
 * Tela de ajustes do widget (abre ao adicionar e ao reconfigurar). Todas as escolhas ficam num
 * arquivo temporário e só valem ao tocar em Salvar; a pré-visualização no topo acompanha cada mudança.
 */
public class WidgetConfigActivity extends Activity {
    static final String INK = "#1B1F2A", MUTED = "#6B7280", BRAND = "#534AB7", LINE = "#E4E7EC";
    static final String[] KINDS = {"agenda", "upcoming", "month", "notebooks", "quick"};
    static final String[] ACCENTS = {"#534AB7", "#2F6FDD", "#0E8F8A", "#2FA36B", "#8BC34A", "#F5C518", "#F08C1E", "#D94B4B", "#D6479A", "#8E44AD", "#6B7280", "#1B1F2A", "#FFFFFF"};
    static final String[] BGS = {"#FFFFFF", "#FBF7EE", "#F1F3F8", "#E3F2FD", "#E8F5E9", "#FFF3E0", "#FCE4EC", "#EDE7F6", "#1B2029", "#0F1B33", "#102A24", "#2B1B33", "#000000"};
    static final String[] TEXTS = {"#1B1F2A", "#FFFFFF", "#F5C518", "#7FE0B5", "#8FB8FF", "#FF9AA2"};
    static final String[] BORDERS = {"#C9CED8", "#808080", "#1B1F2A", "#FFFFFF", "#534AB7", "#2F6FDD", "#2FA36B", "#F08C1E", "#D94B4B"};

    int id;
    String kind = "agenda";
    SharedPreferences real, sp;
    LinearLayout previewHost, body;
    ScrollView scroll;
    boolean applyAll = false;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        setResult(RESULT_CANCELED);
        id = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) {
            finish();
            return;
        }
        android.appwidget.AppWidgetProviderInfo info = AppWidgetManager.getInstance(this).getAppWidgetInfo(id);
        String cn = info == null ? "" : info.provider.getClassName();
        if (cn.endsWith("UpcomingWidget")) kind = "upcoming";
        else if (cn.endsWith("MonthWidget")) kind = "month";
        else if (cn.endsWith("NotebooksWidget")) kind = "notebooks";
        else if (cn.endsWith("QuickWidget")) kind = "quick";
        real = WidgetTheme.prefs(this, id);
        sp = getSharedPreferences("wd_tmp_" + id, MODE_PRIVATE);
        sp.edit().clear().apply();
        copyAll(real, sp, null);
        build();
    }

    // ------------------------------------------------------------------ utilidades
    int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    static boolean has(String[] arr, String k) {
        for (String s : arr) if (s.equals(k)) return true;
        return false;
    }

    static void copyAll(SharedPreferences from, SharedPreferences to, String[] only) {
        SharedPreferences.Editor e = to.edit();
        for (Map.Entry<String, ?> en : from.getAll().entrySet()) {
            String k = en.getKey();
            if (only != null && !has(only, k)) continue;
            Object v = en.getValue();
            if (v instanceof Integer) e.putInt(k, (Integer) v);
            else if (v instanceof Boolean) e.putBoolean(k, (Boolean) v);
            else if (v instanceof String) e.putString(k, (String) v);
        }
        e.apply();
    }

    boolean list() {
        return "agenda".equals(kind) || "upcoming".equals(kind) || "notebooks".equals(kind);
    }

    TextView label(String s) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(13);
        t.setTextColor(Color.parseColor(MUTED));
        t.setPadding(0, dp(14), 0, dp(4));
        body.addView(t);
        return t;
    }

    void section(String s) {
        TextView t = new TextView(this);
        t.setText(s.toUpperCase());
        t.setTextSize(12);
        t.setTypeface(null, Typeface.BOLD);
        t.setTextColor(Color.parseColor(BRAND));
        t.setPadding(0, dp(26), 0, dp(2));
        body.addView(t);
        View ln = new View(this);
        ln.setBackgroundColor(Color.parseColor(LINE));
        body.addView(ln, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)));
    }

    // ------------------------------------------------------------------ controles
    void toggle(String text, final String key, boolean def) {
        Switch sw = new Switch(this);
        sw.setText(text);
        sw.setTextSize(15);
        sw.setTextColor(Color.parseColor(INK));
        sw.setChecked(sp.getBoolean(key, def));
        sw.setPadding(0, dp(10), 0, dp(10));
        sw.setOnCheckedChangeListener((v, on) -> {
            sp.edit().putBoolean(key, on).apply();
            repaint();
        });
        body.addView(sw);
    }

    void seek(String label, final String key, final int min, int max, int def, final String suffix) {
        final TextView t = label("");
        final int cur = Math.max(min, Math.min(max, sp.getInt(key, def)));
        final String base = label;
        t.setText(base + ": " + cur + suffix);
        SeekBar s = new SeekBar(this);
        s.setMax(max - min);
        s.setProgress(cur - min);
        s.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar sb, int p, boolean user) {
                int v = p + min;
                t.setText(base + ": " + v + suffix);
                if (user) {
                    sp.edit().putInt(key, v).apply();
                    repaint();
                }
            }

            @Override
            public void onStartTrackingTouch(SeekBar sb) {}

            @Override
            public void onStopTrackingTouch(SeekBar sb) {}
        });
        body.addView(s);
    }

    /** Lista de escolha cujo valor gravado é um número. */
    void choice(String label, final String key, String[] names, final int[] vals, int def, final boolean rebuild) {
        label(label);
        Spinner s = new Spinner(this);
        s.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, names));
        int cur = sp.getInt(key, def);
        for (int i = 0; i < vals.length; i++) if (vals[i] == cur) s.setSelection(i);
        s.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(AdapterView<?> a, View v, int pos, long l) {
                if (sp.getInt(key, def) == vals[pos]) return;
                sp.edit().putInt(key, vals[pos]).apply();
                if (rebuild) rebuildUi();
                else repaint();
            }

            @Override
            public void onNothingSelected(AdapterView<?> a) {}
        });
        body.addView(s);
    }

    /** Lista de escolha cujo valor gravado é um texto. */
    void choiceS(String label, final String key, String[] names, final String[] vals, String def, final boolean rebuild) {
        label(label);
        Spinner s = new Spinner(this);
        s.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, names));
        String cur = sp.getString(key, def);
        for (int i = 0; i < vals.length; i++) if (vals[i].equals(cur)) s.setSelection(i);
        s.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(AdapterView<?> a, View v, int pos, long l) {
                if (sp.getString(key, def).equals(vals[pos])) return;
                sp.edit().putString(key, vals[pos]).apply();
                if (rebuild) rebuildUi();
                else repaint();
            }

            @Override
            public void onNothingSelected(AdapterView<?> a) {}
        });
        body.addView(s);
    }

    void field(String label, final String key, String hint, int maxLen) {
        label(label);
        EditText e = new EditText(this);
        e.setHint(hint);
        e.setSingleLine(true);
        e.setText(sp.getString(key, ""));
        e.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(maxLen)});
        e.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int a, int b, int c) {}

            @Override
            public void onTextChanged(CharSequence s, int a, int b, int c) {}

            @Override
            public void afterTextChanged(Editable s) {
                sp.edit().putString(key, s.toString()).apply();
                repaint();
            }
        });
        body.addView(e);
    }

    /** Cores prontas, mais um campo para digitar qualquer cor (#RRGGBB). Valor 0 = automático. */
    void colors(String label, final String key, final String[] hex, final int def, boolean auto) {
        label(label);
        final int n = hex.length + (auto ? 1 : 0);
        final int[] vals = new int[n];
        int k = 0;
        if (auto) vals[k++] = 0;
        for (String h : hex) vals[k++] = Color.parseColor(h) | 0xFF000000;
        final View[] dots = new View[n];
        final Runnable[] paint = new Runnable[1];
        final EditText hx = new EditText(this);
        HorizontalScrollView hs = new HorizontalScrollView(this);
        hs.setHorizontalScrollBarEnabled(false);
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setPadding(0, dp(2), 0, dp(2));
        for (int i = 0; i < n; i++) {
            final int val = vals[i];
            TextView v = new TextView(this);
            v.setGravity(Gravity.CENTER);
            v.setTextSize(11);
            v.setTextColor(Color.parseColor(INK));
            if (val == 0) v.setText("Auto");
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(36), dp(36));
            lp.setMargins(0, 0, dp(9), 0);
            v.setLayoutParams(lp);
            v.setOnClickListener(x -> {
                sp.edit().putInt(key, val).apply();
                hx.setText(val == 0 ? "" : String.format("#%06X", val & 0xFFFFFF));
                paint[0].run();
                repaint();
            });
            dots[i] = v;
            row.addView(v);
        }
        paint[0] = () -> {
            int cur = sp.getInt(key, def);
            for (int i = 0; i < n; i++) {
                GradientDrawable g = new GradientDrawable();
                g.setShape(GradientDrawable.OVAL);
                if (vals[i] == 0) {
                    g.setColor(Color.WHITE);
                    g.setStroke(dp(1), Color.parseColor("#9AA3B2"));
                } else {
                    g.setColor(vals[i]);
                    g.setStroke(dp(1), Color.parseColor("#33000000"));
                }
                if ((vals[i] | 0xFF000000) == (cur | 0xFF000000) && (vals[i] != 0 || cur == 0)) g.setStroke(dp(3), Color.parseColor(BRAND));
                dots[i].setBackground(g);
            }
        };
        paint[0].run();
        hs.addView(row);
        body.addView(hs);
        hx.setHint("ou digite uma cor, ex.: #2F6FDD");
        hx.setSingleLine(true);
        hx.setTextSize(14);
        int cur0 = sp.getInt(key, def);
        if (cur0 != 0 && (cur0 != def || sp.contains(key))) hx.setText(String.format("#%06X", cur0 & 0xFFFFFF));
        hx.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int a, int b, int c) {}

            @Override
            public void onTextChanged(CharSequence s, int a, int b, int c) {}

            @Override
            public void afterTextChanged(Editable s) {
                String t = s.toString().trim();
                if (t.matches("#[0-9A-Fa-f]{6}")) {
                    int col = Color.parseColor(t) | 0xFF000000;
                    if (sp.getInt(key, def) == col && sp.contains(key)) return;
                    sp.edit().putInt(key, col).apply();
                    paint[0].run();
                    repaint();
                }
            }
        });
        body.addView(hx);
    }

    // ------------------------------------------------------------------ montagem da tela
    void rebuildUi() {
        build();
    }

    void build() {
        int keepY = scroll == null ? 0 : scroll.getScrollY();
        LinearLayout outer = new LinearLayout(this);
        outer.setOrientation(LinearLayout.VERTICAL);
        outer.setBackgroundColor(Color.WHITE);
        outer.setFitsSystemWindows(true);

        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.VERTICAL);
        head.setPadding(dp(20), dp(16), dp(20), dp(10));
        TextView h = new TextView(this);
        h.setText("Ajustes do widget");
        h.setTextSize(22);
        h.setTextColor(Color.parseColor(INK));
        h.setTypeface(null, Typeface.BOLD);
        head.addView(h);
        TextView sub = new TextView(this);
        sub.setText(kindName());
        sub.setTextSize(13);
        sub.setTextColor(Color.parseColor(MUTED));
        head.addView(sub);
        previewHost = new LinearLayout(this);
        previewHost.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams pl = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        pl.topMargin = dp(10);
        head.addView(previewHost, pl);
        outer.addView(head);

        scroll = new ScrollView(this);
        body = new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setPadding(dp(20), 0, dp(20), dp(20));
        scroll.addView(body);
        outer.addView(scroll, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        fillBody();

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setPadding(dp(16), dp(10), dp(16), dp(12));
        bar.setBackgroundColor(Color.parseColor("#F6F7FA"));
        Button cancel = new Button(this);
        cancel.setText("Cancelar");
        cancel.setOnClickListener(x -> onBackPressed());
        bar.addView(cancel, new LinearLayout.LayoutParams(0, dp(50), 1f));
        Button ok = new Button(this);
        ok.setText("Salvar");
        ok.setTextColor(Color.WHITE);
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.parseColor(BRAND));
        g.setCornerRadius(dp(12));
        ok.setBackground(g);
        LinearLayout.LayoutParams ol = new LinearLayout.LayoutParams(0, dp(50), 1.4f);
        ol.leftMargin = dp(10);
        bar.addView(ok, ol);
        ok.setOnClickListener(x -> save());
        outer.addView(bar);

        setContentView(outer);
        repaint();
        final int y = keepY;
        scroll.post(() -> scroll.scrollTo(0, y));
    }

    String kindName() {
        if ("upcoming".equals(kind)) return "Próximos lembretes";
        if ("month".equals(kind)) return "Calendário do mês";
        if ("notebooks".equals(kind)) return "Cadernos recentes";
        if ("quick".equals(kind)) return "Nota rápida";
        return "Agenda de hoje";
    }

    void fillBody() {
        // ---- estilos prontos
        section("Estilos prontos");
        HorizontalScrollView hs = new HorizontalScrollView(this);
        hs.setHorizontalScrollBarEnabled(false);
        LinearLayout row = new LinearLayout(this);
        row.setPadding(0, dp(10), 0, dp(4));
        String[] names = {"Clássico", "Vidro", "Papel", "Noturno", "Minimalista", "Alto contraste"};
        for (final String n : names) {
            Button bt = new Button(this);
            bt.setText(n);
            bt.setAllCaps(false);
            bt.setTextColor(Color.parseColor(BRAND));
            GradientDrawable g = new GradientDrawable();
            g.setColor(Color.parseColor("#EFEDFB"));
            g.setCornerRadius(dp(20));
            bt.setBackground(g);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(40));
            lp.rightMargin = dp(8);
            bt.setLayoutParams(lp);
            bt.setOnClickListener(x -> preset(n));
            row.addView(bt);
        }
        hs.addView(row);
        body.addView(hs);

        // ---- aparência
        section("Aparência");
        choiceS("Tema", "theme",
                new String[]{"Automático (segue o sistema)", "Claro", "Escuro", "Preto", "Papel", "Azul noite", "Grafite", "Transparente", "Cor personalizada"},
                new String[]{"auto", "light", "dark", "black", "paper", "navy", "graphite", "transparent", "custom"}, "auto", true);
        if ("custom".equals(sp.getString("theme", "auto"))) colors("Cor de fundo", "cbg", BGS, Color.WHITE, false);
        colors("Cor do texto", "txc", TEXTS, 0, true);
        colors("Cor de destaque", "accent", ACCENTS, Color.parseColor(BRAND), false);
        seek("Opacidade do fundo", "opacity", 0, 100, "transparent".equals(sp.getString("theme", "auto")) ? 40 : 100, "%");
        choice("Cantos", "radius", new String[]{"Retos", "Suaves", "Médios", "Padrão", "Bem arredondados"}, new int[]{0, 1, 2, 3, 4}, 3, false);
        choice("Borda", "bdw", new String[]{"Sem borda", "Fina", "Média", "Grossa"}, new int[]{0, 1, 2, 3}, 0, true);
        if (sp.getInt("bdw", 0) > 0) colors("Cor da borda", "bdc", BORDERS, Color.parseColor("#808080"), false);

        // ---- texto e espaçamento
        section("Texto e espaçamento");
        seek("Tamanho do texto", "szp", 70, 160, 100, "%");
        if (!"quick".equals(kind)) seek("Tamanho do título", "tsz", 70, 160, sp.getInt("szp", 100), "%");
        if (list()) choice("Espaço entre as linhas", "spc", new String[]{"Compacto", "Normal", "Amplo"}, new int[]{0, 1, 2}, 1, false);
        choice("Margem interna do widget", "pad", new String[]{"Pequena", "Normal", "Ampla"}, new int[]{0, 1, 2}, 1, false);

        // ---- conteúdo, por tipo de widget
        section("Conteúdo");
        if ("agenda".equals(kind) || "upcoming".equals(kind) || "notebooks".equals(kind)) {
            toggle("Mostrar o título", "ttlOn", true);
            if ("agenda".equals(kind)) toggle("Mostrar a data no título", "ttlDate", true);
            field("Título personalizado (vazio = automático)", "ttl", "Ex.: Minha agenda", 40);
            toggle("Mostrar o botão +", "plus", true);
        }
        if ("agenda".equals(kind)) {
            choice("Período exibido", "adays", new String[]{"Só hoje", "Hoje e amanhã", "Hoje + 2 dias", "Hoje + 6 dias"}, new int[]{0, 1, 2, 6}, 0, true);
        }
        if ("upcoming".equals(kind)) seek("Dias à frente", "days", 1, 60, 7, " dias");
        if ("agenda".equals(kind) || "upcoming".equals(kind)) {
            toggle("Mostrar a hora", "time", true);
            toggle("Mostrar a anotação do lembrete", "note", true);
            toggle("Mostrar a barra colorida", "chip", true);
            toggle("Mostrar lembretes concluídos", "done", true);
            toggle("Ordem inversa (mais tarde primeiro)", "desc", false);
            choice("Máximo de linhas", "max", new String[]{"Todas", "3", "5", "8", "12"}, new int[]{0, 3, 5, 8, 12}, 0, false);
        }
        if ("notebooks".equals(kind)) {
            toggle("Mostrar o número de páginas", "time", true);
            toggle("Mostrar a barra com a cor do caderno", "chip", true);
            toggle("Ordenar por nome (em vez de recentes)", "byName", false);
            choice("Máximo de cadernos", "max", new String[]{"Todos (16)", "3", "5", "8", "12"}, new int[]{0, 3, 5, 8, 12}, 0, false);
        }
        if ("month".equals(kind)) {
            choice("A semana começa em", "wk", new String[]{"Domingo", "Segunda-feira"}, new int[]{0, 1}, 0, false);
            choice("Nomes dos dias da semana", "dnLen", new String[]{"Uma letra (D S T…)", "Três letras (Dom Seg Ter…)"}, new int[]{1, 3}, 1, false);
            toggle("Mostrar o número da semana do ano", "weeks", true);
            toggle("Mostrar marcações de lembretes e anotações", "dots", true);
            toggle("Destacar sábado e domingo", "wkend", false);
            toggle("Mostrar dias do mês anterior e seguinte", "others", true);
            toggle("Mostrar as setas de navegação", "arrows", true);
        }
        if ("quick".equals(kind)) {
            String[] an = {"Nova nota", "Hoje", "Agenda", "Lembrete", "Vazio"};
            String[] av = {"new", "day", "agenda", "rem", "none"};
            String[] def = {"new", "day", "agenda", "rem"};
            for (int i = 0; i < 4; i++) choiceS("Botão " + (i + 1), "qa" + (i + 1), an, av, def[i], false);
            toggle("Mostrar o nome sob o ícone", "labels", true);
            seek("Intensidade do fundo dos botões", "tileA", 0, 60, 18, "%");
        }

        // ---- aplicar
        section("Aplicar");
        Switch all = new Switch(this);
        all.setText("Aplicar esta aparência a todos os widgets do NextNote");
        all.setTextSize(15);
        all.setTextColor(Color.parseColor(INK));
        all.setChecked(applyAll);
        all.setPadding(0, dp(12), 0, dp(6));
        all.setOnCheckedChangeListener((v, on) -> applyAll = on);
        body.addView(all);
        TextView hint = new TextView(this);
        hint.setText("Vale para tema, cores, opacidade, cantos, borda, tamanhos e espaços. O conteúdo de cada widget não muda.");
        hint.setTextSize(12);
        hint.setTextColor(Color.parseColor(MUTED));
        body.addView(hint);
        Button reset = new Button(this);
        reset.setText("Restaurar ajustes padrão");
        reset.setAllCaps(false);
        reset.setOnClickListener(x -> {
            SharedPreferences.Editor e = sp.edit();
            for (String k : sp.getAll().keySet()) if (!"off".equals(k)) e.remove(k);
            e.apply();
            rebuildUi();
        });
        LinearLayout.LayoutParams rl = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48));
        rl.topMargin = dp(16);
        body.addView(reset, rl);
    }

    void preset(String name) {
        SharedPreferences.Editor e = sp.edit();
        for (String k : WidgetTheme.KEYS_LOOK) e.remove(k);
        if ("Vidro".equals(name)) {
            e.putString("theme", "transparent").putInt("opacity", 38).putInt("radius", 4).putInt("bdw", 1)
                    .putInt("bdc", Color.parseColor("#66FFFFFF")).putInt("accent", Color.parseColor("#9FD0FF"));
        } else if ("Papel".equals(name)) {
            e.putString("theme", "paper").putInt("radius", 2).putInt("bdw", 1)
                    .putInt("bdc", Color.parseColor("#E3DAC4")).putInt("accent", Color.parseColor("#B26A00"));
        } else if ("Noturno".equals(name)) {
            e.putString("theme", "navy").putInt("radius", 3).putInt("accent", Color.parseColor("#6EA8FF"));
        } else if ("Minimalista".equals(name)) {
            e.putString("theme", "light").putInt("radius", 1).putInt("bdw", 1).putInt("bdc", Color.parseColor("#E4E7EC"))
                    .putInt("accent", Color.parseColor("#1B1F2A")).putInt("spc", 0);
        } else if ("Alto contraste".equals(name)) {
            e.putString("theme", "black").putInt("radius", 2).putInt("bdw", 2).putInt("bdc", Color.parseColor("#F5C518"))
                    .putInt("accent", Color.parseColor("#F5C518")).putInt("szp", 115).putInt("tsz", 115);
        } else {
            e.putString("theme", "auto");
        }
        e.apply();
        rebuildUi();
    }

    // ------------------------------------------------------------------ pré-visualização
    TextView tv(String s, float size, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setSingleLine(true);
        if (bold) t.setTypeface(null, Typeface.BOLD);
        return t;
    }

    void repaint() {
        if (previewHost == null) return;
        WidgetTheme t = WidgetTheme.fromPrefs(this, sp);
        previewHost.removeAllViews();
        // "papel de parede" de fundo para a transparência ficar visível
        LinearLayout wall = new LinearLayout(this);
        wall.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable wg = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{Color.parseColor("#5B7DB1"), Color.parseColor("#1F3B63"), Color.parseColor("#3C6E71")});
        wg.setCornerRadius(dp(16));
        wall.setBackground(wg);
        wall.setPadding(dp(16), dp(16), dp(16), dp(16));

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.argb(t.alpha, Color.red(t.bg), Color.green(t.bg), Color.blue(t.bg)));
        g.setCornerRadius(dp(WidgetTheme.RADII[t.radius]));
        if (t.borderW > 0) g.setStroke(dp(t.borderW), t.border);
        box.setBackground(g);
        int pd = dp(WidgetTheme.BOX_PAD[t.pad] + 2);
        box.setPadding(pd, pd, pd, pd);

        if ("month".equals(kind)) previewMonth(box, t);
        else if ("quick".equals(kind)) previewQuick(box, t);
        else previewList(box, t);
        wall.addView(box);
        previewHost.addView(wall);
    }

    void previewList(LinearLayout box, WidgetTheme t) {
        String auto = "upcoming".equals(kind) ? (t.days == 1 ? "Hoje e amanhã" : "Próximos " + t.days + " dias")
                : "notebooks".equals(kind) ? "Cadernos recentes" : (t.adays > 0 ? "Próximos dias" : (t.showDate ? "Hoje · seg, 21 de dezembro" : "Hoje"));
        String ttl = !t.title.trim().isEmpty() ? t.title.trim() : auto;
        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.HORIZONTAL);
        head.setGravity(Gravity.CENTER_VERTICAL);
        TextView a = tv(t.showTitle ? ttl : "", t.tsp(15), t.text, true);
        head.addView(a, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        if (t.plus) head.addView(tv("+", t.tsp(24), t.accent, true));
        box.addView(head);
        String[][] rows;
        if ("notebooks".equals(kind)) rows = new String[][]{{"12 p.", "Qualidade SSA", ""}, {"4 p.", "Reuniões", ""}, {"30 p.", "Estudos", ""}};
        else if ("upcoming".equals(kind)) rows = new String[][]{{"22/12  09:00", "Calibração de paquímetros", "Sala de metrologia"}, {"23/12  14:30", "Auditoria de processo", ""}, {"28/12  08:00", "Revisar FMEA", "Enviar ao cliente"}};
        else rows = new String[][]{{t.adays > 0 ? "21/12  08:30" : "08:30", "Reunião de qualidade", "Sala 2"}, {t.adays > 0 ? "21/12  10:00" : "10:00", "Auditoria de processo", ""}, {t.adays > 0 ? "22/12  14:30" : "14:30", "Revisar FMEA", "Enviar ao cliente"}};
        int n = t.maxItems > 0 ? Math.min(3, t.maxItems) : 3;
        for (int i = 0; i < n; i++) {
            String[] r = rows[t.desc ? n - 1 - i : i];
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            int vp = dp(WidgetTheme.ROW_PAD[t.spc]);
            row.setPadding(0, vp, 0, vp);
            if (t.chip) {
                View chip = new View(this);
                int col = t.accent;
                if ("notebooks".equals(kind)) col = Color.parseColor(i == 0 ? "#2F6FDD" : i == 1 ? "#2FA36B" : "#F08C1E");
                chip.setBackgroundColor(col);
                LinearLayout.LayoutParams cl = new LinearLayout.LayoutParams(dp(4), dp(28));
                cl.rightMargin = dp(8);
                row.addView(chip, cl);
            }
            boolean showLeft = "notebooks".equals(kind) ? t.time : t.time || "upcoming".equals(kind) || t.adays > 0;
            String left = r[0];
            if (!"notebooks".equals(kind) && !t.time) left = left.contains("/") ? left.substring(0, 5) : "";
            if (showLeft && !left.isEmpty()) {
                TextView l = tv(left, t.sp(12), t.accent, true);
                l.setMinWidth(dp(44));
                l.setPadding(0, 0, dp(8), 0);
                row.addView(l);
            }
            LinearLayout col = new LinearLayout(this);
            col.setOrientation(LinearLayout.VERTICAL);
            col.addView(tv(r[1], t.sp(14), t.text, false));
            if (t.note && !r[2].isEmpty() && !"notebooks".equals(kind)) col.addView(tv(r[2], t.sp(11), t.sub, false));
            row.addView(col, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            box.addView(row);
        }
    }

    void previewMonth(LinearLayout box, WidgetTheme t) {
        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.HORIZONTAL);
        head.setGravity(Gravity.CENTER_VERTICAL);
        TextView p = tv(t.arrows ? "‹" : "", t.tsp(24), t.accent, true);
        p.setMinWidth(dp(30));
        head.addView(p);
        TextView mid = tv("Dezembro 2026", t.tsp(15), t.text, true);
        mid.setGravity(Gravity.CENTER);
        head.addView(mid, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView nx = tv(t.arrows ? "›" : "", t.tsp(24), t.accent, true);
        nx.setMinWidth(dp(30));
        head.addView(nx);
        box.addView(head);
        String[] dn = {"dom", "seg", "ter", "qua", "qui", "sex", "sáb"};
        LinearLayout hd = new LinearLayout(this);
        hd.setOrientation(LinearLayout.HORIZONTAL);
        hd.addView(cell(t.weeks ? "Sem" : "", t.sp(10), t.accent, false, false), cw());
        for (int i = 0; i < 7; i++) {
            String s = dn[(i + t.weekStart) % 7];
            s = t.dnLen >= 3 ? s.substring(0, 1).toUpperCase() + s.substring(1) : s.substring(0, 1).toUpperCase();
            hd.addView(cell(s, t.sp(t.dnLen >= 3 ? 10 : 11), t.sub, false, false), cw());
        }
        box.addView(hd);
        for (int r = 0; r < 2; r++) {
            LinearLayout wk = new LinearLayout(this);
            wk.setOrientation(LinearLayout.HORIZONTAL);
            wk.addView(cell(t.weeks ? String.valueOf(51 + r) : "", t.sp(10), t.accent, false, false), cw());
            for (int i = 0; i < 7; i++) {
                int day = 13 + t.weekStart + r * 7 + i;
                int dow = (i + t.weekStart) % 7;
                boolean weekend = dow == 0 || dow == 6;
                boolean today = day == 16;
                int col = today ? Color.WHITE : (t.wkend && weekend ? WidgetTheme.blend(t.accent, t.text, 0.25f) : t.text);
                String dots = t.dots && (day == 15 || day == 21) ? "●" : "";
                LinearLayout c = new LinearLayout(this);
                c.setOrientation(LinearLayout.VERTICAL);
                c.setGravity(Gravity.CENTER);
                TextView num = tv(String.valueOf(day), t.sp(12), col, today);
                num.setGravity(Gravity.CENTER);
                if (today) {
                    GradientDrawable o = new GradientDrawable();
                    o.setShape(GradientDrawable.OVAL);
                    o.setColor(t.accent);
                    num.setBackground(o);
                    num.setMinWidth(dp(24));
                }
                c.addView(num);
                c.addView(tv(dots.isEmpty() ? " " : dots, 6, Color.parseColor("#F08C1E"), false));
                wk.addView(c, cw());
            }
            box.addView(wk);
        }
    }

    LinearLayout.LayoutParams cw() {
        return new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
    }

    TextView cell(String s, float size, int color, boolean bold, boolean circle) {
        TextView t = tv(s, size, color, bold);
        t.setGravity(Gravity.CENTER);
        return t;
    }

    void previewQuick(LinearLayout box, WidgetTheme t) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        String[] nm = {"Nova nota", "Hoje", "Agenda", "Lembrete"};
        for (int i = 0; i < 4; i++) {
            String a = t.qa[i];
            if ("none".equals(a)) continue;
            String name = "day".equals(a) ? "Hoje" : "agenda".equals(a) ? "Agenda" : "rem".equals(a) ? "Lembrete" : nm[0];
            LinearLayout tile = new LinearLayout(this);
            tile.setOrientation(LinearLayout.VERTICAL);
            tile.setGravity(Gravity.CENTER);
            GradientDrawable g = new GradientDrawable();
            g.setCornerRadius(dp(14));
            g.setColor(Color.argb(Math.round(255f * t.tileA / 100f), Color.red(t.accent), Color.green(t.accent), Color.blue(t.accent)));
            tile.setBackground(g);
            tile.setPadding(0, dp(12), 0, dp(12));
            tile.addView(tv("●", 18, t.accent, true));
            if (t.labels) tile.addView(tv(name, t.sp(12), t.text, false));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            lp.setMargins(dp(3), 0, dp(3), 0);
            row.addView(tile, lp);
        }
        box.addView(row);
    }

    // ------------------------------------------------------------------ salvar e sair
    void save() {
        SharedPreferences.Editor e = real.edit();
        for (String k : real.getAll().keySet()) if (!"off".equals(k)) e.remove(k);
        e.apply();
        copyAll(sp, real, null);
        if (applyAll) {
            AppWidgetManager m = AppWidgetManager.getInstance(this);
            for (String k : KINDS) {
                int[] ids = m.getAppWidgetIds(new ComponentName(this, WidgetBase.classFor(k)));
                for (int other : ids) {
                    if (other == id) continue;
                    SharedPreferences o = WidgetTheme.prefs(this, other);
                    SharedPreferences.Editor oe = o.edit();
                    for (String lk : WidgetTheme.KEYS_LOOK) oe.remove(lk);
                    oe.apply();
                    copyAll(sp, o, WidgetTheme.KEYS_LOOK);
                }
            }
        }
        sp.edit().clear().apply();
        WidgetBase.refreshAll(this);
        Intent r = new Intent();
        r.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
        setResult(RESULT_OK, r);
        finish();
    }

    @Override
    public void onBackPressed() {
        if (sp != null) sp.edit().clear().apply();
        super.onBackPressed();
    }
}
