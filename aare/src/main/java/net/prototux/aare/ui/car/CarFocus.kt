package net.prototux.aare.ui.car

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Shape

/** AARE has a car's knob move a highlight from one of these to the next. The owner's car has a touchscreen, and here they are only touched. */
@OptIn(ExperimentalFoundationApi::class)
fun Modifier.carClickable(
    @Suppress("UNUSED_PARAMETER") shape: Shape,
    enabled: Boolean = true,
    onLongClick: (() -> Unit)? = null,
    onLongClickLabel: String? = null,
    onClick: (() -> Unit)?,
): Modifier = when {
    onClick == null -> this
    onLongClick != null -> combinedClickable(enabled = enabled, onLongClickLabel = onLongClickLabel, onLongClick = onLongClick, onClick = onClick)
    else -> clickable(enabled = enabled, onClick = onClick)
}
