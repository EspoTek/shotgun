package com.espotek.shotgun.phone

import com.espotek.shotgun.CantDo
import okhttp3.Request
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class TokenTest {
    @Test
    fun `a token goes in a request`() {
        val token = token("  al_7Yx-9.Q~+/=\n")
        assertEquals("al_7Yx-9.Q~+/=", token)
        assertEquals("Bearer $token", Request.Builder().url("http://hub.invalid").header("Authorization", "Bearer $token").build().header("Authorization"))
    }

    @Test
    fun `none is how it is forgotten`() = assertEquals("", token(" "))

    /** OkHttp refuses each of these in a header by throwing what nobody catches, except the space, which no token has. */
    @Test
    fun `one with something else in it is refused`() {
        for (typed in listOf("al_7Yx\u200B9Q", "al_7Yx…", "al_7Yx 9Q", "al_7Yx\n9Q", "\uFEFFal_7Yx", "“al_7Yx”")) assertThrows(typed, CantDo::class.java) { token(typed) }
    }
}
