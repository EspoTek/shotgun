package com.espotek.shotgun.themes

import android.content.Context
import android.content.res.AssetFileDescriptor
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.util.Log
import android.webkit.WebStorage
import androidx.core.content.edit
import com.espotek.shotgun.App
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.live.Phase
import com.espotek.shotgun.live.ThemeCard
import com.espotek.shotgun.live.ThemeInUse
import com.espotek.shotgun.live.Voice
import com.espotek.shotgun.stage.home
import com.espotek.shotgun.stage.tileHome
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.runInterruptible
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.FileNotFoundException
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.util.UUID

/**
 * The themes there are, the one in use, and what its knobs are set to. See docs/THEMES.md.
 *
 * The app's own are in its assets; the owner's are folders in its private storage, where what the knobs are set to
 * is kept too. Any thread, but for [start]. Whatever can't be done throws [CantDo], in words for the owner.
 */
class Themes(private val app: App) {
    private val prefs = app.getSharedPreferences("themes", Context.MODE_PRIVATE)
    private val folders = File(app.filesDir, "themes")
    private val pictures = File(app.filesDir, "theme-pictures")

    /** Held while folders change, so that two themes of one id can't be put in at once. */
    private val changing = Mutex()

    private val all = MutableStateFlow<List<Theme>>(emptyList())
    private lateinit var chosen: MutableStateFlow<Theme>

    /** The theme that was in use before this one, for when this one doesn't load. */
    @Volatile private var before: String? = null

    /** The app's own first, then the owner's. */
    val installed: StateFlow<List<Theme>> = all.asStateFlow()
    val current: StateFlow<Theme> get() = chosen

    /** What [copy] and [export] take: those that are installed, and the bare one that is only there to be copied. */
    val startingPoints: List<Theme> get() = all.value + blank
    private val blank by lazy { builtIn(BLANK) }

    /** Reads what is installed and puts the one in use, and the list, in [com.espotek.shotgun.live.Live]. */
    fun start() {
        folders.mkdirs()
        // Left when the app was stopped halfway through adding or removing one.
        folders.listFiles().orEmpty().filter { it.name.startsWith(".") }.forEach { it.deleteRecursively() }
        all.value = sorted(app.assets.list(ASSETS).orEmpty().filter { it != BLANK }.map(::builtIn) + folders.listFiles().orEmpty().mapNotNull(::ownerOrNull))
        val id = prefs.getString(IN_USE, FIRST)!!
        chosen = MutableStateFlow(find(id) ?: checkNotNull(find(FIRST)) { "The app has no $ASSETS/$FIRST in it" })
        if (current.value.id != id) {
            Log.w(TAG, "The theme \"$id\", which was in use, has gone. This is \"$FIRST\".")
            prefs.edit { putString(IN_USE, FIRST) }
        }
        tell()
    }

    /** Changes to the theme [id], everywhere at once. Throws [CantDo] if there is no such one. */
    fun use(id: String) {
        val theme = find(id) ?: throw CantDo("There is no theme called \"$id\".")
        val was = chosen.value
        if (was == theme) return
        before = was.id
        prefs.edit { putString(IN_USE, id) }
        chosen.value = theme
        tell()
    }

    /** The page of [theme] didn't load, or doesn't stay up. Goes back to the theme before it, and says so where the driver looks. */
    fun didntLoad(theme: Theme, why: String) {
        Log.w(TAG, "The theme \"${theme.id}\" doesn't work: $why")
        val back = before?.let(::find) ?: find(FIRST)!!
        // The other screen has said so already, or there is nothing to go back to.
        if (chosen.value != theme || back.id == theme.id) return
        use(back.id)
        // Not the one that has just failed: with both broken they would take turns for ever.
        before = null
        val said = Voice(phase = Phase.FAILED, text = "The theme ${theme.manifest.name} doesn't work, so this is ${back.manifest.name}.")
        app.scope.launch {
            // Never over what the driver is saying or being told.
            app.live.state.first { it.voice.phase == Phase.IDLE }
            app.live.change { if (it.voice.phase == Phase.IDLE) it.copy(voice = said) else it }
            delay(SAID_MS)
            app.live.change { if (it.voice == said) it.copy(voice = Voice()) else it }
        }
    }

