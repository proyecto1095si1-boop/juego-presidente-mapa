package com.example.data

import androidx.annotation.DrawableRes
import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp

@Keep
@IgnoreExtraProperties
data class Campaign(
  @DocumentId val id: String = "",
  val userId: String = "",
  val countryCode: String = "",
  val countryName: String = "",
  val turn: Long = 1L,
  val year: Long = 2026L,
  val treasury: Long = 1200L,
  val gdpPerTurn: Long = 100L,
  val militaryPower: Long = 120L,
  val stability: Long = 75L,
  val approval: Long = 70L,
  val diplomacyPoints: Long = 25L,
  val taxRate: String = TaxRate.MEDIUM.name,
  val infraLevel: Long = 2L,
  val defenseLevel: Long = 2L,
  val welfareLevel: Long = 2L,
  val activeDecrees: List<String> = emptyList(),
  val alliedCountries: List<String> = emptyList(),
  val rivalCountries: List<String> = emptyList(),
  val ownedProvinceCount: Long = 0L,
  val status: String = CampaignStatus.ACTIVE.name,
  val lastHeadline: String? = null,
  val researchPoints: Long = 25L,
  val activeTechId: String? = null,
  val activeTechProgress: Long = 0L,
  val researchedTechs: List<String> = emptyList(),
  val energyStock: Long = 60L,
  val mineralsStock: Long = 50L,
  val foodStock: Long = 70L,
  val industryLevel: Long = 1L,
  val researchLevel: Long = 1L,
  val educationLevel: Long = 1L,
  val intelligenceLevel: Long = 1L,
  @ServerTimestamp val createdAt: Timestamp? = null,
  @ServerTimestamp val updatedAt: Timestamp? = null,
)

@Keep
@IgnoreExtraProperties
data class ManagedProvince(
  @DocumentId val id: String = "",
  val userId: String = "",
  val campaignId: String = "",
  val provinceKey: String = "",
  val name: String = "",
  val countryCode: String = "",
  val countryName: String = "",
  val faction: String = Faction.PLAYER.wireValue,
  val elevationMeters: Long = 0L,
  val developmentLevel: Long = 1L,
  val fortificationLevel: Long = 0L,
  @ServerTimestamp val createdAt: Timestamp? = null,
  @ServerTimestamp val updatedAt: Timestamp? = null,
)

enum class CampaignStatus {
  ACTIVE,
  VICTORY;

  companion object {
    fun fromWire(raw: String): CampaignStatus =
      entries.firstOrNull { it.name == raw } ?: ACTIVE
  }
}

enum class TaxRate(
  val labelEs: String,
  val revenueMultiplier: Double,
  val approvalDeltaPerTurn: Int,
) {
  LOW("Bajos (12%)", 0.85, +3),
  MEDIUM("Moderados (22%)", 1.0, 0),
  HIGH("Altos (34%)", 1.25, -4);

  companion object {
    fun fromWire(raw: String): TaxRate =
      entries.firstOrNull { it.name == raw } ?: MEDIUM
  }
}

enum class Faction(val wireValue: String, val labelEs: String) {
  PLAYER("player", "Tu Nación"),
  ALLY("ally", "Aliado"),
  ENEMY("enemy1", "Rival");

  companion object {
    fun fromWire(raw: String): Faction =
      entries.firstOrNull { it.wireValue == raw } ?: PLAYER
  }
}

enum class CommandTab(val labelEs: String) {
  MAP("Mapa"),
  TERRITORY("Regiones"),
  ECONOMY("Recursos"),
  RESEARCH("Ciencia"),
  GOVERNMENT("Gobierno"),
  DIPLOMACY("Diplomacia"),
  MILITARY("Ejército"),
}

enum class TechBranch(
  val titleEs: String,
  val subtitleEs: String,
) {
  ECONOMY("Economía", "Industria, energía, minería estratégica y finanzas"),
  WAR("Guerra", "Infantería, artillería, blindaje, armada y logística"),
  DIPLOMACY("Diplomacia", "Embajadas, influencia global, tratados y cultura"),
  SPACE("Exploración espacial", "Cohetería, satélites, base lunar y colonización"),
}

data class TechBranchMeta(
  val branch: TechBranch,
  @DrawableRes val imageRes: Int,
)

