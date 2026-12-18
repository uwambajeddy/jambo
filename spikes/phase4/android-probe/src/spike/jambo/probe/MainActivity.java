package spike.jambo.probe;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.util.Log;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * Phase 4 throwaway probe. Commands arrive as an intent extra, for example:
 *   adb shell am start -n <pkg>/spike.jambo.probe.MainActivity --es cmd seed
 * cmd = seed | check | fonts | schedule | status
 */
public class MainActivity extends Activity {
    static final String TAG = "JamboProbe";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        handle(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handle(intent);
    }

    private void handle(Intent intent) {
        String cmd = intent.getStringExtra("cmd");
        if (cmd == null) cmd = "check";
        String label = intent.getStringExtra("label");
        if (label == null) label = cmd;
        String out;
        try {
            switch (cmd) {
                case "seed":
                    DataProbe.seed(this);
                    out = DataProbe.report(this, label);
                    break;
                case "check":
                    out = DataProbe.report(this, label);
                    break;
                case "fonts":
                    setContentView(FontSheet.build(this, intent.getBooleanExtra("pad", true)));
                    return;
                case "schedule":
                    out = Reminders.scheduleFromIntent(this, intent);
                    break;
                case "status":
                    out = Reminders.status(this);
                    break;
                default:
                    out = "unknown cmd " + cmd;
            }
        } catch (Exception e) {
            out = "ERROR " + cmd + " " + e;
            Log.e(TAG, out, e);
        }
        Log.i(TAG, out);
        TextView tv = new TextView(this);
        tv.setTextColor(Color.BLACK);
        tv.setBackgroundColor(Color.WHITE);
        tv.setPadding(32, 32, 32, 32);
        tv.setText(cmd + "\n\n" + out);
        ScrollView sv = new ScrollView(this);
        sv.addView(tv);
        setContentView(sv);
    }
}
