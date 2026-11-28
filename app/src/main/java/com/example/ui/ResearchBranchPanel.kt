package com.example.ui

import androidx.activity.compose.BackHandler
import androidx.annotation.DrawableRes
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Diamond
import androidx.compose.material.icons.filled.DirectionsBoat
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Factory
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material.icons.filled.FlightTakeoff
import androidx.compose.material.icons.filled.Forest
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Handshake
import androidx.compose.material.icons.filled.Hardware
import androidx.compose.material.icons.filled.HealthAndSafety
import androidx.compose.material.icons.filled.HourglassTop
import androidx.compose.material.icons.filled.LocalShipping
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.MilitaryTech
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.OilBarrel
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.RocketLaunch
import androidx.compose.material.icons.filled.SatelliteAlt
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.filled.Science
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.SolarPower
import androidx.compose.material.icons.filled.Spa
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Terrain
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material.icons.filled.WaterDrop
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.example.data.Campaign
import com.example.data.FiscalBreakdown
import com.example.data.GameCatalog
import com.example.data.TechBranch
import com.example.data.TechNodeDefinition
import com.example.data.techLevel
import com.example.ui.theme.BorderGlass
import com.example.ui.theme.CommandSurface
import com.example.ui.theme.CrimsonRival
import com.example.ui.theme.EmeraldAlly
import com.example.ui.theme.ImperialBlue
import com.example.ui.theme.ImperialCyan
import com.example.ui.theme.ImperialGold
import com.example.ui.theme.TacticalSlate

private val ObsidianBackdrop = Color(0xFF070D19)
private val ObsidianSurface = Color(0xFF0F192B)
private val ObsidianNodeBg = Color(0xFF132036)
private val ObsidianNodeUnlocked = Color(0xFF0F2B28)
private val ObsidianNodeActive = Color(0xFF102A44)
private val ObsidianNodeLocked = Color(0xFF0B1322)

