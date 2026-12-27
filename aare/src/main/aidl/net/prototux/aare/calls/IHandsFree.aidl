package net.prototux.aare.calls;

/** What only the shell may do about the car's Bluetooth (HandsFreeService). */
interface IHandsFree {
    /** The phone's own Bluetooth address, which Android keeps from apps. Throws IllegalStateException with the reason when there is none. */
    String phoneAddress() = 1;

    /** Connects the paired device at [address], as a tap on it in Android's settings does. It is on its way when this returns. */
    void connect(String address) = 2;

    /** Calls go to the paired device at [address] from now on, and not to another that is connected too. */
    void prefer(String address) = 3;

    /** Shizuku's own number for this one. */
    void destroy() = 16777114;
}
