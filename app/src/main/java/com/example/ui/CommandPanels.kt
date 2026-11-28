package com.example.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Construction
import androidx.compose.material.icons.filled.Diamond
import androidx.compose.material.icons.filled.FlightTakeoff
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.Handshake
import androidx.compose.material.icons.filled.MilitaryTech
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Spa
import androidx.compose.material.icons.filled.Terrain
import androidx.compose.material.icons.filled.TrendingUp
import androidx.compose.material.icons.filled.VolunteerActivism
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import com.example.R
import com.example.data.Campaign
import com.example.data.DecreeDefinition
import com.example.data.EventChoice
import com.example.data.Faction
import com.example.data.FiscalBreakdown
import com.example.data.GameCatalog
import com.example.data.ManagedProvince
import com.example.data.NationalEvent
import com.example.data.SelectedProvinceInfo
import com.example.data.TaxRate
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
fun EconomyPanel(
  campaign: Campaign,
  fiscal: FiscalBreakdown,
  onSetTaxRate: (TaxRate) -> Unit,
  onUpgradeBudget: (BudgetCategory) -> Unit,
  onExportResource: (String) -> Unit,
  onImportResource: (String) -> Unit,
) {
  val currentTax = TaxRate.fromWire(campaign.taxRate)

  LazyColumn(
    verticalArrangement = Arrangement.spacedBy(10.dp),
    contentPadding = PaddingValues(bottom = 12.dp),
  ) {
    item {
      BranchArtworkBanner(
        imageRes = R.drawable.img_branch_resources,
        title = "Economía y Recursos",
        subtitle = "Tesoro, mercado estratégico y 7 sectores estatales",
        badgeText = "${if (fiscal.netIncome >= 0) "+" else ""}${fiscal.netIncome}M / año",
      )
    }

    item {
      Card(
        colors = CardDefaults.cardColors(containerColor = CommandSurface.copy(alpha = 0.88f)),
        border = BorderStroke(1.dp, BorderGlass),
        shape = RoundedCornerShape(10.dp),
      ) {
        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
          LedgerLine("PIB Base + Provincias", "+${fiscal.baseGdp + fiscal.provinceDevBonus}M", ImperialCyan)
          LedgerLine("Tech e Industria + Decretos", "+${fiscal.techGdpBonus + fiscal.decreeBonus}M", EmeraldAlly)
          LedgerLine("Comercio con Aliados", "+${fiscal.allianceTradeBonus}M", EmeraldAlly)
          LedgerLine("Bruto con Impuestos (${currentTax.labelEs})", "+${fiscal.taxAdjustedGross}M", Color.White)
          LedgerLine("Gasto 7 Sectores y Ejército", "-${fiscal.ministryUpkeep + fiscal.militaryUpkeep}M", CrimsonRival)
          HorizontalDivider(color = BorderGlass, modifier = Modifier.padding(vertical = 2.dp))
          LedgerLine(
            "Balance Neto Anual",
            "${if (fiscal.netIncome >= 0) "+" else ""}${fiscal.netIncome}M",
            if (fiscal.netIncome >= 0) EmeraldAlly else CrimsonRival,
          )
        }
      }
    }

    item {
      Text("Almacén y Comercio de Recursos", style = MaterialTheme.typography.titleSmall, color = ImperialGold)
      Spacer(Modifier.height(4.dp))
      Card(
        colors = CardDefaults.cardColors(containerColor = CommandSurface.copy(alpha = 0.88f)),
        border = BorderStroke(1.dp, BorderGlass),
        shape = RoundedCornerShape(10.dp),
      ) {
        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
          ResourceMarketRow(
            icon = Icons.Default.Bolt,
            iconTint = ImperialGold,
            label = "Energía",
            stock = campaign.energyStock,
            netPerTurn = fiscal.energyNet,
            exportGain = 145L,
            importCost = 130L,
            resourceKey = "ENERGY",
            onExport = { onExportResource("ENERGY") },
            onImport = { onImportResource("ENERGY") },
          )
          HorizontalDivider(color = BorderGlass)
          ResourceMarketRow(
            icon = Icons.Default.Diamond,
            iconTint = ImperialCyan,
            label = "Minerales",
            stock = campaign.mineralsStock,
            netPerTurn = fiscal.mineralsNet,
            exportGain = 165L,
            importCost = 150L,
            resourceKey = "MINERALS",
            onExport = { onExportResource("MINERALS") },
            onImport = { onImportResource("MINERALS") },
          )
          HorizontalDivider(color = BorderGlass)
          ResourceMarketRow(
            icon = Icons.Default.Spa,
            iconTint = EmeraldAlly,
            label = "Alimentos",
            stock = campaign.foodStock,
            netPerTurn = fiscal.foodNet,
            exportGain = 125L,
            importCost = 120L,
            resourceKey = "FOOD",
            onExport = { onExportResource("FOOD") },
            onImport = { onImportResource("FOOD") },
          )
        }
      }
    }

    item {
      Text("Carga Impositiva", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
      Spacer(Modifier.height(4.dp))
      Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
        TaxRate.entries.forEach { rate ->
          FilterChip(
            selected = currentTax == rate,
            onClick = { onSetTaxRate(rate) },
            label = { Text(rate.name.lowercase().replaceFirstChar { it.uppercase() }, style = MaterialTheme.typography.labelSmall) },
            colors = FilterChipDefaults.filterChipColors(
              selectedContainerColor = ImperialBlue,
              selectedLabelColor = MaterialTheme.colorScheme.onPrimaryContainer,
            ),
            modifier = Modifier.weight(1f).testTag("tax_chip_${rate.name}"),
          )
        }
      }
      Text(
        text = "${currentTax.labelEs} • Aprobación ${if (currentTax.approvalDeltaPerTurn >= 0) "+" else ""}${currentTax.approvalDeltaPerTurn}%/turno",
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
      )
    }

    item {
      HorizontalDivider(color = BorderGlass)
      Spacer(Modifier.height(4.dp))
      Text("Sectores Estratégicos Nacionales", style = MaterialTheme.typography.titleSmall, color = ImperialGold)
    }

    item {
      BudgetUpgradeCard(
        title = "Infraestructura y Comercio",
        level = campaign.infraLevel,
        effect = "+22M PIB base y +3⚡/año",
        categoryTag = BudgetCategory.INFRA.name,
        onUpgrade = { onUpgradeBudget(BudgetCategory.INFRA) },
      )
    }
    item {
      BudgetUpgradeCard(
        title = "Industria y Minería",
        level = campaign.industryLevel,
        effect = "+18M PIB, +20M bruto y +6⛏️/año",
        categoryTag = BudgetCategory.INDUSTRY.name,
        onUpgrade = { onUpgradeBudget(BudgetCategory.INDUSTRY) },
      )
    }
    item {
      BudgetUpgradeCard(
        title = "Ciencia e Institutos I+D",
        level = campaign.researchLevel,
        effect = "+10 Ciencia/año y +15🔬 inmediatos",
        categoryTag = BudgetCategory.RESEARCH.name,
        onUpgrade = { onUpgradeBudget(BudgetCategory.RESEARCH) },
      )
    }
    item {
      BudgetUpgradeCard(
        title = "Educación y Universidades",
        level = campaign.educationLevel,
        effect = "+5 Ciencia/año, +4% Aprob., +3% Estab.",
        categoryTag = BudgetCategory.EDUCATION.name,
        onUpgrade = { onUpgradeBudget(BudgetCategory.EDUCATION) },
      )
    }
    item {
      BudgetUpgradeCard(
        title = "Defensa Nacional",
        level = campaign.defenseLevel,
        effect = "+28 Fuerza Militar y disuasión",
        categoryTag = BudgetCategory.DEFENSE.name,
        onUpgrade = { onUpgradeBudget(BudgetCategory.DEFENSE) },
      )
    }
    item {
      BudgetUpgradeCard(
        title = "Bienestar y Salud",
        level = campaign.welfareLevel,
        effect = "+6% Aprobación, +4% Estab. y +3🌾/año",
        categoryTag = BudgetCategory.WELFARE.name,
        onUpgrade = { onUpgradeBudget(BudgetCategory.WELFARE) },
      )
    }
    item {
      BudgetUpgradeCard(
        title = "Inteligencia Estratégica",
        level = campaign.intelligenceLevel,
        effect = "-4% fuerza requerida en asaltos, +8🕊️",
        categoryTag = BudgetCategory.INTELLIGENCE.name,
        onUpgrade = { onUpgradeBudget(BudgetCategory.INTELLIGENCE) },
      )
    }
  }
}

