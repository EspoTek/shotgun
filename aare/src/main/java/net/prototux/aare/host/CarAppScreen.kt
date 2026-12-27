package net.prototux.aare.host

import android.graphics.Bitmap
import android.graphics.Rect
import android.view.SurfaceHolder
import android.view.SurfaceView
import androidx.car.app.model.Alert
import androidx.car.app.model.AlertCallback
import androidx.car.app.model.CarIcon
import androidx.car.app.model.PlaceListMapTemplate
import androidx.car.app.model.Template
import androidx.car.app.navigation.model.MapTemplate
import androidx.car.app.navigation.model.MapWithContentTemplate
import androidx.car.app.navigation.model.NavigationTemplate
import androidx.car.app.navigation.model.PlaceListNavigationTemplate
import androidx.car.app.navigation.model.RoutePreviewNavigationTemplate
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.delay
import net.prototux.aare.R
import net.prototux.aare.host.templates.ActionLook
import net.prototux.aare.host.templates.ActionView
import net.prototux.aare.host.templates.CarIconView
import net.prototux.aare.host.templates.LocalTemplateHost
import net.prototux.aare.host.templates.RenderTemplate
import net.prototux.aare.host.templates.TemplateHost
import net.prototux.aare.ui.car.carClickable

/** One hosted car app: its current template, its alerts, and what there is while it starts or when it can't. Cut down from AARE's of the same name. */
@Composable
internal fun CarAppScreen(conn: CarAppConnection, env: HostEnvironment, icons: IconLoader, notice: (String) -> Unit) {
    val host = remember(conn) { ConnectionTemplateHost(conn, env, icons, notice) }
    Box(Modifier.fillMaxSize()) {
        val template = conn.template
        // The map surface outlives template changes: recreating it with each new template (as a
        // navigation app sends them every second or so) blanks the map until the app redraws.
        if (usesMap(template)) {
            if (conn.wantsSurface) host.MapSurface(Modifier.fillMaxSize())
            else Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.surfaceContainer))
        }
        when {
            conn.status == CarAppConnection.Status.FAILED -> AppMessage(conn, conn.error ?: stringResource(R.string.common_something_went_wrong), retry = { conn.connect() })
            template == null -> AppMessage(conn, null, retry = null)
            // A new screen (new template id) starts fresh; refreshes keep scroll position and input.
            else -> key(conn.templateId) { RenderTemplate(template, host, Modifier.fillMaxSize()) }
        }
        conn.alert?.let { CompositionLocalProvider(LocalTemplateHost provides host) { AlertCard(it, conn, host, Modifier.align(Alignment.TopCenter)) } }
    }
}

/** Templates drawn over the app's own map surface (see MapScaffold). */
@Suppress("DEPRECATION") // Deprecated, and still used.
private fun usesMap(t: Template?): Boolean = t is NavigationTemplate || t is MapWithContentTemplate || t is PlaceListMapTemplate ||
    t is PlaceListNavigationTemplate || t is RoutePreviewNavigationTemplate || t is MapTemplate

