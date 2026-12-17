package com.willian.nextnote;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.Spinner;
import android.widget.TextView;

/** Tela de ajustes que abre ao adicionar um widget (e ao tocar em "Configurar"). */
public class WidgetConfigActivity extends Activity {
    int id;
    SharedPreferences p;
    int accent;
    String kind = "agenda";
    final String[] THEMES = {"auto", "light", "dark", "black", "transparent"};
    final String[] THEME_N = {"Automático (segue o sistema)", "Claro", "Escuro", "Preto", "Transparente"};
    final String[] COLORS = {"#534AB7", "#2F6FDD", "#2FA36B", "#F08C1E", "#D94B4B", "#D6479A", "#0E8F8A", "#6B7280"};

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
        p = WidgetTheme.prefs(this, id);
        accent = p.getInt("accent", Color.parseColor("#534AB7"));
        build();
    }

    int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    TextView label(LinearLayout root, String s) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(13);
        t.setTextColor(Color.parseColor("#6B7280"));
        t.setPadding(0, dp(18), 0, dp(6));
        root.addView(t);
        return t;
    }

    void build() {
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(Color.WHITE);
        sv.setFitsSystemWindows(true);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(20), dp(20), dp(20), dp(28));
        sv.addView(root);

        TextView h = new TextView(this);
        h.setText("Ajustes do widget");
        h.setTextSize(22);
        h.setTextColor(Color.parseColor("#1B1F2A"));
        h.setTypeface(null, android.graphics.Typeface.BOLD);
        root.addView(h);

        label(root, "Tema");
        final Spinner th = new Spinner(this);
        th.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, THEME_N));
        String cur = p.getString("theme", "auto");
        for (int i = 0; i < THEMES.length; i++) if (THEMES[i].equals(cur)) th.setSelection(i);
        root.addView(th);

        label(root, "Cor de destaque");
        LinearLayout sw = new LinearLayout(this);
        sw.setOrientation(LinearLayout.HORIZONTAL);
        final View[] dots = new View[COLORS.length];
        for (int i = 0; i < COLORS.length; i++) {
            final int col = Color.parseColor(COLORS[i]);
            View v = new View(this);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(34), dp(34));
            lp.setMargins(0, 0, dp(8), 0);
            v.setLayoutParams(lp);
            dots[i] = v;
            v.setOnClickListener(x -> {
                accent = col;
                paintDots(dots);
            });
            sw.addView(v);
        }
        paintDots(dots);
        root.addView(sw);

        label(root, "Opacidade do fundo");
        final SeekBar op = new SeekBar(this);
        op.setMax(100);
        op.setProgress(p.getInt("opacity", "transparent".equals(cur) ? 40 : 100));
        root.addView(op);

        label(root, "Tamanho do texto");
        final Spinner sz = new Spinner(this);
        sz.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, new String[]{"Pequeno", "Médio", "Grande"}));
        sz.setSelection(p.getInt("size", 1));
        root.addView(sz);

        final Spinner days = new Spinner(this);
        final int[] DV = {3, 7, 14, 30};
        if ("upcoming".equals(kind)) {
            label(root, "Dias à frente");
            days.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, new String[]{"3 dias", "7 dias", "14 dias", "30 dias"}));
            for (int i = 0; i < DV.length; i++) if (DV[i] == p.getInt("days", 7)) days.setSelection(i);
            root.addView(days);
        }
        final Spinner wk = new Spinner(this);
        final CheckBox weeks = new CheckBox(this);
        if ("month".equals(kind)) {
            label(root, "A semana começa em");
            wk.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, new String[]{"Domingo", "Segunda-feira"}));
            wk.setSelection(p.getInt("wk", 0));
            root.addView(wk);
            weeks.setText("Mostrar o número da semana do ano");
            weeks.setChecked(p.getBoolean("weeks", true));
            root.addView(weeks);
        }
        final CheckBox done = new CheckBox(this), plus = new CheckBox(this);
        if ("agenda".equals(kind) || "upcoming".equals(kind)) {
            done.setText("Mostrar lembretes concluídos");
            done.setChecked(p.getBoolean("done", true));
            root.addView(done);
        }
        if (!"month".equals(kind) && !"quick".equals(kind)) {
            plus.setText("Mostrar o botão +");
            plus.setChecked(p.getBoolean("plus", true));
            root.addView(plus);
        }

        Button ok = new Button(this);
        ok.setText("Salvar");
        ok.setTextColor(Color.WHITE);
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.parseColor("#534AB7"));
        g.setCornerRadius(dp(12));
        ok.setBackground(g);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52));
        lp.topMargin = dp(26);
        ok.setLayoutParams(lp);
        ok.setGravity(Gravity.CENTER);
        ok.setOnClickListener(x -> {
            SharedPreferences.Editor e = p.edit();
            e.putString("theme", THEMES[th.getSelectedItemPosition()]);
            e.putInt("accent", accent);
            e.putInt("opacity", op.getProgress());
            e.putInt("size", sz.getSelectedItemPosition());
            if ("upcoming".equals(kind)) e.putInt("days", DV[days.getSelectedItemPosition()]);
            if ("month".equals(kind)) {
                e.putInt("wk", wk.getSelectedItemPosition());
                e.putBoolean("weeks", weeks.isChecked());
            }
            e.putBoolean("done", done.isChecked() || !("agenda".equals(kind) || "upcoming".equals(kind)));
            e.putBoolean("plus", plus.isChecked() || "month".equals(kind) || "quick".equals(kind));
            e.apply();
            WidgetBase.refreshAll(this);
            Intent r = new Intent();
            r.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
            setResult(RESULT_OK, r);
            finish();
        });
        root.addView(ok);
        setContentView(sv);
    }

    void paintDots(View[] dots) {
        for (int i = 0; i < dots.length; i++) {
            int col = Color.parseColor(COLORS[i]);
            GradientDrawable g = new GradientDrawable();
            g.setShape(GradientDrawable.OVAL);
            g.setColor(col);
            if (col == accent) g.setStroke(dp(3), Color.parseColor("#1B1F2A"));
            dots[i].setBackground(g);
        }
    }
}
