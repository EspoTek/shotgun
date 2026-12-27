package net.prototux.aare.launch;

import android.view.Surface;

/**
 * The privileged helper that puts an ordinary phone app on the car screen: it runs with adb-level
 * (Shizuku) rights, creates a virtual display rendering into the car screen's [Surface],
 * launches the chosen app on it, and injects the car's touches and keys into it.
 *
 * Implemented by LaunchHostService; invoked over a Shizuku-bound binder.
 */
interface ILaunchHost {
    /**
     * Create the display into [surface] and open [uri] in [packageName] on it (see launcherMayView), or without one bring the app over as it is. Returns the virtual display
     * id (0 or more), or a negative code (LaunchCode): -1 no display could be made, -2 the display
     * was made but the app did not start on it, and the display was removed again. -3 is never
     * returned: the app uses it for "no helper".
     */
    int start(in Surface surface, int width, int height, int dpi, String packageName, @nullable String uri) = 1;

    /** The car screen's surface changed size (new [surface]/size). */
    void resize(in Surface surface, int width, int height, int dpi) = 2;

    /** Inject a touch (MotionEvent) at car-screen coordinates into the launched app's display. */
    void touch(long downTime, long eventTime, int action, float x, float y, int pointerId) = 3;

    /** Inject a key (e.g. Back) into the launched app's display. */
    void key(long eventTime, int action, int keyCode) = 4;

    /** Tear the display down and stop feeding the app. */
    void stop() = 5;

    /**
     * Open [uri] (an ACTION_VIEW: see launcherMayView) in [packageName] on the display [start] created, e.g. a
     * destination for a navigation app. False without a display or for any other URI.
     */
    boolean view(String uri, String packageName) = 6;

    /**
     * Whether the launched app's keyboard shows on the car screen (parked) or on the phone (driving,
     * so a navigation app allowed while driving can't be typed into from the car). For the display
     * [start] creates next, and the current one. Default: the phone.
     */
    void keyboardInCar(boolean inCar) = 8;

    /** Ends the app that is on the display, as swiping it away does: a map app then stops showing the way. */
    void endApp() = 9;

    /** Shizuku's user-service teardown call. */
    void destroy() = 16777114;
}
