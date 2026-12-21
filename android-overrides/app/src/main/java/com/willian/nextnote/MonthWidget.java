package com.willian.nextnote;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;

import java.util.Calendar;

/** Calendário do mês com número da semana, marcações e navegação. */
public class MonthWidget extends WidgetBase {
    @Override
    String kind() {
        return "month";
    }

    private PendingIntent nav(Context c, int id, int delta) {
        Intent i = new Intent(c, MonthWidget.class);
        i.setAction(ACT_NAV);
        i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
        i.putExtra("delta", delta);
        i.setData(Uri.parse("nextnote://nav/" + id + "/" + delta));
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | NN.immutable());
    }

    @Override
    void render(Context c, AppWidgetManager m, int id) {
        WidgetTheme t = WidgetTheme.of(c, id);
        RemoteViews rv = new RemoteViews(c.getPackageName(), R.layout.widget_month);
        frame(c, rv, t);
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.DAY_OF_MONTH, 1);
        cal.add(Calendar.MONTH, WidgetTheme.prefs(c, id).getInt("off", 0));
        text(rv, R.id.title, MESES[cal.get(Calendar.MONTH)].substring(0, 1).toUpperCase() + MESES[cal.get(Calendar.MONTH)].substring(1) + " " + cal.get(Calendar.YEAR), t.text, t.tsp(15));
        text(rv, R.id.prev, t.arrows ? "‹" : "", t.accent, t.tsp(24));
        text(rv, R.id.next, t.arrows ? "›" : "", t.accent, t.tsp(24));
        rv.setOnClickPendingIntent(R.id.prev, nav(c, id, -1));
        rv.setOnClickPendingIntent(R.id.next, nav(c, id, 1));
        rv.setOnClickPendingIntent(R.id.title, nav(c, id, 0));
        int[] dn = {R.id.dn0, R.id.dn1, R.id.dn2, R.id.dn3, R.id.dn4, R.id.dn5, R.id.dn6};
        for (int i = 0; i < 7; i++) {
            String dname = DIAS[(i + t.weekStart) % 7];
            dname = t.dnLen >= 3 ? dname.substring(0, 1).toUpperCase() + dname.substring(1, 3) : dname.substring(0, 1).toUpperCase();
            text(rv, dn[i], dname, t.sub, t.sp(t.dnLen >= 3 ? 10 : 11));
        }
        text(rv, R.id.dnw, t.weeks ? "Sem" : "", t.accent, t.sp(10));
        rv.setViewVisibility(R.id.dnw, t.weeks ? View.VISIBLE : View.INVISIBLE);
        rv.setRemoteAdapter(R.id.grid, service(c, MonthService.class, id, "month"));
        rv.setPendingIntentTemplate(R.id.grid, NN.template(c, id));
        m.updateAppWidget(id, rv);
    }
}