@Composable
private fun ResourceMarketRow(
  icon: ImageVector,
  iconTint: Color,
  label: String,
  stock: Long,
  netPerTurn: Long,
  exportGain: Long,
  importCost: Long,
  resourceKey: String,
  onExport: () -> Unit,
  onImport: () -> Unit,
) {
  Row(
    modifier = Modifier.fillMaxWidth(),
    horizontalArrangement = Arrangement.SpaceBetween,
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.weight(1f)) {
      Icon(icon, contentDescription = label, tint = iconTint, modifier = Modifier.size(18.dp))
      Column {
        Text("$label: $stock", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurface)
        Text(
          text = "${if (netPerTurn >= 0) "+" else ""}$netPerTurn/año",
          style = MaterialTheme.typography.labelSmall,
          color = if (netPerTurn >= 0) EmeraldAlly else CrimsonRival,
        )
      }
    }
    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
      OutlinedButton(
        onClick = onExport,
        border = BorderStroke(1.dp, EmeraldAlly.copy(alpha = 0.7f)),
        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
        shape = RoundedCornerShape(8.dp),
        modifier = Modifier.minimumInteractiveComponentSize().testTag("export_$resourceKey"),
      ) {
        Text("Exp +${exportGain}M", style = MaterialTheme.typography.labelSmall, color = EmeraldAlly)
      }
      OutlinedButton(
        onClick = onImport,
        border = BorderStroke(1.dp, ImperialCyan.copy(alpha = 0.7f)),
        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
        shape = RoundedCornerShape(8.dp),
        modifier = Modifier.minimumInteractiveComponentSize().testTag("import_$resourceKey"),
      ) {
        Text("Imp -${importCost}M", style = MaterialTheme.typography.labelSmall, color = ImperialCyan)
      }
    }
  }
}

