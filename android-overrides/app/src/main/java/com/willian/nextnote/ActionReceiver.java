package com.willian.nextnote;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import org.json.JSONObject;

/** Botões da notificação: adiar 10 minutos e concluir. */
public class ActionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent in) {
        try {
            String id = in.getStringExtra("id");
            if (id == null) return;
            ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(id.hashCode());
            if ("nn.snooze".equals(in.getAction())) {
                JSONObject o = new JSONObject();
                o.put("rid", in.getStringExtra("rid"));
                o.put("key", in.getStringExtra("key"));
                o.put("title", in.getStringExtra("title"));
                o.put("body", in.getStringExtra("body"));
                String base = id.endsWith("#s") ? id : id + "#s";
                ReminderScheduler.schedule(c, base, o, System.currentTimeMillis() + 10 * 60 * 1000L);
            } else if ("nn.done".equals(in.getAction())) {
                JSONObject a = new JSONObject();
                a.put("t", "done");
                a.put("rid", in.getStringExtra("rid"));
                a.put("key", in.getStringExtra("key"));
                NN.addPending(c, a);
            }
        } catch (Exception ignored) {
        }
    }
}
