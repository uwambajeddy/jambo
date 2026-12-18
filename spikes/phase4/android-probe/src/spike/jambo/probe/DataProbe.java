package spike.jambo.probe;

import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

/** Writes a marker into every storage domain the backup rules name, then reports which survive. */
final class DataProbe {
    private DataProbe() {}

    static String marker(Context c, String domain) {
        return "JAMBO-PROBE-MARKER-" + c.getPackageName() + "-" + domain;
    }

    // Mirrors where Jambo will keep its data: expo-sqlite's files/SQLite folder for user.db,
    // files/packs for content packs, shared preferences, plus the other backup domains.
    static File userDb(Context c) { return new File(new File(c.getFilesDir(), "SQLite"), "user.db"); }
    static File packFile(Context c) { return new File(new File(c.getFilesDir(), "packs"), "TSTA.marker"); }
    static File rootFile(Context c) { return new File(c.getDir("custom", Context.MODE_PRIVATE), "marker.txt"); }
    static File externalFile(Context c) {
        File d = c.getExternalFilesDir(null);
        return d == null ? null : new File(d, "marker.txt");
    }

    static void seed(Context c) throws Exception {
        File db = userDb(c);
        db.getParentFile().mkdirs();
        SQLiteDatabase u = SQLiteDatabase.openOrCreateDatabase(db, null);
        u.enableWriteAheadLogging();
        u.execSQL("CREATE TABLE IF NOT EXISTS saved_items(id INTEGER PRIMARY KEY, note TEXT)");
        u.execSQL("INSERT INTO saved_items(note) VALUES (?)", new Object[]{marker(c, "file-userdb")});
        u.close();

        SQLiteDatabase d = c.openOrCreateDatabase("probe.db", Context.MODE_PRIVATE, null);
        d.execSQL("CREATE TABLE IF NOT EXISTS t(v TEXT)");
        d.execSQL("INSERT INTO t(v) VALUES (?)", new Object[]{marker(c, "database")});
        d.close();

        c.getSharedPreferences("settings", Context.MODE_PRIVATE).edit()
                .putString("marker", marker(c, "sharedpref")).commit();

        write(packFile(c), marker(c, "file-pack"));
        write(rootFile(c), marker(c, "root"));
        File ext = externalFile(c);
        if (ext != null) write(ext, marker(c, "external"));
    }

    static String report(Context c, String label) {
        StringBuilder sb = new StringBuilder("REPORT " + label + " pkg=" + c.getPackageName());
        sb.append(" userdb=").append(dbHas(userDb(c), "saved_items", "note", marker(c, "file-userdb")));
        sb.append(" database=").append(dbHas(c.getDatabasePath("probe.db"), "t", "v", marker(c, "database")));
        SharedPreferences p = c.getSharedPreferences("settings", Context.MODE_PRIVATE);
        sb.append(" sharedpref=").append(marker(c, "sharedpref").equals(p.getString("marker", null)) ? "yes" : "no");
        sb.append(" pack=").append(fileHas(packFile(c), marker(c, "file-pack")));
        sb.append(" root=").append(fileHas(rootFile(c), marker(c, "root")));
        File ext = externalFile(c);
        sb.append(" external=").append(ext == null ? "n/a" : fileHas(ext, marker(c, "external")));
        return sb.toString();
    }

    private static String dbHas(File f, String table, String col, String m) {
        if (!f.exists()) return "no";
        try (SQLiteDatabase d = SQLiteDatabase.openDatabase(f.getPath(), null, SQLiteDatabase.OPEN_READONLY);
             Cursor cur = d.rawQuery("SELECT count(*) FROM " + table + " WHERE " + col + " = ?", new String[]{m})) {
            return cur.moveToFirst() && cur.getInt(0) > 0 ? "yes" : "no";
        } catch (Exception e) {
            return "no(" + e.getClass().getSimpleName() + ")";
        }
    }

    private static String fileHas(File f, String m) {
        if (!f.exists()) return "no";
        try (FileInputStream in = new FileInputStream(f)) {
            byte[] b = new byte[(int) f.length()];
            int n = in.read(b);
            return new String(b, 0, Math.max(n, 0), StandardCharsets.UTF_8).contains(m) ? "yes" : "no";
        } catch (Exception e) {
            return "no(" + e.getClass().getSimpleName() + ")";
        }
    }

    private static void write(File f, String s) throws Exception {
        f.getParentFile().mkdirs();
        try (FileOutputStream o = new FileOutputStream(f)) {
            o.write(s.getBytes(StandardCharsets.UTF_8));
        }
    }
}
