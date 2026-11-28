package com.example.data

import kotlin.math.abs
import kotlin.math.roundToLong

object StrategyEngine {

  fun calculateFiscalBreakdown(
    campaign: Campaign,
    provinces: List<ManagedProvince>,
  ): FiscalBreakdown {
    val playerProvinces = provinces.filter { it.faction == Faction.PLAYER.wireValue }
    val devBonus = playerProvinces.sumOf { (it.developmentLevel - 1L).coerceAtLeast(0L) * 10L }
    val decreeBonus = GameCatalog.decrees
      .filter { it.id in campaign.activeDecrees }
      .sumOf { it.gdpBonus }
    val techGdpBonus = GameCatalog.techTree.sumOf { it.gdpBonus * campaign.techLevel(it.id) }
    val industryBonus = (campaign.industryLevel - 1L).coerceAtLeast(0L) * 20L
    val allianceTradeBonus = campaign.alliedCountries.size * 12L

    val taxMult = TaxRate.fromWire(campaign.taxRate).revenueMultiplier
    val taxAdjustedGross = (
      (campaign.gdpPerTurn + devBonus + decreeBonus + techGdpBonus + industryBonus + allianceTradeBonus) *
        taxMult
      ).roundToLong()

    val sectorSum = campaign.infraLevel + campaign.defenseLevel + campaign.welfareLevel +
      campaign.industryLevel + campaign.researchLevel + campaign.educationLevel + campaign.intelligenceLevel
    val ministryUpkeep = sectorSum * 9L
    val militaryUpkeep = campaign.militaryPower / 8L
    val debtInterest = if (campaign.treasury < 0L) (abs(campaign.treasury) / 10L).coerceAtLeast(15L) else 0L
    val net = taxAdjustedGross - ministryUpkeep - militaryUpkeep - debtInterest

    val techScience = GameCatalog.techTree.sumOf { it.sciencePerTurnBonus * campaign.techLevel(it.id) }
    val techEnergy = GameCatalog.techTree.sumOf { it.energyPerTurnBonus * campaign.techLevel(it.id) }
    val techMinerals = GameCatalog.techTree.sumOf { it.mineralsPerTurnBonus * campaign.techLevel(it.id) }
    val techFood = GameCatalog.techTree.sumOf { it.foodPerTurnBonus * campaign.techLevel(it.id) }

    val sciencePerTurn = 24L +
      (campaign.researchLevel - 1L).coerceAtLeast(0L) * 14L +
      (campaign.educationLevel - 1L).coerceAtLeast(0L) * 8L +
      techScience

    val energyNet = 8L +
      campaign.infraLevel * 3L +
      techEnergy -
      campaign.industryLevel * 2L -
      (campaign.militaryPower / 80L)

    val mineralsNet = 6L +
      campaign.industryLevel * 6L +
      (playerProvinces.size.coerceAtMost(20) / 3L) +
      techMinerals -
      campaign.defenseLevel * 2L

    val foodNet = 10L +
      campaign.welfareLevel * 3L +
      (playerProvinces.size.coerceAtMost(20) / 4L) +
      techFood - 4L

    return FiscalBreakdown(
      baseGdp = campaign.gdpPerTurn,
      provinceDevBonus = devBonus,
      decreeBonus = decreeBonus,
      techGdpBonus = techGdpBonus + industryBonus,
      allianceTradeBonus = allianceTradeBonus,
      taxAdjustedGross = taxAdjustedGross,
      ministryUpkeep = ministryUpkeep,
      militaryUpkeep = militaryUpkeep + debtInterest,
      netIncome = net,
      sciencePerTurn = sciencePerTurn,
      energyNet = energyNet,
      mineralsNet = mineralsNet,
      foodNet = foodNet,
    )
  }

