package com.example.ui

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.Campaign
import com.example.data.CampaignDataSource
import com.example.data.CampaignStatus
import com.example.data.ChronicleEntry
import com.example.data.CommandTab
import com.example.data.CountryPreset
import com.example.data.DecreeDefinition
import com.example.data.EventChoice
import com.example.data.Faction
import com.example.data.FiscalBreakdown
import com.example.data.GameCatalog
import com.example.data.ManagedProvince
import com.example.data.NationalEvent
import com.example.data.SelectedProvinceInfo
import com.example.data.StarterProvinceInput
import com.example.data.StrategicObjective
import com.example.data.StrategyEngine
import com.example.data.TaxRate
import com.example.data.TechNodeDefinition
import com.example.data.UiState
import com.example.data.VectorCountry
import com.example.data.WorldCountryInfo
import com.example.data.WorldGeoRepository
import com.example.data.techLevel
import com.example.data.withUpdatedTechLevel
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlin.math.abs

enum class BudgetCategory {
  INFRA,
  DEFENSE,
  WELFARE,
  INDUSTRY,
  RESEARCH,
  EDUCATION,
  INTELLIGENCE,
}

sealed interface MapCommand {
  data class HighlightCountry(val countryCode: String) : MapCommand
  data class FlyToCountry(val countryCode: String) : MapCommand
  data class FlyToCoordinates(val lng: Double, val lat: Double, val zoom: Float = 5.2f) : MapCommand
  data object ResetCamera : MapCommand
}

data class CountryPreview(
  val code: String,
  val name: String,
  val preset: CountryPreset?,
  val provinceCount: Int,
)

