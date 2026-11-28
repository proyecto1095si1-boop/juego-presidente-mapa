package com.example.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import com.example.data.Campaign
import com.example.data.CountryPreset
import com.example.data.GameCatalog
import com.example.data.UiState
import com.example.data.WorldCountryInfo
import com.example.ui.theme.BorderGlass
import com.example.ui.theme.CommandSurface
import com.example.ui.theme.CrimsonRival
import com.example.ui.theme.EmeraldAlly
import com.example.ui.theme.ImperialBlue
import com.example.ui.theme.ImperialCyan
import com.example.ui.theme.ImperialGold
import com.example.ui.theme.TacticalSlate

@Composable
fun CampaignLauncherScreen(
  campaignsState: UiState<List<Campaign>>,
  worldCountries: List<WorldCountryInfo>,
  previewCountry: CountryPreview?,
  mapStatus: Pair<String, Boolean>,
  mapError: String?,
  isBusy: Boolean,
  userEmail: String?,
  isGuestMode: Boolean,
  onPreviewCountry: (code: String, name: String, preset: CountryPreset?) -> Unit,
  onClearPreview: () -> Unit,
  onOpenCampaign: (Campaign) -> Unit,
  onStartNewCampaign: (code: String, name: String, preset: CountryPreset?) -> Unit,
  onDeleteCampaign: (String) -> Unit,
  onResetCamera: () -> Unit,
  onRetryMap: () -> Unit,
  onSignOut: () -> Unit,
) {
  var searchQuery by remember { mutableStateOf("") }
  var drawerTab by remember { mutableIntStateOf(0) } // 0 = Elegir País, 1 = Guardadas
  val savedCount = (campaignsState as? UiState.Success)?.data?.size ?: 0

  val filteredPresets = remember(searchQuery) {
    val q = searchQuery.trim().lowercase()
    if (q.isEmpty()) GameCatalog.featuredCountries
    else GameCatalog.featuredCountries.filter {
      it.nameEs.lowercase().contains(q) || it.code.lowercase().contains(q) || it.regionEs.lowercase().contains(q)
    }
  }

  val extraWorldCountries = remember(searchQuery, worldCountries) {
    val q = searchQuery.trim().lowercase()
    val presetCodes = GameCatalog.featuredCountries.map { it.code }.toSet()
    val pool = worldCountries.filter { it.code !in presetCodes }
    if (q.isEmpty()) pool.take(25)
    else pool.filter { it.name.lowercase().contains(q) || it.code.lowercase().contains(q) }.take(40)
  }

  // Open transparent layout: 3D World Map stays 100% visible & tappable on the right 65% of the screen!
  Box(
    modifier = Modifier
      .fillMaxSize()
      .safeDrawingPadding()
      .padding(horizontal = 12.dp, vertical = 10.dp),
  ) {
    // 1. Left Compact Floating Selector Drawer (only 305.dp wide)
    Surface(
      modifier = Modifier
        .width(305.dp)
        .fillMaxHeight()
        .align(Alignment.CenterStart),
      color = TacticalSlate.copy(alpha = 0.88f),
      border = BorderStroke(1.dp, BorderGlass),
      shape = RoundedCornerShape(14.dp),
      shadowElevation = 8.dp,
    ) {
      Column(
        modifier = Modifier.fillMaxSize().padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        Column {
          Text(
            text = "ATLAS IMPERIO",
            style = MaterialTheme.typography.titleMedium,
            color = ImperialGold,
          )
          Text(
            text = "Toca un país en el mapa 3D o búscalo aquí",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
        }

        // Switch between Country List & Saved Campaigns
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
          FilterChip(
            selected = drawerTab == 0,
            onClick = { drawerTab = 0 },
            label = { Text("Elegir País", style = MaterialTheme.typography.labelSmall) },
            colors = FilterChipDefaults.filterChipColors(
              selectedContainerColor = ImperialBlue,
              selectedLabelColor = Color.White,
            ),
            modifier = Modifier.weight(1f),
          )
          FilterChip(
            selected = drawerTab == 1,
            onClick = { drawerTab = 1 },
            label = { Text("Guardadas ($savedCount)", style = MaterialTheme.typography.labelSmall) },
            colors = FilterChipDefaults.filterChipColors(
              selectedContainerColor = ImperialBlue,
              selectedLabelColor = Color.White,
            ),
            modifier = Modifier.weight(1f),
          )
        }

        if (drawerTab == 0) {
          OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            placeholder = { Text("Buscar país...", style = MaterialTheme.typography.bodySmall) },
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, modifier = Modifier.size(16.dp)) },
            singleLine = true,
            colors = OutlinedTextFieldDefaults.colors(
              focusedBorderColor = ImperialCyan,
              unfocusedBorderColor = BorderGlass,
              focusedContainerColor = CommandSurface.copy(alpha = 0.7f),
              unfocusedContainerColor = CommandSurface.copy(alpha = 0.5f),
            ),
            shape = RoundedCornerShape(10.dp),
            modifier = Modifier.fillMaxWidth().testTag("country_search_input"),
          )

          LazyColumn(
            verticalArrangement = Arrangement.spacedBy(6.dp),
            contentPadding = PaddingValues(bottom = 4.dp),
            modifier = Modifier.fillMaxSize(),
          ) {
            items(filteredPresets, key = { "preset_${it.code}" }) { preset ->
              val isSelected = previewCountry?.code == preset.code
              CountryRowItem(
                flag = preset.flagEmoji,
                name = preset.nameEs,
                subtitle = "${preset.regionEs} • 💰 ${preset.startTreasury}M",
                selected = isSelected,
                onClick = { onPreviewCountry(preset.code, preset.nameEs, preset) },
                tag = "start_country_${preset.code}",
              )
            }
            items(extraWorldCountries, key = { "world_${it.code}" }) { world ->
              val isSelected = previewCountry?.code == world.code
              CountryRowItem(
                flag = "🏳️",
                name = world.name,
                subtitle = if (world.provinceCount > 0) "${world.provinceCount} provincias • ${world.code}" else world.code,
                selected = isSelected,
                onClick = { onPreviewCountry(world.code, world.name, null) },
                tag = "start_world_${world.code}",
              )
            }
          }
        } else {
          when (campaignsState) {
            UiState.Loading -> {
              Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = ImperialCyan)
              }
            }
            is UiState.Error -> {
              Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text(campaignsState.message, style = MaterialTheme.typography.bodySmall, color = CrimsonRival)
              }
            }
            is UiState.Success -> {
              if (campaignsState.data.isEmpty()) {
                Column(
                  modifier = Modifier.fillMaxSize().padding(12.dp),
                  verticalArrangement = Arrangement.Center,
                  horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                  Icon(Icons.Default.Flag, contentDescription = null, tint = ImperialCyan.copy(alpha = 0.7f), modifier = Modifier.size(34.dp))
                  Spacer(Modifier.height(8.dp))
                  Text("Sin partidas guardadas", style = MaterialTheme.typography.titleSmall)
                  Text(
                    text = "Selecciona cualquier país en el mapa o en la lista para empezar.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                  )
                }
              } else {
                LazyColumn(
                  verticalArrangement = Arrangement.spacedBy(8.dp),
                  modifier = Modifier.fillMaxSize(),
                ) {
                  items(campaignsState.data, key = { it.id }) { camp ->
                    SavedCampaignCard(
                      campaign = camp,
                      onPlay = { onOpenCampaign(camp) },
                      onDelete = { onDeleteCampaign(camp.id) },
                    )
                  }
                }
              }
            }
          }
        }
      }
    }

    // 2. Top-Right Status, Session & Camera Reset Pill (leaves the entire center map clear)
    Surface(
      modifier = Modifier.align(Alignment.TopEnd),
      color = TacticalSlate.copy(alpha = 0.88f),
      border = BorderStroke(1.dp, BorderGlass),
      shape = RoundedCornerShape(12.dp),
    ) {
      Row(
        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
          Box(
            modifier = Modifier
              .size(8.dp)
              .background(if (mapStatus.second) EmeraldAlly else ImperialGold, CircleShape),
          )
          Text(
            text = mapStatus.first,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurface,
          )
        }

        Text(
          text = if (isGuestMode) "Invitado (Local)" else (userEmail ?: "Cuenta Google"),
          style = MaterialTheme.typography.labelSmall,
          color = if (isGuestMode) ImperialGold else ImperialCyan,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )

        IconButton(
          onClick = onResetCamera,
          modifier = Modifier.size(34.dp).minimumInteractiveComponentSize(),
        ) {
          Icon(Icons.Default.Public, contentDescription = "Centrar mundo", tint = ImperialCyan, modifier = Modifier.size(18.dp))
        }

        OutlinedButton(
          onClick = onSignOut,
          border = BorderStroke(1.dp, BorderGlass),
          contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
          shape = RoundedCornerShape(8.dp),
          modifier = Modifier.minimumInteractiveComponentSize().testTag("sign_out_button"),
        ) {
          Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null, modifier = Modifier.size(14.dp))
          Spacer(Modifier.width(4.dp))
          Text(if (isGuestMode) "Cuenta" else "Salir", style = MaterialTheme.typography.labelSmall)
        }
      }
    }

    // 3. Bottom-Right Country Preview & Confirm Action Card (when tapping a country on map or list)
    AnimatedVisibility(
      visible = previewCountry != null,
      enter = fadeIn(),
      exit = fadeOut(),
      modifier = Modifier.align(Alignment.BottomEnd),
    ) {
      previewCountry?.let { prev ->
        Surface(
          color = TacticalSlate.copy(alpha = 0.94f),
          border = BorderStroke(1.dp, ImperialCyan.copy(alpha = 0.7f)),
          shape = RoundedCornerShape(14.dp),
          shadowElevation = 10.dp,
          modifier = Modifier.width(320.dp),
        ) {
          Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
          ) {
            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.SpaceBetween,
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Column(modifier = Modifier.weight(1f)) {
                Text(
                  text = "${prev.preset?.flagEmoji ?: "🏳️"} ${prev.name}",
                  style = MaterialTheme.typography.titleMedium,
                  color = Color.White,
                  maxLines = 1,
                  overflow = TextOverflow.Ellipsis,
                )
                val provText = if (prev.provinceCount > 0) "${prev.provinceCount} provincias" else "Territorio nacional"
                Text(
                  text = "${prev.preset?.regionEs ?: prev.code} • $provText",
                  style = MaterialTheme.typography.bodySmall,
                  color = ImperialCyan,
                )
              }
              IconButton(onClick = onClearPreview, modifier = Modifier.size(32.dp)) {
                Icon(Icons.Default.Close, contentDescription = "Cerrar vista previa", modifier = Modifier.size(16.dp))
              }
            }

            val treasury = prev.preset?.startTreasury ?: 1500L
            val gdp = prev.preset?.startGdp ?: 135L
            val military = prev.preset?.startMilitary ?: 140L
            Text(
              text = "💰 Tesoro ${treasury}M   📈 PIB +${gdp}M   ⚔️ Militar $military",
              style = MaterialTheme.typography.labelSmall,
              color = ImperialGold,
            )

            Button(
              onClick = { onStartNewCampaign(prev.code, prev.name, prev.preset) },
              enabled = !isBusy,
              colors = ButtonDefaults.buttonColors(containerColor = ImperialBlue),
              shape = RoundedCornerShape(10.dp),
              modifier = Modifier
                .fillMaxWidth()
                .height(44.dp)
                .minimumInteractiveComponentSize()
                .testTag("confirm_govern_country_btn"),
            ) {
              if (isBusy) {
                CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Color.White, strokeWidth = 2.dp)
                Spacer(Modifier.width(8.dp))
                Text("Iniciando mandato...", style = MaterialTheme.typography.titleSmall)
              } else {
                Icon(Icons.Default.PlayArrow, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text("¡Gobernar ${prev.name}!", style = MaterialTheme.typography.titleSmall)
              }
            }
          }
        }
      }
    }

    // 4. Map Error Recovery Banner (centered on the right map area if needed)
    if (mapError != null) {
      Surface(
        color = TacticalSlate.copy(alpha = 0.95f),
        border = BorderStroke(1.dp, CrimsonRival),
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier
          .align(Alignment.CenterEnd)
          .padding(end = 40.dp)
          .width(300.dp),
      ) {
        Column(
          modifier = Modifier.padding(16.dp),
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          Text("No se pudo cargar el mapa", style = MaterialTheme.typography.titleSmall, color = CrimsonRival)
          Text(mapError, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurface)
          Button(onClick = onRetryMap) {
            Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(6.dp))
            Text("Reintentar Mapa")
          }
        }
      }
    }
  }
}

