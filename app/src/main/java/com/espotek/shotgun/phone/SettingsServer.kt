package com.espotek.shotgun.phone

import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import androidx.core.graphics.drawable.toBitmap
import com.espotek.shotgun.App
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.FileNotFoundException
import java.io.InputStream

/**
 * Answers everything the settings' WebView asks for. Nothing in it reaches the internet.
 *
 * | | |
 * |---|---|
 * | `https://settings.shotgun.invalid/…` | assets/settings, `/_sdk/…` and `/_app/<package>.png` |
 * | `https://<id>.preview.shotgun.invalid/t/<id>/…` | a theme's files, for its tile, with `/_sdk/`, `/_app/`, `/_art/` and `/_knob/<knob>` beside them |
 *
 * A tile runs the theme's own page against assets/sdk/mock.js. Its address isn't the settings' own, so it gets no bridge and can't
 * reach into the page round it, nor the one the theme has when it is in use, so it can't touch what that keeps. Any thread.
 */
class SettingsServer(private val app: App) {
    fun answer(request: WebResourceRequest): WebResourceResponse {
        val url = request.url
        val (host, path) = url.host.orEmpty() to url.path.orEmpty()
        if (url.scheme != "https" || request.method != "GET" || ".." in path) return refuse
        return when {
            host == HOST -> shared(path) ?: asset("settings/" + path.removePrefix("/").ifEmpty { "index.html" }, PAGE_POLICY)
            host.endsWith(PREVIEWS) -> preview(host.removeSuffix(PREVIEWS), path)
            else -> refuse
        }
    }

    private fun shared(path: String) = when {
        path.startsWith("/_sdk/") -> asset(path.replaceFirst("/_sdk/", "sdk/"), PREVIEW_POLICY)
        path.startsWith("/_app/") -> appIcon(path.removePrefix("/_app/").removeSuffix(".png"))
        else -> null
    }

    private fun preview(id: String, path: String): WebResourceResponse {
        val theme = app.themes.installed.value.firstOrNull { it.id == id } ?: return missing
        val file = path.removePrefix("/t/$id/")
        return shared(path) ?: when {
            path.startsWith("/_art/") -> asset(path.replaceFirst("/_art/", "settings/art/"), PREVIEW_POLICY)
            path.startsWith("/_knob/") -> app.themes.picture(theme, path.removePrefix("/_knob/"))?.let { response("image/*", it) } ?: missing
            file == path -> missing
            else -> app.themes.open(theme, file)?.let { response(kindOf(file), it, PREVIEW_POLICY) } ?: missing
        }
    }

    private fun asset(path: String, policy: String) = try {
        response(kindOf(path), app.assets.open(path), policy)
    } catch (_: FileNotFoundException) {
        missing
    }

    /** Its real icon. For an app that isn't on the phone, nothing to see: a tile's made-up car has apps the phone may not. */
    private fun appIcon(packageName: String): WebResourceResponse {
        val icon = try {
            app.packageManager.getApplicationIcon(packageName).toBitmap(ICON, ICON)
        } catch (_: PackageManager.NameNotFoundException) {
            Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888)
        }
        val png = ByteArrayOutputStream().also { icon.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()
        return response("image/png", ByteArrayInputStream(png))
    }

    private fun response(kind: String, body: InputStream, policy: String? = null) = WebResourceResponse(
        kind, if (kind.startsWith("text/") || kind == "application/json") "utf-8" else null, 200, "OK",
        buildMap {
            put("Cache-Control", "no-store")
            if (policy != null) put("Content-Security-Policy", policy)
        },
        body,
    )

    private fun kindOf(path: String) = when (path.substringAfterLast('.').lowercase()) {
        "html" -> "text/html"
        "css" -> "text/css"
        "js", "mjs" -> "text/javascript"
        "json" -> "application/json"
        "svg" -> "image/svg+xml"
        "png" -> "image/png"
        "jpg", "jpeg" -> "image/jpeg"
        "webp" -> "image/webp"
        "gif" -> "image/gif"
        "avif" -> "image/avif"
        "woff2" -> "font/woff2"
        "woff" -> "font/woff"
        "ttf" -> "font/ttf"
        "otf" -> "font/otf"
        "mp3" -> "audio/mpeg"
        "ogg" -> "audio/ogg"
        "wav" -> "audio/wav"
        "wasm" -> "application/wasm"
        else -> "application/octet-stream"
    }

    private val refuse get() = WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", emptyMap(), ByteArrayInputStream(ByteArray(0)))
    private val missing get() = WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))

    companion object {
        const val HOST = "settings.shotgun.invalid"
        const val ORIGIN = "https://$HOST"
        private const val PREVIEWS = ".preview.shotgun.invalid"

        /** A launcher icon's side, in pixels. */
        private const val ICON = 192

        private const val PAGE_POLICY = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; " +
            "img-src 'self' https://*$PREVIEWS; frame-src https://*$PREVIEWS; base-uri 'none'; form-action 'none'"

        /** A tile needs nothing from outside, even of a theme that is allowed to when it is in use. */
        private const val PREVIEW_POLICY = "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; frame-ancestors $ORIGIN; form-action 'none'"
    }
}
