package com.willian.nextnote;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

/** Grade do calendário: coluna de semana do ano (ISO) + 7 dias por linha. */
public class MonthService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Factory(getApplicationContext(), intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0));
    }

    static final class Cell {
        int type; // 0 dia, 1 hoje, 2 semana
        String text, key;
        boolean notes, bell, other, weekend;

    }

    static final class Factory implements RemoteViewsFactory {
        final Context c;
        final int wid;
        final List<Cell> cells = new ArrayList<>();

        Factory(Context c, int wid) {
            this.c = c;
            this.wid = wid;
        }

        @Override
        public void onCreate() {}

        static int isoWeek(Calendar day) {
            Calendar x = (Calendar) day.clone();
            x.setFirstDayOfWeek(Calendar.MONDAY);
            x.setMinimalDaysInFirstWeek(4);
            int dow = (x.get(Calendar.DAY_OF_WEEK) + 5) % 7; // seg=0
            x.add(Calendar.DAY_OF_MONTH, 3 - dow); // quinta da mesma semana ISO
            return x.get(Calendar.WEEK_OF_YEAR);
        }

        @Override
        public void onDataSetChanged() {
            cells.clear();
            WidgetTheme t = WidgetTheme.of(c, wid);
            JSONObject marks = WidgetBase.snapshot(c).optJSONObject("marks");
            Calendar first = Calendar.getInstance();
            first.set(Calendar.DAY_OF_MONTH, 1);
            first.add(Calendar.MONTH, WidgetTheme.prefs(c, wid).getInt("off", 0));
            int month = first.get(Calendar.MONTH);
            int lead = ((first.get(Calendar.DAY_OF_WEEK) - 1) - t.weekStart + 7) % 7;
            Calendar d = (Calendar) first.clone();
            d.add(Calendar.DAY_OF_MONTH, -lead);
            String today = NN.todayKey();
            for (int row = 0; row < 6; row++) {
                Cell w = new Cell();
                w.type = 2;
                Calendar thu = (Calendar) d.clone();
                thu.add(Calendar.DAY_OF_MONTH, 3);
                w.text = t.weeks ? String.valueOf(isoWeek(thu)) : "";
                cells.add(w);
                for (int k = 0; k < 7; k++) {
                    Cell x = new Cell();
                    x.key = NN.key(d);
                    x.text = String.valueOf(d.get(Calendar.DAY_OF_MONTH));
                    x.other = d.get(Calendar.MONTH) != month;
                    int dow = d.get(Calendar.DAY_OF_WEEK);
                    x.weekend = dow == Calendar.SATURDAY || dow == Calendar.SUNDAY;
                    x.type = x.key.equals(today) ? 1 : 0;
                    JSONObject m = marks == null ? null : marks.optJSONObject(x.key);
                    if (m != null && !x.other) {
                        x.bell = m.optInt("n") > 0;
                        x.notes = m.optInt("w") > 0;
                    }
                    cells.add(x);
                    d.add(Calendar.DAY_OF_MONTH, 1);
                }
                if (d.get(Calendar.MONTH) != month && row >= 3 && d.get(Calendar.DAY_OF_MONTH) <= 7 && row < 5) {
                    // mês cabe em menos linhas: completa com linhas vazias para manter a altura
                }
            }
        }

        @Override
        public void onDestroy() {
            cells.clear();
        }

        @Override
        public int getCount() {
            return cells.size();
        }

        @Override
        public RemoteViews getViewAt(int pos) {
            if (pos < 0 || pos >= cells.size()) return null;
            Cell x = cells.get(pos);
            WidgetTheme t = WidgetTheme.of(c, wid);
            int layout = x.type == 2 ? R.layout.widget_cell_wk : x.type == 1 ? R.layout.widget_cell_today : R.layout.widget_cell;
            RemoteViews rv = new RemoteViews(c.getPackageName(), layout);
            if (x.type == 2) {
                WidgetBase.text(rv, R.id.num, x.text, t.accent, t.sp(10));
                return rv;
            }
            int col = x.type == 1 ? android.graphics.Color.WHITE : (x.other ? WidgetTheme.blend(t.sub, t.bg, 0.5f) : (t.wkend && x.weekend ? WidgetTheme.blend(t.accent, t.text, 0.25f) : t.text));
            boolean hide = x.other && !t.others;
            WidgetBase.text(rv, R.id.num, hide ? "" : x.text, col, t.sp(12));
            if (x.type == 1) rv.setInt(R.id.circle, "setColorFilter", t.accent);
            String dots = !t.dots || hide ? "" : (x.notes ? "●" : "") + (x.bell ? "●" : "");
            WidgetBase.text(rv, R.id.dots, dots.isEmpty() ? " " : dots, x.type == 1 ? android.graphics.Color.WHITE : (x.bell ? android.graphics.Color.parseColor("#F08C1E") : android.graphics.Color.parseColor("#2FA36B")), 6);
            rv.setViewVisibility(R.id.dots, View.VISIBLE);
            Intent fill = new Intent();
            fill.putExtra("nn_open", "day");
            fill.putExtra("nn_key", x.key);
            rv.setOnClickFillInIntent(R.id.cell, fill);
            return rv;
        }

        @Override
        public RemoteViews getLoadingView() {
            return null;
        }

        @Override
        public int getViewTypeCount() {
            return 3;
        }

        @Override
        public long getItemId(int p) {
            return p;
        }

        @Override
        public boolean hasStableIds() {
            return false;
        }
    }
}
