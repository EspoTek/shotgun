package com.espotek.shotgun.router

import java.text.Normalizer

/** What a theme answers to: its name, its id and the others in its `say` list. */
data class ThemeName(val id: String, val name: String, val say: List<String> = emptyList()) {
    internal val all get() = listOf(name, id) + say
}

/**
 * The themes [said] can mean: one when that's clear, several when it fits them equally well, none when it is
 * none of them. A whole name comes before some words of one ("party" for "Sprinkle Party"), and that before a
 * name that was nearly heard ("sprinkled party"). With [exactly] nearly isn't enough, for words that may well
 * have meant something else.
 */
fun themesCalled(said: String, themes: List<ThemeName>, exactly: Boolean = false): List<ThemeName> {
    for (heard in listOf(words(said), words(said) - noise).distinct()) {
        if (heard.isEmpty()) continue
        themes.filter { theme -> theme.all.any { words(it).joinToString("") == heard.joinToString("") } }.ifEmpty { null }?.let { return it }
    }
    val heard = words(said) - noise
    if (heard.isEmpty()) return emptyList()
    themes.filter { theme -> theme.all.any { words(it).containsAll(heard) } }.ifEmpty { null }?.let { return it }
    if (exactly) return emptyList()
    val near = themes.mapNotNull { theme -> theme.all.mapNotNull { distance(heard, words(it)) }.minOrNull()?.let { theme to it } }
    return near.filter { (_, distance) -> distance == near.minOf { it.second } }.map { it.first }
}

/**
 * The theme that [said] would be if it had been heard a little better, taken as one run of letters: speech recognition
 * wrote "set theme quest" as "set the inquest" and "set themequest", and "set theme topo" as "set theme tofu". None
 * when it is no nearer to one theme than to another. For when nothing else was made of it.
 */
fun themeSoundingLike(said: String, themes: List<ThemeName>): ThemeName? {
    fun run(text: String) = text.lowercase().filter { it.isLetterOrDigit() }
    val heard = run(said)
    val near = themes.mapNotNull { theme ->
        theme.all.flatMap { name -> SETTING.map { run(it + name) } }
            .mapNotNull { whole -> letters(heard, whole).takeIf { it <= whole.length / 6 } }
            .minOrNull()?.let { theme to it }
    }
    val best = near.minOfOrNull { it.second } ?: return null
    return near.filter { it.second == best }.singleOrNull()?.first
}

/** How it is mostly said. */
private val SETTING = listOf("set theme ", "set the theme to ", "change theme to ", "change the theme to ")

/** Said around a name without being part of it, unless a name has them itself. */
private val noise = setOf(
    "the", "a", "an", "my", "your", "that", "this", "please", "now", "one", "called", "named", "with", "mode",
    "theme", "themes", "skin", "skins", "look",
).mapTo(HashSet(), ::alike)

/**
 * The words of [text] as they are compared: without accents and signs, and with those that sound the same
 * written the same, which is how "tea three tui" is "T3 TUI". The names go through this too.
 */
private fun words(text: String): List<String> =
    Normalizer.normalize(text.lowercase(), Normalizer.Form.NFD).replace(Regex("\\p{M}|['’]"), "")
        .split(Regex("[^\\p{L}\\p{N}]+")).filter { it.isNotEmpty() }.map(::alike)

private fun alike(word: String) = when (word) {
    "tea", "tee" -> "t"
    "zero" -> "0"
    "one", "won" -> "1"
    "two", "too", "to" -> "2"
    "three", "free", "tree" -> "3"
    "four", "for" -> "4"
    "five" -> "5"
    "six" -> "6"
    "seven" -> "7"
    "eight", "ate" -> "8"
    "nine" -> "9"
    "ten" -> "10"
    else -> word
}

/**
 * How many letters [heard] is from [name], as one word or word by word, whichever is nearer; null when that is
 * too far to be it. "Sprinkled" is near "Sprinkle Party" only word by word.
 */
private fun distance(heard: List<String>, name: List<String>): Int? {
    val whole = near(heard.joinToString(""), name.joinToString(""))
    val byWord = heard.map { word -> name.mapNotNull { if (it == word) 0 else near(word, it) }.minOrNull() }
    return listOfNotNull(whole, if (null in byWord) null else byWord.filterNotNull().sum()).minOrNull()
}

/** One letter in four may be wrong. Short names have to be right: "light" is not "night". */
private fun near(a: String, b: String): Int? {
    val longest = maxOf(a.length, b.length)
    return if (longest < 6) null else letters(a, b).takeIf { it <= longest / 4 }
}

/** Levenshtein's distance: the fewest letters to put in, take out or change. */
private fun letters(a: String, b: String): Int {
    var above = IntArray(b.length + 1) { it }
    for (i in 1..a.length) {
        val row = IntArray(b.length + 1)
        row[0] = i
        for (j in 1..b.length) row[j] = minOf(row[j - 1] + 1, above[j] + 1, above[j - 1] + if (a[i - 1] == b[j - 1]) 0 else 1)
        above = row
    }
    return above[b.length]
}
