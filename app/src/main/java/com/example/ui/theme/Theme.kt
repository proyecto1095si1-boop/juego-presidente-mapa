package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val TacticalDarkColorScheme = darkColorScheme(
  primary = ImperialCyan,
  onPrimary = OceanAbyss,
  primaryContainer = ImperialBlue,
  onPrimaryContainer = Color.White,
  secondary = ImperialGold,
  onSecondary = OceanAbyss,
  secondaryContainer = Color(0xFF452A06),
  onSecondaryContainer = ImperialGoldLight,
  tertiary = EmeraldAlly,
  onTertiary = OceanAbyss,
  error = CrimsonRival,
  onError = Color.White,
  background = OceanAbyss,
  onBackground = TextPrimary,
  surface = TacticalSlate,
  onSurface = TextPrimary,
  surfaceVariant = CommandSurface,
  onSurfaceVariant = TextSecondary,
  outline = BorderGlass,
)

@Composable
fun AtlasImperioTheme(content: @Composable () -> Unit) {
  MaterialTheme(
    colorScheme = TacticalDarkColorScheme,
    typography = Typography,
    content = content,
  )
}
