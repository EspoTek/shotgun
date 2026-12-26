package com.espotek.shotgun.themes

import com.espotek.shotgun.router.Command
import com.espotek.shotgun.router.ThemeName
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/** With the themes the app really comes with: each has to answer to every name it goes by, and to no other's. */
class ShippedNamesTest {
    private val names = File("src/main/assets/themes").listFiles()!!.filter { it.name != "blank" }
        .map { Manifest.read(File(it, "theme.json").readText()) }.map { ThemeName(it.id, it.name, it.say) }

    @Test
    fun `each is chosen by each of its names`() {
        for (theme in names) for (name in listOf(theme.name) + theme.say) {
            val command = Command.parse("set theme $name", names)
            assertEquals("set theme $name", listOf(theme.id), (command as? Command.SetTheme)?.among?.map { it.id })
        }
    }
}
