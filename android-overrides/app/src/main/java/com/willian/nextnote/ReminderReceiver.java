package com.willian.nextnote;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;

/** Mostra a notificação no horário do lembrete. */
public class ReminderReceiver extends BroadcastReceiver {
    static void ensureChannel(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm.getNotificationChannel(NN.CH_REM) != null) return;
        NotificationChannel ch = new NotificationChannel(NN.CH_REM, "Lembretes da agenda", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Alertas dos compromissos que você programa na agenda");
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[]{0, 250, 150, 250});
        Uri snd = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        ch.setSound(snd, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build());
        nm.createNotificationChannel(ch);
    }

    @Override
    public void onReceive(Context c, Intent in) {
        try {
            String id = in.getStringExtra("id"), rid = in.getStringExtra("rid"), key = in.getStringExtra("key");
            String title = in.getStringExtra("title"), body = in.getStringExtra("body");
            if (id == null) return;
            ensureChannel(c);
            int nid = id.hashCode();

            Intent snooze = new Intent(c, ActionReceiver.class).setAction("nn.snooze").putExtras(in.getExtras());
            Intent done = new Intent(c, ActionReceiver.class).setAction("nn.done").putExtras(in.getExtras());
            PendingIntent pSn = PendingIntent.getBroadcast(c, nid ^ 0x1111, snooze, PendingIntent.FLAG_UPDATE_CURRENT | NN.immutable());
            PendingIntent pDo = PendingIntent.getBroadcast(c, nid ^ 0x2222, done, PendingIntent.FLAG_UPDATE_CURRENT | NN.immutable());

            Notification.Builder b = new Notification.Builder(c, NN.CH_REM)
                    .setSmallIcon(R.drawable.ic_stat_nextnote)
                    .setContentTitle(title == null || title.isEmpty() ? "Lembrete" : title)
                    .setContentText(body)
                    .setStyle(new Notification.BigTextStyle().bigText(body))
                    .setCategory(Notification.CATEGORY_REMINDER)
                    .setAutoCancel(true)
                    .setContentIntent(NN.openPI(c, nid, "day", key, rid))
                    .addAction(new Notification.Action.Builder(null, "Adiar 10 min", pSn).build())
                    .addAction(new Notification.Action.Builder(null, "Concluir", pDo).build());
            ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).notify(nid, b.build());
        } catch (Exception ignored) {
        }
    }
}
