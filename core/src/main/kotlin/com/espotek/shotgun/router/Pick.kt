package com.espotek.shotgun.router

/** Somebody in the phone's contacts. */
data class Contact(val name: String, val numbers: List<Number>) {
    /** [line] is null for one that is none of those. [isFirst]: the owner has made it the one to use. */
    data class Number(val number: String, val line: Line?, val isFirst: Boolean)

    /** The one to call: of the [line] that was asked for, if any was, or else null. */
    fun number(line: Line?): Number? =
        if (line != null) numbers.firstOrNull { it.line == line }
        else numbers.firstOrNull { it.isFirst } ?: numbers.firstOrNull { it.line == Line.MOBILE } ?: numbers.first()
}

/** Everyone that [said] can mean: whoever has exactly that name comes before those it is the first name of, and they before a name one letter out. */
fun contactsCalled(said: String, contacts: List<Contact>): List<Contact> =
    listOf(::isNamed, ::isFirstNameOf, ::soundsNamed).firstNotNullOfOrNull { fits -> contacts.filter { fits(it.name, said) }.ifEmpty { null } }.orEmpty()

/** The digits of a number that was said, or null when it was something else. Speech recognition writes them as digits. */
fun numberOrNull(said: String): String? = said.replace(Regex("[\\s().-]"), "").takeIf { Regex("\\+?\\d{3,15}").matches(it) }

private val counted = listOf("first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth")
private val counts = listOf("one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten")

/**
 * Which of [names] was meant by [said], from 0; null when that isn't clear. Titles are long and nobody says all of one, so some words that only it
 * has will do. "Number two" and "the second one" count too.
 */
fun picked(said: String, names: List<String>): Int? {
    val heard = plain(said)
    if (heard.isEmpty()) return null
    names.indexOfFirst { plain(it) == heard }.let { if (it >= 0) return it }
    Regex("(?:number |the )?(\\w+)(?: one)?").matchEntire(heard)?.let { match ->
        val word = match.groupValues[1]
        val at = word.toIntOrNull()?.minus(1) ?: counts.indexOf(word).takeIf { it >= 0 } ?: counted.indexOf(word).takeIf { it >= 0 }
        if (at != null && at in names.indices) return at
    }
    val words = heard.split(' ').toSet() - setOf("the", "a", "an", "play", "please", "one", "song", "by", "that", "my")
    if (words.isEmpty()) return null
    val shared = names.map { name -> plain(name).split(' ').toSet().let { own -> words.count { it in own } } }
    val best = shared.max()
    // More than half of what was said has to be in it, and in no other as much.
    return if (best * 2 > words.size && shared.count { it == best } == 1) shared.indexOf(best) else null
}

/** A video's title without what is only said about it, short enough to be read at a glance: "Sultans Of Swing (Official Music Video)" is "Sultans Of Swing". */
fun shortened(title: String): String {
    val bare = title.replace(Regex("\\s*[(\\[][^)\\]]*[)\\]]"), "").substringBefore(" | ").trim()
    val name = bare.ifEmpty { title.trim() }
    return if (name.length <= GLANCE) name else name.take(GLANCE).substringBeforeLast(' ').trimEnd(' ', '-', ',', ':', '•') + "…"
}

private const val GLANCE = 44
