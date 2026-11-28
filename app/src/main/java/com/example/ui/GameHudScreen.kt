package com.example.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.FastForward
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.Handshake
import androidx.compose.material.icons.filled.Layers
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.MilitaryTech
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Science
import androidx.compose.material.icons.filled.Terrain
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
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
import com.example.data.CampaignStatus
import com.example.data.ChronicleEntry
import com.example.data.CommandTab
import com.example.data.Faction
import com.example.data.GameCatalog
import com.example.data.ManagedProvince
import com.example.data.NationalEvent
import com.example.data.SelectedProvinceInfo
import com.example.data.WorldCountryInfo
import com.example.ui.theme.BorderGlass
import com.example.ui.theme.CommandSurface
import com.example.ui.theme.CrimsonRival
import com.example.ui.theme.EmeraldAlly
import com.example.ui.theme.ImperialBlue
import com.example.ui.theme.ImperialCyan
import com.example.ui.theme.ImperialGold
import com.example.ui.theme.TacticalSlate
import kotlinx.coroutines.delay

@Composable
fun GameHudScreen(
  campaign: Campaign,
  provinces: List<ManagedProvince>,
  currentTab: CommandTab,
  selectedProvince: SelectedProvinceInfo?,
  worldCountryTotals: Map<String, Int>,
  worldCountries: List<WorldCountryInfo>,
  chronicle: List<ChronicleEntry>,
  mapStatus: Pair<String, Boolean>,
  mapError: String?,
  is3D: Boolean,
  showProvinces: Boolean,
  showRelief: Boolean,
  isBusy: Boolean,
  activeEvent: NationalEvent?,
  feedbackMessage: String?,
  viewModel: GameViewModel,
  onRetryMap: () -> Unit,
) {
  val fiscal = remember(campaign, provinces) {
    viewModel.calculateFiscalBreakdown(campaign, provinces)
  }
  val objectives = remember(campaign, worldCountryTotals) {
    viewModel.computeObjectives(campaign)
  }
  val completedGoals = objectives.count { it.completed }
  val isVictory = CampaignStatus.fromWire(campaign.status) == CampaignStatus.VICTORY

  var showGoalsDialog by remember { mutableStateOf(false) }
  var victoryBannerDismissed by remember(campaign.id) { mutableStateOf(false) }

  BackHandler(enabled = true) {
    when {
      showGoalsDialog -> showGoalsDialog = false
      currentTab != CommandTab.MAP -> viewModel.selectTab(CommandTab.MAP)
      selectedProvince != null -> viewModel.closeProvinceInspector()
      else -> viewModel.exitToLauncher()
    }
  }

  LaunchedEffect(feedbackMessage) {
    if (feedbackMessage != null) {
      delay(3200L)
      viewModel.dismissFeedback()
    }
  }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .safeDrawingPadding()
      .padding(horizontal = 10.dp, vertical = 8.dp),
  ) {
    // 1. Top Command Telemetry & Map Controls Bar
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .align(Alignment.TopCenter),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Surface(
        color = TacticalSlate.copy(alpha = 0.90f),
        border = BorderStroke(1.dp, BorderGlass),
        shape = RoundedCornerShape(12.dp),
        modifier = Modifier.weight(1f, fill = false),
      ) {
        Row(
          modifier = Modifier
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = 10.dp, vertical = 6.dp),
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
              text = "${GameCatalog.flagForCode(campaign.countryCode)} ${campaign.countryName}",
              style = MaterialTheme.typography.titleSmall,
              color = MaterialTheme.colorScheme.onSurface,
              maxLines = 1,
            )
            Surface(
              color = if (isVictory) ImperialGold.copy(alpha = 0.25f) else ImperialBlue.copy(alpha = 0.28f),
              shape = RoundedCornerShape(6.dp),
            ) {
              Text(
                text = if (isVictory) "${campaign.year} • VICTORIA" else "${campaign.year} • T${campaign.turn}",
                style = MaterialTheme.typography.labelSmall,
                color = if (isVictory) ImperialGold else ImperialCyan,
                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
              )
            }
          }

          StatMetric(
            label = "Tesoro",
            value = "${campaign.treasury}M (${if (fiscal.netIncome >= 0) "+" else ""}${fiscal.netIncome})",
            color = if (campaign.treasury >= 0) ImperialGold else CrimsonRival,
          )
          StatMetric(label = "Militar", value = "${campaign.militaryPower}", color = ImperialCyan)
          StatMetric(
            label = "Ciencia",
            value = "${campaign.researchPoints} (+${fiscal.sciencePerTurn})",
            color = ImperialCyan,
          )
          StatMetric(
            label = "Recursos",
            value = "⚡${campaign.energyStock} ⛏️${campaign.mineralsStock} 🌾${campaign.foodStock}",
            color = ImperialGold,
          )
          StatMetric(
            label = "Estab.",
            value = "${campaign.stability}%",
            color = if (campaign.stability >= 50) EmeraldAlly else CrimsonRival,
          )
          StatMetric(
            label = "Aprob.",
            value = "${campaign.approval}%",
            color = if (campaign.approval >= 50) EmeraldAlly else ImperialGold,
          )
          StatMetric(label = "Diplo", value = "${campaign.diplomacyPoints}", color = ImperialCyan)
          StatMetric(label = "Prov.", value = "${campaign.ownedProvinceCount}", color = ImperialGold)
        }
      }

      Spacer(Modifier.width(8.dp))

      Surface(
        color = TacticalSlate.copy(alpha = 0.90f),
        border = BorderStroke(1.dp, BorderGlass),
        shape = RoundedCornerShape(12.dp),
      ) {
        Row(
          modifier = Modifier.padding(horizontal = 6.dp, vertical = 4.dp),
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
          LayerToggleChip(
            label = "$completedGoals/4",
            icon = Icons.Default.EmojiEvents,
            active = completedGoals >= 3 || isVictory,
            onClick = { showGoalsDialog = true },
            tag = "open_goals_btn",
          )
          LayerToggleChip(
            label = if (is3D) "3D" else "2D",
            icon = Icons.Default.Explore,
            active = is3D,
            onClick = viewModel::toggle3D,
            tag = "toggle_3d_btn",
          )
          LayerToggleChip(
            label = "Relieve",
            icon = Icons.Default.Terrain,
            active = showRelief,
            onClick = viewModel::toggleRelief,
            tag = "toggle_relief_btn",
          )
          LayerToggleChip(
            label = "Prov.",
            icon = Icons.Default.Layers,
            active = showProvinces,
            onClick = viewModel::toggleProvinces,
            tag = "toggle_provinces_btn",
          )
          IconButton(
            onClick = viewModel::flyToActiveCountry,
            modifier = Modifier.size(38.dp).minimumInteractiveComponentSize().testTag("center_country_btn"),
          ) {
            Icon(Icons.Default.MyLocation, contentDescription = "Centrar en mi país", tint = ImperialCyan, modifier = Modifier.size(18.dp))
          }
          IconButton(
            onClick = viewModel::resetCamera,
            modifier = Modifier.size(38.dp).minimumInteractiveComponentSize().testTag("reset_world_btn"),
          ) {
            Icon(Icons.Default.Public, contentDescription = "Vista mundial", tint = MaterialTheme.colorScheme.onSurface, modifier = Modifier.size(18.dp))
          }
          IconButton(
            onClick = viewModel::exitToLauncher,
            modifier = Modifier.size(38.dp).minimumInteractiveComponentSize().testTag("back_to_campaigns_btn"),
          ) {
            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Volver a campañas", tint = ImperialGold, modifier = Modifier.size(18.dp))
          }
        }
      }
    }

    // 2. Left Vertical Scrollable Navigation Rail + Contextual Drawer
    Row(
      modifier = Modifier
        .align(Alignment.CenterStart)
        .padding(top = 56.dp, bottom = 8.dp),
      horizontalArrangement = Arrangement.spacedBy(8.dp),
      verticalAlignment = Alignment.Top,
    ) {
      Surface(
        color = TacticalSlate.copy(alpha = 0.90f),
        border = BorderStroke(1.dp, BorderGlass),
        shape = RoundedCornerShape(14.dp),
      ) {
        NavigationRail(
          containerColor = Color.Transparent,
          modifier = Modifier
            .width(68.dp)
            .verticalScroll(rememberScrollState()),
        ) {
          CommandTab.entries.forEach { tab ->
            val selected = currentTab == tab
            NavigationRailItem(
              selected = selected,
              onClick = { viewModel.selectTab(tab) },
              icon = {
                Icon(
                  imageVector = when (tab) {
                    CommandTab.MAP -> Icons.Default.Map
                    CommandTab.TERRITORY -> Icons.Default.Flag
                    CommandTab.ECONOMY -> Icons.Default.AccountBalance
                    CommandTab.RESEARCH -> Icons.Default.Science
                    CommandTab.GOVERNMENT -> Icons.Default.Gavel
                    CommandTab.DIPLOMACY -> Icons.Default.Handshake
                    CommandTab.MILITARY -> Icons.Default.MilitaryTech
                  },
                  contentDescription = tab.labelEs,
                  modifier = Modifier.size(20.dp),
                )
              },
              label = { Text(tab.labelEs, style = MaterialTheme.typography.labelSmall, maxLines = 1) },
              colors = NavigationRailItemDefaults.colors(
                selectedIconColor = ImperialCyan,
                selectedTextColor = ImperialCyan,
                indicatorColor = ImperialBlue.copy(alpha = 0.32f),
                unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant,
              ),
              modifier = Modifier.testTag("nav_tab_${tab.name}"),
            )
          }
        }
      }

      AnimatedVisibility(
        visible = currentTab != CommandTab.MAP && currentTab != CommandTab.RESEARCH,
        enter = slideInHorizontally { -it / 2 } + fadeIn(),
        exit = slideOutHorizontally { -it / 2 } + fadeOut(),
      ) {
        Surface(
          color = TacticalSlate.copy(alpha = 0.94f),
          border = BorderStroke(1.dp, BorderGlass),
          shape = RoundedCornerShape(14.dp),
          modifier = Modifier.width(368.dp).fillMaxHeight(),
        ) {
          Box(modifier = Modifier.fillMaxSize().padding(12.dp)) {
            when (currentTab) {
              CommandTab.TERRITORY -> TerritoryPanel(
                provinces = provinces,
                onFocusProvince = viewModel::focusProvinceOnMap,
                onDevelopProvince = viewModel::developProvince,
                onFortifyProvince = viewModel::fortifyProvince,
              )
              CommandTab.ECONOMY -> EconomyPanel(
                campaign = campaign,
                fiscal = fiscal,
                onSetTaxRate = viewModel::setTaxRate,
                onUpgradeBudget = viewModel::upgradeBudget,
                onExportResource = viewModel::exportResource,
                onImportResource = viewModel::importResource,
              )
              CommandTab.GOVERNMENT -> GovernmentPanel(
                campaign = campaign,
                onToggleDecree = viewModel::toggleDecree,
              )
              CommandTab.DIPLOMACY -> DiplomacyPanel(
                campaign = campaign,
                worldCountries = worldCountries,
                onForgeAlliance = viewModel::forgeAlliance,
                onDeclareRivalry = viewModel::declareRivalry,
                onSignPeace = viewModel::signPeace,
                onHostTradeSummit = viewModel::hostTradeSummit,
              )
              CommandTab.MILITARY -> MilitaryPanel(
                campaign = campaign,
                provinces = provinces,
                onRecruitDivision = viewModel::recruitDivision,
                onDeployAirNavalSquadron = viewModel::deployAirNavalSquadron,
                onRunDrills = viewModel::runMilitaryDrills,
                onPacifyNation = viewModel::pacifyNation,
              )
              CommandTab.MAP, CommandTab.RESEARCH -> {}
            }

            IconButton(
              onClick = { viewModel.selectTab(CommandTab.MAP) },
              modifier = Modifier.align(Alignment.TopEnd).size(32.dp),
            ) {
              Icon(Icons.Default.Close, contentDescription = "Cerrar panel", modifier = Modifier.size(16.dp))
            }
          }
        }
      }
    }

    // 3. Bottom-Left Province Inspector (when tapping a province in MAP mode)
    if (selectedProvince != null && currentTab == CommandTab.MAP) {
      val managed = provinces.firstOrNull { it.provinceKey == selectedProvince.provinceKey }
      val ownerFaction = managed?.let { Faction.fromWire(it.faction) }
      val cost = viewModel.provinceConquestCost(selectedProvince, ownerFaction)

      ProvinceInspectorCard(
        province = selectedProvince,
        managed = managed,
        campaignMilitary = campaign.militaryPower,
        countryTotals = worldCountryTotals,
        allManagedProvinces = provinces,
        conquestCost = cost,
        onClose = viewModel::closeProvinceInspector,
        onConquer = viewModel::conquerSelectedProvince,
        onIntegrateDiplomacy = viewModel::integrateSelectedByDiplomacy,
        onDevelop = viewModel::developSelectedProvince,
        onFortify = viewModel::fortifySelectedProvince,
        modifier = Modifier
          .align(Alignment.BottomStart)
          .padding(start = 78.dp),
      )
    }

    // 4. Bottom-Right Advance Turn Command + Live Status Pill
    Column(
      modifier = Modifier.align(Alignment.BottomEnd),
      horizontalAlignment = Alignment.End,
      verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      if (!campaign.lastHeadline.isNullOrBlank()) {
        Surface(
          color = CommandSurface.copy(alpha = 0.88f),
          border = BorderStroke(1.dp, BorderGlass),
          shape = RoundedCornerShape(10.dp),
        ) {
          Text(
            text = "📰 ${campaign.lastHeadline}",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
          )
        }
      }

      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        Surface(
          color = TacticalSlate.copy(alpha = 0.90f),
          border = BorderStroke(1.dp, BorderGlass),
          shape = RoundedCornerShape(999.dp),
        ) {
          Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
          ) {
            Box(
              modifier = Modifier
                .size(8.dp)
                .background(if (mapStatus.second) EmeraldAlly else ImperialGold, CircleShape),
            )
            Text(
              text = mapStatus.first,
              style = MaterialTheme.typography.labelSmall,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
          }
        }

        if (isVictory) {
          Button(
            onClick = { victoryBannerDismissed = false },
            colors = ButtonDefaults.buttonColors(containerColor = ImperialGold),
            shape = RoundedCornerShape(12.dp),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
            modifier = Modifier.minimumInteractiveComponentSize().testTag("view_victory_btn"),
          ) {
            Icon(Icons.Default.EmojiEvents, contentDescription = null, tint = Color.Black, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text("Victoria Alcanzada", style = MaterialTheme.typography.titleSmall, color = Color.Black)
          }
        } else {
          Button(
            onClick = viewModel::advanceTurn,
            enabled = !isBusy,
            colors = ButtonDefaults.buttonColors(containerColor = ImperialBlue),
            shape = RoundedCornerShape(12.dp),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
            modifier = Modifier.minimumInteractiveComponentSize().testTag("advance_turn_button"),
          ) {
            Icon(Icons.Default.FastForward, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text("Siguiente Año", style = MaterialTheme.typography.titleSmall)
          }
        }
      }
    }

    // 4.5. Full-Screen Research Branch Hub & 5x5 Tech Tree Matrix
    if (currentTab == CommandTab.RESEARCH) {
      ResearchScreenOverlay(
        campaign = campaign,
        fiscal = fiscal,
        onSelectTech = viewModel::startOrCompleteTechResearch,
        onBoostResearch = viewModel::boostActiveTechResearch,
        onCloseToMap = { viewModel.selectTab(CommandTab.MAP) },
      )
    }

    // 5. Floating Feedback Banner (Top Center below bar)
    AnimatedVisibility(
      visible = feedbackMessage != null,
      enter = fadeIn(),
      exit = fadeOut(),
      modifier = Modifier.align(Alignment.TopCenter).padding(top = 56.dp),
    ) {
      Surface(
        color = ImperialBlue.copy(alpha = 0.95f),
        border = BorderStroke(1.dp, ImperialCyan),
        shape = RoundedCornerShape(999.dp),
        shadowElevation = 6.dp,
      ) {
        Text(
          text = feedbackMessage.orEmpty(),
          style = MaterialTheme.typography.labelLarge,
          color = Color.White,
          modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
        )
      }
    }

    // 6. Map Error Banner (Non-blocking with Retry)
    if (mapError != null) {
      Surface(
        color = TacticalSlate.copy(alpha = 0.96f),
        border = BorderStroke(1.dp, CrimsonRival),
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier.align(Alignment.Center).padding(24.dp),
      ) {
        Column(
          modifier = Modifier.padding(18.dp),
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          Text("Error en el Mapa", style = MaterialTheme.typography.titleMedium, color = CrimsonRival)
          Text(mapError, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurface)
          Button(onClick = onRetryMap) {
            Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(6.dp))
            Text("Reintentar Mapa")
          }
        }
      }
    }

    // 7. Dynamic National Event Dialog
    if (activeEvent != null) {
      NationalEventDialog(
        event = activeEvent,
        onChoiceSelected = viewModel::resolveEventChoice,
      )
    }

    // 8. Strategic Objectives & National Chronicle Dialog
    if (showGoalsDialog) {
      ObjectivesChronicleDialog(
        campaign = campaign,
        objectives = objectives,
        chronicle = chronicle,
        onClaimVictory = viewModel::claimHegemonicVictory,
        onDismiss = { showGoalsDialog = false },
      )
    }

    // 9. Hegemonic Victory Modal
    if (isVictory && !victoryBannerDismissed) {
      VictorySummaryDialog(
        campaign = campaign,
        onDismiss = { victoryBannerDismissed = true },
        onReturnToLauncher = viewModel::exitToLauncher,
      )
    }
  }
}

@Composable
private fun StatMetric(
  label: String,
  value: String,
  color: Color,
) {
  Column(horizontalAlignment = Alignment.Start) {
    Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    Text(value, style = MaterialTheme.typography.labelMedium, color = color)
  }
}

@Composable
private fun LayerToggleChip(
  label: String,
  icon: androidx.compose.ui.graphics.vector.ImageVector,
  active: Boolean,
  onClick: () -> Unit,
  tag: String,
) {
  Surface(
    onClick = onClick,
    color = if (active) ImperialBlue else CommandSurface.copy(alpha = 0.85f),
    border = BorderStroke(1.dp, if (active) ImperialCyan else BorderGlass),
    shape = RoundedCornerShape(8.dp),
    modifier = Modifier.minimumInteractiveComponentSize().testTag(tag),
  ) {
    Row(
      modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
      Icon(
        imageVector = icon,
        contentDescription = label,
        tint = if (active) Color.White else MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.size(15.dp),
      )
      Text(
        text = label,
        style = MaterialTheme.typography.labelSmall,
        color = if (active) Color.White else MaterialTheme.colorScheme.onSurfaceVariant,
      )
    }
  }
}
