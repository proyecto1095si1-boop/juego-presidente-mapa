package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.credentials.CredentialManager
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.auth.AuthScreen
import com.example.auth.attemptAutoSignIn
import com.example.auth.signOut
import com.example.data.CampaignRepository
import com.example.data.UiState
import com.example.data.local.AtlasLocalDatabase
import com.example.data.local.LocalCampaignRepository
import com.example.ui.CampaignLauncherScreen
import com.example.ui.GameHudScreen
import com.example.ui.GameViewModel
import com.example.ui.NativeWorldMap
import com.example.ui.theme.AtlasImperioTheme
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FirebaseFirestore

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    setContent {
      AtlasImperioTheme {
        AppNavigation()
      }
    }
  }
}

@Composable
fun AppNavigation() {
  val context = LocalContext.current
  val scope = rememberCoroutineScope()
  val credentialManager = remember(context) { CredentialManager.create(context) }
  var currentUser by remember { mutableStateOf(Firebase.auth.currentUser) }
  var isGuestMode by rememberSaveable { mutableStateOf(false) }

  DisposableEffect(Unit) {
    val listener = FirebaseAuth.AuthStateListener { auth ->
      currentUser = auth.currentUser
      if (auth.currentUser != null) {
        isGuestMode = false
      }
    }
    Firebase.auth.addAuthStateListener(listener)
    onDispose {
      Firebase.auth.removeAuthStateListener(listener)
    }
  }

  LaunchedEffect(Unit) {
    attemptAutoSignIn(
      context = context,
      credentialManager = credentialManager,
      onAuthSuccess = {
        currentUser = Firebase.auth.currentUser
        isGuestMode = false
      },
      onUnauthenticated = {},
      scope = scope,
    )
  }

  val user = currentUser
  when {
    user != null -> {
      val uid = user.uid
      key(uid) {
        AuthenticatedGameRoot(
          sessionId = uid,
          isGuestMode = false,
          userEmail = user.email,
          onExitSession = {
            signOut(credentialManager = credentialManager, scope = scope) {
              currentUser = null
            }
          },
        )
      }
    }
    isGuestMode -> {
      key(LocalCampaignRepository.GUEST_USER_ID) {
        AuthenticatedGameRoot(
          sessionId = LocalCampaignRepository.GUEST_USER_ID,
          isGuestMode = true,
          userEmail = null,
          onExitSession = { isGuestMode = false },
        )
      }
    }
    else -> {
      AuthScreen(
        onAuthSuccess = {
          currentUser = Firebase.auth.currentUser
          isGuestMode = false
        },
        onContinueAsGuest = {
          isGuestMode = true
        },
      )
    }
  }
}

@Composable
fun AuthenticatedGameRoot(
  sessionId: String,
  isGuestMode: Boolean,
  userEmail: String?,
  onExitSession: () -> Unit,
) {
  val viewModel: GameViewModel = viewModel(
    key = sessionId,
    factory = viewModelFactory {
      initializer {
        val app = checkNotNull(this[APPLICATION_KEY]) {
          "APPLICATION_KEY missing from CreationExtras"
        }
        val dataSource = if (isGuestMode) {
          LocalCampaignRepository(AtlasLocalDatabase.getInstance(app))
        } else {
          val databaseId = app.getString(R.string.firestore_database_id)
          CampaignRepository(FirebaseFirestore.getInstance(databaseId))
        }
        GameViewModel(
          repository = dataSource,
          currentUserId = sessionId,
        )
      }
    },
  )

  val campaignsState by viewModel.campaignsState.collectAsStateWithLifecycle()
  val activeCampaign by viewModel.activeCampaign.collectAsStateWithLifecycle()
  val provincesState by viewModel.activeProvincesState.collectAsStateWithLifecycle()
  val currentTab by viewModel.currentTab.collectAsStateWithLifecycle()
  val selectedProvince by viewModel.selectedProvince.collectAsStateWithLifecycle()
  val mapStatus by viewModel.mapStatus.collectAsStateWithLifecycle()
  val mapError by viewModel.mapError.collectAsStateWithLifecycle()
  val isMapReady by viewModel.isMapReady.collectAsStateWithLifecycle()
  val worldCountryTotals by viewModel.worldCountryTotals.collectAsStateWithLifecycle()
  val worldCountries by viewModel.worldCountries.collectAsStateWithLifecycle()
  val is3D by viewModel.is3D.collectAsStateWithLifecycle()
  val showProvinces by viewModel.showProvinces.collectAsStateWithLifecycle()
  val showRelief by viewModel.showRelief.collectAsStateWithLifecycle()
  val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()
  val activeEvent by viewModel.activeEvent.collectAsStateWithLifecycle()
  val feedbackMessage by viewModel.feedbackMessage.collectAsStateWithLifecycle()
  val previewCountry by viewModel.previewCountry.collectAsStateWithLifecycle()
  val chronicle by viewModel.chronicle.collectAsStateWithLifecycle()

  var mapReloadTrigger by remember { mutableIntStateOf(0) }
  val activeProvinces = (provincesState as? UiState.Success)?.data ?: emptyList()

  Box(modifier = Modifier.fillMaxSize()) {
    NativeWorldMap(
      viewModel = viewModel,
      activeCampaign = activeCampaign,
      provinces = activeProvinces,
      previewCountryCode = previewCountry?.code,
      selectedProvinceKey = selectedProvince?.provinceKey,
      is3D = is3D,
      showProvinces = showProvinces,
      showRelief = showRelief,
      reloadTrigger = mapReloadTrigger,
      modifier = Modifier.fillMaxSize(),
    )

    val currentCamp = activeCampaign
    if (currentCamp == null) {
      CampaignLauncherScreen(
        campaignsState = campaignsState,
        worldCountries = worldCountries,
        previewCountry = previewCountry,
        mapStatus = mapStatus,
        mapError = mapError,
        isBusy = isBusy,
        userEmail = userEmail,
        isGuestMode = isGuestMode,
        onPreviewCountry = viewModel::selectPreviewCountry,
        onClearPreview = viewModel::clearPreviewCountry,
        onOpenCampaign = viewModel::openCampaign,
        onStartNewCampaign = viewModel::startNewCampaign,
        onDeleteCampaign = viewModel::deleteCampaign,
        onResetCamera = viewModel::resetCamera,
        onRetryMap = { mapReloadTrigger++ },
        onSignOut = onExitSession,
      )
    } else {
      GameHudScreen(
        campaign = currentCamp,
        provinces = activeProvinces,
        currentTab = currentTab,
        selectedProvince = selectedProvince,
        worldCountryTotals = worldCountryTotals,
        worldCountries = worldCountries,
        chronicle = chronicle,
        mapStatus = mapStatus,
        mapError = mapError,
        is3D = is3D,
        showProvinces = showProvinces,
        showRelief = showRelief,
        isBusy = isBusy,
        activeEvent = activeEvent,
        feedbackMessage = feedbackMessage,
        viewModel = viewModel,
        onRetryMap = { mapReloadTrigger++ },
      )
    }
  }
}
