package net.prototux.aare.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** What is laid over a car app's map: AARE's file of this name has many looks, and this one. */
data class CarDimens(
    val touchTarget: Dp = 56.dp,
    val gutter: Dp = 6.dp,
    val cardRadius: Dp = 16.dp,
    val iconSize: Dp = 30.dp,
)

data class CarColors(
    /** CarColor's standard colours, which apps use for status text, icons and buttons. */
    val red: Color = Color(0xFFFF6B5E),
    val green: Color = Color(0xFF5CCB7A),
    val blue: Color = Color(0xFF6AA9FF),
    val yellow: Color = Color(0xFFFFC94D),
    /** Text on a light background an app supplied (white text goes on dark ones). */
    val inkOnLight: Color = Color(0xFF14181C),
)

val LocalCarDimens = staticCompositionLocalOf { CarDimens() }
val LocalCarColors = staticCompositionLocalOf { CarColors() }

@Composable
fun CarTheme(night: Boolean, content: @Composable () -> Unit) = MaterialTheme(colorScheme = if (night) darkColorScheme() else lightColorScheme()) {
    CompositionLocalProvider(LocalCarColors provides if (night) CarColors() else CarColors(Color(0xFFC62828), Color(0xFF1B7F3B), Color(0xFF1558C0), Color(0xFF9A6A00)), content = content)
}
