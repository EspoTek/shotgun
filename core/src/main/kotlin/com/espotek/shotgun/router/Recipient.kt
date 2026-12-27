package com.espotek.shotgun.router

/** A chat the owner has on one of the services. [lastActive] is when it last had a message, in unix milliseconds. */
data class Chat(val id: String, val name: String, val service: Service, val lastActive: Long)

/** Who a message is for and what it says. [chat] is null when no chat has that name; [called] is then what was said. */
data class Addressed(val chat: Chat?, val called: String, val service: Service?, val text: String)

private val onService = Regex(" (?:on|via|using|through|over|in|with) (${Service.SPOKEN})(?= |$)", RegexOption.IGNORE_CASE)
private val saying = Regex("^(?:saying|that says|to say|and say|and tell (?:her|him|them)|telling (?:her|him|them)|that)(?= |$)[ ,:]*", RegexOption.IGNORE_CASE)
private val leadingTo = Regex("^to ", RegexOption.IGNORE_CASE)

/** This message, to whom the driver says when asked: "Mum", "to Mum on WhatsApp", "text Mum". */
fun Command.Message.sentTo(answer: String): Command.Message {
    val said = (Command.parse(answer, themes = emptyList()) as? Command.Message)?.takeIf { it.to.isNotEmpty() }
    return Command.Message(service ?: said?.service, said?.to ?: answer.replace(leadingTo, ""))
}

/** A name is at most this many words. */
private const val NAME_WORDS = 6

/**
 * Splits "Mum on WhatsApp saying I'm running late" into its chat and its words.
 *
 * Nothing in a transcript marks where the name stops, so the name is the longest start of it that is
 * the name, or the first names, of a chat. The whole name comes before a longer one that starts with
 * it: "Mum" is not "Mum and Dad". With several to choose from it is the one used last. The driver
 * hears the full name and the service before anything is sent.
 */
fun Command.Message.address(chats: List<Chat>): Addressed {
    // The service is named right after the person, or at the very end.
    val named = onService.findAll(" $to").firstOrNull { it.range.last == to.length || to.take(it.range.first).count { c -> c == ' ' } < NAME_WORDS }
    val service = service ?: named?.let { Service.named(it.groupValues[1]) }
    val rest = if (this.service == null && named != null) " $to".removeRange(named.range).trim() else to
    val words = rest.split(' ').filter { it.isNotEmpty() }
    val reachable = chats.filter { service == null || it.service == service }

    for (fits in listOf(listOf(::isNamed, ::isFirstNameOf), listOf(::soundsNamed))) {
        for (count in minOf(NAME_WORDS, words.size) downTo 1) {
            val name = words.take(count).joinToString(" ")
            val chat = fits.firstNotNullOfOrNull { fit -> reachable.filter { fit(it.name, name) }.maxByOrNull { it.lastActive } } ?: continue
            return Addressed(chat, name, service, words.drop(count).joinToString(" ").trim(' ', ',', ':').replace(saying, ""))
        }
    }
    val called = rest.split(Regex(" (?:saying|that|to say|telling|and say)\\b")).first().split(' ').take(3).joinToString(" ")
    return Addressed(null, called, service, "")
}

internal fun plain(name: String) = name.lowercase().replace(Regex("['’]s\\b|['’]"), "").replace(Regex("[^\\p{L}\\p{N}]+"), " ").trim()

internal fun isNamed(name: String, said: String): Boolean = plain(said).let { it.isNotEmpty() && it == plain(name) }

/** [said] is the first word or words of [name]. */
internal fun isFirstNameOf(name: String, said: String): Boolean = plain(said).let { it.isNotEmpty() && plain(name).startsWith("$it ") }

/** The same, one letter out: "Dianne" for "Diane". Short names have to be exact. */
internal fun soundsNamed(name: String, said: String): Boolean {
    val heard = plain(said)
    if (heard.length < 4) return false
    return oneLetterOut(plain(name).split(' ').take(heard.count { it == ' ' } + 1).joinToString(" "), heard)
}

private fun oneLetterOut(a: String, b: String): Boolean {
    val (short, long) = if (a.length <= b.length) a to b else b to a
    if (long.length - short.length > 1) return false
    val same = short.commonPrefixWith(long).length
    return short.drop(if (short.length == long.length) same + 1 else same) == long.drop(same + 1)
}
