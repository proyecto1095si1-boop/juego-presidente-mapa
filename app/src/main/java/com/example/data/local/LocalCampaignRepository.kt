package com.example.data.local

import androidx.room.withTransaction
import com.example.data.Campaign
import com.example.data.CampaignDataSource
import com.example.data.CampaignStatus
import com.example.data.CountryPreset
import com.example.data.Faction
import com.example.data.ManagedProvince
import com.example.data.SelectedProvinceInfo
import com.example.data.StarterProvinceInput
import com.example.data.TaxRate
import com.google.firebase.Timestamp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import org.json.JSONArray
import java.util.Date
import java.util.UUID

class LocalCampaignRepository(
  private val db: AtlasLocalDatabase,
) : CampaignDataSource {

  private val dao = db.campaignDao()

  override fun observeCampaigns(userId: String): Flow<List<Campaign>> {
    return dao.observeCampaigns(userId).map { list ->
      list.map { it.toDomain() }
    }
  }

  override fun observeProvinces(userId: String, campaignId: String): Flow<List<ManagedProvince>> {
    return dao.observeProvinces(campaignId).map { list ->
      list.map { it.toDomain() }
    }
  }

  override suspend fun createCampaignWithStarterProvinces(
    countryCode: String,
    countryName: String,
    preset: CountryPreset?,
    starterProvinces: List<StarterProvinceInput>,
  ): Result<String> {
    return try {
      val now = System.currentTimeMillis()
      val campaignId = "local_${countryCode.lowercase()}_${UUID.randomUUID().toString().take(8)}"
      val cleanCode = countryCode.trim().take(8).ifBlank { "NATION" }
      val cleanName = countryName.trim().take(60).ifBlank { cleanCode }
      val playerCount = starterProvinces.count { it.faction == Faction.PLAYER.wireValue }.toLong()

      val campaignEntity = LocalCampaignEntity(
        id = campaignId,
        userId = GUEST_USER_ID,
        countryCode = cleanCode,
        countryName = cleanName,
        turn = 1L,
        year = 2026L,
        treasury = preset?.startTreasury ?: 1500L,
        gdpPerTurn = preset?.startGdp ?: 135L,
        militaryPower = preset?.startMilitary ?: 140L,
        stability = preset?.startStability ?: 75L,
        approval = preset?.startApproval ?: 72L,
        diplomacyPoints = preset?.startDiplomacy ?: 30L,
        taxRate = TaxRate.MEDIUM.name,
        infraLevel = 2L,
        defenseLevel = 2L,
        welfareLevel = 2L,
        activeDecreesJson = encodeList(emptyList()),
        alliedCountriesJson = encodeList(preset?.defaultAllies ?: emptyList()),
        rivalCountriesJson = encodeList(preset?.defaultRivals ?: emptyList()),
        ownedProvinceCount = playerCount.coerceIn(0L, 10000L),
        status = CampaignStatus.ACTIVE.name,
        lastHeadline = "Nuevo gobierno instalado en $cleanName (Guardado local).",
        researchPoints = 25L,
        activeTechId = null,
        activeTechProgress = 0L,
        researchedTechsJson = encodeList(emptyList()),
        energyStock = 65L,
        mineralsStock = 55L,
        foodStock = 75L,
        industryLevel = 1L,
        researchLevel = 1L,
        educationLevel = 1L,
        intelligenceLevel = 1L,
        createdAtMillis = now,
        updatedAtMillis = now,
      )

      val provinceEntities = starterProvinces.map { prov ->
        LocalProvinceEntity(
          id = "${campaignId}_prov_${prov.provinceKey}",
          userId = GUEST_USER_ID,
          campaignId = campaignId,
          provinceKey = prov.provinceKey.trim().take(32).ifBlank { "0" },
          name = prov.name.trim().take(100).ifBlank { "Provincia" },
          countryCode = prov.countryCode.trim().take(16).ifBlank { "UNK" },
          countryName = prov.countryName.trim().take(100).ifBlank { "Territorio" },
          faction = prov.faction,
          elevationMeters = prov.elevationMeters.coerceIn(-500L, 9000L),
          developmentLevel = 1L,
          fortificationLevel = 0L,
          createdAtMillis = now,
          updatedAtMillis = now,
        )
      }

      db.withTransaction {
        dao.upsertCampaign(campaignEntity)
        if (provinceEntities.isNotEmpty()) {
          dao.upsertProvinces(provinceEntities)
        }
      }
      Result.success(campaignId)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      Result.failure(e)
    }
  }

  override suspend fun updateCampaignFields(
    campaignId: String,
    updates: Map<String, Any>,
  ): Result<Unit> {
    return try {
      db.withTransaction {
        val existing = dao.getCampaign(campaignId)
          ?: throw IllegalStateException("Campaña local no encontrada.")
        dao.upsertCampaign(applyUpdates(existing, updates, System.currentTimeMillis()))
      }
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      Result.failure(e)
    }
  }

  override suspend fun upsertProvinceAndCampaign(
    campaignId: String,
    province: SelectedProvinceInfo,
    existingProvinceId: String?,
    faction: String,
    developmentLevel: Long,
    fortificationLevel: Long,
    campaignUpdates: Map<String, Any>,
  ): Result<Unit> {
    return try {
      val now = System.currentTimeMillis()
      val provId = existingProvinceId?.takeIf { it.isNotBlank() }
        ?: "${campaignId}_prov_${province.provinceKey}"

      db.withTransaction {
        val existingCamp = dao.getCampaign(campaignId)
          ?: throw IllegalStateException("Campaña local no encontrada.")
        val existingProv = dao.getProvince(provId)

        val provEntity = if (existingProv == null) {
          LocalProvinceEntity(
            id = provId,
            userId = GUEST_USER_ID,
            campaignId = campaignId,
            provinceKey = province.provinceKey.trim().take(32).ifBlank { "0" },
            name = province.name.trim().take(100).ifBlank { "Provincia" },
            countryCode = province.countryCode.trim().take(16).ifBlank { "UNK" },
            countryName = province.countryName.trim().take(100).ifBlank { "Territorio" },
            faction = faction,
            elevationMeters = province.elevationMeters.coerceIn(-500L, 9000L),
            developmentLevel = developmentLevel.coerceIn(1L, 5L),
            fortificationLevel = fortificationLevel.coerceIn(0L, 3L),
            createdAtMillis = now,
            updatedAtMillis = now,
          )
        } else {
          existingProv.copy(
            faction = faction,
            developmentLevel = developmentLevel.coerceIn(1L, 5L),
            fortificationLevel = fortificationLevel.coerceIn(0L, 3L),
            updatedAtMillis = now,
          )
        }

        dao.upsertProvince(provEntity)
        dao.upsertCampaign(applyUpdates(existingCamp, campaignUpdates, now))
      }
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      Result.failure(e)
    }
  }

  override suspend fun deleteCampaign(campaignId: String): Result<Unit> {
    return try {
      dao.deleteCampaign(campaignId)
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      Result.failure(e)
    }
  }

  private fun applyUpdates(
    existing: LocalCampaignEntity,
    updates: Map<String, Any>,
    now: Long,
  ): LocalCampaignEntity {
    @Suppress("UNCHECKED_CAST")
    return existing.copy(
      turn = (updates["turn"] as? Number)?.toLong() ?: existing.turn,
      year = (updates["year"] as? Number)?.toLong() ?: existing.year,
      treasury = (updates["treasury"] as? Number)?.toLong() ?: existing.treasury,
      gdpPerTurn = (updates["gdpPerTurn"] as? Number)?.toLong() ?: existing.gdpPerTurn,
      militaryPower = (updates["militaryPower"] as? Number)?.toLong() ?: existing.militaryPower,
      stability = (updates["stability"] as? Number)?.toLong() ?: existing.stability,
      approval = (updates["approval"] as? Number)?.toLong() ?: existing.approval,
      diplomacyPoints = (updates["diplomacyPoints"] as? Number)?.toLong() ?: existing.diplomacyPoints,
      taxRate = (updates["taxRate"] as? String) ?: existing.taxRate,
      infraLevel = (updates["infraLevel"] as? Number)?.toLong() ?: existing.infraLevel,
      defenseLevel = (updates["defenseLevel"] as? Number)?.toLong() ?: existing.defenseLevel,
      welfareLevel = (updates["welfareLevel"] as? Number)?.toLong() ?: existing.welfareLevel,
      activeDecreesJson = (updates["activeDecrees"] as? List<String>)?.let(::encodeList) ?: existing.activeDecreesJson,
      alliedCountriesJson = (updates["alliedCountries"] as? List<String>)?.let(::encodeList) ?: existing.alliedCountriesJson,
      rivalCountriesJson = (updates["rivalCountries"] as? List<String>)?.let(::encodeList) ?: existing.rivalCountriesJson,
      ownedProvinceCount = (updates["ownedProvinceCount"] as? Number)?.toLong() ?: existing.ownedProvinceCount,
      status = (updates["status"] as? String) ?: existing.status,
      lastHeadline = (updates["lastHeadline"] as? String) ?: existing.lastHeadline,
      researchPoints = (updates["researchPoints"] as? Number)?.toLong() ?: existing.researchPoints,
      activeTechId = if (updates.containsKey("activeTechId")) updates["activeTechId"] as? String else existing.activeTechId,
      activeTechProgress = (updates["activeTechProgress"] as? Number)?.toLong() ?: existing.activeTechProgress,
      researchedTechsJson = (updates["researchedTechs"] as? List<String>)?.let(::encodeList) ?: existing.researchedTechsJson,
      energyStock = (updates["energyStock"] as? Number)?.toLong() ?: existing.energyStock,
      mineralsStock = (updates["mineralsStock"] as? Number)?.toLong() ?: existing.mineralsStock,
      foodStock = (updates["foodStock"] as? Number)?.toLong() ?: existing.foodStock,
      industryLevel = (updates["industryLevel"] as? Number)?.toLong() ?: existing.industryLevel,
      researchLevel = (updates["researchLevel"] as? Number)?.toLong() ?: existing.researchLevel,
      educationLevel = (updates["educationLevel"] as? Number)?.toLong() ?: existing.educationLevel,
      intelligenceLevel = (updates["intelligenceLevel"] as? Number)?.toLong() ?: existing.intelligenceLevel,
      updatedAtMillis = now,
    )
  }

  private fun LocalCampaignEntity.toDomain(): Campaign = Campaign(
    id = id,
    userId = userId,
    countryCode = countryCode,
    countryName = countryName,
    turn = turn,
    year = year,
    treasury = treasury,
    gdpPerTurn = gdpPerTurn,
    militaryPower = militaryPower,
    stability = stability,
    approval = approval,
    diplomacyPoints = diplomacyPoints,
    taxRate = taxRate,
    infraLevel = infraLevel,
    defenseLevel = defenseLevel,
    welfareLevel = welfareLevel,
    activeDecrees = decodeList(activeDecreesJson),
    alliedCountries = decodeList(alliedCountriesJson),
    rivalCountries = decodeList(rivalCountriesJson),
    ownedProvinceCount = ownedProvinceCount,
    status = status,
    lastHeadline = lastHeadline,
    researchPoints = researchPoints,
    activeTechId = activeTechId,
    activeTechProgress = activeTechProgress,
    researchedTechs = decodeList(researchedTechsJson),
    energyStock = energyStock,
    mineralsStock = mineralsStock,
    foodStock = foodStock,
    industryLevel = industryLevel,
    researchLevel = researchLevel,
    educationLevel = educationLevel,
    intelligenceLevel = intelligenceLevel,
    createdAt = Timestamp(Date(createdAtMillis)),
    updatedAt = Timestamp(Date(updatedAtMillis)),
  )

  private fun LocalProvinceEntity.toDomain(): ManagedProvince = ManagedProvince(
    id = id,
    userId = userId,
    campaignId = campaignId,
    provinceKey = provinceKey,
    name = name,
    countryCode = countryCode,
    countryName = countryName,
    faction = faction,
    elevationMeters = elevationMeters,
    developmentLevel = developmentLevel,
    fortificationLevel = fortificationLevel,
    createdAt = Timestamp(Date(createdAtMillis)),
    updatedAt = Timestamp(Date(updatedAtMillis)),
  )

  private fun encodeList(items: List<String>): String = JSONArray(items).toString()

  private fun decodeList(json: String): List<String> {
    return try {
      val arr = JSONArray(json)
      List(arr.length()) { idx -> arr.optString(idx, "") }.filter { it.isNotEmpty() }
    } catch (_: Exception) {
      emptyList()
    }
  }

  companion object {
    const val GUEST_USER_ID = "local_guest"
  }
}
