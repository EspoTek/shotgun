package net.prototux.aare.privileged

import net.prototux.aare.audio.AudioPolicyCapture
import net.prototux.aare.audio.GUIDANCE_USAGES
import net.prototux.aare.audio.MEDIA_USAGES

/**
 * What a privileged helper accepts from its caller, beyond who the caller is ([HelperCaller]):
 * only what AARE itself sends. Pure, so tested on the JVM; each helper refuses the rest.
 */
object HelperInput {
    /**
     * The usages an audio policy of AARE's may take from the phone: those of the car's media and
     * guidance channels ([CaptureMethods]). Never a call's (USAGE_VOICE_COMMUNICATION and its
     * signalling), the alarm, the ringtone or the notifications: AARE doesn't capture those, and the
     * helper won't for anyone.
     */
    val POLICY_USAGES: Set<Int> = (MEDIA_USAGES + GUIDANCE_USAGES).toSet()

    /** At least one usage, each one of [POLICY_USAGES]. */
    fun policyUsages(usages: IntArray?): Boolean = usages != null && usages.isNotEmpty() && usages.all { it in POLICY_USAGES }

    /** PCM as the car's channels and microphone could carry it: 8 to 192 kHz, mono or stereo. */
    fun pcm(sampleRate: Int, channels: Int): Boolean = sampleRate in 8_000..192_000 && channels in 1..2

    /** One of AudioPolicyCapture's volume behaviours. */
    fun policyVolume(volume: Int): Boolean =
        volume == AudioPolicyCapture.VOLUME_AS_IS || volume == AudioPolicyCapture.VOLUME_FULL || volume == AudioPolicyCapture.VOLUME_REPAIR
}
