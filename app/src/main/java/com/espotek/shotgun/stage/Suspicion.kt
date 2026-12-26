package com.espotek.shotgun.stage

import com.espotek.shotgun.themes.Theme

/**
 * Whether a theme is what kills its own page. All pages share one renderer, so once can be another's doing: the one before
 * it, or a tile in the settings. Twice in a row is its own.
 */
internal class Suspicion {
    private var suspect: Theme? = null

    /** The page of [theme], the one in use, has died; [isBad] when it had only just begun, or hung. True when it is to blame. */
    fun falls(theme: Theme, isBad: Boolean): Boolean {
        val isToBlame = isBad && theme == suspect
        suspect = if (isBad && !isToBlame) theme else null
        return isToBlame
    }
}
