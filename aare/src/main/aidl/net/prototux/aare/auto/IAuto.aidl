package net.prototux.aare.auto;

/** Google's Android Auto, switched on for a car on this phone and off again: see AutoService. */
interface IAuto {
    /** Null once it waits for a car, or why it doesn't. */
    @nullable String start() = 1;

    void stop() = 2;

    /** Shizuku's own number for the end of the process. */
    void destroy() = 16777114;
}