@Composable
private fun LedgerLine(label: String, amount: String, color: Color) {
  Row(
    modifier = Modifier.fillMaxWidth(),
    horizontalArrangement = Arrangement.SpaceBetween,
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    Text(amount, style = MaterialTheme.typography.labelSmall, color = color)
  }
}

@Composable
private fun BudgetUpgradeCard(
  title: String,
  level: Long,
  effect: String,
  categoryTag: String,
  onUpgrade: () -> Unit,
) {
  val cost = level * 180L
  Card(
    colors = CardDefaults.cardColors(containerColor = CommandSurface.copy(alpha = 0.85f)),
    border = BorderStroke(1.dp, BorderGlass),
    shape = RoundedCornerShape(10.dp),
  ) {
    Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Text(title, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
        Text("Nv. $level/5", style = MaterialTheme.typography.labelMedium, color = ImperialCyan)
      }
      LinearProgressIndicator(
        progress = { level / 5f },
        color = ImperialCyan,
        trackColor = TacticalSlate,
        modifier = Modifier.fillMaxWidth().height(5.dp),
      )
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Text(
          text = effect,
          style = MaterialTheme.typography.bodySmall,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
          modifier = Modifier.weight(1f),
        )
        Spacer(Modifier.width(8.dp))
        Button(
          onClick = onUpgrade,
          enabled = level < 5L,
          contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
          shape = RoundedCornerShape(8.dp),
          modifier = Modifier.minimumInteractiveComponentSize().testTag("upgrade_$categoryTag"),
        ) {
          Text(if (level >= 5L) "Máximo" else "Invertir ${cost}M", style = MaterialTheme.typography.labelSmall)
        }
      }
    }
  }
}

