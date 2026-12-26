package android.util;

/** Stands in for Android's own, which only throws outside of Android. */
public final class Log {
    private Log() {}

    public static int i(String tag, String message) { return print(tag, message); }
    public static int w(String tag, String message) { return print(tag, message); }
    public static int w(String tag, String message, Throwable e) { return print(tag, message); }
    public static int e(String tag, String message, Throwable e) { return print(tag, message + ": " + e); }

    private static int print(String tag, String message) {
        System.out.println(tag + ": " + message);
        return 0;
    }
}
