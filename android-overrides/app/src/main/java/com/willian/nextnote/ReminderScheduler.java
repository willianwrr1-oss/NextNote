package com.willian.nextnote;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashSet;
import java.util.Set;

/** Agenda os lembretes no AlarmManager para tocarem com o app fechado. */
final class ReminderScheduler {
    private ReminderScheduler() {}

    private static PendingIntent pi(Context c, String id, JSONObject o) {
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction("nn.rem." + id);
        if (o != null) {
            i.putExtra("id", id);
            i.putExtra("rid", o.optString("rid"));
            i.putExtra("key", o.optString("key"));
            i.putExtra("title", o.optString("title"));
            i.putExtra("body", o.optString("body"));
        }
        return PendingIntent.getBroadcast(c, id.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | NN.immutable());
    }

    static void schedule(Context c, String id, JSONObject o, long at) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent p = pi(c, id, o);
        try {
            if (android.os.Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
            }
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
        }
    }

    static void cancelAll(Context c) {
        SharedPreferences sp = NN.sp(c);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        for (String id : sp.getStringSet("rem_ids", new HashSet<String>())) am.cancel(pi(c, id, null));
        sp.edit().remove("rem_ids").apply();
    }

    static void sync(Context c, JSONArray items) {
        cancelAll(c);
        NN.sp(c).edit().putString("rem_items", items.toString()).apply();
        scheduleAll(c, items);
    }

    static void scheduleAll(Context c, JSONArray items) {
        Set<String> ids = new HashSet<>();
        long now = System.currentTimeMillis();
        for (int i = 0; i < items.length(); i++) {
            JSONObject o = items.optJSONObject(i);
            if (o == null) continue;
            long at = o.optLong("at", 0);
            String id = o.optString("id");
            if (at <= now || id.isEmpty()) continue;
            schedule(c, id, o, at);
            ids.add(id);
        }
        NN.sp(c).edit().putStringSet("rem_ids", ids).apply();
    }

    /** Depois de reiniciar o aparelho ou atualizar o app. */
    static void restore(Context c) {
        try {
            scheduleAll(c, new JSONArray(NN.sp(c).getString("rem_items", "[]")));
        } catch (Exception ignored) {
        }
    }
}
