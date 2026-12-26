package com.espotek.shotgun.router;

interface IVoiceFeed {
    /** Shizuku's own number for this one. */
    void destroy() = 16777114;

    /** From now on, whatever listens for a voice hears [pcm], 16 kHz mono, instead of the microphone. */
    void start(in ParcelFileDescriptor pcm) = 1;
}
