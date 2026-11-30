package __PKG__;

import android.app.ActivityManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.List;
import java.util.Map;

/**
 * بيبني إشعار التطبيق بنفسه (لوجو التطبيق الملوّن كصورة كبيرة) لما السيرفر يبعت رسالة data فيها oufn=1.
 * أي رسالة تانية بتتمرّر لـ Capacitor زي ما هي. لو حصل أي خطأ: بنسيب النظام يتصرف عادي.
 */
public class OufMessagingService extends FirebaseMessagingService {

    private static void plugin(String method, Class<?> type, Object arg) {
        try {
            Class.forName("com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin")
                .getMethod(method, type).invoke(null, arg);
        } catch (Throwable ignored) { }
    }

    @Override public void onNewToken(String token) {
        super.onNewToken(token);
        plugin("onNewToken", String.class, token);
    }

    @Override public void onMessageReceived(RemoteMessage msg) {
        super.onMessageReceived(msg);
        plugin("sendRemoteMessage", RemoteMessage.class, msg);          // الواجهة (لما التطبيق مفتوح) + Capacitor
        try {
            Map<String, String> d = msg.getData();
            if (d == null || !"1".equals(d.get("oufn"))) return;          // رسالة عادية: النظام بيتولاها
            if (foreground()) return;                                     // التطبيق مفتوح: الواجهة بتعرض بنفسها
            show(d, msg.getMessageId());
        } catch (Throwable ignored) { }
    }

    private boolean foreground() {
        try {
            ActivityManager am = (ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
            List<ActivityManager.RunningAppProcessInfo> ps = am.getRunningAppProcesses();
            if (ps == null) return false;
            for (ActivityManager.RunningAppProcessInfo p : ps)
                if (p.processName.equals(getPackageName())) return p.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND;
        } catch (Throwable ignored) { }
        return false;
    }

    private void show(Map<String, String> d, String mid) {
        String pkg = getPackageName(), ch = d.get("ch"), tag = d.get("tag"), title = d.get("t"), body = d.get("b");
        if (ch == null || ch.length() == 0) ch = "ouf_orders_v2";
        if (tag == null) tag = "";
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(ch) == null) {
            NotificationChannel c = new NotificationChannel(ch, "الإشعارات", NotificationManager.IMPORTANCE_HIGH);
            c.enableVibration(true); nm.createNotificationChannel(c);
        }
        Intent it = getPackageManager().getLaunchIntentForPackage(pkg);
        if (it == null) return;
        it.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        for (Map.Entry<String, String> e : d.entrySet()) it.putExtra(e.getKey(), e.getValue());   // نفس شكل إشعار النظام علشان Capacitor يقرا الضغطة
        it.putExtra("google.message_id", mid != null ? mid : ("ouf" + System.currentTimeMillis()));
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent pi = PendingIntent.getActivity(this, tag.hashCode(), it, flags);

        int small = getResources().getIdentifier("ic_stat_ouf", "drawable", pkg);
        int big = getResources().getIdentifier("ic_launcher_round", "mipmap", pkg);
        Bitmap logo = big != 0 ? BitmapFactory.decodeResource(getResources(), big) : null;
        String[] lines = body == null ? new String[0] : body.split("\n");
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, ch)
            .setSmallIcon(small != 0 ? small : android.R.drawable.ic_dialog_info)
            .setContentTitle(title == null ? "" : title)
            .setContentText(lines.length > 0 ? lines[lines.length - 1] : "")
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body == null ? "" : body))
            .setContentIntent(pi).setAutoCancel(true).setWhen(System.currentTimeMillis()).setShowWhen(true)
            .setPriority(NotificationCompat.PRIORITY_MAX).setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setDefaults(NotificationCompat.DEFAULT_ALL).setVisibility(NotificationCompat.VISIBILITY_PUBLIC);
        if (logo != null) b.setLargeIcon(logo);
        nm.notify(tag, 1, b.build());            // نفس الـ tag = نفس الإشعار (الرسايل بتتكوّم)
    }
}