@Composable
fun BranchArtworkBanner(
  @DrawableRes imageRes: Int,
  title: String,
  subtitle: String,
  badgeText: String? = null,
  modifier: Modifier = Modifier,
) {
  Card(
    shape = RoundedCornerShape(12.dp),
    border = BorderStroke(1.dp, BorderGlass),
    modifier = modifier.fillMaxWidth().height(92.dp),
  ) {
    Box(modifier = Modifier.fillMaxSize()) {
      Image(
        painter = painterResource(id = imageRes),
        contentDescription = title,
        contentScale = ContentScale.Crop,
        modifier = Modifier.fillMaxSize(),
      )
      Box(
        modifier = Modifier
          .fillMaxSize()
          .background(
            Brush.verticalGradient(
              colors = listOf(
                Color.Black.copy(alpha = 0.25f),
                TacticalSlate.copy(alpha = 0.90f),
              ),
            ),
          ),
      )
      Column(
        modifier = Modifier
          .align(Alignment.BottomStart)
          .padding(horizontal = 12.dp, vertical = 8.dp),
      ) {
        if (badgeText != null) {
          Surface(
            color = ImperialBlue.copy(alpha = 0.85f),
            shape = RoundedCornerShape(6.dp),
          ) {
            Text(
              text = badgeText,
              style = MaterialTheme.typography.labelSmall,
              color = ImperialCyan,
              modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
            )
          }
          Spacer(Modifier.height(3.dp))
        }
        Text(
          text = title,
          style = MaterialTheme.typography.titleMedium,
          fontWeight = FontWeight.Bold,
          color = ImperialGold,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
        Text(
          text = subtitle,
          style = MaterialTheme.typography.labelSmall,
          color = Color.White.copy(alpha = 0.90f),
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
      }
    }
  }
}

@Composable
fun ResearchScreenOverlay(
  campaign: Campaign,
  fiscal: FiscalBreakdown,
  onSelectTech: (TechNodeDefinition) -> Unit,
  onBoostResearch: () -> Unit,
  onCloseToMap: () -> Unit,
) {
  var openedBranch by remember { mutableStateOf<TechBranch?>(null) }
  var inspectedTech by remember { mutableStateOf<TechNodeDefinition?>(null) }

  BackHandler(enabled = true) {
    when {
      inspectedTech != null -> inspectedTech = null
      openedBranch != null -> openedBranch = null
      else -> onCloseToMap()
    }
  }

  AnimatedContent(
    targetState = openedBranch,
    transitionSpec = { fadeIn() togetherWith fadeOut() },
    label = "research_stage",
  ) { branch ->
    if (branch == null) {
      ResearchCommandHubOverlay(
        campaign = campaign,
        fiscal = fiscal,
        onOpenBranch = { openedBranch = it },
        onBoostResearch = onBoostResearch,
        onClose = onCloseToMap,
      )
    } else {
      TechNexusMatrixScreen(
        branch = branch,
        campaign = campaign,
        fiscal = fiscal,
        onSwitchBranch = { openedBranch = it },
        onInspectNode = { inspectedTech = it },
        onBoostResearch = onBoostResearch,
        onBackToHub = { openedBranch = null },
        onCloseToMap = onCloseToMap,
      )
    }
  }

  val nodeToInspect = inspectedTech
  if (nodeToInspect != null) {
    TechNodeDetailDialog(
      tech = nodeToInspect,
      campaign = campaign,
      fiscal = fiscal,
      onStartOrUpgrade = {
        onSelectTech(nodeToInspect)
        inspectedTech = null
      },
      onBoost = {
        onBoostResearch()
        inspectedTech = null
      },
      onDismiss = { inspectedTech = null },
    )
  }
}

@Composable
private fun ResearchCommandHubOverlay(
  campaign: Campaign,
  fiscal: FiscalBreakdown,
  onOpenBranch: (TechBranch) -> Unit,
  onBoostResearch: () -> Unit,
  onClose: () -> Unit,
) {
  val activeTech = remember(campaign.activeTechId) { GameCatalog.techForId(campaign.activeTechId) }
  val totalUnlocked = GameCatalog.techTree.count { campaign.techLevel(it.id) > 0 }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(ObsidianBackdrop.copy(alpha = 0.72f))
      .clickable(
        interactionSource = remember { MutableInteractionSource() },
        indication = null,
        onClick = onClose,
      ),
    contentAlignment = Alignment.Center,
  ) {
    Surface(
      color = ObsidianSurface.copy(alpha = 0.96f),
      border = BorderStroke(1.dp, ImperialCyan.copy(alpha = 0.40f)),
      shape = RoundedCornerShape(18.dp),
      shadowElevation = 18.dp,
      modifier = Modifier
        .safeDrawingPadding()
        .padding(horizontal = 24.dp, vertical = 14.dp)
        .widthIn(max = 840.dp)
        .clickable(
          interactionSource = remember { MutableInteractionSource() },
          indication = null,
          onClick = {},
        ),
    ) {
      Column(
        modifier = Modifier
          .verticalScroll(rememberScrollState())
          .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        // Sleek Holographic Header
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(
              modifier = Modifier
                .size(38.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(
                  Brush.linearGradient(listOf(ImperialBlue, ImperialCyan.copy(alpha = 0.55f))),
                ),
              contentAlignment = Alignment.Center,
            ) {
              Icon(Icons.Default.Science, contentDescription = null, tint = Color.White, modifier = Modifier.size(20.dp))
            }
            Column {
              Text(
                text = "CENTRO NACIONAL DE I+D",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                color = ImperialGold,
              )
              Text(
                text = "Reserva: ${campaign.researchPoints}🔬 (+${fiscal.sciencePerTurn}/año) • Dominadas: $totalUnlocked/100",
                style = MaterialTheme.typography.labelSmall,
                color = ImperialCyan,
              )
            }
          }

          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (activeTech != null) {
              Surface(
                color = ImperialBlue.copy(alpha = 0.25f),
                border = BorderStroke(1.dp, ImperialCyan.copy(alpha = 0.6f)),
                shape = RoundedCornerShape(10.dp),
              ) {
                Row(
                  modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp),
                  verticalAlignment = Alignment.CenterVertically,
                  horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                  Text(
                    text = "${activeTech.titleEs} (${campaign.activeTechProgress}/${activeTech.scienceCost})",
                    style = MaterialTheme.typography.labelSmall,
                    color = Color.White,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                  )
                  Surface(
                    onClick = onBoostResearch,
                    color = ImperialGold,
                    shape = RoundedCornerShape(6.dp),
                    modifier = Modifier.testTag("hub_boost_research_btn"),
                  ) {
                    Text(
                      text = "+45🔬 160M",
                      style = MaterialTheme.typography.labelSmall,
                      fontWeight = FontWeight.Bold,
                      color = Color.Black,
                      modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                    )
                  }
                }
              }
            }

            OutlinedButton(
              onClick = onClose,
              border = BorderStroke(1.dp, BorderGlass),
              contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
              shape = RoundedCornerShape(10.dp),
              modifier = Modifier.minimumInteractiveComponentSize().testTag("research_hub_close_btn"),
            ) {
              Icon(Icons.Default.Close, contentDescription = "Cerrar", tint = Color.White, modifier = Modifier.size(16.dp))
              Spacer(Modifier.width(4.dp))
              Text("Mapa", style = MaterialTheme.typography.labelSmall, color = Color.White)
            }
          }
        }

        // Original 2x2 Cinematic Dark Command Cards Grid
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
          val pairs = GameCatalog.techBranchMetas.chunked(2)
          pairs.forEach { rowItems ->
            Row(
              modifier = Modifier.fillMaxWidth().height(114.dp),
              horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
              rowItems.forEach { meta ->
                val nodesInBranch = GameCatalog.techTree.filter { it.branch == meta.branch }
                val unlockedCount = nodesInBranch.count { campaign.techLevel(it.id) > 0 }
                val levelSum = nodesInBranch.sumOf { campaign.techLevel(it.id) }
                val accentColor = branchAccentColor(meta.branch)

                Surface(
                  onClick = { onOpenBranch(meta.branch) },
                  color = ObsidianNodeBg,
                  border = BorderStroke(1.dp, accentColor.copy(alpha = 0.55f)),
                  shape = RoundedCornerShape(14.dp),
                  shadowElevation = 6.dp,
                  modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .testTag("research_branch_card_${meta.branch.name}"),
                ) {
                  Row(modifier = Modifier.fillMaxSize()) {
                    // Left visual artwork pane with smooth horizontal blend
                    Box(modifier = Modifier.width(114.dp).fillMaxHeight()) {
                      Image(
                        painter = painterResource(id = meta.imageRes),
                        contentDescription = meta.branch.titleEs,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize(),
                      )
                      Box(
                        modifier = Modifier
                          .fillMaxSize()
                          .background(
                            Brush.horizontalGradient(
                              colors = listOf(Color.Transparent, ObsidianNodeBg),
                              startX = 95f,
                            ),
                          ),
                      )
                    }

                    // Right telemetry & progress column
                    Column(
                      modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                      verticalArrangement = Arrangement.SpaceBetween,
                    ) {
                      Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                      ) {
                        Text(
                          text = meta.branch.titleEs,
                          style = MaterialTheme.typography.titleMedium,
                          fontWeight = FontWeight.Bold,
                          color = Color.White,
                          maxLines = 1,
                          overflow = TextOverflow.Ellipsis,
                          modifier = Modifier.weight(1f),
                        )
                        Surface(
                          color = accentColor.copy(alpha = 0.18f),
                          border = BorderStroke(1.dp, accentColor.copy(alpha = 0.5f)),
                          shape = RoundedCornerShape(6.dp),
                        ) {
                          Text(
                            text = "$unlockedCount/${nodesInBranch.size}",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = accentColor,
                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp),
                          )
                        }
                      }

                      Text(
                        text = meta.branch.subtitleEs,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                      )

                      Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        LinearProgressIndicator(
                          progress = { (levelSum.toFloat() / (nodesInBranch.size * 5f)).coerceIn(0f, 1f) },
                          color = accentColor,
                          trackColor = ObsidianBackdrop,
                          modifier = Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(3.dp)),
                        )
                        Row(
                          modifier = Modifier.fillMaxWidth(),
                          horizontalArrangement = Arrangement.SpaceBetween,
                          verticalAlignment = Alignment.CenterVertically,
                        ) {
                          Text(
                            text = "Maestría: $levelSum/${nodesInBranch.size * 5}",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                          )
                          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                            Text(
                              text = "Explorar",
                              style = MaterialTheme.typography.labelSmall,
                              fontWeight = FontWeight.SemiBold,
                              color = accentColor,
                            )
                            Icon(
                              imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                              contentDescription = null,
                              tint = accentColor,
                              modifier = Modifier.size(13.dp),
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
        }
      }
    }
  }
}

@Composable
private fun TechNexusMatrixScreen(
  branch: TechBranch,
  campaign: Campaign,
  fiscal: FiscalBreakdown,
  onSwitchBranch: (TechBranch) -> Unit,
  onInspectNode: (TechNodeDefinition) -> Unit,
  onBoostResearch: () -> Unit,
  onBackToHub: () -> Unit,
  onCloseToMap: () -> Unit,
) {
  val branchNodes = remember(branch) { GameCatalog.techTree.filter { it.branch == branch } }
  val activeTech = remember(campaign.activeTechId) { GameCatalog.techForId(campaign.activeTechId) }
  val accentColor = branchAccentColor(branch)

  val trackNames = remember(branch) { trackLabelsFor(branch) }
  val trackLabelWidth = 88.dp
  val cardWidth = 178.dp
  val cardHeight = 76.dp
  val hGap = 22.dp
  val vGap = 12.dp

  val gridHorizontalScroll = rememberScrollState()
  val gridVerticalScroll = rememberScrollState()

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(
        Brush.radialGradient(
          colors = listOf(Color(0xFF111D34), ObsidianBackdrop),
        ),
      ),
  ) {
    // Subtle dark telemetry coordinate grid
    Canvas(modifier = Modifier.fillMaxSize()) {
      val step = 42.dp.toPx()
      var x = 0f
      while (x < size.width) {
        drawLine(
          color = ImperialCyan.copy(alpha = 0.05f),
          start = Offset(x, 0f),
          end = Offset(x, size.height),
          strokeWidth = 1f,
        )
        x += step
      }
      var y = 0f
      while (y < size.height) {
        drawLine(
          color = ImperialCyan.copy(alpha = 0.05f),
          start = Offset(0f, y),
          end = Offset(size.width, y),
          strokeWidth = 1f,
        )
        y += step
      }
    }

    Column(
      modifier = Modifier
        .fillMaxSize()
        .safeDrawingPadding()
        .padding(horizontal = 12.dp, vertical = 8.dp),
    ) {
      // Top Holographic Command Strip with Instant Branch Switchers
      Surface(
        color = ObsidianSurface.copy(alpha = 0.94f),
        border = BorderStroke(1.dp, BorderGlass),
        shape = RoundedCornerShape(12.dp),
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 8.dp, vertical = 6.dp),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            modifier = Modifier.weight(1f).horizontalScroll(rememberScrollState()),
          ) {
            OutlinedButton(
              onClick = onBackToHub,
              border = BorderStroke(1.dp, BorderGlass),
              contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
              shape = RoundedCornerShape(8.dp),
              modifier = Modifier.minimumInteractiveComponentSize().testTag("research_grid_back_btn"),
            ) {
              Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Volver", tint = ImperialCyan, modifier = Modifier.size(15.dp))
              Spacer(Modifier.width(4.dp))
              Text("Ramas", style = MaterialTheme.typography.labelSmall, color = Color.White)
            }

            GameCatalog.techBranchMetas.forEach { meta ->
              val isSelected = meta.branch == branch
              val bAccent = branchAccentColor(meta.branch)
              val shortLabel = when (meta.branch) {
                TechBranch.ECONOMY -> "Economía"
                TechBranch.WAR -> "Guerra"
                TechBranch.DIPLOMACY -> "Diplomacia"
                TechBranch.SPACE -> "Espacio"
              }
              val done = GameCatalog.techTree.count { it.branch == meta.branch && campaign.techLevel(it.id) > 0 }
              Surface(
                onClick = { onSwitchBranch(meta.branch) },
                color = if (isSelected) bAccent.copy(alpha = 0.22f) else CommandSurface.copy(alpha = 0.7f),
                border = BorderStroke(1.dp, if (isSelected) bAccent else BorderGlass),
                shape = RoundedCornerShape(8.dp),
                modifier = Modifier.testTag("switch_branch_${meta.branch.name}"),
              ) {
                Row(
                  modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp),
                  verticalAlignment = Alignment.CenterVertically,
                  horizontalArrangement = Arrangement.spacedBy(5.dp),
                ) {
                  Text(
                    text = shortLabel,
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                    color = if (isSelected) Color.White else MaterialTheme.colorScheme.onSurfaceVariant,
                  )
                  Text(
                    text = "$done/25",
                    style = MaterialTheme.typography.labelSmall,
                    color = bAccent,
                  )
                }
              }
            }
          }

          Spacer(Modifier.width(8.dp))

          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Surface(
              color = CommandSurface,
              border = BorderStroke(1.dp, ImperialCyan.copy(alpha = 0.5f)),
              shape = RoundedCornerShape(8.dp),
            ) {
              Text(
                text = "${campaign.researchPoints}🔬 (+${fiscal.sciencePerTurn}/año)",
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.Bold,
                color = ImperialCyan,
                modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp),
              )
            }

            if (activeTech != null) {
              Surface(
                onClick = onBoostResearch,
                color = ImperialGold,
                shape = RoundedCornerShape(8.dp),
                modifier = Modifier.testTag("grid_boost_research_btn"),
              ) {
                Text(
                  text = "${activeTech.titleEs} ${campaign.activeTechProgress}/${activeTech.scienceCost} • +45🔬 (160M)",
                  style = MaterialTheme.typography.labelSmall,
                  fontWeight = FontWeight.Bold,
                  color = Color.Black,
                  maxLines = 1,
                  modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
                )
              }
            }

            IconButton(
              onClick = onCloseToMap,
              modifier = Modifier.size(36.dp).minimumInteractiveComponentSize().testTag("grid_close_map_btn"),
            ) {
              Icon(Icons.Default.Close, contentDescription = "Cerrar al mapa", tint = Color.White, modifier = Modifier.size(18.dp))
            }
          }
        }
      }

      Spacer(Modifier.height(8.dp))

      // Scrollable Tier Headers + 5 Specialization Tracks
      Box(
        modifier = Modifier
          .weight(1f)
          .fillMaxWidth()
          .horizontalScroll(gridHorizontalScroll)
          .verticalScroll(gridVerticalScroll),
      ) {
        val totalGridWidth = trackLabelWidth + 10.dp + cardWidth * 5 + hGap * 4 + 16.dp
        val totalRowsHeight = cardHeight * 5 + vGap * 4

        Column(
          modifier = Modifier.width(totalGridWidth).padding(horizontal = 6.dp, vertical = 4.dp),
          verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          // Tier Column Headers (Fase I .. Fase V)
          Row(
            modifier = Modifier.padding(start = trackLabelWidth + 10.dp),
            horizontalArrangement = Arrangement.spacedBy(hGap),
          ) {
            listOf(
              Triple("FASE I", "48🔬", tierAccent(1)),
              Triple("FASE II", "95🔬", tierAccent(2)),
              Triple("FASE III", "190🔬", tierAccent(3)),
              Triple("FASE IV", "380🔬", tierAccent(4)),
              Triple("FASE V", "760🔬", tierAccent(5)),
            ).forEach { (phase, costLabel, color) ->
              Surface(
                color = ObsidianSurface.copy(alpha = 0.85f),
                border = BorderStroke(1.dp, color.copy(alpha = 0.45f)),
                shape = RoundedCornerShape(8.dp),
                modifier = Modifier.width(cardWidth),
              ) {
                Row(
                  modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                  horizontalArrangement = Arrangement.SpaceBetween,
                  verticalAlignment = Alignment.CenterVertically,
                ) {
                  Text(phase, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = color)
                  Text(costLabel, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
              }
            }
          }

          // Specialization Tracks (5 horizontal glowing circuit rows)
          Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            // Left Track Labels
            Column(verticalArrangement = Arrangement.spacedBy(vGap)) {
              for (row in 0 until 5) {
                Surface(
                  color = ObsidianSurface.copy(alpha = 0.85f),
                  border = BorderStroke(1.dp, accentColor.copy(alpha = 0.30f)),
                  shape = RoundedCornerShape(10.dp),
                  modifier = Modifier.size(trackLabelWidth, cardHeight),
                ) {
                  Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(6.dp)) {
                    Text(
                      text = trackNames.getOrElse(row) { "Línea ${row + 1}" },
                      style = MaterialTheme.typography.labelSmall,
                      fontWeight = FontWeight.SemiBold,
                      color = accentColor,
                      maxLines = 2,
                      overflow = TextOverflow.Ellipsis,
                    )
                  }
                }
              }
            }

            // Connected 5x5 Cards + Horizontal Glowing Circuit Connectors
            Box(modifier = Modifier.size(cardWidth * 5 + hGap * 4, totalRowsHeight)) {
              Canvas(modifier = Modifier.fillMaxSize()) {
                val cw = cardWidth.toPx()
                val ch = cardHeight.toPx()
                val hg = hGap.toPx()
                val vg = vGap.toPx()

                for (row in 0 until 5) {
                  val cy = row * (ch + vg) + ch / 2f
                  for (col in 0 until 4) {
                    val leftNode = branchNodes.firstOrNull { it.row == row && it.tier == col + 1 }
                    val unlocked = leftNode != null && campaign.techLevel(leftNode.id) > 0
                    val x1 = col * (cw + hg) + cw
                    val x2 = (col + 1) * (cw + hg)
                    drawLine(
                      color = if (unlocked) EmeraldAlly else Color(0xFF283A5A),
                      start = Offset(x1, cy),
                      end = Offset(x2, cy),
                      strokeWidth = if (unlocked) 5f else 3f,
                      cap = StrokeCap.Round,
                    )
                    // Midpoint node dot
                    drawCircle(
                      color = if (unlocked) ImperialCyan else Color(0xFF3E557E),
                      radius = if (unlocked) 4.5f else 3f,
                      center = Offset((x1 + x2) / 2f, cy),
                    )
                  }
                }
              }

              Column(verticalArrangement = Arrangement.spacedBy(vGap)) {
                for (row in 0 until 5) {
                  Row(horizontalArrangement = Arrangement.spacedBy(hGap)) {
                    for (tier in 1..5) {
                      val tech = branchNodes.firstOrNull { it.row == row && it.tier == tier }
                      if (tech != null) {
                        val lvl = campaign.techLevel(tech.id)
                        val isActive = campaign.activeTechId == tech.id
                        val prereqMet = tech.prerequisiteId == null || campaign.techLevel(tech.prerequisiteId) >= 1

                        HolographicTechNodeCard(
                          tech = tech,
                          level = lvl,
                          isActive = isActive,
                          activeProgress = if (isActive) campaign.activeTechProgress else 0L,
                          prereqMet = prereqMet,
                          onClick = { onInspectNode(tech) },
                          modifier = Modifier.size(cardWidth, cardHeight),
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
    }
  }
}

@Composable
private fun HolographicTechNodeCard(
  tech: TechNodeDefinition,
  level: Int,
  isActive: Boolean,
  activeProgress: Long,
  prereqMet: Boolean,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val tierColor = tierAccent(tech.tier)
  val bg = when {
    isActive -> ObsidianNodeActive
    level > 0 -> ObsidianNodeUnlocked
    prereqMet -> ObsidianNodeBg
    else -> ObsidianNodeLocked
  }
  val borderColor = when {
    isActive -> ImperialCyan
    level >= tech.maxLevel -> ImperialGold
    level > 0 -> EmeraldAlly
    prereqMet -> tierColor.copy(alpha = 0.65f)
    else -> BorderGlass
  }

  Surface(
    onClick = onClick,
    color = bg,
    border = BorderStroke(if (isActive || level > 0) 1.5.dp else 1.dp, borderColor),
    shape = RoundedCornerShape(10.dp),
    shadowElevation = if (isActive) 8.dp else 2.dp,
    modifier = modifier
      .alpha(if (prereqMet || level > 0 || isActive) 1f else 0.62f)
      .testTag("matrix_node_${tech.id}"),
  ) {
    Column(
      modifier = Modifier.fillMaxSize().padding(horizontal = 8.dp, vertical = 6.dp),
      verticalArrangement = Arrangement.SpaceBetween,
    ) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(7.dp),
      ) {
        Box(
          modifier = Modifier
            .size(30.dp)
            .clip(CircleShape)
            .background(tierColor.copy(alpha = 0.20f)),
          contentAlignment = Alignment.Center,
        ) {
          Icon(
            imageVector = techIconFor(tech),
            contentDescription = tech.titleEs,
            tint = if (level > 0 || isActive) tierColor else tierColor.copy(alpha = 0.85f),
            modifier = Modifier.size(17.dp),
          )
        }
        Column(modifier = Modifier.weight(1f)) {
          Text(
            text = tech.titleEs,
            style = MaterialTheme.typography.labelSmall.copy(fontSize = 11.sp, lineHeight = 13.sp),
            fontWeight = FontWeight.SemiBold,
            color = Color.White,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
          )
          Text(
            text = compactBonusTag(tech),
            style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
            color = if (level > 0) EmeraldAlly else ImperialCyan.copy(alpha = 0.85f),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
          )
        }
      }

      if (isActive) {
        LinearProgressIndicator(
          progress = { (activeProgress.toFloat() / tech.scienceCost.coerceAtLeast(1L)).coerceIn(0f, 1f) },
          color = ImperialCyan,
          trackColor = ObsidianBackdrop,
          modifier = Modifier.fillMaxWidth().height(4.dp).clip(RoundedCornerShape(2.dp)),
        )
      }

      // Segmented 5-pip mastery bar + numeric counter
      Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
      ) {
        Row(horizontalArrangement = Arrangement.spacedBy(3.dp), verticalAlignment = Alignment.CenterVertically) {
          for (pip in 1..tech.maxLevel) {
            Box(
              modifier = Modifier
                .width(14.dp)
                .height(4.dp)
                .clip(RoundedCornerShape(2.dp))
                .background(
                  when {
                    pip <= level -> EmeraldAlly
                    isActive && pip == level + 1 -> ImperialCyan
                    else -> Color(0xFF283754)
                  },
                ),
            )
          }
        }
        Text(
          text = if (isActive) "$activeProgress/${tech.scienceCost}" else "${tech.scienceCost}🔬 • $level/${tech.maxLevel}",
          style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
          color = if (level >= tech.maxLevel) ImperialGold else MaterialTheme.colorScheme.onSurfaceVariant,
        )
      }
    }
  }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun TechNodeDetailDialog(
  tech: TechNodeDefinition,
  campaign: Campaign,
  fiscal: FiscalBreakdown,
  onStartOrUpgrade: () -> Unit,
  onBoost: () -> Unit,
  onDismiss: () -> Unit,
) {
  val level = campaign.techLevel(tech.id)
  val isActive = campaign.activeTechId == tech.id
  val prereq = GameCatalog.techForId(tech.prerequisiteId)
  val prereqMet = prereq == null || campaign.techLevel(prereq.id) >= 1
  val activeProg = if (isActive) campaign.activeTechProgress else 0L
  val canInstantComplete = prereqMet && level < tech.maxLevel && (activeProg + campaign.researchPoints >= tech.scienceCost)
  val tierColor = tierAccent(tech.tier)

  Dialog(onDismissRequest = onDismiss) {
    Surface(
      color = ObsidianSurface,
      border = BorderStroke(1.5.dp, tierColor.copy(alpha = 0.8f)),
      shape = RoundedCornerShape(16.dp),
      shadowElevation = 14.dp,
      modifier = Modifier.widthIn(max = 460.dp),
    ) {
      Column(
        modifier = Modifier
          .verticalScroll(rememberScrollState())
          .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.weight(1f)) {
            Box(
              modifier = Modifier
                .size(40.dp)
                .clip(CircleShape)
                .background(tierColor.copy(alpha = 0.22f)),
              contentAlignment = Alignment.Center,
            ) {
              Icon(techIconFor(tech), contentDescription = tech.titleEs, tint = tierColor, modifier = Modifier.size(22.dp))
            }
            Column {
              Text(
                text = "${tech.branch.titleEs} • Fase ${romanTier(tech.tier)}",
                style = MaterialTheme.typography.labelSmall,
                color = ImperialCyan,
              )
              Text(
                text = tech.titleEs,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                color = ImperialGold,
              )
            }
          }
          IconButton(onClick = onDismiss, modifier = Modifier.minimumInteractiveComponentSize()) {
            Icon(Icons.Default.Close, contentDescription = "Cerrar", tint = MaterialTheme.colorScheme.onSurfaceVariant)
          }
        }

        Surface(color = CommandSurface, shape = RoundedCornerShape(10.dp)) {
          Column(modifier = Modifier.fillMaxWidth().padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
              Text("Nivel de maestría", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
              Text("Nivel $level / ${tech.maxLevel}", style = MaterialTheme.typography.labelMedium, color = EmeraldAlly)
            }
            LinearProgressIndicator(
              progress = { level.toFloat() / tech.maxLevel },
              color = EmeraldAlly,
              trackColor = ObsidianBackdrop,
              modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(4.dp)),
            )
            Text(tech.summaryEs, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurface)
          }
        }

        val pills = buildList {
          if (tech.gdpBonus > 0) add("+${tech.gdpBonus}M PIB/nv")
          if (tech.sciencePerTurnBonus > 0) add("+${tech.sciencePerTurnBonus}🔬/año/nv")
          if (tech.energyPerTurnBonus > 0) add("+${tech.energyPerTurnBonus}⚡/año/nv")
          if (tech.mineralsPerTurnBonus > 0) add("+${tech.mineralsPerTurnBonus}⛏️/año/nv")
          if (tech.foodPerTurnBonus > 0) add("+${tech.foodPerTurnBonus}🌾/año/nv")
          if (tech.militaryBonus > 0) add("+${tech.militaryBonus} Militar/nv")
          if (tech.diplomacyPerTurnBonus > 0) add("+${tech.diplomacyPerTurnBonus}🕊️/año/nv")
          if (tech.stabilityDelta > 0) add("+${tech.stabilityDelta}% Estab./nv")
          if (tech.approvalDelta > 0) add("+${tech.approvalDelta}% Aprob./nv")
          if (tech.conquestDiscountPct > 0) add("-${tech.conquestDiscountPct}% costo asalto/nv")
        }
        if (pills.isNotEmpty()) {
          FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            pills.forEach { pill ->
              Surface(color = ImperialBlue.copy(alpha = 0.28f), shape = RoundedCornerShape(6.dp)) {
                Text(pill, style = MaterialTheme.typography.labelSmall, color = ImperialCyan, modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp))
              }
            }
          }
        }

        if (prereq != null) {
          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Icon(
              imageVector = if (prereqMet) Icons.Default.CheckCircle else Icons.Default.Lock,
              contentDescription = null,
              tint = if (prereqMet) EmeraldAlly else CrimsonRival,
              modifier = Modifier.size(16.dp),
            )
            Text(
              text = if (prereqMet) "Requisito cumplido: ${prereq.titleEs} (Nv.1+)" else "Requiere investigar primero: ${prereq.titleEs} (Nv.1)",
              style = MaterialTheme.typography.labelSmall,
              color = if (prereqMet) EmeraldAlly else CrimsonRival,
            )
          }
        }

        if (isActive) {
          val remaining = (tech.scienceCost - activeProg).coerceAtLeast(0L)
          val turnsLeft = ((remaining + fiscal.sciencePerTurn - 1L) / fiscal.sciencePerTurn.coerceAtLeast(1L)).coerceAtLeast(1L)
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Text(
              text = "En curso: $activeProg / ${tech.scienceCost} pts (~$turnsLeft año(s))",
              style = MaterialTheme.typography.labelSmall,
              color = ImperialCyan,
            )
            OutlinedButton(
              onClick = onBoost,
              border = BorderStroke(1.dp, ImperialGold),
              contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
              shape = RoundedCornerShape(8.dp),
              modifier = Modifier.minimumInteractiveComponentSize().testTag("detail_boost_btn"),
            ) {
              Icon(Icons.Default.AutoAwesome, contentDescription = null, tint = ImperialGold, modifier = Modifier.size(14.dp))
              Spacer(Modifier.width(4.dp))
              Text("+45🔬 (160M)", style = MaterialTheme.typography.labelSmall, color = ImperialGold)
            }
          }
        }

        Button(
          onClick = onStartOrUpgrade,
          enabled = prereqMet && level < tech.maxLevel,
          colors = ButtonDefaults.buttonColors(
            containerColor = if (canInstantComplete) EmeraldAlly else ImperialBlue,
          ),
          shape = RoundedCornerShape(10.dp),
          modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize().testTag("detail_research_action_btn"),
        ) {
          Icon(
            imageVector = when {
              level >= tech.maxLevel -> Icons.Default.Verified
              isActive && !canInstantComplete -> Icons.Default.HourglassTop
              else -> Icons.Default.Science
            },
            contentDescription = null,
            modifier = Modifier.size(18.dp),
          )
          Spacer(Modifier.width(8.dp))
          Text(
            text = when {
              level >= tech.maxLevel -> "Nivel Máximo Alcanzado (5/5)"
              !prereqMet -> "Bloqueado (Investiga el nivel anterior)"
              canInstantComplete -> "Investigar Nv.${level + 1} (${tech.scienceCost}🔬)"
              isActive -> "Investigación Activa ($activeProg/${tech.scienceCost}🔬)"
              else -> "Iniciar Nv.${level + 1} (${tech.scienceCost}🔬)"
            },
            style = MaterialTheme.typography.labelLarge,
          )
        }
      }
    }
  }
}

