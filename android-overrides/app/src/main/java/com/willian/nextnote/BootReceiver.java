package com.willian.nextnote;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Reagenda alarmes e widgets depois de reiniciar o aparelho ou de atualizar o app. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent in) {
        ReminderScheduler.restore(c);
        BackupCore.schedule(c);
        WidgetBase.refreshAll(c);
    }
}