@Composable
private fun CountryRowItem(
  flag: String,
  name: String,
  subtitle: String,
  selected: Boolean,
  onClick: () -> Unit,
  tag: String,
) {
  Card(
    colors = CardDefaults.cardColors(
      containerColor = if (selected) ImperialBlue.copy(alpha = 0.35f) else CommandSurface.copy(alpha = 0.85f),
    ),
    border = BorderStroke(1.dp, if (selected) ImperialCyan else BorderGlass),
    shape = RoundedCornerShape(10.dp),
    modifier = Modifier
      .fillMaxWidth()
      .clickable(onClick = onClick)
      .testTag(tag),
  ) {
    Row(
      modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      Text(flag, style = MaterialTheme.typography.titleMedium)
      Column(modifier = Modifier.weight(1f)) {
        Text(
          text = name,
          style = MaterialTheme.typography.titleSmall,
          color = Color.White,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
        Text(
          text = subtitle,
          style = MaterialTheme.typography.labelSmall,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
      }
    }
  }
}

@Composable
private fun SavedCampaignCard(
  campaign: Campaign,
  onPlay: () -> Unit,
  onDelete: () -> Unit,
) {
  Card(
    colors = CardDefaults.cardColors(containerColor = CommandSurface.copy(alpha = 0.90f)),
    border = BorderStroke(1.dp, BorderGlass),
    shape = RoundedCornerShape(10.dp),
  ) {
    Row(
      modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 8.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.SpaceBetween,
    ) {
      Column(modifier = Modifier.weight(1f)) {
        Text(
          text = "${GameCatalog.flagForCode(campaign.countryCode)} ${campaign.countryName}",
          style = MaterialTheme.typography.titleSmall,
          color = Color.White,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
        Text(
          text = "Año ${campaign.year} • ${campaign.ownedProvinceCount} prov. • ${campaign.treasury}M",
          style = MaterialTheme.typography.labelSmall,
          color = ImperialCyan,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
      }
      Row(verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = onDelete, modifier = Modifier.size(34.dp)) {
          Icon(Icons.Default.DeleteOutline, contentDescription = "Eliminar", tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(16.dp))
        }
        Button(
          onClick = onPlay,
          colors = ButtonDefaults.buttonColors(containerColor = ImperialBlue),
          contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
          shape = RoundedCornerShape(8.dp),
          modifier = Modifier.minimumInteractiveComponentSize().testTag("resume_campaign_${campaign.countryCode}"),
        ) {
          Icon(Icons.Default.PlayArrow, contentDescription = null, modifier = Modifier.size(14.dp))
          Spacer(Modifier.width(2.dp))
          Text("Jugar", style = MaterialTheme.typography.labelSmall)
        }
      }
    }
  }
}
