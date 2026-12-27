package net.prototux.aare.privileged

import net.prototux.aare.audio.AudioPolicyCapture
import net.prototux.aare.audio.GUIDANCE_USAGES
import net.prototux.aare.audio.MEDIA_USAGES
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** What the privileged helpers accept: what AARE sends, nothing more. */
class HelperInputTest {
    @Test fun policyUsagesAreTheCarChannelsOnly() {
        // Every set AARE asks for.
        assertTrue(HelperInput.policyUsages(MEDIA_USAGES))
        assertTrue(HelperInput.policyUsages(GUIDANCE_USAGES))
        assertTrue(HelperInput.policyUsages(MEDIA_USAGES + GUIDANCE_USAGES))
        // A call (voice communication, its signalling), alarm, notification, ringtone, accessibility, call assistant.
        for (usage in listOf(2, 3, 4, 5, 6, 11, 13, 17))
            assertFalse("usage $usage", HelperInput.policyUsages(MEDIA_USAGES + usage))
        assertFalse(HelperInput.policyUsages(intArrayOf()))
        assertFalse(HelperInput.policyUsages(null))
    }

    @Test fun pcmFormats() {
        assertTrue(HelperInput.pcm(48_000, 2))
        assertTrue(HelperInput.pcm(16_000, 1))
        assertFalse(HelperInput.pcm(0, 2))
        assertFalse(HelperInput.pcm(-48_000, 2))
        assertFalse(HelperInput.pcm(Int.MAX_VALUE, 2))
        assertFalse(HelperInput.pcm(48_000, 0))
        assertFalse(HelperInput.pcm(48_000, 3))
    }

    @Test fun policyVolumes() {
        assertTrue(HelperInput.policyVolume(AudioPolicyCapture.VOLUME_AS_IS))
        assertTrue(HelperInput.policyVolume(AudioPolicyCapture.VOLUME_FULL))
        assertTrue(HelperInput.policyVolume(AudioPolicyCapture.VOLUME_REPAIR))
        assertFalse(HelperInput.policyVolume(3))
        assertFalse(HelperInput.policyVolume(-1))
    }
}
