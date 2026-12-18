package spike.jambo.probe;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (Reminders.ACTION.equals(a)) {
            Reminders.fired(c, i);
        } else {
            Reminders.log(c, "EVENT " + a);
            Reminders.rearmAll(c, a);
        }
    }
}
