package com.kinetix.fitness;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.AtomicFile;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "KinetixDisk")
public class KinetixDisk extends Plugin {
    private static final int MAX = 24 * 1024 * 1024;
    private android.database.sqlite.SQLiteDatabase history() {
        File path = new File(getContext().getNoBackupFilesDir(), "kinetix-history-v1.sqlite");
        android.database.sqlite.SQLiteDatabase db = android.database.sqlite.SQLiteDatabase.openOrCreateDatabase(path.getAbsolutePath(), null,
                database -> { throw new android.database.sqlite.SQLiteException("History unavailable"); });
        try {
            db.execSQL("CREATE TABLE IF NOT EXISTS blocks (k TEXT PRIMARY KEY, v TEXT NOT NULL)");
            return db;
        } catch (RuntimeException e) { db.close(); throw e; }
    }

    @PluginMethod public synchronized void readBlocks(PluginCall call) {
        try (android.database.sqlite.SQLiteDatabase db = history();
             android.database.Cursor c = db.rawQuery("SELECT k,v FROM blocks", null)) {
            JSObject result = new JSObject(), rows = new JSObject();
            while (c.moveToNext()) rows.put(c.getString(0), c.getString(1));
            result.put("blocks", rows);
            call.resolve(result);
        } catch (Exception e) { call.reject("Riwayat tidak dapat dibaca."); }
    }

    @PluginMethod public synchronized void writeBlocks(PluginCall call) {
        try (android.database.sqlite.SQLiteDatabase db = history()) {
            JSObject put = call.getObject("put");
            com.getcapacitor.JSArray remove = call.getArray("remove");
            db.beginTransaction();
            try {
                try (android.database.Cursor c = db.rawQuery("SELECT v FROM blocks WHERE k='rev'", null)) {
                    String revision = c.moveToFirst() ? c.getString(0) : "";
                    if (!revision.equals(call.getString("expected"))) throw new IOException("Stale write");
                }
                if (Boolean.TRUE.equals(call.getBoolean("clear"))) db.execSQL("DELETE FROM blocks");
                for (int i = 0; i < remove.length(); ++i)
                    db.execSQL("DELETE FROM blocks WHERE k=?", new Object[]{remove.getString(i)});
                java.util.Iterator<String> keys = put.keys();
                while (keys.hasNext()) {
                    String key = keys.next();
                    db.execSQL("INSERT OR REPLACE INTO blocks(k,v) VALUES(?,?)", new Object[]{key,put.getString(key)});
                }
                db.setTransactionSuccessful();
            } finally { db.endTransaction(); }
            call.resolve();
        } catch (Exception e) { call.reject("Riwayat belum tersimpan."); }
    }

