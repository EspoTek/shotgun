package com.espotek.shotgun.themes

import com.espotek.shotgun.CantDo
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.io.OutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipException
import java.util.zip.ZipFile
import java.util.zip.ZipOutputStream

/** A theme as a .zip, which can come from anyone: nothing in one is believed before it is checked. Knows nothing of Android. */
internal object ThemeZip {
    const val MAX_PACKED = 25L shl 20
    const val MAX_UNPACKED = 80L shl 20
    private const val MAX_FILES = 2000
    private const val MAX_MANIFEST = 256L shl 10
    private const val MANIFEST = "theme.json"
    private val DRIVE = Regex("^[a-zA-Z]:")

    /** What the app answers itself, at the top of every theme: a folder of that name would never be seen. */
    private val OURS = setOf("_sdk", "_app", "_art", "_knob")

    /**
     * Unpacks the theme in [zip] into [to], a folder nothing is in, whether it was packed with its folder or without.
     * Only ordinary files are written, so a link in there becomes a small text file. Throws [CantDo], and may leave
     * some of it in [to] then.
     */
    fun unpack(zip: File, to: File): Manifest = try {
        ZipFile(zip).use { unpack(it, to) }
    } catch (e: ZipException) {
        // Android says so too when a name in it leads outside the folder.
        throw CantDo("That isn't a .zip I can read, or it has files outside its own folder.", e)
    }

    private fun unpack(zip: ZipFile, to: File): Manifest {
        val files = LinkedHashMap<String, ZipEntry>()
        for (entry in zip.entries()) {
            val path = path(entry.name)
            // Not the theme's: what a Mac, git or an editor keeps beside the files.
            if (entry.isDirectory || path.any { it.startsWith(".") || it == "__MACOSX" }) continue
            if (files.put(path.joinToString("/"), entry) != null) throw CantDo("The .zip has two files called ${path.joinToString("/")}.")
            if (files.size > MAX_FILES) throw CantDo("The .zip has more than $MAX_FILES files.")
        }
        val folder = files.keys.filter { it.substringAfterLast('/') == MANIFEST }.map { it.removeSuffix(MANIFEST) }
            .groupBy { it.count { c -> c == '/' } }.minByOrNull { it.key }?.value
            ?: throw CantDo("There is no theme.json in that .zip, so it isn't a theme.")
        if (folder.size > 1) throw CantDo("There are ${folder.size} themes in that .zip. Add them one at a time.")
        val own = files.filterKeys { it.startsWith(folder[0]) }.mapKeys { it.key.removePrefix(folder[0]) }

        val text = ByteArrayOutputStream()
        zip.getInputStream(own.getValue(MANIFEST)).use { it.copyTo(text, MAX_MANIFEST) { throw CantDo("The theme.json is larger than ${MAX_MANIFEST shr 10} KB.") } }
        val manifest = Manifest.read(text.toString("UTF-8"))
        if ("index.html" !in own) throw CantDo("There is no index.html beside the theme.json.")
        manifest.sounds.files.find { it !in own }?.let { throw CantDo("The theme.json names a sound that isn't in the .zip: $it") }
        own.keys.map { it.substringBefore('/') }.firstOrNull { it in OURS }?.let { throw CantDo("The app keeps the name $it for itself. Call the theme's something else.") }

        var room = MAX_UNPACKED
        for ((path, entry) in own) {
            val file = File(to, path)
            file.parentFile!!.mkdirs()
            // Counted as it comes out: the size a .zip gives for a file is only what it says.
            zip.getInputStream(entry).use { from ->
                file.outputStream().use { room -= from.copyTo(it, room) { throw CantDo("Unpacked, the theme is larger than ${MAX_UNPACKED shr 20} MB.") } }
            }
        }
        return manifest
    }

    /** The parts of [name], a path in a .zip. Throws [CantDo] when it leads anywhere but further into the folder. */
    private fun path(name: String): List<String> {
        // Some programs on Windows put its own kind of slash in.
        val path = name.replace('\\', '/')
        val parts = path.split('/').filter { it.isNotEmpty() && it != "." }
        if (path.startsWith("/") || DRIVE.containsMatchIn(path) || ".." in parts || path.any(Char::isISOControl)) throw CantDo("The .zip has a file outside its own folder: $name")
        return parts
    }

    /** Packs [files], paths in the theme, as [unpack] takes it back: in a folder called [id]. Closes [to]. */
    fun pack(id: String, files: List<String>, to: OutputStream, open: (String) -> InputStream) = ZipOutputStream(to).use { zip ->
        for (file in files) {
            zip.putNextEntry(ZipEntry("$id/$file"))
            open(file).use { it.copyTo(zip) }
            zip.closeEntry()
        }
    }
}

/** Copies all of it to [to], and returns how much that was; calls [tooMuch] as soon as it is more than [most]. */
internal fun InputStream.copyTo(to: OutputStream, most: Long, tooMuch: () -> Nothing): Long {
    val buffer = ByteArray(64 * 1024)
    var copied = 0L
    while (true) {
        val read = read(buffer)
        if (read < 0) return copied
        copied += read
        if (copied > most) tooMuch()
        to.write(buffer, 0, read)
    }
}

/** Whether [path], with its escapes undone, names something inside the folder it is looked up in. */
internal fun staysInside(path: String) = path.split('/').none { it.isEmpty() || it == "." || it == ".." || '\\' in it || '\u0000' in it }
