package net.prototux.aare.transport.wireless

import java.io.IOException
import net.prototux.aare.aap.wireless.WirelessBootstrapException
import net.prototux.aare.transport.wireless.WirelessRetry.Step
import org.junit.Assert.assertEquals
import org.junit.Test

class WirelessRetryTest {
    // As the connector threw them on 2026-12-28 at 12:44, one after the other.
    private val silent = WirelessBootstrapException("timed out waiting for the head unit's first message", whileNegotiating = true)
        .let { WirelessException(it.message!!, it) }
    private val unreachable = WirelessException("cannot reach the Android Auto service", IOException("read failed"), serviceUnreachable = true)
    private val noServer = WirelessException("cannot connect to the head unit's Android Auto server", IOException("refused"))
    private val restarted = WirelessException("server gone", WirelessBootstrapException("setup restarted", setupRestarted = true))
    private val quickTry = WirelessException("quick try", silent.cause, quickTry = true)
    private val vpn = WirelessVpnBlockedException(IOException("EPERM"))

    private fun next(e: Throwable, hadLink: Boolean = false, isOver: Boolean = false) = WirelessRetry.next(e, hadLink, isOver)

    @Test fun aCarIsCalledAgainWhateverWentWrong() {
        for (e in listOf(silent, unreachable, noServer)) for (hadLink in listOf(false, true)) assertEquals(Step.SOON, next(e, hadLink))
    }

    @Test fun oneThatStartedOverIsCalledAtOnce() {
        assertEquals(Step.NOW, next(restarted))
        assertEquals(Step.NOW, next(IOException("outer", restarted)))
        assertEquals(Step.NOW, next(quickTry))
    }

    @Test fun itEnds() {
        for (e in listOf(silent, noServer, restarted, quickTry)) for (hadLink in listOf(false, true)) assertEquals(Step.FAILED, next(e, hadLink, isOver = true))
    }

    @Test fun theEndOfADriveIsNoTrouble() {
        assertEquals(Step.GONE, next(unreachable, hadLink = true, isOver = true))
        assertEquals("it called, and then couldn't be reached", Step.FAILED, next(unreachable, hadLink = false, isOver = true))
    }

    @Test fun aVpnInTheWayIsSaidAtOnce() {
        assertEquals(Step.VPN, next(vpn))
        assertEquals(Step.VPN, next(WirelessException("can't reach the car", vpn), hadLink = true, isOver = true))
    }
}