@Composable
fun GovernmentPanel(
  campaign: Campaign,
  onToggleDecree: (DecreeDefinition) -> Unit,
) {
  LazyColumn(
    verticalArrangement = Arrangement.spacedBy(8.dp),
    contentPadding = PaddingValues(bottom = 12.dp),
  ) {
    item {
      BranchArtworkBanner(
        imageRes = R.drawable.img_branch_society,
        title = "Consejo de Gobierno",
        subtitle = "Políticas de Estado, reformas cívicas y decretos",
        badgeText = "Decretos activos: ${campaign.activeDecrees.size}/10",
      )
    }

    items(GameCatalog.decrees, key = { it.id }) { decree ->
      val isActive = decree.id in campaign.activeDecrees
      Card(
        colors = CardDefaults.cardColors(
          containerColor = if (isActive) ImperialBlue.copy(alpha = 0.25f) else CommandSurface.copy(alpha = 0.85f),
        ),
        border = BorderStroke(1.dp, if (isActive) ImperialCyan else BorderGlass),
        shape = RoundedCornerShape(10.dp),
      ) {
        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
              Icon(Icons.Default.Gavel, contentDescription = null, tint = ImperialGold, modifier = Modifier.size(16.dp))
              Spacer(Modifier.width(6.dp))
              Text(decree.titleEs, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
            }
          }
          Text(decree.summaryEs, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.End,
          ) {
            Button(
              onClick = { onToggleDecree(decree) },
              colors = ButtonDefaults.buttonColors(
                containerColor = if (isActive) CrimsonRival.copy(alpha = 0.8f) else ImperialBlue,
              ),
              contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
              shape = RoundedCornerShape(8.dp),
              modifier = Modifier.minimumInteractiveComponentSize().testTag("decree_btn_${decree.id}"),
            ) {
              Text(
                text = if (isActive) "Derogar" else "Promulgar (${decree.costTreasury}M)",
                style = MaterialTheme.typography.labelSmall,
              )
            }
          }
        }
      }
    }
  }
}