private fun branchAccentColor(branch: TechBranch): Color = when (branch) {
  TechBranch.ECONOMY -> ImperialGold
  TechBranch.WAR -> CrimsonRival
  TechBranch.DIPLOMACY -> EmeraldAlly
  TechBranch.SPACE -> ImperialCyan
}

private fun trackLabelsFor(branch: TechBranch): List<String> = when (branch) {
  TechBranch.ECONOMY -> listOf("Reservas", "Industria", "Críticos", "Energía", "Agro")
  TechBranch.WAR -> listOf("Infantería", "Artillería", "Armada", "Misiles", "Intel")
  TechBranch.DIPLOMACY -> listOf("Consular", "Liderazgo", "Pactos", "Instituc.", "Cultura")
  TechBranch.SPACE -> listOf("Cohetes", "Satélites", "Estación", "Luna", "Marte")
}

private fun compactBonusTag(tech: TechNodeDefinition): String = when {
  tech.gdpBonus > 0 -> "+${tech.gdpBonus}M PIB/nv"
  tech.militaryBonus > 0 -> "+${tech.militaryBonus} Militar/nv"
  tech.sciencePerTurnBonus > 0 -> "+${tech.sciencePerTurnBonus}🔬/año"
  tech.energyPerTurnBonus > 0 -> "+${tech.energyPerTurnBonus}⚡/año"
  tech.mineralsPerTurnBonus > 0 -> "+${tech.mineralsPerTurnBonus}⛏️/año"
  tech.foodPerTurnBonus > 0 -> "+${tech.foodPerTurnBonus}🌾/año"
  tech.diplomacyPerTurnBonus > 0 -> "+${tech.diplomacyPerTurnBonus}🕊️/año"
  tech.stabilityDelta > 0 -> "+${tech.stabilityDelta}% Estab."
  tech.approvalDelta > 0 -> "+${tech.approvalDelta}% Aprob."
  else -> "Mejora estatal"
}

