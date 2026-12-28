package net.prototux.aare.transport.wireless

import net.prototux.aare.aap.wireless.WirelessBootstrapException

/**
 * What follows a call to the car that came to nothing. The same whether the car has just called or its link dropped in the middle of a drive: it is called again
 * for as long as [PERSIST_MS], whatever went wrong. An adapter starts over by itself at times, answers over Bluetooth long before it is ready, says nothing then,
 * and is ready at some later call: on the owner's car that was the second one on 2026-12-28 at 13:01, and more than three at 12:44.
 *
 * Whether the ignition is off can't be told from the Bluetooth link: the phone itself hangs up a line that nobody uses, a few seconds after each call.
 */
internal object WirelessRetry {
    /** Counted from the car's own call, or from when the link dropped that had it on the screen. */
    const val PERSIST_MS = 3 * 60_000L
    const val AGAIN_MS = 3_000L

    /** One that is ready speaks within 3 seconds, and one that isn't never does on that line. */
    const val FIRST_MESSAGE_MS = 6_000L

    enum class Step {
        NOW,
        /** After [AGAIN_MS]. */
        SOON,
        /** There is no car: it can't be reached at all, and the last thing it did was to drop the link. That is how a drive ends. */
        GONE,
        FAILED,
        /** Only the owner can do something about that. */
        VPN,
    }

    /** [hadLink]: this began with a link that dropped. [isOver]: that was [PERSIST_MS] ago. */
    fun next(e: Throwable, hadLink: Boolean, isOver: Boolean): Step {
        val causes = generateSequence(e) { it.cause }
        return when {
            causes.any { it is WirelessVpnBlockedException } -> Step.VPN
            isOver -> if (hadLink && e is WirelessException && e.serviceUnreachable) Step.GONE else Step.FAILED
            // It is there and has begun anew, or was only tried in passing.
            e is WirelessException && e.quickTry || causes.any { it is WirelessBootstrapException && it.setupRestarted } -> Step.NOW
            else -> Step.SOON
        }
    }
}