@Composable
fun DiplomacyPanel(
  campaign: Campaign,
  worldCountries: List<WorldCountryInfo>,
  onForgeAlliance: (String) -> Unit,
  onDeclareRivalry: (String) -> Unit,
  onSignPeace: (String) -> Unit,
  onHostTradeSummit: () -> Unit,
) {
  var searchQuery by remember { mutableStateOf("") }
  var filterTab by remember { mutableIntStateOf(0) } // 0=Todos, 1=Aliados, 2=Rivales

  val partners = remember(campaign.countryCode, campaign.alliedCountries, campaign.rivalCountries, worldCountries, searchQuery, filterTab) {
    val featuredMap = GameCatalog.featuredCountries.associateBy { it.code }
    val allEntries = if (worldCountries.isNotEmpty()) {
      worldCountries.map { w ->
        val preset = featuredMap[w.code]
        Triple(w.code, preset?.nameEs ?: w.name, preset?.flagEmoji ?: "🏳️")
      }
    } else {
      GameCatalog.featuredCountries.map { Triple(it.code, it.nameEs, it.flagEmoji) }
    }.filter { it.first != campaign.countryCode }

    val q = searchQuery.trim().lowercase()
    allEntries
      .filter { (code, name, _) ->
        val matchesQuery = q.isEmpty() || name.lowercase().contains(q) || code.lowercase().contains(q)
        val matchesFilter = when (filterTab) {
          1 -> code in campaign.alliedCountries
          2 -> code in campaign.rivalCountries
          else -> true
        }
        matchesQuery && matchesFilter
      }
      .sortedWith(
        compareByDescending<Triple<String, String, String>> { it.first in campaign.alliedCountries }
          .thenByDescending { it.first in campaign.rivalCountries }
          .thenByDescending { it.first in featuredMap }
          .thenBy { it.second }
      )
      .take(45)
  }

  Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
    BranchArtworkBanner(
      imageRes = R.drawable.img_branch_diplomacy,
      title = "Cancillería Global",
      subtitle = "Alianzas, comercio bilateral y tratados de paz",
      badgeText = "${campaign.diplomacyPoints} pts diplomáticos • +12M/aliado",
    )

    OutlinedButton(
      onClick = onHostTradeSummit,
      border = BorderStroke(1.dp, ImperialCyan),
      shape = RoundedCornerShape(10.dp),
      contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
      modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize().testTag("trade_summit_btn"),
    ) {
      Icon(Icons.Default.Public, contentDescription = null, tint = ImperialCyan, modifier = Modifier.size(16.dp))
      Spacer(Modifier.width(6.dp))
      Text("Cumbre Diplomática (+16🕊️, +4% Aprob. • 160M)", style = MaterialTheme.typography.labelSmall, color = ImperialCyan)
    }

    OutlinedTextField(
      value = searchQuery,
      onValueChange = { searchQuery = it },
      placeholder = { Text("Buscar nación...", style = MaterialTheme.typography.bodySmall) },
      leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, modifier = Modifier.size(16.dp)) },
      singleLine = true,
      colors = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = ImperialCyan,
        unfocusedBorderColor = BorderGlass,
        focusedContainerColor = CommandSurface.copy(alpha = 0.7f),
        unfocusedContainerColor = CommandSurface.copy(alpha = 0.5f),
      ),
      shape = RoundedCornerShape(10.dp),
      modifier = Modifier.fillMaxWidth(),
    )

    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
      listOf("Todas", "Aliados (${campaign.alliedCountries.size})", "Rivales (${campaign.rivalCountries.size})").forEachIndexed { idx, label ->
        FilterChip(
          selected = filterTab == idx,
          onClick = { filterTab = idx },
          label = { Text(label, style = MaterialTheme.typography.labelSmall, maxLines = 1) },
          colors = FilterChipDefaults.filterChipColors(
            selectedContainerColor = ImperialBlue,
            selectedLabelColor = Color.White,
          ),
          modifier = Modifier.weight(1f),
        )
      }
    }

    LazyColumn(
      modifier = Modifier.weight(1f),
      verticalArrangement = Arrangement.spacedBy(8.dp),
      contentPadding = PaddingValues(bottom = 8.dp),
    ) {
      items(partners, key = { it.first }) { (code, name, flag) ->
        val isAlly = code in campaign.alliedCountries
        val isRival = code in campaign.rivalCountries
        Card(
          colors = CardDefaults.cardColors(containerColor = CommandSurface.copy(alpha = 0.85f)),
          border = BorderStroke(
            1.dp,
            when {
              isAlly -> EmeraldAlly
              isRival -> CrimsonRival
              else -> BorderGlass
            },
          ),
          shape = RoundedCornerShape(10.dp),
        ) {
          Row(
            modifier = Modifier.fillMaxWidth().padding(10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
          ) {
            Column(modifier = Modifier.weight(1f)) {
              Text(
                text = "$flag $name",
                style = MaterialTheme.typography.titleSmall,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
              )
              Text(
                text = when {
                  isAlly -> "Aliado (+12M/año)"
                  isRival -> "Rival Hostil"
                  else -> "Neutral • $code"
                },
                style = MaterialTheme.typography.labelSmall,
                color = when {
                  isAlly -> EmeraldAlly
                  isRival -> CrimsonRival
                  else -> MaterialTheme.colorScheme.onSurfaceVariant
                },
              )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
              if (!isAlly) {
                Button(
                  onClick = { onForgeAlliance(code) },
                  colors = ButtonDefaults.buttonColors(containerColor = EmeraldAlly.copy(alpha = 0.85f)),
                  contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp),
                  shape = RoundedCornerShape(8.dp),
                  modifier = Modifier.minimumInteractiveComponentSize(),
                ) {
                  Text("Aliar", style = MaterialTheme.typography.labelSmall)
                }
              }
              if (isRival) {
                OutlinedButton(
                  onClick = { onSignPeace(code) },
                  contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp),
                  shape = RoundedCornerShape(8.dp),
                  modifier = Modifier.minimumInteractiveComponentSize(),
                ) {
                  Text("Paz", style = MaterialTheme.typography.labelSmall)
                }
              } else {
                OutlinedButton(
                  onClick = { onDeclareRivalry(code) },
                  border = BorderStroke(1.dp, CrimsonRival.copy(alpha = 0.7f)),
                  contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp),
                  shape = RoundedCornerShape(8.dp),
                  modifier = Modifier.minimumInteractiveComponentSize(),
                ) {
                  Text("Rival", style = MaterialTheme.typography.labelSmall, color = CrimsonRival)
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
fun MilitaryPanel(
  campaign: Campaign,
  provinces: List<ManagedProvince>,
  onRecruitDivision: () -> Unit,
  onDeployAirNavalSquadron: () -> Unit,
  onRunDrills: () -> Unit,
  onPacifyNation: () -> Unit,
) {
  val fortified = provinces.count { it.faction == Faction.PLAYER.wireValue && it.fortificationLevel > 0L }

  LazyColumn(
    verticalArrangement = Arrangement.spacedBy(10.dp),
    contentPadding = PaddingValues(bottom = 12.dp),
  ) {
    item {
      BranchArtworkBanner(
        imageRes = R.drawable.img_branch_military,
        title = "Estado Mayor Conjunto",
        subtitle = "Ejército, escuadrones aeronavales y doctrina de defensa",
        badgeText = "Fuerza Total: ${campaign.militaryPower}",
      )
    }

    item {
      Card(
        colors = CardDefaults.cardColors(containerColor = CommandSurface.copy(alpha = 0.9f)),
        border = BorderStroke(1.dp, BorderGlass),
        shape = RoundedCornerShape(12.dp),
      ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
          Text(
            text = "Defensa Nv.${campaign.defenseLevel}/5 • Intel Nv.${campaign.intelligenceLevel}/5 • $fortified fuertes",
            style = MaterialTheme.typography.labelSmall,
            color = EmeraldAlly,
          )
          Text(
            text = "Las montañas (>1800m) aumentan un 45% el costo de asalto. Fortifica fronteras o despliega escuadrones avanzados.",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
        }
      }
    }

    item {
      Button(
        onClick = onRecruitDivision,
        colors = ButtonDefaults.buttonColors(containerColor = ImperialBlue),
        shape = RoundedCornerShape(10.dp),
        modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize().testTag("recruit_division_button"),
      ) {
        Icon(Icons.Default.MilitaryTech, contentDescription = null, modifier = Modifier.size(18.dp))
        Spacer(Modifier.width(8.dp))
        Text("Reclutar División (+35 Fuerza • 200M)", style = MaterialTheme.typography.labelLarge)
      }
    }

    item {
      Button(
        onClick = onDeployAirNavalSquadron,
        colors = ButtonDefaults.buttonColors(containerColor = ImperialGold),
        shape = RoundedCornerShape(10.dp),
        modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize().testTag("deploy_squadron_button"),
      ) {
        Icon(Icons.Default.FlightTakeoff, contentDescription = null, tint = Color.Black, modifier = Modifier.size(18.dp))
        Spacer(Modifier.width(8.dp))
        Text(
          text = "Escuadrón Aeronaval (+65 Fuerza • 340M, 15⛏️, 15⚡)",
          style = MaterialTheme.typography.labelMedium,
          color = Color.Black,
        )
      }
    }

    item {
      OutlinedButton(
        onClick = onRunDrills,
        border = BorderStroke(1.dp, ImperialCyan),
        shape = RoundedCornerShape(10.dp),
        modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize().testTag("military_drills_button"),
      ) {
        Icon(Icons.Default.Security, contentDescription = null, tint = ImperialCyan, modifier = Modifier.size(18.dp))
        Spacer(Modifier.width(8.dp))
        Text("Maniobras Fronterizas (+16 Fuerza, +3% Estab. • 100M)", style = MaterialTheme.typography.labelMedium)
      }
    }

    item {
      OutlinedButton(
        onClick = onPacifyNation,
        border = BorderStroke(1.dp, EmeraldAlly),
        shape = RoundedCornerShape(10.dp),
        modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize().testTag("pacify_nation_button"),
      ) {
        Icon(Icons.Default.VolunteerActivism, contentDescription = null, tint = EmeraldAlly, modifier = Modifier.size(18.dp))
        Spacer(Modifier.width(8.dp))
        Text("Cohesión Nacional (+8% Estab., +6% Aprob. • 120M)", style = MaterialTheme.typography.labelMedium, color = EmeraldAlly)
      }
    }
  }
}

@Composable
fun ProvinceInspectorCard(
  province: SelectedProvinceInfo,
  managed: ManagedProvince?,
  campaignMilitary: Long,
  countryTotals: Map<String, Int>,
  allManagedProvinces: List<ManagedProvince>,
  conquestCost: Pair<Long, Long>,
  onClose: () -> Unit,
  onConquer: () -> Unit,
  onIntegrateDiplomacy: () -> Unit,
  onDevelop: () -> Unit,
  onFortify: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val ownerFaction = managed?.let { Faction.fromWire(it.faction) }
  val isOwnedByPlayer = ownerFaction == Faction.PLAYER
  val totalInCountry = countryTotals[province.countryCode] ?: 1
  val ownedInCountry = allManagedProvinces.count {
    it.countryCode == province.countryCode && it.faction == Faction.PLAYER.wireValue
  }
  val pct = ((ownedInCountry.toFloat() / totalInCountry.coerceAtLeast(1)) * 100f).toInt().coerceIn(0, 100)

  val terrainLabel = when {
    province.elevationMeters > 1800L -> "Alta Montaña (${province.elevationMeters}m)"
    province.elevationMeters > 600L -> "Sierra (${province.elevationMeters}m)"
    else -> "Llanura (${province.elevationMeters.coerceAtLeast(0L)}m)"
  }

  Surface(
    modifier = modifier.width(340.dp),
    color = TacticalSlate.copy(alpha = 0.94f),
    border = BorderStroke(1.dp, BorderGlass),
    shape = RoundedCornerShape(14.dp),
    shadowElevation = 8.dp,
  ) {
    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.Top,
      ) {
        Column(modifier = Modifier.weight(1f)) {
          Text(
            text = province.name,
            style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
          )
          Text(
            text = "${province.countryName} • ${ownerFaction?.labelEs ?: "Territorio Neutral"}",
            style = MaterialTheme.typography.bodySmall,
            color = when (ownerFaction) {
              Faction.PLAYER -> ImperialCyan
              Faction.ALLY -> EmeraldAlly
              Faction.ENEMY -> CrimsonRival
              null -> MaterialTheme.colorScheme.onSurfaceVariant
            },
          )
        }
        IconButton(
          onClick = onClose,
          modifier = Modifier.size(36.dp).minimumInteractiveComponentSize(),
        ) {
          Icon(Icons.Default.Close, contentDescription = "Cerrar inspector", modifier = Modifier.size(18.dp))
        }
      }

      Surface(
        color = CommandSurface.copy(alpha = 0.8f),
        shape = RoundedCornerShape(8.dp),
      ) {
        Row(
          modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            Icon(Icons.Default.Terrain, contentDescription = null, tint = ImperialGold, modifier = Modifier.size(15.dp))
            Text(terrainLabel, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurface)
          }
          Text("Control: $ownedInCountry/$totalInCountry ($pct%)", style = MaterialTheme.typography.labelSmall, color = ImperialCyan)
        }
      }

      LinearProgressIndicator(
        progress = { pct / 100f },
        color = EmeraldAlly,
        trackColor = CommandSurface,
        modifier = Modifier.fillMaxWidth().height(5.dp),
      )

      if (isOwnedByPlayer && managed != null) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
          Button(
            onClick = onDevelop,
            enabled = managed.developmentLevel < 5L,
            colors = ButtonDefaults.buttonColors(containerColor = ImperialBlue),
            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 6.dp),
            shape = RoundedCornerShape(8.dp),
            modifier = Modifier.weight(1f).minimumInteractiveComponentSize().testTag("develop_province_btn"),
          ) {
            Icon(Icons.Default.TrendingUp, contentDescription = null, modifier = Modifier.size(15.dp))
            Spacer(Modifier.width(4.dp))
            Text(
              text = if (managed.developmentLevel >= 5L) "PIB Máx" else "PIB Nv.${managed.developmentLevel} (${managed.developmentLevel * 140}M)",
              style = MaterialTheme.typography.labelSmall,
            )
          }
          OutlinedButton(
            onClick = onFortify,
            enabled = managed.fortificationLevel < 3L,
            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 6.dp),
            shape = RoundedCornerShape(8.dp),
            modifier = Modifier.weight(1f).minimumInteractiveComponentSize().testTag("fortify_province_btn"),
          ) {
            Icon(Icons.Default.Shield, contentDescription = null, modifier = Modifier.size(15.dp))
            Spacer(Modifier.width(4.dp))
            Text(
              text = if (managed.fortificationLevel >= 3L) "Fuerte Máx" else "Fuerte Nv.${managed.fortificationLevel} (${(managed.fortificationLevel + 1) * 120}M)",
              style = MaterialTheme.typography.labelSmall,
            )
          }
        }
      } else {
        val readyForAssault = campaignMilitary >= conquestCost.second
        Text(
          text = "Fuerza militar requerida: ${conquestCost.second} (tienes $campaignMilitary)",
          style = MaterialTheme.typography.labelSmall,
          color = if (readyForAssault) EmeraldAlly else CrimsonRival,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
          Button(
            onClick = onConquer,
            colors = ButtonDefaults.buttonColors(containerColor = CrimsonRival.copy(alpha = 0.88f)),
            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 6.dp),
            shape = RoundedCornerShape(8.dp),
            modifier = Modifier.weight(1.1f).minimumInteractiveComponentSize().testTag("conquer_province_btn"),
          ) {
            Icon(Icons.Default.Construction, contentDescription = null, modifier = Modifier.size(15.dp))
            Spacer(Modifier.width(4.dp))
            Text("Conquistar (${conquestCost.first}M)", style = MaterialTheme.typography.labelSmall)
          }
          OutlinedButton(
            onClick = onIntegrateDiplomacy,
            border = BorderStroke(1.dp, EmeraldAlly),
            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 6.dp),
            shape = RoundedCornerShape(8.dp),
            modifier = Modifier.weight(0.9f).minimumInteractiveComponentSize().testTag("diplomacy_annex_btn"),
          ) {
            Icon(Icons.Default.Handshake, contentDescription = null, tint = EmeraldAlly, modifier = Modifier.size(15.dp))
            Spacer(Modifier.width(4.dp))
            Text("Tratado (18🕊️)", style = MaterialTheme.typography.labelSmall, color = EmeraldAlly)
          }
        }
      }
    }
  }
}

