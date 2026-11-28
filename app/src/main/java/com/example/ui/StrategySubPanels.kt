package com.example.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.TrendingUp
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import com.example.data.Campaign
import com.example.data.ChronicleEntry
import com.example.data.Faction
import com.example.data.GameCatalog
import com.example.data.ManagedProvince
import com.example.data.StrategicObjective
import com.example.ui.theme.BorderGlass
import com.example.ui.theme.CommandSurface
import com.example.ui.theme.EmeraldAlly
import com.example.ui.theme.ImperialBlue
import com.example.ui.theme.ImperialCyan
import com.example.ui.theme.ImperialGold
import com.example.ui.theme.TacticalSlate

@Composable
fun TerritoryPanel(
  provinces: List<ManagedProvince>,
  onFocusProvince: (ManagedProvince) -> Unit,
  onDevelopProvince: (ManagedProvince) -> Unit,
  onFortifyProvince: (ManagedProvince) -> Unit,
) {
  var searchQuery by remember { mutableStateOf("") }
  val playerProvinces = remember(provinces, searchQuery) {
    val q = searchQuery.trim().lowercase()
    provinces
      .filter { it.faction == Faction.PLAYER.wireValue }
      .filter { q.isEmpty() || it.name.lowercase().contains(q) || it.countryName.lowercase().contains(q) }
      .sortedByDescending { it.developmentLevel + it.fortificationLevel }
  }
  val totalDev = remember(provinces) {
    provinces.filter { it.faction == Faction.PLAYER.wireValue }.sumOf { it.developmentLevel }
  }
  val fortifiedCount = remember(provinces) {
    provinces.count { it.faction == Faction.PLAYER.wireValue && it.fortificationLevel > 0L }
  }

  Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
    Text("Administración Regional", style = MaterialTheme.typography.titleMedium, color = ImperialGold)
    Text(
      text = "${playerProvinces.size} provincias • $fortifiedCount fortificadas • PIB Nv. $totalDev",
      style = MaterialTheme.typography.labelSmall,
      color = ImperialCyan,
    )

    OutlinedTextField(
      value = searchQuery,
      onValueChange = { searchQuery = it },
      placeholder = { Text("Buscar región...", style = MaterialTheme.typography.bodySmall) },
      leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, modifier = Modifier.size(16.dp)) },
      singleLine = true,
      colors = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = ImperialCyan,
        unfocusedBorderColor = BorderGlass,
        focusedContainerColor = CommandSurface.copy(alpha = 0.7f),
        unfocusedContainerColor = CommandSurface.copy(alpha = 0.5f),
      ),
      shape = RoundedCornerShape(10.dp),
      modifier = Modifier.fillMaxWidth().testTag("territory_search_input"),
    )

    if (playerProvinces.isEmpty()) {
      Box(modifier = Modifier.fillMaxWidth().padding(vertical = 24.dp), contentAlignment = Alignment.Center) {
        Text(
          text = "No hay regiones que coincidan.",
          style = MaterialTheme.typography.bodySmall,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
      }
    } else {
      LazyColumn(
        verticalArrangement = Arrangement.spacedBy(8.dp),
        contentPadding = PaddingValues(bottom = 8.dp),
      ) {
        items(playerProvinces, key = { it.provinceKey }) { prov ->
          Card(
            colors = CardDefaults.cardColors(containerColor = CommandSurface.copy(alpha = 0.88f)),
            border = BorderStroke(1.dp, BorderGlass),
            shape = RoundedCornerShape(10.dp),
            modifier = Modifier
              .fillMaxWidth()
              .clickable { onFocusProvince(prov) },
          ) {
            Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
              Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
              ) {
                Column(modifier = Modifier.weight(1f)) {
                  Text(
                    text = prov.name,
                    style = MaterialTheme.typography.titleSmall,
                    color = Color.White,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                  )
                  Text(
                    text = "${prov.countryName} • ${prov.elevationMeters}m • PIB ${prov.developmentLevel}/5 • Fuerte ${prov.fortificationLevel}/3",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                  )
                }
                IconButton(
                  onClick = { onFocusProvince(prov) },
                  modifier = Modifier.size(32.dp),
                ) {
                  Icon(Icons.Default.MyLocation, contentDescription = "Ver en mapa", tint = ImperialCyan, modifier = Modifier.size(16.dp))
                }
              }

              Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                Button(
                  onClick = { onDevelopProvince(prov) },
                  enabled = prov.developmentLevel < 5L,
                  colors = ButtonDefaults.buttonColors(containerColor = ImperialBlue),
                  contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp),
                  shape = RoundedCornerShape(8.dp),
                  modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
                ) {
                  Icon(Icons.Default.TrendingUp, contentDescription = null, modifier = Modifier.size(14.dp))
                  Spacer(Modifier.width(4.dp))
                  Text(
                    text = if (prov.developmentLevel >= 5L) "PIB Máx" else "+PIB (${prov.developmentLevel * 140}M)",
                    style = MaterialTheme.typography.labelSmall,
                  )
                }
                OutlinedButton(
                  onClick = { onFortifyProvince(prov) },
                  enabled = prov.fortificationLevel < 3L,
                  contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp),
                  shape = RoundedCornerShape(8.dp),
                  modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
                ) {
                  Icon(Icons.Default.Shield, contentDescription = null, modifier = Modifier.size(14.dp))
                  Spacer(Modifier.width(4.dp))
                  Text(
                    text = if (prov.fortificationLevel >= 3L) "Fuerte Máx" else "+Fuerte (${(prov.fortificationLevel + 1) * 120}M)",
                    style = MaterialTheme.typography.labelSmall,
                  )
                }
              }
            }
          }
        }
      }
    }
  }
}

