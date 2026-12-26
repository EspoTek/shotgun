package com.espotek.shotgun.router

/** A passage of the Bible: a chapter, or the verses [verses] of it. */
data class BibleReference(val book: String, val chapter: Int, val verses: IntRange? = null) {

    /** As the Bible app's search takes it, and as it is said: "John 3:16", "1 Corinthians 13". */
    override fun toString() = "$book $chapter" + when {
        verses == null -> ""
        verses.first == verses.last -> ":${verses.first}"
        else -> ":${verses.first}-${verses.last}"
    }

    /** The chapter's USFM code: "JHN.3". */
    val chapterCode get() = "${books.getValue(book)}.$chapter"

    companion object {
        /** Each book with its USFM code, which is what the Bible app calls it. */
        private val books = mapOf(
            "Genesis" to "GEN", "Exodus" to "EXO", "Leviticus" to "LEV", "Numbers" to "NUM", "Deuteronomy" to "DEU", "Joshua" to "JOS",
            "Judges" to "JDG", "Ruth" to "RUT", "1 Samuel" to "1SA", "2 Samuel" to "2SA", "1 Kings" to "1KI", "2 Kings" to "2KI",
            "1 Chronicles" to "1CH", "2 Chronicles" to "2CH", "Ezra" to "EZR", "Nehemiah" to "NEH", "Esther" to "EST", "Job" to "JOB",
            "Psalms" to "PSA", "Proverbs" to "PRO", "Ecclesiastes" to "ECC", "Song of Solomon" to "SNG", "Isaiah" to "ISA",
            "Jeremiah" to "JER", "Lamentations" to "LAM", "Ezekiel" to "EZK", "Daniel" to "DAN", "Hosea" to "HOS", "Joel" to "JOL",
            "Amos" to "AMO", "Obadiah" to "OBA", "Jonah" to "JON", "Micah" to "MIC", "Nahum" to "NAM", "Habakkuk" to "HAB",
            "Zephaniah" to "ZEP", "Haggai" to "HAG", "Zechariah" to "ZEC", "Malachi" to "MAL", "Matthew" to "MAT", "Mark" to "MRK",
            "Luke" to "LUK", "John" to "JHN", "Acts" to "ACT", "Romans" to "ROM", "1 Corinthians" to "1CO", "2 Corinthians" to "2CO",
            "Galatians" to "GAL", "Ephesians" to "EPH", "Philippians" to "PHP", "Colossians" to "COL", "1 Thessalonians" to "1TH",
            "2 Thessalonians" to "2TH", "1 Timothy" to "1TI", "2 Timothy" to "2TI", "Titus" to "TIT", "Philemon" to "PHM",
            "Hebrews" to "HEB", "James" to "JAS", "1 Peter" to "1PE", "2 Peter" to "2PE", "1 John" to "1JN", "2 John" to "2JN",
            "3 John" to "3JN", "Jude" to "JUD", "Revelation" to "REV",
        )

        /** Other names people say, and "song", which is how speech recognition tends to write "Psalm". */
        private val aliases = mapOf(
            "psalm" to "Psalms", "song" to "Psalms", "proverb" to "Proverbs", "song of songs" to "Song of Solomon",
            "revelations" to "Revelation", "acts of the apostles" to "Acts",
        )

        private val byName = books.keys.associateBy { it.lowercase() } + aliases

        private val ordinals = mapOf(
            "first" to "1", "1st" to "1", "one" to "1", "second" to "2", "2nd" to "2", "two" to "2", "third" to "3", "3rd" to "3", "three" to "3",
        )

        /** "3:16", "3 16", "chapter 3 verse 16", "3 verses 16 to 18", "3:16-18", "23". */
        private val numbers = Regex("""(?:chapter )?(\d{1,3})(?:(?:\s*:\s*| (?:and )?verses? | )(\d{1,3})(?:(?:\s*-\s*| to | through | and )(\d{1,3}))?)?""")

        /**
         * The passage [text] names, or null when it isn't one. The whole of it has to be a book and a
         * chapter, so a song called "Numbers" or "Mark my words" stays a song.
         */
        fun parseOrNull(text: String): BibleReference? {
            val said = text.lowercase().replace(Regex("[,.?!]"), " ").replace(Regex("\\s+"), " ").trim().removePrefix("the book of ")
            val start = Regex("""(?<=[a-z] )(?:chapter )?\d""").find(said)?.range?.first ?: return null
            val name = said.substring(0, start).trim().split(' ')
            val book = byName[(listOf(ordinals[name[0]] ?: name[0]) + name.drop(1)).joinToString(" ")] ?: return null
            // Blur's, and asked for more often than Psalm 2.
            if (said == "song 2") return null
            val (chapter, first, last) = numbers.matchEntire(said.substring(start))?.destructured ?: return null
            return build(book, chapter.toInt(), first.toIntOrNull(), last.toIntOrNull())
        }

        private fun build(book: String, chapter: Int, first: Int?, last: Int?): BibleReference? {
            // Heard without a pause, "3 16" comes out as "316"; no book has that many chapters.
            if (chapter > MOST_CHAPTERS && first == null) {
                val digits = chapter.toString()
                return build(book, digits.take(1).toInt(), digits.drop(1).toInt(), null)
            }
            if (chapter !in 1..MOST_CHAPTERS || first == 0 || (last != null && last < first!!)) return null
            return BibleReference(book, chapter, first?.let { it..(last ?: it) })
        }

        /** Psalms. */
        private const val MOST_CHAPTERS = 150
    }
}