@Composable
fun NationalEventDialog(
  event: NationalEvent,
  onChoiceSelected: (EventChoice) -> Unit,
) {
  Dialog(onDismissRequest = {}) {
    Surface(
      color = TacticalSlate,
      border = BorderStroke(1.dp, ImperialGold.copy(alpha = 0.7f)),
      shape = RoundedCornerShape(16.dp),
      shadowElevation = 12.dp,
    ) {
      Column(
        modifier = Modifier.padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
      ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          Icon(Icons.Default.AccountBalance, contentDescription = null, tint = ImperialGold)
          Text(event.titleEs, style = MaterialTheme.typography.headlineSmall, color = ImperialGold)
        }
        Text(
          text = event.descriptionEs,
          style = MaterialTheme.typography.bodyMedium,
          color = MaterialTheme.colorScheme.onSurface,
        )
        event.choices.forEach { choice ->
          Card(
            colors = CardDefaults.cardColors(containerColor = CommandSurface),
            border = BorderStroke(1.dp, BorderGlass),
            shape = RoundedCornerShape(10.dp),
            onClick = { onChoiceSelected(choice) },
            modifier = Modifier.fillMaxWidth().testTag("event_choice_${choice.id}"),
          ) {
            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
              Text(choice.labelEs, style = MaterialTheme.typography.titleSmall, color = ImperialCyan)
              Text(choice.effectSummaryEs, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
          }
        }
      }
    }
  }
}
