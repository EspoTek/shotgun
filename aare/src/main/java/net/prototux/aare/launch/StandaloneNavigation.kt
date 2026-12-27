package net.prototux.aare.launch

/**
 * Whether the launcher helper may open [uri] on its display. It starts activities with the shell's rights, so it opens only what it is
 * asked for: the way to a place, for a map app.
 */
fun launcherMayView(uri: String): Boolean = listOf("https://www.google.com/maps/dir/?", "https://waze.com/ul?").any(uri::startsWith)
