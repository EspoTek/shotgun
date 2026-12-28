package com.espotek.shotgun.router

import okio.ByteString.Companion.encodeUtf8
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

class SignatureTest {
    /** The example in GitHub's own documentation, "Validating webhook deliveries". */
    @Test
    fun `it is what GitHub makes of the same`() =
        assertEquals("sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17", signature("Hello, World!".encodeUtf8(), "It's a Secret to Everybody"))

    @Test
    fun `other words or another secret are another signature`() {
        val one = signature("""{"text":"café"}""".encodeUtf8(), "a")
        assertNotEquals(one, signature("""{"text":"cafe"}""".encodeUtf8(), "a"))
        assertNotEquals(one, signature("""{"text":"café"}""".encodeUtf8(), "b"))
    }
}