data class TechNodeDefinition(
  val id: String,
  val branch: TechBranch,
  val row: Int,
  val tier: Int,
  val titleEs: String,
  val summaryEs: String,
  val scienceCost: Long,
  val prerequisiteId: String? = null,
  val maxLevel: Int = 5,
  val gdpBonus: Long = 0L,
  val sciencePerTurnBonus: Long = 0L,
  val energyPerTurnBonus: Long = 0L,
  val mineralsPerTurnBonus: Long = 0L,
  val foodPerTurnBonus: Long = 0L,
  val militaryBonus: Long = 0L,
  val diplomacyPerTurnBonus: Long = 0L,
  val stabilityDelta: Long = 0L,
  val approvalDelta: Long = 0L,
  val conquestDiscountPct: Int = 0,
)

fun Campaign.techLevel(techId: String): Int {
  val prefix = "$techId:"
  for (entry in researchedTechs) {
    if (entry == techId) return 1
    if (entry.startsWith(prefix)) {
      return entry.substringAfter(':').toIntOrNull()?.coerceIn(0, 5) ?: 1
    }
  }
  return 0
}

fun Campaign.unlockedTechCount(): Int =
  researchedTechs.map { it.substringBefore(':') }.distinct().count { techLevel(it) > 0 }

fun withUpdatedTechLevel(
  existing: List<String>,
  techId: String,
  newLevel: Int,
): List<String> {
  val cleaned = existing.filterNot { it == techId || it.startsWith("$techId:") }
  return if (newLevel <= 0) cleaned else cleaned + "$techId:${newLevel.coerceIn(1, 5)}"
}

sealed interface UiState<out T> {
  data object Loading : UiState<Nothing>
  data class Success<T>(val data: T) : UiState<T>
  data class Error(val message: String) : UiState<Nothing>
}

data class WorldCountryInfo(
  val code: String,
  val name: String,
  val lng: Double,
  val lat: Double,
  val provinceCount: Int = 0,
)

data class CountryPreset(
  val code: String,
  val nameEs: String,
  val regionEs: String,
  val flagEmoji: String,
  val startTreasury: Long,
  val startGdp: Long,
  val startMilitary: Long,
  val startStability: Long,
  val startApproval: Long,
  val startDiplomacy: Long,
  val defaultRivals: List<String>,
  val defaultAllies: List<String>,
)

data class SelectedProvinceInfo(
  val provinceKey: String,
  val name: String,
  val countryName: String,
  val countryCode: String,
  val typeEn: String,
  val elevationMeters: Long,
  val lng: Double,
  val lat: Double,
)

data class StarterProvinceInput(
  val provinceKey: String,
  val name: String,
  val countryCode: String,
  val countryName: String,
  val faction: String,
  val elevationMeters: Long = 120L,
)

data class DecreeDefinition(
  val id: String,
  val titleEs: String,
  val summaryEs: String,
  val costTreasury: Long,
  val gdpBonus: Long,
  val militaryBonus: Long,
  val stabilityDelta: Long,
  val approvalDelta: Long,
)

data class EventChoice(
  val id: String,
  val labelEs: String,
  val effectSummaryEs: String,
  val treasuryDelta: Long,
  val militaryDelta: Long,
  val stabilityDelta: Long,
  val approvalDelta: Long,
  val diplomacyDelta: Long,
)

data class NationalEvent(
  val id: String,
  val titleEs: String,
  val descriptionEs: String,
  val choices: List<EventChoice>,
)

data class FiscalBreakdown(
  val baseGdp: Long,
  val provinceDevBonus: Long,
  val decreeBonus: Long,
  val techGdpBonus: Long,
  val allianceTradeBonus: Long,
  val taxAdjustedGross: Long,
  val ministryUpkeep: Long,
  val militaryUpkeep: Long,
  val netIncome: Long,
  val sciencePerTurn: Long,
  val energyNet: Long,
  val mineralsNet: Long,
  val foodNet: Long,
)

data class StrategicObjective(
  val id: String,
  val titleEs: String,
  val descriptionEs: String,
  val progressText: String,
  val progressFraction: Float,
  val completed: Boolean,
)

data class ChronicleEntry(
  val id: Long,
  val year: Long,
  val turn: Long,
  val category: String,
  val message: String,
)
