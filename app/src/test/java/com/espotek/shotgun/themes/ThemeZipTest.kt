package com.espotek.shotgun.themes

import com.espotek.shotgun.CantDo
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.nio.file.Files
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

class ThemeZipTest {
    @get:Rule val temp = TemporaryFolder()

    private val manifest = """{ "api": 1, "id": "packed", "name": "Packed", "background": "#101418", "swatch": ["#101418", "#ff8800"] }"""
    private val theme = arrayOf("theme.json" to manifest, "index.html" to "<!doctype html>")

    private fun zip(vararg files: Pair<String, String>): File = temp.newFile().also { file ->
        ZipOutputStream(file.outputStream()).use { zip ->
            for ((name, text) in files) {
                zip.putNextEntry(ZipEntry(name))
                zip.write(text.toByteArray())
                zip.closeEntry()
            }
        }
    }

    /** The folder is in one of its own, so that whatever climbs out of it is seen. */
    private fun unpack(zip: File): File = File(temp.newFolder(), "in").also {
        it.mkdir()
        assertEquals("packed", ThemeZip.unpack(zip, it).id)
    }

    private fun refusal(zip: File): String {
        val around = temp.newFolder()
        val into = File(around, "in").also { it.mkdir() }
        val message = assertThrows(CantDo::class.java) { ThemeZip.unpack(zip, into) }.message
        assertEquals(listOf("in"), around.list()!!.toList())
        return message
    }

    private fun files(folder: File) = folder.walkTopDown().filter { it.isFile }.map { it.relativeTo(folder).path }.sorted().toList()
    private fun real(name: String) = File("src/test/resources/zips/$name")

    @Test
    fun `packed with its folder, and with what a Mac and git leave`() {
        assertEquals(listOf("fonts/a.woff2", "index.html", "theme.json"), files(unpack(real("with-folder.zip"))))
    }

    @Test
    fun `its sounds have to be in it`() {
        val withSound = "theme.json" to manifest.dropLast(1) + ", \"sounds\": { \"done\": \"sounds/bling.wav\" } }"
        assertEquals("The theme.json names a sound that isn't in the .zip: sounds/bling.wav", refusal(zip(withSound, theme[1])))
        assertEquals(listOf("index.html", "sounds/bling.wav", "theme.json"), files(unpack(zip(withSound, theme[1], "sounds/bling.wav" to "RIFF"))))
    }

    @Test
    fun `packed without its folder`() {
        assertEquals(listOf("css/a.css", "index.html", "theme.json"), files(unpack(zip(*theme, "css/a.css" to "a {}"))))
    }

    @Test
    fun `a theme in a folder of a folder, as GitHub packs one`() {
        val zip = zip("repo-master/README.md" to "hello", "repo-master/packed/theme.json" to manifest, "repo-master/packed/index.html" to "x")
        assertEquals(listOf("index.html", "theme.json"), files(unpack(zip)))
    }

    @Test
    fun `a link comes out as a file with words in it`() {
        val folder = unpack(real("links.zip"))
        for (name in listOf("secrets.txt", "etc")) {
            assertFalse(Files.isSymbolicLink(File(folder, name).toPath()))
            assertTrue(File(folder, name).readText().startsWith("/etc"))
        }
    }

    @Test
    fun `nothing is written outside the folder`() {
        for (name in listOf("../out.txt", "css/../../out.txt", "/tmp/out.txt", "..\\out.txt", "\\out.txt", "C:\\out.txt", "a/..", "a\u0000b")) {
            assertTrue(name, refusal(zip(*theme, name to "x")).startsWith("The .zip has a file outside its own folder"))
        }
    }

    @Test
    fun `two files of one name are refused`() {
        assertEquals("The .zip has two files called css/a.css.", refusal(zip(*theme, "css/a.css" to "1", "css//a.css" to "2")))
        assertEquals("The .zip has two files called theme.json.", refusal(zip(*theme, "./theme.json" to manifest)))
    }

    @Test
    fun `what isn't a theme says so`() {
        assertEquals("There is no theme.json in that .zip, so it isn't a theme.", refusal(zip("index.html" to "x")))
        assertEquals("There is no index.html beside the theme.json.", refusal(zip("theme.json" to manifest)))
        assertEquals("There are 2 themes in that .zip. Add them one at a time.", refusal(zip("a/theme.json" to manifest, "b/theme.json" to manifest)))
        assertTrue(refusal(zip("theme.json" to "{}", "index.html" to "x")).startsWith("theme.json needs"))
        assertTrue(refusal(zip(*theme, "_app/a.png" to "x")).startsWith("The app keeps the name _app"))
        assertTrue(refusal(temp.newFile().also { it.writeText("<html>Not found</html>") }).startsWith("That isn't a .zip I can read"))
    }

    @Test
    fun `it stops when more comes out than there is room for`() {
        val bomb = temp.newFile()
        ZipOutputStream(bomb.outputStream()).use { zip ->
            for ((name, text) in theme) {
                zip.putNextEntry(ZipEntry(name))
                zip.write(text.toByteArray())
            }
            zip.putNextEntry(ZipEntry("big.bin"))
            val nothing = ByteArray(1 shl 20)
            repeat(100) { zip.write(nothing) }
        }
        assertTrue(bomb.length() < 1 shl 20)
        val into = temp.newFolder()
        assertEquals("Unpacked, the theme is larger than 80 MB.", assertThrows(CantDo::class.java) { ThemeZip.unpack(bomb, into) }.message)
        assertTrue(File(into, "big.bin").length() <= ThemeZip.MAX_UNPACKED)
        assertEquals("The .zip has more than 2000 files.", refusal(zip(*theme, *Array(2000) { "f$it" to "" })))
        assertTrue(refusal(zip("theme.json" to " ".repeat(300_000), "index.html" to "x")).startsWith("The theme.json is larger"))
    }

    @Test
    fun `what is packed comes back the same`() {
        val from = unpack(real("with-folder.zip"))
        val packed = temp.newFile()
        ThemeZip.pack("packed", files(from), packed.outputStream()) { File(from, it).inputStream() }
        val back = unpack(packed)
        assertEquals(files(from), files(back))
        for (file in files(from)) assertArrayEquals(File(from, file).readBytes(), File(back, file).readBytes())
    }
}
