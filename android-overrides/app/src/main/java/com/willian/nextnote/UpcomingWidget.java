package com.willian.nextnote;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.widget.RemoteViews;

/** Próximos lembretes dos próximos dias. */
public class UpcomingWidget extends WidgetBase {
    @Override
    String kind() {
        return "upcoming";
    }

    @Override
    void render(Context c, AppWidgetManager m, int id) {
        WidgetTheme t = WidgetTheme.of(c, id);
        RemoteViews rv = new RemoteViews(c.getPackageName(), R.layout.widget_list);
        frame(c, rv, t);
        header(rv, t, t.days == 1 ? "Hoje e amanhã" : "Próximos " + t.days + " dias", "Sem lembretes à frente");
        rv.setOnClickPendingIntent(R.id.title, NN.openPI(c, id * 10 + 1, "agenda", null, null));
        rv.setOnClickPendingIntent(R.id.plus, NN.openPI(c, id * 10 + 2, "rem", NN.todayKey(), null));
        rv.setRemoteAdapter(R.id.list, service(c, ListService.class, id, "upcoming"));
        rv.setEmptyView(R.id.list, R.id.empty);
        rv.setPendingIntentTemplate(R.id.list, NN.template(c, id));
        m.updateAppWidget(id, rv);
    }
}
