package net.prototux.aare.auto

import android.app.UiAutomation
import android.os.Bundle
import android.os.SystemClock
import android.view.accessibility.AccessibilityNodeInfo as Node

const val WAZE_PACKAGE = "com.waze"

internal fun Node.find(matches: (Node) -> Boolean): Node? =
    if (matches(this)) this else (0 until childCount).firstNotNullOfOrNull { getChild(it)?.find(matches) }

/** Waze 5.30 on the display used to start Android Auto. Only its own windows, never the phone screen. */
internal class Waze(private val eyes: UiAutomation, private val display: Int) {
    private fun <T> await(what: String, read: (Node) -> T?): T {
        val until = SystemClock.elapsedRealtime() + 8_000
        do {
            // Compose updates its virtual children in place as suggestions arrive.
            // A cached tree can still show the empty field and the old recent places.
            eyes.clearCache()
            val root = eyes.windowsOnAllDisplays.get(display).orEmpty()
                .firstNotNullOfOrNull { it.root?.takeIf { node -> node.packageName == WAZE_PACKAGE } }
            if (root != null) read(root)?.let { return it }
            SystemClock.sleep(160)
        } while (SystemClock.elapsedRealtime() < until)
        error("Waze didn't show $what.")
    }

    private fun Node.label(name: String) = find { it.contentDescription?.toString() == name }
    private fun Node.field() = label("SEARCH_SCREEN_SEARCH_FIELD")?.find { it.isEditable }
    private fun Node.press() {
        val button = generateSequence(this) { it.parent }.firstOrNull { it.isClickable && it.isEnabled }
        check(button?.performAction(Node.ACTION_CLICK) == true) { "Waze couldn't press that button." }
    }

    /** Only complete rows. Headings and recent places also appear in this list before the search. */
    private fun Node.places(): Map<String, Node> {
        val list = label("SEARCH_AUTOCOMPLETE_LIST") ?: return emptyMap()
        if (list.find { it.className == "android.widget.HorizontalScrollView" } != null) return emptyMap()
        return buildMap {
            for (index in 0 until list.childCount) {
                val row = list.getChild(index) ?: continue
                if (!row.isClickable) continue
                val name = row.label("DESTINATION_CELL_TITLE")?.text ?: continue
                val address = row.label("DESTINATION_CELL_DESCRIPTION")?.text ?: continue
                put("$name, $address", row)
            }
        }
    }

    fun search(query: String): Array<String> {
        val field = await("its search field") { it.field() }
        field.press()
        val args = Bundle().apply { putCharSequence(Node.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, query) }
        check(field.performAction(Node.ACTION_SET_TEXT, args)) { "Waze didn't accept the search." }
        val suggestions = Suggestions(query)
        return await("results for $query") { root ->
            suggestions.ready(root.field()?.text?.toString(), root.places().keys.toList(), SystemClock.elapsedRealtime())?.toTypedArray()
        }
    }

    fun stop() {
        await("the end route button") { root -> root.find { it.viewIdResourceName == "com.waze:id/imgEndNavButton" } }.press()
    }

    fun go(destination: String) {
        // Search can reorder the results while the driver is speaking. Look up the full row again.
        await("the chosen destination") { it.places()[destination] }.press()
        await("Go now") { root ->
            if (root.label("TRIP_OVERVIEW_ENDPOINTS_HEADER_DESTINATION_INPUT") == null) return@await null
            root.find { it.viewIdResourceName == "com.waze:id/wazeButtonText" && it.text?.toString() == "Go now" }
        }.press()
    }
}

/** Waze replaces local suggestions with online ones. Wait for the requested search to settle. */
internal class Suggestions(private val query: String) {
    private var previous = emptyList<String>()
    private var changedAt = 0L

    fun ready(field: String?, rows: List<String>, now: Long): List<String>? {
        val current = if (field == query) rows else emptyList()
        if (current != previous) {
            previous = current
            changedAt = now
        }
        return current.takeIf { it.isNotEmpty() && now - changedAt >= 650 }
    }
}
