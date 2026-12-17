package com.willian.nextnote;

import android.content.Context;

import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

/** Tarefa periódica do WorkManager: roda mesmo com o app fechado. */
public class BackupWorker extends Worker {
    public BackupWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        BackupCore.run(getApplicationContext());
        return Result.success();
    }
}
