package net.prototux.aare.audio;

/** The audio capture helper Shizuku runs with adb-level rights (ShellAudioService). */
interface IShellAudio {
    /**
     * Android Auto's way, as the shell (which holds MODIFY_AUDIO_ROUTING): an audio policy that
     * takes only [usages] off the phone's speaker. One stream per [key], so music and navigation
     * voice can go to their own car channels. Returns the read end of a pipe of 16-bit little-endian
     * PCM, or null. [volume]: AudioPolicyCapture.VOLUME_AS_IS, VOLUME_FULL or VOLUME_REPAIR.
     */
    ParcelFileDescriptor startPolicy(int key, int sampleRate, int channels, in int[] usages, int volume) = 3;

    void stopPolicy(int key) = 4;

    /** Why the last startPolicy() returned null, for the connection log; null if none failed. */
    String lastFailure() = 8;

    /** Shizuku's user-service teardown call. */
    void destroy() = 16777114;
}