@Composable
private fun AppMessage(conn: CarAppConnection, message: String?, retry: (() -> Unit)?) {
    Column(
        Modifier.fillMaxSize().background(MaterialTheme.colorScheme.surface).padding(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        conn.info.icon?.let { Image(it.asImageBitmap(), null, Modifier.size(72.dp).clip(CircleShape)) }
        Spacer(Modifier.height(20.dp))
        if (message == null) return@Column CircularProgressIndicator()
        Text(message, style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurface, textAlign = TextAlign.Center)
        if (retry == null) return@Column
        Spacer(Modifier.height(20.dp))
        Text(
            stringResource(R.string.common_try_again), style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onPrimary,
            modifier = Modifier.clip(MaterialTheme.shapes.extraLarge).background(MaterialTheme.colorScheme.primary)
                .carClickable(MaterialTheme.shapes.extraLarge, onClick = retry).padding(horizontal = 32.dp, vertical = 18.dp),
        )
    }
}

/** Car app alerts (e.g. "Accept new route?"): a card with up to two actions and an optional timeout. */
@Composable
private fun AlertCard(alert: Alert, conn: CarAppConnection, host: TemplateHost, modifier: Modifier) {
    LaunchedEffect(alert) {
        if (alert.durationMillis > 0) {
            delay(alert.durationMillis)
            alert.callbackDelegate?.sendCancel(AlertCallback.REASON_TIMEOUT, host.done)
            conn.dismissAlert()
        }
    }
    Column(modifier.padding(8.dp).fillMaxWidth().clip(MaterialTheme.shapes.large).background(MaterialTheme.colorScheme.surfaceContainerHighest).padding(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            alert.icon?.let { CarIconView(it, 40.dp); Spacer(Modifier.width(12.dp)) }
            Column(Modifier.weight(1f)) {
                Text(alert.title.toString(), style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurface)
                alert.subtitle?.let { Text(it.toString(), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            }
        }
        if (alert.actions.isNotEmpty()) {
            Spacer(Modifier.height(12.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                alert.actions.forEach { ActionView(it, ActionLook.Alert, afterClick = conn::dismissAlert) }
            }
        }
    }
}

/** Bridges the renderer to one app connection. */
private class ConnectionTemplateHost(val conn: CarAppConnection, val env: HostEnvironment, val icons: IconLoader, val notice: (String) -> Unit) : TemplateHost {
    override val driving: Boolean get() = env.driving
    override val night: Boolean get() = env.night
    override val appLabel: String get() = conn.info.label
    override val forceIconTint: Boolean = AppQuirks.FORCE_ICON_TINT.matches(conn.info.packageName, conn.info.versionCode)
    override fun contentLimit(type: Int): Int = env.contentLimit(type)
    override val done = CarAppConnection.templateDone
    override fun back() = conn.back()
    override fun loadIcon(icon: CarIcon, sizePx: Int): ImageBitmap? =
        if (icon.type == CarIcon.TYPE_APP_ICON) appIcon(sizePx) else icons.load(icon, sizePx, conn.info.packageName)

    /** CarIcon.APP_ICON (Action.APP_ICON headers): the launcher icon we already have, scaled. */
    private fun appIcon(sizePx: Int): ImageBitmap? {
        val b = conn.info.icon ?: return null
        val scale = sizePx.toFloat() / maxOf(b.width, b.height)
        return Bitmap.createScaledBitmap(b, maxOf(1, (b.width * scale).toInt()), maxOf(1, (b.height * scale).toInt()), true).asImageBitmap()
    }
    override fun showParkedOnlyMessage() = notice("Park to use this.")
    override val appColors get() = conn.themeColors
    override val timedActionParams = TemplateQuirks.timedActionParams(conn.info.packageName)

    @Composable
    override fun MapSurface(modifier: Modifier) {
        val owner = remember { Any() }
        AndroidView(
            modifier = modifier.clipToBounds(),
            factory = { ctx ->
                SurfaceView(ctx).apply {
                    // Kept while the theme's page is over it, or the app would start its map again.
                    setSurfaceLifecycle(SurfaceView.SURFACE_LIFECYCLE_FOLLOWS_ATTACHMENT)
                    holder.addCallback(object : SurfaceHolder.Callback {
                        override fun surfaceCreated(holder: SurfaceHolder) = Unit
                        override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) =
                            conn.surfaceAvailable(owner, holder.surface, width, height, env.densityDpi)
                        override fun surfaceDestroyed(holder: SurfaceHolder) = conn.surfaceDestroyed(owner)
                    })
                }
            },
        )
        DisposableEffect(owner) { onDispose { conn.surfaceDestroyed(owner) } }
    }

    override fun setVisibleArea(left: Int, top: Int, right: Int, bottom: Int) = conn.setVisibleArea(Rect(left, top, right, bottom))
    override fun setStableArea(left: Int, top: Int, right: Int, bottom: Int) = conn.setStableArea(Rect(left, top, right, bottom))
    override fun mapScroll(dx: Float, dy: Float) { conn.scroll(dx, dy) }
    override fun mapFling(vx: Float, vy: Float) { conn.fling(vx, vy) }
    override fun mapScale(focusX: Float, focusY: Float, factor: Float) { conn.scale(focusX, focusY, factor) }
    override fun mapClick(x: Float, y: Float) { conn.click(x, y) }
}