    // --- its files

    /** A file of [theme]'s own folder, by its path in there; null when it has none of that name. */
    fun open(theme: Theme, path: String): InputStream? = when {
        !staysInside(path) -> null
        theme.builtIn -> try {
            app.assets.open("$ASSETS/${theme.id}/$path")
        } catch (_: FileNotFoundException) {
            null
        }
        else -> File(folder(theme.id), path).takeIf { it.isFile }?.inputStream()
    }

    /** One of [theme]'s [Sounds], as Android's players take it. */
    fun openSound(theme: Theme, path: String): AssetFileDescriptor =
        if (theme.builtIn) app.assets.openFd("$ASSETS/${theme.id}/$path")
        else File(folder(theme.id), path).let { AssetFileDescriptor(ParcelFileDescriptor.open(it, ParcelFileDescriptor.MODE_READ_ONLY), 0, it.length()) }

    private fun files(theme: Theme): List<String> =
        if (theme.builtIn) assets("$ASSETS/${theme.id}").map { it.removePrefix("$ASSETS/${theme.id}/") }
        else folder(theme.id).let { root -> root.walkTopDown().filter { it.isFile }.map { it.relativeTo(root).path }.toList() }

    private fun assets(path: String): List<String> = app.assets.list(path)!!.flatMap { name ->
        // An asset that is a file is listed as having nothing in it; there are no empty folders among them.
        assets("$path/$name").ifEmpty { listOf("$path/$name") }
    }

    // --- its knobs

    /** What the knobs of the theme [id] are set to, or have by default: as [com.espotek.shotgun.live.State.theme] gives them to its page. */
    fun knobs(id: String): JsonObject = knobs(theme(id))

    private fun knobs(theme: Theme): JsonObject {
        val turned = turned(theme.id)
        return JsonObject(theme.manifest.knobs.associate { knob ->
            knob.id to when (knob.type) {
                "image" -> pictureFile(theme.id, knob.id).lastModified().let { if (it == 0L) JsonNull else JsonPrimitive("/_knob/${knob.id}?$it") }
                else -> turned[knob.id]?.let { knob.acceptOrNull(it) } ?: knob.accept(knob.default!!)
            }
        })
    }

    /** What a page of [theme] is told about it. */
    internal fun inUse(theme: Theme) = ThemeInUse(theme.id, theme.manifest.name, knobs(theme))

    /** Turns a knob, of any type but `image`. Throws [CantDo] when [value] isn't one it can have. */
    suspend fun setKnob(id: String, knob: String, value: JsonElement) {
        val kept = knob(theme(id), knob).accept(value)
        synchronized(prefs) { prefs.edit { putString(KNOBS + id, JsonObject(turned(id) + (knob to kept)).toString()) } }
        tell()
    }

    /** Puts every knob back as the theme's author had it, and takes the pictures away. */
    suspend fun resetKnobs(id: String) {
        theme(id)
        synchronized(prefs) { prefs.edit { remove(KNOBS + id) } }
        withContext(Dispatchers.IO) { File(pictures, id).deleteRecursively() }
        tell()
    }

    /** Takes the picture at [from], which the owner chose on the phone, for an `image` knob. */
    suspend fun setPicture(id: String, knob: String, from: Uri) {
        imageKnob(theme(id), knob)
        withContext(Dispatchers.IO) {
            val picture = try {
                // It comes out the right way up: the decoder turns a photo as the camera noted.
                ImageDecoder.decodeBitmap(ImageDecoder.createSource(app.contentResolver, from)) { decoder, info, _ ->
                    val scale = MAX_PICTURE.toDouble() / maxOf(info.size.width, info.size.height)
                    if (scale < 1) decoder.setTargetSize((info.size.width * scale).toInt().coerceAtLeast(1), (info.size.height * scale).toInt().coerceAtLeast(1))
                    decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                }
            } catch (e: IOException) {
                throw CantDo("I can't read that picture.", e)
            } catch (e: SecurityException) {
                throw CantDo("The app that has that picture won't hand it over.", e)
            }
            saving("The picture") {
                val file = pictureFile(id, knob)
                file.parentFile!!.mkdirs()
                val new = File(file.parentFile, ".$knob")
                new.outputStream().use { picture.compress(Bitmap.CompressFormat.WEBP_LOSSY, 88, it) }
                // In one move: a page can be reading the one before it.
                if (!new.renameTo(file)) throw IOException("$new couldn't be renamed")
            }
        }
        tell()
    }

