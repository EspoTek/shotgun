package com.espotek.shotgun.router;

interface ITailnet {
    /** Shizuku's own number for this one. */
    void destroy() = 16777114;

    /**
     * Connects to [host], which is certain to go through the tailnet: what is written to [say] goes there, and what comes back to [hear].
     * Either end closing one closes all of it. Throws IllegalStateException with the reason when it can't.
     */
    void connect(String host, int port, int timeoutMs, in ParcelFileDescriptor say, in ParcelFileDescriptor hear) = 1;
}