    private AtomicFile snapshot() {
        return new AtomicFile(new File(getContext().getNoBackupFilesDir(), "kinetix-state.json"));
    }
    @PluginMethod public synchronized void read(PluginCall call) {
        AtomicFile file = snapshot();
        try {
            JSObject out = new JSObject();
            out.put("data", file.getBaseFile().exists() || new File(file.getBaseFile()+".bak").exists()
                    ? new String(file.readFully(), StandardCharsets.UTF_8) : "");
            call.resolve(out);
        } catch (IOException e) {call.reject("Penyimpanan tidak dapat dibaca.");}
    }
    @PluginMethod public synchronized void write(PluginCall call) {
        String json = call.getString("data");
        if (json == null || json.length() > MAX || !json.startsWith("{")) {call.reject("Data tidak valid.");return;}
        AtomicFile file = snapshot();
        FileOutputStream stream = null;
        try {
            stream = file.startWrite();
            stream.write(json.getBytes(StandardCharsets.UTF_8));
            file.finishWrite(stream); call.resolve();
        } catch (IOException e) {if(stream != null) file.failWrite(stream);call.reject("Data belum tersimpan.");}
    }
    @PluginMethod public synchronized void erase(PluginCall call) {
        String revision=call.getString("revision","");
        if(!revision.matches("[0-9]{1,15}")) {call.reject("Revisi tidak valid.");return;}
        // A forced stop can roll WebView storage back to its last disk flush.
        // Keep only the deletion revision so stale personal records cannot return.
        AtomicFile file=snapshot();FileOutputStream stream=null;
        try {
            stream=file.startWrite();
            stream.write(("{\"deleted\":true,\"storageRevision\":\""+revision+"\"}").getBytes(StandardCharsets.UTF_8));
            file.finishWrite(stream);call.resolve();
        }catch(IOException e){if(stream!=null)file.failWrite(stream);call.reject("Penghapusan belum tersimpan.");}
    }
    @PluginMethod public void share(PluginCall call) {
        String text = call.getString("text","");
        if (text.length()>8192) {call.reject("Teks terlalu panjang.");return;}
        Intent intent=new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,text);
        getActivity().startActivity(Intent.createChooser(intent,"Bagikan pencapaian"));call.resolve();
    }

    @PluginMethod public void shareImage(PluginCall call) {
        String name = call.getString("name", "Kinetix_Card.png");
        String data = call.getString("data", "");
        String text = call.getString("text", "");
        if (!name.matches("[A-Za-z0-9_-]{1,100}\\.png") || data.isEmpty() || data.length() > MAX) {
            call.reject("Gambar tidak valid.");
            return;
        }
        try {
            File shareDir = new File(getContext().getCacheDir(), "share");
            if (!shareDir.exists()) shareDir.mkdirs();
            File[] oldFiles = shareDir.listFiles();
            if (oldFiles != null) {
                for (File old : oldFiles) {
                    if (old.isFile() && System.currentTimeMillis() - old.lastModified() > 3600_000L) old.delete();
                }
            }
            File outFile = new File(shareDir, name);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(Base64.decode(data, Base64.DEFAULT));
            }
            call.getData().remove("data");
            Uri contentUri = androidx.core.content.FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                outFile
            );
            Intent shareIntent = new Intent(Intent.ACTION_SEND);
            shareIntent.setType("image/png");
            shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
            if (!text.isEmpty() && text.length() <= 2048) {
                shareIntent.putExtra(Intent.EXTRA_TEXT, text);
            }
            shareIntent.setClipData(android.content.ClipData.newRawUri("KinetiX Share Card", contentUri));
            shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent chooser = Intent.createChooser(shareIntent, "Bagikan pencapaian ke...");
            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(chooser);
            call.resolve();
        } catch (Exception e) {
            call.reject("Gagal membuka menu bagikan.");
        }
    }

    @PluginMethod public void export(PluginCall call) {
        String name=call.getString("name",""), data=call.getString("data","");
        if (!name.matches("[A-Za-z0-9_-]{1,100}\\.(json|png|txt)") || data.length()>MAX) {call.reject("File tidak valid.");return;}
        File tempFile = new File(getContext().getCacheDir(), "kinetix_export_pending.tmp");
        try (FileOutputStream fos = new FileOutputStream(tempFile)) {
            fos.write(Base64.decode(data, Base64.DEFAULT));
        } catch (IOException | IllegalArgumentException e) {
            call.reject("Gagal menyiapkan file ekspor.");
            return;
        }
        call.getData().remove("data");
        String type=name.endsWith(".png")?"image/png":name.endsWith(".json")?"application/json":"text/plain";
        Intent picker=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(type).putExtra(Intent.EXTRA_TITLE,name);
        startActivityForResult(call,picker,"exportResult");
    }
    @ActivityCallback private void exportResult(PluginCall call, ActivityResult result) {
        File tempFile = new File(getContext().getCacheDir(), "kinetix_export_pending.tmp");
        if(call==null){ tempFile.delete(); return; }
        if(result.getResultCode()!=Activity.RESULT_OK){ tempFile.delete(); call.resolve(); return; }
        Uri uri=result.getData()==null ? null : result.getData().getData();
        if(uri==null || !"content".equals(uri.getScheme()) || (getContext().getPackageName()+".fileprovider").equals(uri.getAuthority())){
            tempFile.delete(); call.reject("Lokasi tidak valid."); return;
        }
        try(InputStream in=new FileInputStream(tempFile); OutputStream out=getContext().getContentResolver().openOutputStream(uri,"wt")){
            if(out==null) throw new IOException();
            byte[] buf = new byte[16384];
            int len;
            while((len = in.read(buf)) != -1) out.write(buf, 0, len);
            call.resolve();
        }catch(IOException|SecurityException e){
            call.reject("File gagal disimpan.");
        } finally {
            tempFile.delete();
        }
    }
    @PluginMethod public void vibrateRest(PluginCall call) {
        android.content.Context ctx = getContext();
        android.os.Vibrator vibrator;
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S) {
            android.os.VibratorManager vm = (android.os.VibratorManager) ctx.getSystemService(android.content.Context.VIBRATOR_MANAGER_SERVICE);
            vibrator = vm != null ? vm.getDefaultVibrator() : null;
        } else {
            vibrator = (android.os.Vibrator) ctx.getSystemService(android.content.Context.VIBRATOR_SERVICE);
        }
        if (vibrator != null && vibrator.hasVibrator()) {
            long[] timings = new long[]{0, 180, 80, 180};
            int[] amplitudes = new int[]{0, 170, 0, 210};
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                vibrator.vibrate(android.os.VibrationEffect.createWaveform(timings, amplitudes, -1));
            } else {
                vibrator.vibrate(timings, -1);
            }
        }
        call.resolve();
    }

    @PluginMethod public void playRestAlarm(PluginCall call) {
        final android.content.Context ctx = getContext();
        final android.media.AudioManager am = (android.media.AudioManager) ctx.getSystemService(android.content.Context.AUDIO_SERVICE);
        new Thread(() -> {
            android.media.AudioFocusRequest focusRequest = null;
            android.media.AudioManager.OnAudioFocusChangeListener afListener = focusChange -> {};
            try {
                if (am != null) {
                    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                        android.media.AudioAttributes attrs = new android.media.AudioAttributes.Builder()
                            .setUsage(android.media.AudioAttributes.USAGE_ALARM)
                            .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION)
                            .build();
                        focusRequest = new android.media.AudioFocusRequest.Builder(android.media.AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                            .setAudioAttributes(attrs)
                            .setAcceptsDelayedFocusGain(false)
                            .setOnAudioFocusChangeListener(afListener)
                            .build();
                        am.requestAudioFocus(focusRequest);
                    } else {
                        am.requestAudioFocus(afListener, android.media.AudioManager.STREAM_ALARM, android.media.AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
                    }
                }
                Thread.sleep(140);
                android.media.ToneGenerator tg = new android.media.ToneGenerator(android.media.AudioManager.STREAM_ALARM, 100);
                try {
                    tg.startTone(android.media.ToneGenerator.TONE_PROP_BEEP2, 260);
                    Thread.sleep(320);
                    tg.startTone(android.media.ToneGenerator.TONE_PROP_ACK, 360);
                    Thread.sleep(420);
                } finally {
                    tg.release();
                }
            } catch (Exception ignored) {
            } finally {
                if (am != null) {
                    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O && focusRequest != null) {
                        am.abandonAudioFocusRequest(focusRequest);
                    } else {
                        am.abandonAudioFocus(afListener);
                    }
                }
            }
        }).start();
        call.resolve();
    }
}
