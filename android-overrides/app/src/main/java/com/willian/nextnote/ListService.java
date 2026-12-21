package com.willian.nextnote;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.util.TypedValue;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

/** Alimenta as listas dos widgets (agenda do dia, próximos lembretes, cadernos recentes). */
public class ListService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Factory(getApplicationContext(), intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0), intent.getStringExtra("kind"));
    }

    static final class Row {
        String left, title, sub, open, key, id, sortTime = "";
        boolean done;
        int chip;
    }

    static final class Factory implements RemoteViewsFactory {
        final Context c;
        final int wid;
        final String kind;
        final List<Row> rows = new ArrayList<>();

        Factory(Context c, int wid, String kind) {
            this.c = c;
            this.wid = wid;
            this.kind = kind == null ? "agenda" : kind;
        }

        @Override
        public void onCreate() {}

        @Override
        public void onDataSetChanged() {
            rows.clear();
            WidgetTheme t = WidgetTheme.of(c, wid);
            JSONObject snap = WidgetBase.snapshot(c);
            try {
                if ("notebooks".equals(kind)) {
                    JSONArray nb = snap.optJSONArray("notebooks");
                    for (int i = 0; nb != null && i < nb.length(); i++) {
                        JSONObject o = nb.getJSONObject(i);
                        Row r = new Row();
                        r.left = o.optInt("pages") + " p.";
                        r.title = o.optString("name");
                        r.open = "nb";
                        r.id = o.optString("id");
                        try {
                            r.chip = Color.parseColor(o.optString("color", "#534AB7"));
                        } catch (Exception e) {
                            r.chip = t.accent;
                        }
                        rows.add(r);
                    }
                    if (t.byName) java.util.Collections.sort(rows, (a, b) -> a.title.compareToIgnoreCase(b.title));
                    cut(t);
                    return;
                }
                Calendar now = Calendar.getInstance();
                String today = NN.key(now);
                Calendar lim = Calendar.getInstance();
                lim.add(Calendar.DAY_OF_MONTH, "agenda".equals(kind) ? t.adays : t.days);
                String last = NN.key(lim);
                JSONArray it = snap.optJSONArray("items");
                for (int i = 0; it != null && i < it.length(); i++) {
                    JSONObject o = it.getJSONObject(i);
                    String d = o.optString("date");
                    boolean done = o.optBoolean("done");
                    if (done && !t.showDone) continue;
                    if (d.compareTo(today) < 0 || d.compareTo(last) > 0) continue;
                    Row r = new Row();
                    String dt = d.substring(8, 10) + "/" + d.substring(5, 7);
                    boolean showDay = !"agenda".equals(kind) || t.adays > 0;
                    r.left = (showDay ? dt : "") + (showDay && t.time ? "  " : "") + (t.time ? o.optString("time") : "");
                    r.sortTime = o.optString("time");
                    r.title = (done ? "✓ " : "") + o.optString("title");
                    r.sub = t.note ? o.optString("note") : "";
                    r.open = "day";
                    r.key = d;
                    r.done = done;
                    r.chip = t.accent;
                    rows.add(r);
                }
                java.util.Collections.sort(rows, (a, b) -> t.desc ? (b.key + b.sortTime).compareTo(a.key + a.sortTime) : (a.key + a.sortTime).compareTo(b.key + b.sortTime));
                cut(t);
            } catch (Exception ignored) {
            }
        }

        /** Limita a quantidade de linhas (0 = sem limite). */
        void cut(WidgetTheme t) {
            if (t.maxItems > 0) while (rows.size() > t.maxItems) rows.remove(rows.size() - 1);
        }

        @Override
        public void onDestroy() {
            rows.clear();
        }

        @Override
        public int getCount() {
            return rows.size();
        }

        @Override
        public RemoteViews getViewAt(int pos) {
            if (pos < 0 || pos >= rows.size()) return null;
            Row r = rows.get(pos);
            WidgetTheme t = WidgetTheme.of(c, wid);
            RemoteViews rv = new RemoteViews(c.getPackageName(), R.layout.widget_item);
            rv.setInt(R.id.chip, "setBackgroundColor", r.chip);
            rv.setViewVisibility(R.id.chip, t.chip ? android.view.View.VISIBLE : android.view.View.GONE);
            boolean hasLeft = r.left != null && !r.left.isEmpty() && (!"notebooks".equals(kind) || t.time);
            rv.setViewVisibility(R.id.left, hasLeft ? android.view.View.VISIBLE : android.view.View.GONE);
            if (hasLeft) WidgetBase.text(rv, R.id.left, r.left, t.accent, t.sp(12));
            WidgetBase.text(rv, R.id.name, r.title, r.done ? t.sub : t.text, t.sp(14));
            boolean hasSub = r.sub != null && !r.sub.isEmpty();
            rv.setViewVisibility(R.id.sub, hasSub ? android.view.View.VISIBLE : android.view.View.GONE);
            if (hasSub) WidgetBase.text(rv, R.id.sub, r.sub, t.sub, t.sp(11));
            int vp = WidgetBase.px(c, WidgetTheme.ROW_PAD[t.spc]);
            rv.setViewPadding(R.id.row, 0, vp, 0, vp);
            Intent fill = new Intent();
            fill.putExtra("nn_open", r.open);
            if (r.key != null) fill.putExtra("nn_key", r.key);
            if (r.id != null) fill.putExtra("nn_id", r.id);
            rv.setOnClickFillInIntent(R.id.row, fill);
            return rv;
        }

        @Override
        public RemoteViews getLoadingView() {
            return null;
        }

        @Override
        public int getViewTypeCount() {
            return 1;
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
