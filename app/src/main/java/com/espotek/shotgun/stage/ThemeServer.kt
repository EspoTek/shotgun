package com.espotek.shotgun.stage

import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import androidx.core.graphics.drawable.toBitmap
import com.espotek.shotgun.App
import com.espotek.shotgun.live.Covers
import com.espotek.shotgun.themes.Manifest
import com.espotek.shotgun.themes.Theme
import com.espotek.shotgun.themes.staysInside
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.FileNotFoundException
import java.io.InputStream
import java.util.concurrent.ConcurrentHashMap

/** Where a theme's page lives. No such address exists: [ThemeServer] answers for it. Each theme has its own, and so its own storage. */
internal fun home(id: String) = "https://$id.shotgun.invalid"

/** Where its tile in the settings lives: phone/SettingsServer.kt answers for that. */
internal fun tileHome(id: String) = "https://$id.preview.shotgun.invalid"

/** What an address that a page asks for stands for. */
internal sealed interface Route {
    data class File(val path: String) : Route
    data class Sdk(val path: String) : Route
    data class AppIcon(val packageName: String) : Route
    data class Cover(val number: Int) : Route
    data class Picture(val knob: String) : Route

    /** On the internet, at a host the theme's manifest lists, or in the page itself: WebView gets it by itself. */
    data object Elsewhere : Route
    data object Missing : Route
    data object Forbidden : Route
}

/** [wholePage]: it is asked for to be shown in place of the page, and not for something in it. */
internal fun route(address: String, wholePage: Boolean, manifest: Manifest): Route {
    if (address.startsWith("data:") || address.startsWith("blob:")) return if (wholePage) Route.Forbidden else Route.Elsewhere
    val url = address.toHttpUrlOrNull()
    if (url == null || !url.isHttps || url.port != 443) return Route.Forbidden
    if ("https://${url.host}" != home(manifest.id)) return if (!wholePage && url.host in manifest.internet) Route.Elsewhere else Route.Forbidden

    val path = url.pathSegments.joinToString("/").let { if (it.isEmpty() || it.endsWith("/")) it + "index.html" else it }
    if (!staysInside(path)) return Route.Missing
    val rest = path.substringAfter('/', "")
    return when (path.substringBefore('/')) {
        "_sdk" -> Route.Sdk(rest)
        "_app" -> Route.AppIcon(rest.removeSuffix(".png"))
        "_art" -> rest.removeSuffix(".png").toIntOrNull()?.let(Route::Cover) ?: Route.Missing
        "_knob" -> Route.Picture(rest)
        else -> Route.File(path)
    }
}

/**
 * What a page may load, for what no request is seen for, a redirect among them. Anything goes inside the page, as in one an
 * author opens on a computer: it is where it loads from that is kept short.
 *
 * It isn't a wall. WebRTC and `<link rel=preconnect>` reach other places whatever this says, and WebView has no way to stop
 * them, so what a theme is told can leave the phone.
 */
internal fun policy(manifest: Manifest) = "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:${manifest.internet.joinToString("") { " https://$it" }}; " +
    "object-src 'none'; base-uri 'self'; form-action 'none'"

/** A file's kind, by its name. A script or a stylesheet that is called something else isn't run. */
internal fun kind(path: String): String = KINDS[path.substringAfterLast('/').substringAfterLast('.', "").lowercase()] ?: "application/octet-stream"

private val KINDS = mapOf(
    "html" to "text/html", "htm" to "text/html", "css" to "text/css", "js" to "text/javascript", "mjs" to "text/javascript", "json" to "application/json",
    "map" to "application/json", "txt" to "text/plain", "md" to "text/plain", "csv" to "text/csv", "xml" to "text/xml", "wasm" to "application/wasm",
    "svg" to "image/svg+xml", "png" to "image/png", "jpg" to "image/jpeg", "jpeg" to "image/jpeg", "gif" to "image/gif", "webp" to "image/webp",
    "avif" to "image/avif", "ico" to "image/x-icon", "woff2" to "font/woff2", "woff" to "font/woff", "ttf" to "font/ttf", "otf" to "font/otf",
    "mp3" to "audio/mpeg", "m4a" to "audio/mp4", "aac" to "audio/aac", "ogg" to "audio/ogg", "oga" to "audio/ogg", "opus" to "audio/ogg",
    "wav" to "audio/wav", "flac" to "audio/flac", "mp4" to "video/mp4", "webm" to "video/webm", "glb" to "model/gltf-binary", "gltf" to "model/gltf+json",
)

/** Answers for everything the page of [theme] asks for. On whichever thread WebView asks. */
internal class ThemeServer(private val app: App, private val theme: Theme) {
    private val headers = mapOf("Content-Security-Policy" to policy(theme.manifest), "Cache-Control" to "no-store")

    /** Null when WebView is to get it by itself. */
    fun answerOrNull(request: WebResourceRequest): WebResourceResponse? =
        when (val route = route(request.url.toString(), request.isForMainFrame, theme.manifest)) {
            is Route.File -> found(kind(route.path), app.themes.open(theme, route.path))
            is Route.Sdk -> found(kind(route.path), sdk(route.path))
            is Route.AppIcon -> found("image/png", appIcon(route.packageName))
            is Route.Cover -> found("image/png", Covers.open(route.number)?.inputStream())
            is Route.Picture -> found("image/webp", app.themes.picture(theme, route.knob))
            Route.Missing -> found("", null)
            Route.Forbidden -> nothing(403, "Forbidden")
            Route.Elsewhere -> null
        }

    private fun found(kind: String, content: InputStream?) =
        if (content == null) nothing(404, "Not Found") else WebResourceResponse(kind, "utf-8", 200, "OK", headers, content)

    private fun nothing(status: Int, reason: String) = WebResourceResponse("text/plain", "utf-8", status, reason, headers, ByteArrayInputStream(ByteArray(0)))

    private fun sdk(path: String): InputStream? = try {
        app.assets.open("sdk/$path")
    } catch (_: FileNotFoundException) {
        null
    }

    /** The app's own icon, as the phone draws it. */
    private fun appIcon(packageName: String): InputStream? = try {
        icons.getOrPut(packageName) { app.packageManager.getApplicationIcon(packageName).toBitmap(ICON, ICON).png() }.inputStream()
    } catch (_: PackageManager.NameNotFoundException) {
        null
    }

    private companion object {
        const val ICON = 192
        val icons = ConcurrentHashMap<String, ByteArray>()
    }
}

internal fun Bitmap.png(): ByteArray = ByteArrayOutputStream().also { compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()