private fun romanTier(tier: Int): String = when (tier) {
  1 -> "I"
  2 -> "II"
  3 -> "III"
  4 -> "IV"
  else -> "V"
}

private fun tierAccent(tier: Int): Color = when (tier) {
  1 -> ImperialCyan
  2 -> EmeraldAlly
  3 -> Color(0xFF60A5FA)
  4 -> Color(0xFFC084FC)
  else -> ImperialGold
}

private fun techIconFor(tech: TechNodeDefinition): ImageVector = when {
  tech.id.contains("sawmill") || tech.id.contains("timber") -> Icons.Default.Forest
  tech.id.contains("gold") || tech.id.contains("value") || tech.id.contains("tax") || tech.id.contains("favorable") -> Icons.Default.AccountBalance
  tech.id.contains("concrete") || tech.id.contains("rubber") || tech.id.contains("infra") -> Icons.Default.Factory
  tech.id.contains("antarctica") -> Icons.Default.Terrain
  tech.id.contains("rare") || tech.id.contains("uranium") || tech.id.contains("iron") || tech.id.contains("asteroid") -> Icons.Default.Diamond
  tech.id.contains("oil") || tech.id.contains("petroleum") -> Icons.Default.OilBarrel
  tech.id.contains("nuclear") || tech.id.contains("electric") -> Icons.Default.Bolt
  tech.id.contains("hydro") -> Icons.Default.WaterDrop
  tech.id.contains("food") || tech.id.contains("feasts") -> Icons.Default.Spa
  tech.id.contains("officer") || tech.id.contains("unity") || tech.id.contains("officials") -> Icons.Default.MilitaryTech
  tech.id.contains("exo") || tech.id.contains("armor") || tech.id.contains("tungsten") -> Icons.Default.Shield
  tech.id.contains("laser") || tech.id.contains("precision") || tech.id.contains("152mm") || tech.id.contains("122mm") || tech.id.contains("30mm") || tech.id.contains("23mm") -> Icons.Default.MyLocation
  tech.id.contains("torpedo") || tech.id.contains("naval") -> Icons.Default.DirectionsBoat
  tech.id.contains("hypersonic") || tech.id.contains("ballistic") || tech.id.contains("interceptor") -> Icons.Default.RocketLaunch
  tech.id.contains("heavy_lift") || tech.id.contains("logistics") -> Icons.Default.LocalShipping
  tech.id.contains("counterintel") || tech.id.contains("sabotage") || tech.id.contains("trap") -> Icons.Default.Security
  tech.id.contains("funding") || tech.id.contains("strat_center") || tech.id.contains("bases") -> Icons.Default.Hardware
  tech.id.contains("embassy") || tech.id.contains("foreign") || tech.id.contains("rule_of_law") -> Icons.Default.Gavel
  tech.id.contains("negotiator") || tech.id.contains("manners") || tech.id.contains("trust") || tech.id.contains("respect") -> Icons.Default.Handshake
  tech.id.contains("majority") || tech.id.contains("influence") || tech.id.contains("welcome") || tech.id.contains("traditions") -> Icons.Default.Groups
  tech.id.contains("medicine") -> Icons.Default.HealthAndSafety
  tech.id.contains("academy") -> Icons.Default.School
  tech.id.contains("tourist") || tech.id.contains("intl") || tech.id.contains("peacetime") || tech.id.contains("dominant") || tech.id.contains("best") -> Icons.Default.Public
  tech.id.contains("winners") || tech.id.contains("work") -> Icons.Default.Star
  tech.id.contains("mobilization") || tech.id.contains("solution") || tech.id.contains("feared") -> Icons.Default.Flag
  tech.id.contains("rocket") || tech.id.contains("launch") || tech.id.contains("prop") || tech.id.contains("drive") || tech.id.contains("ion") -> Icons.Default.RocketLaunch
  tech.id.contains("sat") || tech.id.contains("gps") || tech.id.contains("comms") || tech.id.contains("deep") -> Icons.Default.SatelliteAlt
  tech.id.contains("solar") -> Icons.Default.SolarPower
  tech.id.contains("shield") -> Icons.Default.Security
  tech.id.contains("station") || tech.id.contains("agency") || tech.id.contains("shipyard") -> Icons.Default.FlightTakeoff
  tech.id.contains("lunar") || tech.id.contains("mars") || tech.id.contains("interplanetary") -> Icons.Default.Explore
  else -> Icons.Default.Build
}
