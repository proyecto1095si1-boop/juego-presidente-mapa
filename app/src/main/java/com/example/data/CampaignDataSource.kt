package com.example.data

import kotlinx.coroutines.flow.Flow

interface CampaignDataSource {
  fun observeCampaigns(userId: String): Flow<List<Campaign>>

  fun observeProvinces(userId: String, campaignId: String): Flow<List<ManagedProvince>>

  suspend fun createCampaignWithStarterProvinces(
    countryCode: String,
    countryName: String,
    preset: CountryPreset?,
    starterProvinces: List<StarterProvinceInput>,
  ): Result<String>

  suspend fun updateCampaignFields(
    campaignId: String,
    updates: Map<String, Any>,
  ): Result<Unit>

  suspend fun upsertProvinceAndCampaign(
    campaignId: String,
    province: SelectedProvinceInfo,
    existingProvinceId: String?,
    faction: String,
    developmentLevel: Long,
    fortificationLevel: Long,
    campaignUpdates: Map<String, Any>,
  ): Result<Unit>

  suspend fun deleteCampaign(campaignId: String): Result<Unit>
}