    suspend fun clearPicture(id: String, knob: String) {
        imageKnob(theme(id), knob)
        withContext(Dispatchers.IO) { pictureFile(id, knob).delete() }
        tell()
    }

    /** The picture the owner chose for an `image` knob, a WebP; null when none was chosen. */
    fun picture(theme: Theme, knob: String): InputStream? =
        if (theme.manifest.knobs.none { it.id == knob && it.type == "image" }) null else pictureFile(theme.id, knob).takeIf { it.isFile }?.inputStream()

    private fun pictureFile(id: String, knob: String) = File(File(pictures, id), "$knob.webp")

    /** The knobs of the theme [id] that the owner has turned. */
    private fun turned(id: String) = prefs.getString(KNOBS + id, null)?.let { Json.parseToJsonElement(it).jsonObject } ?: JsonObject(emptyMap())

    /** Null when a newer version of the theme no longer takes what the older one's knob was set to. */
    private fun Knob.acceptOrNull(value: JsonElement) = try {
        accept(value)
    } catch (e: CantDo) {
        Log.i(TAG, "The knob \"$id\" was $value. ${e.message}")
        null
    }

    // --- coming and going

    /** Adds the theme in the .zip at [file], on the phone. One of the same id that was added before is replaced; it isn't put in use. */
    suspend fun addFrom(file: Uri): Theme = add { zip ->
        val packed = try {
            app.contentResolver.openInputStream(file)
        } catch (e: FileNotFoundException) {
            throw CantDo("That file has gone.", e)
        } catch (e: SecurityException) {
            throw CantDo("The app that has that file won't hand it over.", e)
        } ?: throw CantDo("The app that has that file won't hand it over.")
        try {
            packed.use { download(it, zip) }
        } catch (e: CantDo) {
            throw e
        } catch (e: IOException) {
            throw CantDo("I can't read that file.", e)
        }
    }

    /** The same for a .zip at an https [address]. */
    suspend fun addFrom(address: String): Theme {
        val url = address.trim().toHttpUrlOrNull()?.takeIf { it.isHttps } ?: throw CantDo("That isn't an address that starts with https://.")
        return add { zip ->
            try {
                web.newCall(Request.Builder().url(url).build()).execute().use {
                    if (!it.isSuccessful) throw CantDo("There is no .zip at that address: ${url.host} answered ${it.code}.")
                    download(it.body!!.byteStream(), zip)
                }
            } catch (e: CantDo) {
                throw e
            } catch (e: IOException) {
                throw CantDo("I can't get that from ${url.host}. Is the phone online?", e)
            }
        }
    }

    private fun download(from: InputStream, to: File) {
        to.outputStream().use { from.copyTo(it, ThemeZip.MAX_PACKED) { throw CantDo("That is larger than ${ThemeZip.MAX_PACKED shr 20} MB, the most a theme can be.") } }
    }

    private suspend fun add(fetch: (File) -> Unit): Theme = install { folder ->
        val zip = File.createTempFile("theme", ".zip", app.cacheDir)
        try {
            fetch(zip)
            ThemeZip.unpack(zip, folder)
        } finally {
            zip.delete()
        }
    }

