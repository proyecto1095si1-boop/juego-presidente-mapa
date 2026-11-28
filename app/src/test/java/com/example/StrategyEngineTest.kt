package com.example

import com.example.data.Campaign
import com.example.data.Faction
import com.example.data.ManagedProvince
import com.example.data.SelectedProvinceInfo
import com.example.data.StrategyEngine
import com.example.data.TaxRate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class StrategyEngineTest {

  @Test
  fun calculateFiscalBreakdown_includesAllianceTradeAndDevBonuses() {
    val campaign = Campaign(
      countryCode = "ESP",
      countryName = "España",
      treasury = 1000L,
      gdpPerTurn = 180L,
      militaryPower = 160L,
      taxRate = TaxRate.HIGH.name,
      infraLevel = 2L,
      defenseLevel = 2L,
      welfareLevel = 2L,
      activeDecrees = listOf("FREE_TRADE"), // +30M
      alliedCountries = listOf("FRA", "PRT"), // 2 * 12 = +24M
    )
    val provinces = listOf(
      ManagedProvince(provinceKey = "1", faction = Faction.PLAYER.wireValue, developmentLevel = 3L), // +20M
      ManagedProvince(provinceKey = "2", faction = Faction.ENEMY.wireValue, developmentLevel = 5L), // ignored
    )

    val fiscal = StrategyEngine.calculateFiscalBreakdown(campaign, provinces)
    // Gross before tax = 180 + 20 + 30 + 24 = 254; * 1.25 = 318
    assertEquals(20L, fiscal.provinceDevBonus)
    assertEquals(30L, fiscal.decreeBonus)
    assertEquals(24L, fiscal.allianceTradeBonus)
    assertEquals(318L, fiscal.taxAdjustedGross)
    // Upkeep = (2+2+2+1+1+1+1)*9 + (160/8) = 90 + 20 = 110
    assertEquals(90L, fiscal.ministryUpkeep)
    assertEquals(20L, fiscal.militaryUpkeep)
    assertEquals(208L, fiscal.netIncome)
    assertEquals(24L, fiscal.sciencePerTurn)
    assertTrue(fiscal.energyNet > 0L)
    assertTrue(fiscal.mineralsNet > 0L)
    assertTrue(fiscal.foodNet > 0L)
  }

  @Test
  fun provinceConquestCost_appliesHighMountainMultiplierAndTechDiscounts() {
    val mountainProv = SelectedProvinceInfo(
      provinceKey = "andes_1",
      name = "Mendoza",
      countryName = "Argentina",
      countryCode = "ARG",
      typeEn = "Provincia",
      elevationMeters = 2400L,
      lng = -68.8,
      lat = -32.9,
    )
    val (cost, mil) = StrategyEngine.provinceConquestCost(mountainProv, null)
    // 170 * 1.45 = 246.5 -> 247; 65 * 1.45 = 94.25 -> 94
    assertEquals(247L, cost)
    assertEquals(94L, mil)

    val techCampaign = Campaign(
      researchedTechs = listOf("war_naval_navigation:3", "spc_spy_sats:2"),
      intelligenceLevel = 3L,
    )
    val (discountedCost, discountedMil) = StrategyEngine.provinceConquestCost(mountainProv, null, techCampaign)
    assertTrue(discountedCost < cost)
    assertTrue(discountedMil < mil)
  }

  @Test
  fun computeObjectives_marksCompletedGoalsAccurately() {
    val campaign = Campaign(
      countryCode = "ARG",
      countryName = "Argentina",
      treasury = 3000L,
      gdpPerTurn = 340L,
      militaryPower = 380L,
      defenseLevel = 3L,
      stability = 80L,
      alliedCountries = listOf("BRA", "CHL", "URY", "PER"),
      researchedTechs = listOf(
        "eco_sawmill:2",
        "eco_oil_rig:1",
        "war_officer_school:3",
        "dip_embassy_perks:1",
        "spc_ballistic_prop:1",
      ),
      ownedProvinceCount = 30L,
    )
    val objectives = StrategyEngine.computeObjectives(campaign, mapOf("ARG" to 24))
    assertEquals(4, objectives.size)
    assertTrue(objectives.all { it.completed })
  }
}