@OptIn(ExperimentalCoroutinesApi::class)
class GameViewModel(
  private val repository: CampaignDataSource,
  private val currentUserId: String,
) : ViewModel() {

  val campaignsState: StateFlow<UiState<List<Campaign>>> =
    repository.observeCampaigns(currentUserId)
      .map<List<Campaign>, UiState<List<Campaign>>> { UiState.Success(it) }
      .catch { error ->
        val firestoreError = generateSequence(error) { it.cause }
          .filterIsInstance<FirebaseFirestoreException>()
          .firstOrNull()
        if (firestoreError == null && error is CancellationException) throw error
        val rootError = firestoreError ?: error
        Log.w(TAG, "Error observing campaigns", rootError)
        emit(UiState.Error(rootError.message ?: "Error al cargar tus campañas."))
      }
      .stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = UiState.Loading,
      )

  private val _activeCampaignId = MutableStateFlow<String?>(null)
  val activeCampaignId: StateFlow<String?> = _activeCampaignId.asStateFlow()

  val activeCampaign: StateFlow<Campaign?> =
    combine(campaignsState, activeCampaignId) { state, selectedId ->
      if (selectedId == null || state !is UiState.Success) null
      else state.data.firstOrNull { it.id == selectedId }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS), null)

  val activeProvincesState: StateFlow<UiState<List<ManagedProvince>>> =
    activeCampaignId
      .flatMapLatest { campId ->
        if (campId.isNullOrBlank()) {
          flowOf(UiState.Success(emptyList()))
        } else {
          repository.observeProvinces(currentUserId, campId)
            .map<List<ManagedProvince>, UiState<List<ManagedProvince>>> { UiState.Success(it) }
            .catch { error ->
              val firestoreError = generateSequence(error) { it.cause }
                .filterIsInstance<FirebaseFirestoreException>()
                .firstOrNull()
              if (firestoreError == null && error is CancellationException) throw error
              val rootError = firestoreError ?: error
              Log.w(TAG, "Error observing provinces", rootError)
              emit(UiState.Error(rootError.message ?: "Error al cargar provincias."))
            }
        }
      }
      .stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = UiState.Success(emptyList()),
      )

  private val _currentTab = MutableStateFlow(CommandTab.MAP)
  val currentTab: StateFlow<CommandTab> = _currentTab.asStateFlow()

  private val _selectedProvince = MutableStateFlow<SelectedProvinceInfo?>(null)
  val selectedProvince: StateFlow<SelectedProvinceInfo?> = _selectedProvince.asStateFlow()

  private val _mapStatus = MutableStateFlow("Cargando atlas mundial..." to false)
  val mapStatus: StateFlow<Pair<String, Boolean>> = _mapStatus.asStateFlow()

  private val _mapError = MutableStateFlow<String?>(null)
  val mapError: StateFlow<String?> = _mapError.asStateFlow()

  private val _isMapReady = MutableStateFlow(false)
  val isMapReady: StateFlow<Boolean> = _isMapReady.asStateFlow()

  private val _worldCountryTotals = MutableStateFlow<Map<String, Int>>(emptyMap())
  val worldCountryTotals: StateFlow<Map<String, Int>> = _worldCountryTotals.asStateFlow()

  private val _worldCountries = MutableStateFlow<List<WorldCountryInfo>>(emptyList())
  val worldCountries: StateFlow<List<WorldCountryInfo>> = _worldCountries.asStateFlow()

  private val _is3D = MutableStateFlow(true)
  val is3D: StateFlow<Boolean> = _is3D.asStateFlow()

  private val _showProvinces = MutableStateFlow(true)
  val showProvinces: StateFlow<Boolean> = _showProvinces.asStateFlow()

  private val _showRelief = MutableStateFlow(true)
  val showRelief: StateFlow<Boolean> = _showRelief.asStateFlow()

  private val _isBusy = MutableStateFlow(false)
  val isBusy: StateFlow<Boolean> = _isBusy.asStateFlow()

  private val _activeEvent = MutableStateFlow<NationalEvent?>(null)
  val activeEvent: StateFlow<NationalEvent?> = _activeEvent.asStateFlow()

  private val _feedbackMessage = MutableStateFlow<String?>(null)
  val feedbackMessage: StateFlow<String?> = _feedbackMessage.asStateFlow()

  private val _mapCommands = MutableSharedFlow<MapCommand>(extraBufferCapacity = 16)
  val mapCommands: SharedFlow<MapCommand> = _mapCommands.asSharedFlow()

  private val _previewCountry = MutableStateFlow<CountryPreview?>(null)
  val previewCountry: StateFlow<CountryPreview?> = _previewCountry.asStateFlow()

  private val _chronicle = MutableStateFlow<List<ChronicleEntry>>(emptyList())
  val chronicle: StateFlow<List<ChronicleEntry>> = _chronicle.asStateFlow()

  private var nextChronicleId = 1L

  private fun logChronicle(campaign: Campaign, category: String, message: String) {
    val entry = ChronicleEntry(
      id = nextChronicleId++,
      year = campaign.year,
      turn = campaign.turn,
      category = category,
      message = message,
    )
    _chronicle.value = (listOf(entry) + _chronicle.value).take(40)
  }

  private fun isCampaignReadOnly(camp: Campaign): Boolean {
    if (CampaignStatus.fromWire(camp.status) == CampaignStatus.VICTORY) {
      _feedbackMessage.value = "Campaña completada con Victoria Hegemónica."
      return true
    }
    return false
  }

  fun selectPreviewCountry(code: String, name: String, preset: CountryPreset?) {
    val count = _worldCountryTotals.value[code] ?: 0
    _previewCountry.value = CountryPreview(
      code = code,
      name = preset?.nameEs ?: name,
      preset = preset ?: GameCatalog.presetForCode(code),
      provinceCount = count,
    )
    _mapCommands.tryEmit(MapCommand.HighlightCountry(code))
  }

  fun onCountryTappedOnMap(code: String, name: String) {
    val preset = GameCatalog.presetForCode(code)
    val count = _worldCountryTotals.value[code] ?: 0
    _previewCountry.value = CountryPreview(
      code = code,
      name = preset?.nameEs ?: name,
      preset = preset,
      provinceCount = count,
    )
  }

  fun clearPreviewCountry() {
    _previewCountry.value = null
  }

  fun onVectorCountriesLoaded(countries: List<VectorCountry>) {
    val totals = _worldCountryTotals.value
    _worldCountries.value = countries.map { c ->
      WorldCountryInfo(
        code = c.code,
        name = c.name,
        lng = c.centroidLng,
        lat = c.centroidLat,
        provinceCount = totals[c.code] ?: 0,
      )
    }.sortedBy { it.name }
  }

  fun onVectorProvincesLoaded(
    totalCount: Int,
    totalsMap: Map<String, Int>,
    countries: List<VectorCountry>,
  ) {
    _worldCountryTotals.value = totalsMap
    _worldCountries.value = countries.map { c ->
      WorldCountryInfo(
        code = c.code,
        name = c.name,
        lng = c.centroidLng,
        lat = c.centroidLat,
        provinceCount = totalsMap[c.code] ?: 0,
      )
    }.sortedBy { it.name }
    _previewCountry.value?.let { prev ->
      _previewCountry.value = prev.copy(provinceCount = totalsMap[prev.code] ?: prev.provinceCount)
    }
    _isMapReady.value = true
    _mapStatus.value = "$totalCount provincias listas" to true
  }

  fun selectTab(tab: CommandTab) {
    _currentTab.value = tab
  }

  fun dismissFeedback() {
    _feedbackMessage.value = null
  }

  fun openCampaign(campaign: Campaign) {
    _previewCountry.value = null
    _activeCampaignId.value = campaign.id
    _currentTab.value = CommandTab.MAP
    _selectedProvince.value = null
    _chronicle.value = listOf(
      ChronicleEntry(
        id = nextChronicleId++,
        year = campaign.year,
        turn = campaign.turn,
        category = "ESTADO",
        message = campaign.lastHeadline ?: "Mandato reanudado en ${campaign.countryName}.",
      )
    )
    _mapCommands.tryEmit(MapCommand.FlyToCountry(campaign.countryCode))
  }

  fun exitToLauncher() {
    _activeCampaignId.value = null
    _selectedProvince.value = null
    _currentTab.value = CommandTab.MAP
    _chronicle.value = emptyList()
    _mapCommands.tryEmit(MapCommand.ResetCamera)
  }

  fun onMapStatusChanged(text: String, state: String) {
    _mapStatus.value = text to (state == "ready")
    if (state != "error") _mapError.value = null
  }

  fun onMapLoadError(message: String) {
    _mapError.value = message
  }

  fun startNewCampaign(countryCode: String, countryName: String, preset: CountryPreset?) {
    if (_isBusy.value) return
    viewModelScope.launch {
      _isBusy.value = true
      val starter = WorldGeoRepository.getStarterProvinces(countryCode, countryName)
      createCampaignInternal(countryCode, countryName, preset, starter)
    }
  }

  private suspend fun createCampaignInternal(
    countryCode: String,
    countryName: String,
    preset: CountryPreset?,
    starterProvinces: List<StarterProvinceInput>,
  ) {
    val result = repository.createCampaignWithStarterProvinces(
      countryCode = countryCode,
      countryName = countryName,
      preset = preset,
      starterProvinces = starterProvinces,
    )
    _isBusy.value = false
    result.onSuccess { newId ->
      _previewCountry.value = null
      _activeCampaignId.value = newId
      _currentTab.value = CommandTab.MAP
      _selectedProvince.value = null
      _chronicle.value = listOf(
        ChronicleEntry(
          id = nextChronicleId++,
          year = 2026L,
          turn = 1L,
          category = "INICIO",
          message = "Nuevo gobierno constitucional instaurado en $countryName (${starterProvinces.size} provincias).",
        )
      )
      _feedbackMessage.value = "¡Mandato iniciado en $countryName!"
      _mapCommands.tryEmit(MapCommand.FlyToCountry(countryCode))
    }.onFailure { err ->
      _feedbackMessage.value = "Error al crear campaña: ${err.localizedMessage ?: "desconocido"}"
    }
  }

  fun onProvinceSelected(
    provinceKey: String,
    name: String,
    countryName: String,
    countryCode: String,
    typeEn: String,
    elevation: Long,
    lng: Double,
    lat: Double,
  ) {
    _selectedProvince.value = SelectedProvinceInfo(
      provinceKey = provinceKey,
      name = name,
      countryName = countryName,
      countryCode = countryCode,
      typeEn = typeEn,
      elevationMeters = elevation,
      lng = lng,
      lat = lat,
    )
  }

  fun focusProvinceOnMap(managed: ManagedProvince) {
    val vec = WorldGeoRepository.findProvinceByKey(managed.provinceKey)
    if (vec != null) {
      _selectedProvince.value = SelectedProvinceInfo(
        provinceKey = vec.key,
        name = vec.name,
        countryName = vec.countryName,
        countryCode = vec.countryCode,
        typeEn = vec.typeEn,
        elevationMeters = vec.elevationMeters,
        lng = vec.centroidLng,
        lat = vec.centroidLat,
      )
      _currentTab.value = CommandTab.MAP
      _mapCommands.tryEmit(MapCommand.FlyToCoordinates(vec.centroidLng, vec.centroidLat, 5.4f))
    } else {
      _currentTab.value = CommandTab.MAP
      _mapCommands.tryEmit(MapCommand.FlyToCountry(managed.countryCode))
    }
  }

  fun closeProvinceInspector() {
    _selectedProvince.value = null
  }

  fun toggle3D() {
    _is3D.value = !_is3D.value
  }

  fun toggleProvinces() {
    _showProvinces.value = !_showProvinces.value
  }

  fun toggleRelief() {
    _showRelief.value = !_showRelief.value
  }

  fun resetCamera() {
    _mapCommands.tryEmit(MapCommand.ResetCamera)
  }

  fun flyToActiveCountry() {
    val camp = activeCampaign.value ?: return
    _mapCommands.tryEmit(MapCommand.FlyToCountry(camp.countryCode))
  }

  fun calculateFiscalBreakdown(
    campaign: Campaign,
    provinces: List<ManagedProvince>,
  ): FiscalBreakdown = StrategyEngine.calculateFiscalBreakdown(campaign, provinces)

  fun calculateProjectedNetIncome(
    campaign: Campaign,
    provinces: List<ManagedProvince>,
  ): Long = StrategyEngine.calculateFiscalBreakdown(campaign, provinces).netIncome

  fun computeObjectives(campaign: Campaign): List<StrategicObjective> =
    StrategyEngine.computeObjectives(campaign, _worldCountryTotals.value)

  fun provinceConquestCost(province: SelectedProvinceInfo, currentOwner: Faction?): Pair<Long, Long> =
    StrategyEngine.provinceConquestCost(province, currentOwner, activeCampaign.value)

  fun conquerSelectedProvince() {
    val camp = activeCampaign.value ?: return
    val prov = _selectedProvince.value ?: return
    if (isCampaignReadOnly(camp)) return

    val provincesList = (activeProvincesState.value as? UiState.Success)?.data ?: emptyList()
    val existing = provincesList.firstOrNull { it.provinceKey == prov.provinceKey }
    val currentFaction = existing?.let { Faction.fromWire(it.faction) }

    if (currentFaction == Faction.PLAYER) {
      _feedbackMessage.value = "${prov.name} ya forma parte de tu territorio."
      return
    }

    val (treasuryCost, reqMil) = provinceConquestCost(prov, currentFaction)
    if (camp.treasury < treasuryCost) {
      _feedbackMessage.value = "Tesoro insuficiente (necesitas ${treasuryCost}M)."
      return
    }
    if (camp.militaryPower < reqMil) {
      _feedbackMessage.value = "Fuerza militar insuficiente (requiere $reqMil)."
      return
    }

    val newOwned = camp.ownedProvinceCount + 1L
    val nextTreasury = (camp.treasury - treasuryCost).coerceAtLeast(-100000L)
    val nextMil = (camp.militaryPower - if (currentFaction == Faction.ENEMY) 12L else 4L).coerceAtLeast(10L)
    val nextGdp = camp.gdpPerTurn + 12L
    val nextApproval = (camp.approval - if (currentFaction == Faction.ENEMY) 3L else 1L).coerceIn(0L, 100L)
    val headline = "${prov.name} fue anexada a ${camp.countryName}."

    viewModelScope.launch {
      _isBusy.value = true
      val res = repository.upsertProvinceAndCampaign(
        campaignId = camp.id,
        province = prov,
        existingProvinceId = existing?.id,
        faction = Faction.PLAYER.wireValue,
        developmentLevel = existing?.developmentLevel ?: 1L,
        fortificationLevel = existing?.fortificationLevel ?: 0L,
        campaignUpdates = mapOf(
          "treasury" to nextTreasury,
          "militaryPower" to nextMil,
          "gdpPerTurn" to nextGdp,
          "approval" to nextApproval,
          "ownedProvinceCount" to newOwned.coerceIn(0L, 10000L),
          "lastHeadline" to headline,
        ),
      )
      _isBusy.value = false
      res.onSuccess {
        logChronicle(camp, "MILITAR", headline)
        _feedbackMessage.value = "¡${prov.name} conquistada!"
      }.onFailure { err ->
        _feedbackMessage.value = "Error: ${err.localizedMessage ?: "sin permisos"}"
      }
    }
  }

  fun integrateSelectedByDiplomacy() {
    val camp = activeCampaign.value ?: return
    val prov = _selectedProvince.value ?: return
    if (isCampaignReadOnly(camp)) return

    val provincesList = (activeProvincesState.value as? UiState.Success)?.data ?: emptyList()
    val existing = provincesList.firstOrNull { it.provinceKey == prov.provinceKey }
    if (existing?.faction == Faction.PLAYER.wireValue) return

    val diploCost = 18L
    val treasuryCost = 220L
    if (camp.diplomacyPoints < diploCost || camp.treasury < treasuryCost) {
      _feedbackMessage.value = "Necesitas $diploCost pts diplomáticos y ${treasuryCost}M."
      return
    }
    val headline = "${prov.name} se integró por tratado pacífico."

    viewModelScope.launch {
      _isBusy.value = true
      val res = repository.upsertProvinceAndCampaign(
        campaignId = camp.id,
        province = prov,
        existingProvinceId = existing?.id,
        faction = Faction.PLAYER.wireValue,
        developmentLevel = existing?.developmentLevel ?: 1L,
        fortificationLevel = existing?.fortificationLevel ?: 0L,
        campaignUpdates = mapOf(
          "treasury" to (camp.treasury - treasuryCost),
          "diplomacyPoints" to (camp.diplomacyPoints - diploCost),
          "gdpPerTurn" to (camp.gdpPerTurn + 14L),
          "stability" to (camp.stability + 2L).coerceIn(0L, 100L),
          "ownedProvinceCount" to (camp.ownedProvinceCount + 1L).coerceIn(0L, 10000L),
          "lastHeadline" to headline,
        ),
      )
      _isBusy.value = false
      res.onSuccess {
        logChronicle(camp, "DIPLOMACIA", headline)
        _feedbackMessage.value = "${prov.name} integrada pacíficamente."
      }
    }
  }

  fun developSelectedProvince() {
    val prov = _selectedProvince.value ?: return
    val provincesList = (activeProvincesState.value as? UiState.Success)?.data ?: emptyList()
    val existing = provincesList.firstOrNull { it.provinceKey == prov.provinceKey } ?: return
    developProvince(existing)
  }

  fun developProvince(existing: ManagedProvince) {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    if (existing.faction != Faction.PLAYER.wireValue) return
    if (existing.developmentLevel >= 5L) {
      _feedbackMessage.value = "${existing.name} ya alcanzó desarrollo máximo."
      return
    }
    val cost = existing.developmentLevel * 140L
    if (camp.treasury < cost) {
      _feedbackMessage.value = "Necesitas ${cost}M para desarrollar ${existing.name}."
      return
    }
    val vec = WorldGeoRepository.findProvinceByKey(existing.provinceKey)
    val info = SelectedProvinceInfo(
      provinceKey = existing.provinceKey,
      name = existing.name,
      countryName = existing.countryName,
      countryCode = existing.countryCode,
      typeEn = vec?.typeEn ?: "Provincia",
      elevationMeters = existing.elevationMeters,
      lng = vec?.centroidLng ?: 0.0,
      lat = vec?.centroidLat ?: 0.0,
    )
    val headline = "Inversión productiva completada en ${existing.name}."

    viewModelScope.launch {
      _isBusy.value = true
      val res = repository.upsertProvinceAndCampaign(
        campaignId = camp.id,
        province = info,
        existingProvinceId = existing.id,
        faction = Faction.PLAYER.wireValue,
        developmentLevel = existing.developmentLevel + 1L,
        fortificationLevel = existing.fortificationLevel,
        campaignUpdates = mapOf(
          "treasury" to (camp.treasury - cost),
          "gdpPerTurn" to (camp.gdpPerTurn + 12L),
          "approval" to (camp.approval + 1L).coerceIn(0L, 100L),
          "lastHeadline" to headline,
        ),
      )
      _isBusy.value = false
      res.onSuccess {
        logChronicle(camp, "ECONOMÍA", headline)
        _feedbackMessage.value = "${existing.name} desarrollada (Nv. ${existing.developmentLevel + 1})."
      }
    }
  }

  fun fortifySelectedProvince() {
    val prov = _selectedProvince.value ?: return
    val provincesList = (activeProvincesState.value as? UiState.Success)?.data ?: emptyList()
    val existing = provincesList.firstOrNull { it.provinceKey == prov.provinceKey } ?: return
    fortifyProvince(existing)
  }

  fun fortifyProvince(existing: ManagedProvince) {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    if (existing.faction != Faction.PLAYER.wireValue) return
    if (existing.fortificationLevel >= 3L) {
      _feedbackMessage.value = "${existing.name} ya tiene fortificación máxima."
      return
    }
    val cost = (existing.fortificationLevel + 1L) * 120L
    if (camp.treasury < cost) {
      _feedbackMessage.value = "Necesitas ${cost}M para fortificar ${existing.name}."
      return
    }
    val vec = WorldGeoRepository.findProvinceByKey(existing.provinceKey)
    val info = SelectedProvinceInfo(
      provinceKey = existing.provinceKey,
      name = existing.name,
      countryName = existing.countryName,
      countryCode = existing.countryCode,
      typeEn = vec?.typeEn ?: "Provincia",
      elevationMeters = existing.elevationMeters,
      lng = vec?.centroidLng ?: 0.0,
      lat = vec?.centroidLat ?: 0.0,
    )
    val headline = "Defensas reforzadas en ${existing.name}."

    viewModelScope.launch {
      _isBusy.value = true
      val res = repository.upsertProvinceAndCampaign(
        campaignId = camp.id,
        province = info,
        existingProvinceId = existing.id,
        faction = Faction.PLAYER.wireValue,
        developmentLevel = existing.developmentLevel,
        fortificationLevel = existing.fortificationLevel + 1L,
        campaignUpdates = mapOf(
          "treasury" to (camp.treasury - cost),
          "militaryPower" to (camp.militaryPower + 12L),
          "stability" to (camp.stability + 2L).coerceIn(0L, 100L),
          "lastHeadline" to headline,
        ),
      )
      _isBusy.value = false
      res.onSuccess {
        logChronicle(camp, "DEFENSA", headline)
        _feedbackMessage.value = "${existing.name} fortificada (Nv. ${existing.fortificationLevel + 1})."
      }
    }
  }

  fun setTaxRate(rate: TaxRate) {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp) || camp.taxRate == rate.name) return
    viewModelScope.launch {
      repository.updateCampaignFields(
        camp.id,
        mapOf(
          "taxRate" to rate.name,
          "lastHeadline" to "Política fiscal ajustada a impuestos ${rate.labelEs}.",
        ),
      )
    }
  }

  fun upgradeBudget(category: BudgetCategory) {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    val currentLevel = when (category) {
      BudgetCategory.INFRA -> camp.infraLevel
      BudgetCategory.DEFENSE -> camp.defenseLevel
      BudgetCategory.WELFARE -> camp.welfareLevel
      BudgetCategory.INDUSTRY -> camp.industryLevel
      BudgetCategory.RESEARCH -> camp.researchLevel
      BudgetCategory.EDUCATION -> camp.educationLevel
      BudgetCategory.INTELLIGENCE -> camp.intelligenceLevel
    }
    if (currentLevel >= 5L) {
      _feedbackMessage.value = "Sector ya al nivel máximo."
      return
    }
    val cost = currentLevel * 180L
    if (camp.treasury < cost) {
      _feedbackMessage.value = "Necesitas ${cost}M en tesorería."
      return
    }

    val updates = mutableMapOf<String, Any>("treasury" to (camp.treasury - cost))
    when (category) {
      BudgetCategory.INFRA -> {
        updates["infraLevel"] = currentLevel + 1L
        updates["gdpPerTurn"] = camp.gdpPerTurn + 22L
        updates["lastHeadline"] = "Infraestructura elevada al nivel ${currentLevel + 1}."
      }
      BudgetCategory.DEFENSE -> {
        updates["defenseLevel"] = currentLevel + 1L
        updates["militaryPower"] = camp.militaryPower + 28L
        updates["lastHeadline"] = "Defensa Nacional ampliada al nivel ${currentLevel + 1}."
      }
      BudgetCategory.WELFARE -> {
        updates["welfareLevel"] = currentLevel + 1L
        updates["approval"] = (camp.approval + 6L).coerceIn(0L, 100L)
        updates["stability"] = (camp.stability + 4L).coerceIn(0L, 100L)
        updates["lastHeadline"] = "Bienestar Social ampliado al nivel ${currentLevel + 1}."
      }
      BudgetCategory.INDUSTRY -> {
        updates["industryLevel"] = currentLevel + 1L
        updates["gdpPerTurn"] = camp.gdpPerTurn + 18L
        updates["mineralsStock"] = (camp.mineralsStock + 15L).coerceAtMost(1000000L)
        updates["lastHeadline"] = "Complejo Industrial ampliado al nivel ${currentLevel + 1}."
      }
      BudgetCategory.RESEARCH -> {
        updates["researchLevel"] = currentLevel + 1L
        updates["researchPoints"] = (camp.researchPoints + 15L).coerceAtMost(1000000L)
        updates["lastHeadline"] = "Institutos Científicos elevados al nivel ${currentLevel + 1}."
      }
      BudgetCategory.EDUCATION -> {
        updates["educationLevel"] = currentLevel + 1L
        updates["approval"] = (camp.approval + 4L).coerceIn(0L, 100L)
        updates["stability"] = (camp.stability + 3L).coerceIn(0L, 100L)
        updates["lastHeadline"] = "Reforma Educativa elevada al nivel ${currentLevel + 1}."
      }
      BudgetCategory.INTELLIGENCE -> {
        updates["intelligenceLevel"] = currentLevel + 1L
        updates["diplomacyPoints"] = (camp.diplomacyPoints + 8L).coerceAtMost(10000L)
        updates["lastHeadline"] = "Inteligencia Estratégica elevada al nivel ${currentLevel + 1}."
      }
    }

    viewModelScope.launch {
      _isBusy.value = true
      val res = repository.updateCampaignFields(camp.id, updates)
      _isBusy.value = false
      res.onSuccess {
        logChronicle(camp, "INVERSIÓN", updates["lastHeadline"].toString())
        _feedbackMessage.value = "Sector nacional mejorado al nivel ${currentLevel + 1}."
      }
    }
  }

  fun startOrCompleteTechResearch(tech: TechNodeDefinition) {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    val currentLvl = camp.techLevel(tech.id)
    if (currentLvl >= tech.maxLevel) {
      _feedbackMessage.value = "${tech.titleEs} ya está al nivel máximo (${tech.maxLevel}/${tech.maxLevel})."
      return
    }
    if (tech.prerequisiteId != null && camp.techLevel(tech.prerequisiteId) < 1) {
      val prereqName = GameCatalog.techForId(tech.prerequisiteId)?.titleEs ?: "tecnología previa"
      _feedbackMessage.value = "Requiere investigar primero: $prereqName (Nv.1)."
      return
    }

    val existingProg = if (camp.activeTechId == tech.id) camp.activeTechProgress else 0L
    if (existingProg + camp.researchPoints >= tech.scienceCost) {
      val nextLvl = (currentLvl + 1).coerceAtMost(tech.maxLevel)
      val neededFromPool = (tech.scienceCost - existingProg).coerceAtLeast(0L)
      val nextResearched = withUpdatedTechLevel(camp.researchedTechs, tech.id, nextLvl)
      val headline = "¡${tech.titleEs} mejorada a nivel $nextLvl/${tech.maxLevel}!"
      val updates = mutableMapOf<String, Any>(
        "researchPoints" to (camp.researchPoints - neededFromPool).coerceAtLeast(0L),
        "researchedTechs" to nextResearched,
        "militaryPower" to (camp.militaryPower + tech.militaryBonus).coerceAtLeast(0L),
        "stability" to (camp.stability + tech.stabilityDelta).coerceIn(0L, 100L),
        "approval" to (camp.approval + tech.approvalDelta).coerceIn(0L, 100L),
        "lastHeadline" to headline,
      )
      if (camp.activeTechId == tech.id) {
        updates["activeTechId"] = ""
        updates["activeTechProgress"] = 0L
      }
      viewModelScope.launch {
        _isBusy.value = true
        val res = repository.updateCampaignFields(camp.id, updates)
        _isBusy.value = false
        res.onSuccess {
          logChronicle(camp, "CIENCIA", "$headline (${tech.summaryEs})")
          _feedbackMessage.value = headline
        }
      }
    } else {
      val transferred = camp.researchPoints.coerceAtLeast(0L)
      val startingProg = if (camp.activeTechId == tech.id) camp.activeTechProgress + transferred else transferred
      val headline = "Investigando ${tech.titleEs} (Nv.${currentLvl + 1})."
      viewModelScope.launch {
        _isBusy.value = true
        val res = repository.updateCampaignFields(
          camp.id,
          mapOf(
            "activeTechId" to tech.id,
            "activeTechProgress" to startingProg.coerceAtMost(tech.scienceCost),
            "researchPoints" to 0L,
            "lastHeadline" to headline,
          ),
        )
        _isBusy.value = false
        res.onSuccess {
          logChronicle(camp, "CIENCIA", headline)
          _feedbackMessage.value = "Proyecto activo: ${tech.titleEs} ($startingProg/${tech.scienceCost})."
        }
      }
    }
  }

  fun boostActiveTechResearch() {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    val tech = GameCatalog.techForId(camp.activeTechId) ?: return
    val currentLvl = camp.techLevel(tech.id)
    if (currentLvl >= tech.maxLevel) return
    val costTreasury = 160L
    if (camp.treasury < costTreasury) {
      _feedbackMessage.value = "Necesitas ${costTreasury}M para acelerar la investigación."
      return
    }
    val nextProg = camp.activeTechProgress + 45L
    if (nextProg >= tech.scienceCost) {
      val nextLvl = (currentLvl + 1).coerceAtMost(tech.maxLevel)
      val nextResearched = withUpdatedTechLevel(camp.researchedTechs, tech.id, nextLvl)
      val headline = "¡${tech.titleEs} completada (Nv.$nextLvl/${tech.maxLevel})!"
      viewModelScope.launch {
        _isBusy.value = true
        val res = repository.updateCampaignFields(
          camp.id,
          mapOf(
            "treasury" to (camp.treasury - costTreasury),
            "activeTechId" to "",
            "activeTechProgress" to 0L,
            "researchedTechs" to nextResearched,
            "militaryPower" to (camp.militaryPower + tech.militaryBonus).coerceAtLeast(0L),
            "stability" to (camp.stability + tech.stabilityDelta).coerceIn(0L, 100L),
            "approval" to (camp.approval + tech.approvalDelta).coerceIn(0L, 100L),
            "lastHeadline" to headline,
          ),
        )
        _isBusy.value = false
        res.onSuccess {
          logChronicle(camp, "CIENCIA", headline)
          _feedbackMessage.value = headline
        }
      }
    } else {
      viewModelScope.launch {
        repository.updateCampaignFields(
          camp.id,
          mapOf(
            "treasury" to (camp.treasury - costTreasury),
            "activeTechProgress" to nextProg,
            "lastHeadline" to "Fondos de I+D aceleraron ${tech.titleEs}.",
          ),
        )
        _feedbackMessage.value = "${tech.titleEs}: $nextProg/${tech.scienceCost} pts"
      }
    }
  }

  fun exportResource(resourceType: String) {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    val (field, amount, gain, label) = when (resourceType) {
      "ENERGY" -> ResourceOp("energyStock", 30L, 145L, "Energía")
      "MINERALS" -> ResourceOp("mineralsStock", 25L, 165L, "Minerales")
      else -> ResourceOp("foodStock", 30L, 125L, "Alimentos")
    }
    val current = when (field) {
      "energyStock" -> camp.energyStock
      "mineralsStock" -> camp.mineralsStock
      else -> camp.foodStock
    }
    if (current < amount) {
      _feedbackMessage.value = "Necesitas al menos $amount de $label para exportar."
      return
    }
    val headline = "Exportación de $label (+${gain}M al tesoro)."
    viewModelScope.launch {
      repository.updateCampaignFields(
        camp.id,
        mapOf(
          field to (current - amount),
          "treasury" to (camp.treasury + gain),
          "lastHeadline" to headline,
        ),
      )
      logChronicle(camp, "COMERCIO", headline)
      _feedbackMessage.value = "+${gain}M por exportar $amount de $label."
    }
  }

  fun importResource(resourceType: String) {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    val (field, amount, cost, label) = when (resourceType) {
      "ENERGY" -> ResourceOp("energyStock", 25L, 130L, "Energía")
      "MINERALS" -> ResourceOp("mineralsStock", 25L, 150L, "Minerales")
      else -> ResourceOp("foodStock", 30L, 120L, "Alimentos")
    }
    if (camp.treasury < cost) {
      _feedbackMessage.value = "Necesitas ${cost}M para importar $label."
      return
    }
    val current = when (field) {
      "energyStock" -> camp.energyStock
      "mineralsStock" -> camp.mineralsStock
      else -> camp.foodStock
    }
    val headline = "Importación estratégica de $label (+$amount)."
    viewModelScope.launch {
      repository.updateCampaignFields(
        camp.id,
        mapOf(
          field to (current + amount).coerceAtMost(1000000L),
          "treasury" to (camp.treasury - cost),
          "lastHeadline" to headline,
        ),
      )
      logChronicle(camp, "COMERCIO", headline)
      _feedbackMessage.value = "+$amount $label añadidos."
    }
  }

  fun toggleDecree(decree: DecreeDefinition) {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    val current = camp.activeDecrees.toMutableList()
    val removing = decree.id in current

    val updates = if (removing) {
      current.remove(decree.id)
      mapOf(
        "activeDecrees" to current,
        "lastHeadline" to "Decreto derogado: ${decree.titleEs}.",
      )
    } else {
      if (current.size >= 10) {
        _feedbackMessage.value = "Máximo de 10 decretos simultáneos."
        return
      }
      if (camp.treasury < decree.costTreasury) {
        _feedbackMessage.value = "Necesitas ${decree.costTreasury}M para promulgar este decreto."
        return
      }
      current.add(decree.id)
      mapOf(
        "activeDecrees" to current,
        "treasury" to (camp.treasury - decree.costTreasury),
        "militaryPower" to (camp.militaryPower + decree.militaryBonus).coerceAtLeast(0L),
        "stability" to (camp.stability + decree.stabilityDelta).coerceIn(0L, 100L),
        "approval" to (camp.approval + decree.approvalDelta).coerceIn(0L, 100L),
        "lastHeadline" to "Decreto promulgado: ${decree.titleEs}.",
      )
    }

    viewModelScope.launch {
      _isBusy.value = true
      val res = repository.updateCampaignFields(camp.id, updates)
      _isBusy.value = false
      res.onSuccess {
        logChronicle(camp, "GOBIERNO", updates["lastHeadline"].toString())
        _feedbackMessage.value = if (removing) "Decreto derogado." else "Decreto promulgado."
      }
    }
  }

  fun forgeAlliance(targetCode: String) {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    if (targetCode in camp.alliedCountries || camp.alliedCountries.size >= 30) return
    val costDiplo = 15L
    val costTreasury = 120L
    if (camp.diplomacyPoints < costDiplo || camp.treasury < costTreasury) {
      _feedbackMessage.value = "Necesitas $costDiplo pts diplomáticos y ${costTreasury}M."
      return
    }
    val nextAllies = (camp.alliedCountries + targetCode).distinct().take(30)
    val nextRivals = camp.rivalCountries.filterNot { it == targetCode }
    val headline = "Alianza estratégica y comercial firmada con $targetCode."

    viewModelScope.launch {
      repository.updateCampaignFields(
        camp.id,
        mapOf(
          "alliedCountries" to nextAllies,
          "rivalCountries" to nextRivals,
          "diplomacyPoints" to (camp.diplomacyPoints - costDiplo),
          "treasury" to (camp.treasury - costTreasury),
          "stability" to (camp.stability + 2L).coerceIn(0L, 100L),
          "lastHeadline" to headline,
        ),
      )
      logChronicle(camp, "DIPLOMACIA", headline)
      _feedbackMessage.value = "Alianza firmada con $targetCode (+12M comercio/año)."
    }
  }

  fun declareRivalry(targetCode: String) {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    if (targetCode in camp.rivalCountries || camp.rivalCountries.size >= 30) return
    val nextRivals = (camp.rivalCountries + targetCode).distinct().take(30)
    val nextAllies = camp.alliedCountries.filterNot { it == targetCode }
    val headline = "Tensión diplomática declarada contra $targetCode."
    viewModelScope.launch {
      repository.updateCampaignFields(
        camp.id,
        mapOf(
          "rivalCountries" to nextRivals,
          "alliedCountries" to nextAllies,
          "militaryPower" to (camp.militaryPower + 10L),
          "lastHeadline" to headline,
        ),
      )
      logChronicle(camp, "DIPLOMACIA", headline)
      _feedbackMessage.value = "$targetCode marcado como rival."
    }
  }

  fun signPeace(targetCode: String) {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    if (camp.diplomacyPoints < 10L) {
      _feedbackMessage.value = "Necesitas 10 pts diplomáticos para firmar la paz."
      return
    }
    val nextRivals = camp.rivalCountries.filterNot { it == targetCode }
    val headline = "Tratado de distensión firmado con $targetCode."
    viewModelScope.launch {
      repository.updateCampaignFields(
        camp.id,
        mapOf(
          "rivalCountries" to nextRivals,
          "diplomacyPoints" to (camp.diplomacyPoints - 10L),
          "approval" to (camp.approval + 3L).coerceIn(0L, 100L),
          "lastHeadline" to headline,
        ),
      )
      logChronicle(camp, "DIPLOMACIA", headline)
      _feedbackMessage.value = "Paz acordada con $targetCode."
    }
  }

  fun hostTradeSummit() {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    val cost = 160L
    if (camp.treasury < cost) {
      _feedbackMessage.value = "Necesitas ${cost}M para organizar la cumbre."
      return
    }
    val headline = "Cumbre diplomática y comercial celebrada con éxito."
    viewModelScope.launch {
      repository.updateCampaignFields(
        camp.id,
        mapOf(
          "treasury" to (camp.treasury - cost),
          "diplomacyPoints" to (camp.diplomacyPoints + 16L).coerceAtMost(10000L),
          "approval" to (camp.approval + 4L).coerceIn(0L, 100L),
          "lastHeadline" to headline,
        ),
      )
      logChronicle(camp, "DIPLOMACIA", headline)
      _feedbackMessage.value = "+16 Puntos Diplomáticos y +4% Aprobación."
    }
  }

  fun recruitDivision() {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    val cost = 200L
    if (camp.treasury < cost) {
      _feedbackMessage.value = "Necesitas ${cost}M para reclutar una división."
      return
    }
    val headline = "Nueva división blindada desplegada."
    viewModelScope.launch {
      repository.updateCampaignFields(
        camp.id,
        mapOf(
          "treasury" to (camp.treasury - cost),
          "militaryPower" to (camp.militaryPower + 35L),
          "lastHeadline" to headline,
        ),
      )
      logChronicle(camp, "MILITAR", headline)
      _feedbackMessage.value = "+35 Fuerza Militar reclutada."
    }
  }

  fun deployAirNavalSquadron() {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    val cost = 340L
    val minCost = 15L
    val engCost = 15L
    if (camp.treasury < cost || camp.mineralsStock < minCost || camp.energyStock < engCost) {
      _feedbackMessage.value = "Requiere ${cost}M, $minCost Minerales y $engCost Energía."
      return
    }
    val headline = "Escuadrón Aeronaval de Élite desplegado."
    viewModelScope.launch {
      repository.updateCampaignFields(
        camp.id,
        mapOf(
          "treasury" to (camp.treasury - cost),
          "mineralsStock" to (camp.mineralsStock - minCost),
          "energyStock" to (camp.energyStock - engCost),
          "militaryPower" to (camp.militaryPower + 65L),
          "lastHeadline" to headline,
        ),
      )
      logChronicle(camp, "MILITAR", headline)
      _feedbackMessage.value = "+65 Fuerza Militar (Escuadrón Aeronaval)."
    }
  }

  fun runMilitaryDrills() {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    val cost = 100L
    if (camp.treasury < cost) {
      _feedbackMessage.value = "Necesitas ${cost}M para maniobras."
      return
    }
    val headline = "Maniobras conjuntas exitosas en la frontera."
    viewModelScope.launch {
      repository.updateCampaignFields(
        camp.id,
        mapOf(
          "treasury" to (camp.treasury - cost),
          "militaryPower" to (camp.militaryPower + 16L),
          "stability" to (camp.stability + 3L).coerceIn(0L, 100L),
          "lastHeadline" to headline,
        ),
      )
      logChronicle(camp, "MILITAR", headline)
      _feedbackMessage.value = "+16 Fuerza Militar y +3% Estabilidad."
    }
  }

  fun pacifyNation() {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    val cost = 120L
    if (camp.treasury < cost) {
      _feedbackMessage.value = "Necesitas ${cost}M para programas de cohesión."
      return
    }
    val headline = "Programa nacional de cohesión y paz territorial activado."
    viewModelScope.launch {
      repository.updateCampaignFields(
        camp.id,
        mapOf(
          "treasury" to (camp.treasury - cost),
          "stability" to (camp.stability + 8L).coerceIn(0L, 100L),
          "approval" to (camp.approval + 6L).coerceIn(0L, 100L),
          "lastHeadline" to headline,
        ),
      )
      logChronicle(camp, "GOBIERNO", headline)
      _feedbackMessage.value = "+8% Estabilidad y +6% Aprobación."
    }
  }

  fun advanceTurn() {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp) || _isBusy.value) return
    val provinces = (activeProvincesState.value as? UiState.Success)?.data ?: emptyList()

    val fiscal = StrategyEngine.calculateFiscalBreakdown(camp, provinces)
    val techDiploBonus = GameCatalog.techTree.sumOf { it.diplomacyPerTurnBonus * camp.techLevel(it.id) }

    val taxDelta = TaxRate.fromWire(camp.taxRate).approvalDeltaPerTurn.toLong()
    val welfareBonus = (camp.welfareLevel - 2L) * 2L
    val eduBonus = (camp.educationLevel - 1L)
    val debtPenalty = if (camp.treasury < 0L) -4L else 0L

    var stabDelta = (camp.defenseLevel - 2L) + (camp.welfareLevel - 2L) + eduBonus + if (camp.treasury < 0L) -3L else 0L

    val nextTurn = camp.turn + 1L
    val nextYear = camp.year + 1L
    var treasuryDelta = fiscal.netIncome
    var extraHeadline = "Año $nextYear • Balance ${if (fiscal.netIncome >= 0) "+" else ""}${fiscal.netIncome}M • +${fiscal.sciencePerTurn} Ciencia."

    // Active technology progress vs stored science points
    var nextResearchPoints = camp.researchPoints
    var nextActiveTechId = camp.activeTechId?.takeIf { it.isNotBlank() }
    var nextActiveTechProg = camp.activeTechProgress
    var nextResearched = camp.researchedTechs
    var milDelta = 0L
    var approvalBonusFromTech = 0L

    val activeTech = GameCatalog.techForId(nextActiveTechId)
    if (activeTech != null) {
      val curLvl = camp.techLevel(activeTech.id)
      val updatedProg = nextActiveTechProg + fiscal.sciencePerTurn
      if (updatedProg >= activeTech.scienceCost && curLvl < activeTech.maxLevel) {
        val nextLvl = (curLvl + 1).coerceAtMost(activeTech.maxLevel)
        nextResearched = withUpdatedTechLevel(nextResearched, activeTech.id, nextLvl)
        nextActiveTechId = null
        nextActiveTechProg = 0L
        milDelta += activeTech.militaryBonus
        stabDelta += activeTech.stabilityDelta
        approvalBonusFromTech += activeTech.approvalDelta
        extraHeadline = "¡${activeTech.titleEs} completada (Nv.$nextLvl/${activeTech.maxLevel})!"
      } else {
        nextActiveTechProg = updatedProg
      }
    } else {
      nextResearchPoints = (nextResearchPoints + fiscal.sciencePerTurn).coerceAtMost(1000000L)
    }

    // Rival AI geopolitical pulse every 3 turns
    if (camp.rivalCountries.isNotEmpty() && nextTurn % 3L == 0L) {
      val rival = camp.rivalCountries[(nextTurn.toInt() + abs(camp.countryCode.hashCode())) % camp.rivalCountries.size]
      val fortCount = provinces.count { it.fortificationLevel > 0L }
      val hasOrbitalShield = camp.copy(researchedTechs = nextResearched).techLevel("spc_orbital_shield") > 0 ||
        camp.copy(researchedTechs = nextResearched).techLevel("war_interceptors") > 0
      if (hasOrbitalShield || camp.militaryPower >= 175L || fortCount >= 2 || camp.defenseLevel >= 3L || camp.intelligenceLevel >= 3L) {
        stabDelta += 2L
        extraHeadline = "¡Defensas e inteligencia repelieron incursión de $rival!"
      } else {
        treasuryDelta -= 75L
        stabDelta -= 4L
        extraHeadline = "Alerta: escaramuza de $rival costó 75M. Refuerza tus fronteras."
      }
    }

    val nextEnergy = (camp.energyStock + fiscal.energyNet).coerceIn(0L, 1000000L)
    val nextMinerals = (camp.mineralsStock + fiscal.mineralsNet).coerceIn(0L, 1000000L)
    val nextFood = (camp.foodStock + fiscal.foodNet).coerceIn(0L, 1000000L)
    if (nextFood == 0L || nextEnergy == 0L) {
      stabDelta -= 2L
    }

    val nextApproval = (camp.approval + taxDelta + welfareBonus + eduBonus + approvalBonusFromTech + debtPenalty).coerceIn(5L, 100L)
    val nextStability = (camp.stability + stabDelta).coerceIn(5L, 100L)
    val nextTreasury = (camp.treasury + treasuryDelta).coerceIn(-100000L, 100000000L)
    val nextDiplo = (camp.diplomacyPoints + 8L + camp.alliedCountries.size * 2L + techDiploBonus).coerceAtMost(10000L)
    val nextMil = (camp.militaryPower + milDelta).coerceAtLeast(0L)

    viewModelScope.launch {
      _isBusy.value = true
      val res = repository.updateCampaignFields(
        camp.id,
        mapOf(
          "turn" to nextTurn,
          "year" to nextYear,
          "treasury" to nextTreasury,
          "militaryPower" to nextMil,
          "approval" to nextApproval,
          "stability" to nextStability,
          "diplomacyPoints" to nextDiplo,
          "researchPoints" to nextResearchPoints,
          "activeTechId" to (nextActiveTechId ?: ""),
          "activeTechProgress" to nextActiveTechProg,
          "researchedTechs" to nextResearched,
          "energyStock" to nextEnergy,
          "mineralsStock" to nextMinerals,
          "foodStock" to nextFood,
          "lastHeadline" to extraHeadline,
        ),
      )
      _isBusy.value = false
      res.onSuccess {
        logChronicle(camp.copy(year = nextYear, turn = nextTurn), "TURNO", extraHeadline)
        val event = StrategyEngine.pickTurnEvent(camp, nextTurn)
        if (event != null) {
          _activeEvent.value = event
        } else {
          _feedbackMessage.value = "Año $nextYear • ${if (treasuryDelta >= 0) "+" else ""}${treasuryDelta}M • +${fiscal.sciencePerTurn} Ciencia"
        }
      }
    }
  }

  fun resolveEventChoice(choice: EventChoice) {
    val camp = activeCampaign.value ?: return
    _activeEvent.value = null
    val headline = "Decisión ejecutiva: ${choice.labelEs}."
    viewModelScope.launch {
      repository.updateCampaignFields(
        camp.id,
        mapOf(
          "treasury" to (camp.treasury + choice.treasuryDelta).coerceIn(-100000L, 100000000L),
          "militaryPower" to (camp.militaryPower + choice.militaryDelta).coerceAtLeast(0L),
          "stability" to (camp.stability + choice.stabilityDelta).coerceIn(0L, 100L),
          "approval" to (camp.approval + choice.approvalDelta).coerceIn(0L, 100L),
          "diplomacyPoints" to (camp.diplomacyPoints + choice.diplomacyDelta).coerceAtLeast(0L),
          "lastHeadline" to headline,
        ),
      )
      logChronicle(camp, "EVENTO", "$headline (${choice.effectSummaryEs})")
      _feedbackMessage.value = choice.effectSummaryEs
    }
  }

  fun claimHegemonicVictory() {
    val camp = activeCampaign.value ?: return
    if (isCampaignReadOnly(camp)) return
    val objectives = computeObjectives(camp)
    if (objectives.count { it.completed } < 3) {
      _feedbackMessage.value = "Completa al menos 3 de 4 objetivos estratégicos."
      return
    }
    val headline = "¡${camp.countryName} alcanzó la Victoria Hegemónica en ${camp.year}!"
    viewModelScope.launch {
      _isBusy.value = true
      val res = repository.updateCampaignFields(
        camp.id,
        mapOf(
          "status" to CampaignStatus.VICTORY.name,
          "lastHeadline" to headline,
        ),
      )
      _isBusy.value = false
      res.onSuccess {
        logChronicle(camp, "VICTORIA", headline)
        _feedbackMessage.value = headline
      }
    }
  }

  fun deleteCampaign(campaignId: String) {
    viewModelScope.launch {
      _isBusy.value = true
      val res = repository.deleteCampaign(campaignId)
      _isBusy.value = false
      if (_activeCampaignId.value == campaignId) {
        _activeCampaignId.value = null
      }
      res.onSuccess { _feedbackMessage.value = "Campaña eliminada." }
    }
  }

  private data class ResourceOp(
    val field: String,
    val amount: Long,
    val cash: Long,
    val label: String,
  )

  private companion object {
    const val TAG = "GameViewModel"
    const val STOP_TIMEOUT_MILLIS = 5000L
  }
}