@Composable
fun ObjectivesChronicleDialog(
  campaign: Campaign,
  objectives: List<StrategicObjective>,
  chronicle: List<ChronicleEntry>,
  onClaimVictory: () -> Unit,
  onDismiss: () -> Unit,
) {
  var selectedTab by remember { mutableIntStateOf(0) }
  val completedCount = objectives.count { it.completed }
  val canClaimVictory = completedCount >= 3 && campaign.status != "VICTORY"

  Dialog(onDismissRequest = onDismiss) {
    Surface(
      color = TacticalSlate,
      border = BorderStroke(1.dp, ImperialGold.copy(alpha = 0.65f)),
      shape = RoundedCornerShape(16.dp),
      shadowElevation = 12.dp,
      modifier = Modifier.fillMaxWidth().fillMaxHeight(0.88f),
    ) {
      Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Icon(Icons.Default.EmojiEvents, contentDescription = null, tint = ImperialGold)
            Text(
              text = "${GameCatalog.flagForCode(campaign.countryCode)} Metas y Crónica",
              style = MaterialTheme.typography.titleMedium,
              color = ImperialGold,
            )
          }
          IconButton(onClick = onDismiss, modifier = Modifier.size(34.dp)) {
            Icon(Icons.Default.Close, contentDescription = "Cerrar")
          }
        }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
          FilterChip(
            selected = selectedTab == 0,
            onClick = { selectedTab = 0 },
            leadingIcon = { Icon(Icons.Default.EmojiEvents, contentDescription = null, modifier = Modifier.size(16.dp)) },
            label = { Text("Objetivos ($completedCount/4)", style = MaterialTheme.typography.labelSmall) },
            colors = FilterChipDefaults.filterChipColors(
              selectedContainerColor = ImperialBlue,
              selectedLabelColor = Color.White,
            ),
            modifier = Modifier.weight(1f),
          )
          FilterChip(
            selected = selectedTab == 1,
            onClick = { selectedTab = 1 },
            leadingIcon = { Icon(Icons.Default.History, contentDescription = null, modifier = Modifier.size(16.dp)) },
            label = { Text("Crónica (${chronicle.size})", style = MaterialTheme.typography.labelSmall) },
            colors = FilterChipDefaults.filterChipColors(
              selectedContainerColor = ImperialBlue,
              selectedLabelColor = Color.White,
            ),
            modifier = Modifier.weight(1f),
          )
        }

        if (selectedTab == 0) {
          LazyColumn(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(8.dp),
          ) {
            items(objectives, key = { it.id }) { obj ->
              Card(
                colors = CardDefaults.cardColors(
                  containerColor = if (obj.completed) EmeraldAlly.copy(alpha = 0.14f) else CommandSurface,
                ),
                border = BorderStroke(1.dp, if (obj.completed) EmeraldAlly else BorderGlass),
                shape = RoundedCornerShape(10.dp),
              ) {
                Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                  Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                  ) {
                    Text(obj.titleEs, style = MaterialTheme.typography.titleSmall, color = Color.White)
                    if (obj.completed) {
                      Icon(Icons.Default.CheckCircle, contentDescription = "Completado", tint = EmeraldAlly, modifier = Modifier.size(18.dp))
                    } else {
                      Text("${(obj.progressFraction * 100).toInt()}%", style = MaterialTheme.typography.labelSmall, color = ImperialCyan)
                    }
                  }
                  Text(obj.descriptionEs, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                  LinearProgressIndicator(
                    progress = { obj.progressFraction },
                    color = if (obj.completed) EmeraldAlly else ImperialCyan,
                    trackColor = TacticalSlate,
                    modifier = Modifier.fillMaxWidth().height(5.dp),
                  )
                  Text(obj.progressText, style = MaterialTheme.typography.labelSmall, color = ImperialGold)
                }
              }
            }
          }

          if (canClaimVictory) {
            Button(
              onClick = {
                onClaimVictory()
                onDismiss()
              },
              colors = ButtonDefaults.buttonColors(containerColor = ImperialGold),
              shape = RoundedCornerShape(10.dp),
              modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize().testTag("claim_victory_btn"),
            ) {
              Icon(Icons.Default.EmojiEvents, contentDescription = null, tint = Color.Black, modifier = Modifier.size(18.dp))
              Spacer(Modifier.width(8.dp))
              Text("¡Proclamar Victoria Hegemónica!", style = MaterialTheme.typography.titleSmall, color = Color.Black)
            }
          } else if (campaign.status != "VICTORY") {
            Text(
              text = "Completa al menos 3 de los 4 objetivos nacionales para proclamar la Victoria.",
              style = MaterialTheme.typography.labelSmall,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
          }
        } else {
          LazyColumn(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(6.dp),
          ) {
            items(chronicle, key = { it.id }) { entry ->
              Surface(
                color = CommandSurface.copy(alpha = 0.85f),
                border = BorderStroke(1.dp, BorderGlass),
                shape = RoundedCornerShape(8.dp),
                modifier = Modifier.fillMaxWidth(),
              ) {
                Row(
                  modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
                  horizontalArrangement = Arrangement.spacedBy(8.dp),
                  verticalAlignment = Alignment.CenterVertically,
                ) {
                  Surface(color = ImperialBlue.copy(alpha = 0.35f), shape = RoundedCornerShape(6.dp)) {
                    Text(
                      text = "${entry.year} • ${entry.category}",
                      style = MaterialTheme.typography.labelSmall,
                      color = ImperialCyan,
                      modifier = Modifier.padding(horizontal = 6.dp, vertical = 3.dp),
                    )
                  }
                  Text(
                    text = entry.message,
                    style = MaterialTheme.typography.bodySmall,
                    color = Color.White,
                    modifier = Modifier.weight(1f),
                  )
                }
              }
            }
          }
        }
      }
    }
  }
}