    /** Makes a theme of the owner's out of another, called [name], with its knobs as they are. It isn't put in use. */
    suspend fun copy(id: String, name: String): Theme {
        val from = startingPoints.find { it.id == id } ?: throw CantDo("There is no theme called \"$id\".")
        val called = name.trim()
        if (called.isEmpty() || called.length > THEME_NAME_MAX) throw CantDo("Give the copy a name of $THEME_NAME_MAX letters at most.")
        return install(settle = { new ->
            prefs.getString(KNOBS + id, null)?.let { turned -> prefs.edit { putString(KNOBS + new, turned) } }
            File(pictures, id).takeIf { it.isDirectory }?.copyRecursively(File(pictures, new), overwrite = true)
        }) { folder ->
            for (path in files(from)) {
                val file = File(folder, path)
                file.parentFile!!.mkdirs()
                open(from, path)!!.use { read -> file.outputStream().use { read.copyTo(it) } }
            }
            val manifest = File(folder, "theme.json")
            val json = Json.parseToJsonElement(manifest.readText().removePrefix("\uFEFF")).jsonObject
            manifest.writeText(pretty.encodeToString(JsonObject.serializer(),
                JsonObject(json + mapOf("id" to JsonPrimitive(freeId(called)), "name" to JsonPrimitive(called), "say" to JsonArray(emptyList())))))
            Manifest.read(manifest.readText())
        }
    }

    /** An id nobody has, made from [name]. */
    private fun freeId(name: String): String {
        val plain = name.lowercase().split(Regex("[^a-z0-9]+")).filter { it.isNotEmpty() }.joinToString("-").take(THEME_ID_MAX - 4).trimEnd('-').ifEmpty { "theme" }
        return generateSequence(1) { it + 1 }.map { if (it == 1) plain else "$plain-$it" }.first { id -> id != NOT_A_THEME && startingPoints.none { it.id == id } }
    }

    /**
     * Puts in the theme that [make] puts in an empty folder. It takes the place of one with the same id in one
     * move, so whatever goes wrong before that leaves the other as it was. [settle] is given its id just before
     * anyone sees it.
     */
    private suspend fun install(settle: (String) -> Unit = {}, make: (File) -> Manifest): Theme = changing.withLock {
        val new = File(folders, ".new-${UUID.randomUUID()}")
        try {
            val manifest = runInterruptible(Dispatchers.IO) {
                saving("The theme") {
                    if (!new.mkdirs()) throw IOException("$new couldn't be made")
                    make(new)
                }
            }
            if (manifest.id == BLANK || find(manifest.id)?.builtIn == true) {
                throw CantDo("The app has a theme of its own with the id \"${manifest.id}\". Give this one another id in its theme.json.")
            }
            if (startingPoints.any { manifest.hasNameOf(it.manifest) }) throw CantDo("There is a theme called ${manifest.name} already. Give this one another name.")
            // Whether or not whoever asked is still there: with only half of this done, the files and the list would differ.
            withContext(NonCancellable + Dispatchers.IO) {
                val folder = folder(manifest.id)
                saving("The theme") {
                    clearAway(folder)
                    if (!new.renameTo(folder)) throw IOException("$new couldn't be renamed")
                    settle(manifest.id)
                }
                val theme = Theme(manifest, builtIn = false, revision = revision(folder))
                all.update { sorted(it.filter { other -> other.id != theme.id } + theme) }
                chosen.update { if (it.id == theme.id) theme else it }
                tell()
                theme
            }
        } finally {
            withContext(NonCancellable + Dispatchers.IO) { new.deleteRecursively() }
        }
    }

    /** Takes away a theme that was added, and all it was set to. When it is in use, the first theme takes over. */
    suspend fun remove(id: String) {
        val theme = theme(id)
        if (theme.builtIn) throw CantDo("${theme.manifest.name} came with the app, so it stays.")
        changing.withLock {
            if (current.value.id == id) use(FIRST)
            withContext(NonCancellable + Dispatchers.IO) {
                saving("The change") { clearAway(folder(id)) }
                File(pictures, id).deleteRecursively()
                prefs.edit { remove(KNOBS + id) }
                all.update { it.filter { other -> other.id != id } }
                tell()
            }
        }
        forgetPages(id)
    }