  fun provinceConquestCost(
    province: SelectedProvinceInfo,
    currentOwner: Faction?,
    campaign: Campaign? = null,
  ): Pair<Long, Long> {
    val terrainFactor = when {
      province.elevationMeters > 1800L -> 1.45
      province.elevationMeters > 600L -> 1.2
      else -> 1.0
    }
    val techCostPct = if (campaign != null) {
      GameCatalog.techTree.sumOf { it.conquestDiscountPct * campaign.techLevel(it.id) }.coerceAtMost(35)
    } else {
      0
    }
    val techDiscount = 1.0 - (techCostPct / 100.0)
    val intelDiscount = if (campaign != null) {
      (1.0 - ((campaign.intelligenceLevel - 1L).coerceAtLeast(0L) * 0.04)).coerceAtLeast(0.80)
    } else {
      1.0
    }
    val baseCost = if (currentOwner == Faction.ENEMY) 260L else 170L
    val treasuryCost = (baseCost * terrainFactor * techDiscount).roundToLong()
    val requiredMilitary = if (currentOwner == Faction.ENEMY) {
      (120 * terrainFactor * intelDiscount).roundToLong()
    } else {
      (65 * terrainFactor * intelDiscount).roundToLong()
    }
    return treasuryCost to requiredMilitary
  }

  fun computeObjectives(
    campaign: Campaign,
    worldCountryTotals: Map<String, Int>,
  ): List<StrategicObjective> {
    val homeTotal = (worldCountryTotals[campaign.countryCode] ?: 10).toLong()
    val targetProvinces = maxOf(16L, homeTotal + 6L)

    val econDone = campaign.gdpPerTurn >= 320L && campaign.treasury >= 2500L
    val econProg = (((campaign.gdpPerTurn / 320f) + (campaign.treasury.coerceAtLeast(0L) / 2500f)) * 0.5f)
      .coerceIn(0f, 1f)

    val terrDone = campaign.ownedProvinceCount >= targetProvinces
    val terrProg = (campaign.ownedProvinceCount.toFloat() / targetProvinces.toFloat()).coerceIn(0f, 1f)

    val diploDone = campaign.alliedCountries.size >= 4 && campaign.stability >= 75L
    val diploProg = (((campaign.alliedCountries.size / 4f) + (campaign.stability / 75f)) * 0.5f)
      .coerceIn(0f, 1f)

    val unlockedTechs = campaign.unlockedTechCount()
    val milDone = campaign.militaryPower >= 350L && unlockedTechs >= 5
    val milProg = (((campaign.militaryPower / 350f) + (unlockedTechs / 5f)) * 0.5f)
      .coerceIn(0f, 1f)

    return listOf(
      StrategicObjective(
        id = "economy",
        titleEs = "Potencia Económica",
        descriptionEs = "Alcanza 320M de PIB base y 2,500M en reservas.",
        progressText = "PIB ${campaign.gdpPerTurn}/320M • Tesoro ${campaign.treasury}/2500M",
        progressFraction = if (econDone) 1f else econProg,
        completed = econDone,
      ),
      StrategicObjective(
        id = "territory",
        titleEs = "Expansión Soberana",
        descriptionEs = "Controla al menos $targetProvinces provincias estratégicas.",
        progressText = "${campaign.ownedProvinceCount}/$targetProvinces provincias",
        progressFraction = if (terrDone) 1f else terrProg,
        completed = terrDone,
      ),
      StrategicObjective(
        id = "diplomacy",
        titleEs = "Bloque Diplomático",
        descriptionEs = "Forja 4 alianzas activas y mantén 75%+ de estabilidad.",
        progressText = "${campaign.alliedCountries.size}/4 aliados • Estab. ${campaign.stability}%",
        progressFraction = if (diploDone) 1f else diploProg,
        completed = diploDone,
      ),
      StrategicObjective(
        id = "military",
        titleEs = "Vanguardia y Defensa",
        descriptionEs = "Alcanza 350 de fuerza militar y 5 tecnologías investigadas.",
        progressText = "Militar ${campaign.militaryPower}/350 • Tech $unlockedTechs/5",
        progressFraction = if (milDone) 1f else milProg,
        completed = milDone,
      ),
    )
  }

  fun pickTurnEvent(campaign: Campaign, nextTurn: Long): NationalEvent? {
    if (nextTurn % 2L != 0L) return null
    val pool = GameCatalog.events
    if (pool.isEmpty()) return null
    val seed = abs(campaign.countryCode.hashCode()) + (nextTurn.toInt() / 2)
    return pool[seed % pool.size]
  }
}