@Composable
fun VictorySummaryDialog(
  campaign: Campaign,
  onDismiss: () -> Unit,
  onReturnToLauncher: () -> Unit,
) {
  Dialog(onDismissRequest = onDismiss) {
    Surface(
      color = TacticalSlate,
      border = BorderStroke(1.5.dp, ImperialGold),
      shape = RoundedCornerShape(18.dp),
      shadowElevation = 14.dp,
    ) {
      Column(
        modifier = Modifier.padding(22.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        Icon(Icons.Default.EmojiEvents, contentDescription = null, tint = ImperialGold, modifier = Modifier.size(44.dp))
        Text("¡VICTORIA HEGEMÓNICA!", style = MaterialTheme.typography.headlineSmall, color = ImperialGold)
        Text(
          text = "${GameCatalog.flagForCode(campaign.countryCode)} ${campaign.countryName} consolidó su supremacía mundial en el año ${campaign.year}.",
          style = MaterialTheme.typography.bodyMedium,
          color = Color.White,
        )
        Surface(
          color = CommandSurface,
          border = BorderStroke(1.dp, BorderGlass),
          shape = RoundedCornerShape(10.dp),
          modifier = Modifier.fillMaxWidth(),
        ) {
          Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("• Provincias controladas: ${campaign.ownedProvinceCount}", style = MaterialTheme.typography.bodySmall, color = ImperialCyan)
            Text("• Tesoro nacional: ${campaign.treasury}M (PIB ${campaign.gdpPerTurn}M)", style = MaterialTheme.typography.bodySmall, color = ImperialGold)
            Text("• Fuerza militar: ${campaign.militaryPower} • Aliados: ${campaign.alliedCountries.size}", style = MaterialTheme.typography.bodySmall, color = EmeraldAlly)
          }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
          OutlinedButton(
            onClick = onDismiss,
            modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
          ) {
            Text("Ver Mapa", style = MaterialTheme.typography.labelLarge)
          }
          Button(
            onClick = onReturnToLauncher,
            colors = ButtonDefaults.buttonColors(containerColor = ImperialBlue),
            modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
          ) {
            Text("Nueva Partida", style = MaterialTheme.typography.labelLarge)
          }
        }
      }
    }
  }
}
