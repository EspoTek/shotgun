package com.espotek.shotgun.router

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.net.InetAddress

class TailnetTest {
    private fun isIn(address: String) = isTailnet(InetAddress.getByName(address).address)

    @Test
    fun `an address of Tailscale's`() {
        for (address in listOf("100.64.0.1", "100.103.1.2", "100.127.255.254", "fd7a:115c:a1e0::1234")) assertTrue(address, isIn(address))
    }

    @Test
    fun `any other, which would get a secret in the open`() {
        for (address in listOf("100.63.255.255", "100.128.0.1", "192.168.1.65", "10.0.2.15", "127.0.0.1", "fd7a:115c:a1e1::1", "fe80::1", "2606:4700::1")) assertFalse(address, isIn(address))
    }

    @Test
    fun `whose machine a host is`() {
        assertTrue(Tailnet.has("100.103.1.2"))
        assertTrue(Tailnet.has("somewhere.tail1234.ts.net"))
        for (host in listOf("example.com", "100.200.1.2", "100.103.1.2.example.com", "ts.net.example.com", "100.103.1")) assertFalse(host, Tailnet.has(host))
    }
}