    /**
     * Throws away what the pages of the theme [id] kept in WebView's own storage: the one in use, and its tile in the settings.
     * That takes what can grow large (IndexedDB), but not the little there can be in localStorage.
     */
    private fun forgetPages(id: String) = app.scope.launch {
        // If it was in use, its page is up until the next one has drawn, and could still write.
        delay(PAGE_GONE_MS)
        for (address in listOf(home(id), tileHome(id))) WebStorage.getInstance().deleteOrigin(address)
    }

    /** Takes [folder] away, if it is there, in one move first: a theme that is only half gone would be offered at the next start. */
    private fun clearAway(folder: File) {
        if (!folder.exists()) return
        val old = File(folders, ".old-${UUID.randomUUID()}")
        if (!folder.renameTo(old)) throw IOException("$folder couldn't be moved away")
        old.deleteRecursively()
    }

    /** Writes the theme [id], any of [startingPoints], to [to] as a .zip that [addFrom] takes, and closes it. What its knobs are set to stays here. */
    suspend fun export(id: String, to: OutputStream) = runInterruptible(Dispatchers.IO) {
        to.use {
            val theme = startingPoints.find { it.id == id } ?: throw CantDo("There is no theme called \"$id\".")
            saving("The .zip") { ThemeZip.pack(id, files(theme), to) { open(theme, it)!! } }
        }
    }

    // --- the parts

    private fun find(id: String) = all.value.find { it.id == id }
    private fun theme(id: String) = find(id) ?: throw CantDo("There is no theme called \"$id\".")
    private fun knob(theme: Theme, id: String) = theme.manifest.knobs.find { it.id == id } ?: throw CantDo("${theme.manifest.name} has no knob called \"$id\".")
    private fun imageKnob(theme: Theme, id: String) = knob(theme, id).also { if (it.type != "image") throw CantDo("${it.label} isn't a picture.") }

    private fun folder(id: String) = File(folders, id)
    private fun revision(folder: File) = File(folder, "theme.json").lastModified()

    /** One of the app's own that isn't right stops the app, at once and always: it was built wrong. */
    private fun builtIn(id: String): Theme {
        val manifest = Manifest.read(app.assets.open("$ASSETS/$id/theme.json").use { it.readBytes().decodeToString() })
        check(manifest.id == id) { "$ASSETS/$id calls itself \"${manifest.id}\"" }
        return Theme(manifest, builtIn = true)
    }

    /** Null for one that this version of the app can't use, as when an older one added it. */
    private fun ownerOrNull(folder: File): Theme? = try {
        Theme(Manifest.read(File(folder, "theme.json").readText()), builtIn = false, revision = revision(folder))
    } catch (e: IOException) {
        Log.w(TAG, "The theme in ${folder.name} can't be used: ${e.message}")
        null
    }

    private fun sorted(themes: List<Theme>) = themes.sortedWith(compareBy({ !it.builtIn }, { it.id != FIRST }, { it.manifest.name.lowercase() }))

    private fun tell() = app.live.change {
        it.copy(theme = inUse(chosen.value), themes = all.value.map { theme -> theme.manifest.run { ThemeCard(id, name, about, swatch) } })
    }

    /** Runs [task], which writes [what]. What stops it but isn't a [CantDo] is the phone's doing, and no words for people. */
    private inline fun <T> saving(what: String, task: () -> T): T = try {
        task()
    } catch (e: CantDo) {
        throw e
    } catch (e: IOException) {
        throw CantDo("$what couldn't be saved. Is there room left on the phone?", e)
    }

    private companion object {
        const val TAG = "Themes"
        const val ASSETS = "themes"
        const val FIRST = "tui"
        const val BLANK = "blank"
        const val IN_USE = "in-use"
        const val KNOBS = "knobs/"
        const val MAX_PICTURE = 1600
        const val SAID_MS = 5_000L
        const val PAGE_GONE_MS = 5_000L
        val pretty = Json { prettyPrint = true }
        // An https address must not lead to one without the s.
        val web by lazy { OkHttpClient.Builder().followSslRedirects(false).build() }
    }
}

/** [revision] is another number for another copy of an added theme, so that its page is loaded again when it is replaced. */
data class Theme(val manifest: Manifest, val builtIn: Boolean, val revision: Long = 0) {
    val id get() = manifest.id
}
