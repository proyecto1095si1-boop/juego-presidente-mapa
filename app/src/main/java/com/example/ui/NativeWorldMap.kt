package com.example.ui

import android.graphics.Color as AndroidColor
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.example.data.Campaign
import com.example.data.Faction
import com.example.data.ManagedProvince
import com.example.data.VectorCountry
import com.example.data.VectorProvince
import com.example.data.WorldGeoRepository
import com.example.data.WorldProvinceIndex
import com.example.ui.theme.BorderGlass
import com.example.ui.theme.ImperialCyan
import com.example.ui.theme.TacticalSlate
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlin.math.max
import kotlin.math.min

@Composable
fun NativeWorldMap(
  viewModel: GameViewModel,
  activeCampaign: Campaign?,
  provinces: List<ManagedProvince>,
  previewCountryCode: String?,
  selectedProvinceKey: String?,
  is3D: Boolean,
  showProvinces: Boolean,
  showRelief: Boolean,
  reloadTrigger: Int,
  modifier: Modifier = Modifier,
) {
  val context = LocalContext.current
  val scope = rememberCoroutineScope()

  var countries by remember { mutableStateOf<List<VectorCountry>>(emptyList()) }
  var provinceIndex by remember { mutableStateOf<WorldProvinceIndex?>(null) }
  var viewportSize by remember { mutableStateOf(IntSize.Zero) }

  // Camera state in map space [0..MAP_WIDTH, 0..MAP_HEIGHT]
  val centerX = remember { Animatable(WorldGeoRepository.MAP_WIDTH * 0.44f) }
  val centerY = remember { Animatable(WorldGeoRepository.MAP_HEIGHT * 0.47f) }
  val zoom = remember { Animatable(1.08f) }

  val tiltDegrees by animateFloatAsState(
    targetValue = if (is3D) 11f else 0f,
    animationSpec = tween(durationMillis = 420),
    label = "mapTilt",
  )

  // Track base scale based on viewport dimensions
  var baseScale by remember { mutableFloatStateOf(0.5f) }
  val minZoom = 0.88f
  val maxZoom = 18f

  // Load offline vector map data immediately (countries first ~15ms, then provinces ~90ms)
  LaunchedEffect(reloadTrigger) {
    try {
      viewModel.onMapStatusChanged("Cargando atlas mundial...", "loading")
      val loadedCountries = WorldGeoRepository.loadCountries(context)
      countries = loadedCountries
      viewModel.onVectorCountriesLoaded(loadedCountries)
      viewModel.onMapStatusChanged("Mapa listo • Cargando provincias...", "loading")

      val loadedProvs = WorldGeoRepository.loadProvinces(context)
      provinceIndex = loadedProvs
      viewModel.onVectorProvincesLoaded(
        totalCount = loadedProvs.provinces.size,
        totalsMap = loadedProvs.totalsByCountry,
        countries = loadedCountries,
      )
    } catch (e: Exception) {
      viewModel.onMapLoadError("Error al inicializar el mapa: ${e.localizedMessage ?: "desconocido"}")
    }
  }

  // Lookup tables for quick faction rendering
  val managedByProvinceKey = remember(provinces) {
    provinces.associateBy { it.provinceKey }
  }
  val allySet = remember(activeCampaign?.alliedCountries) {
    activeCampaign?.alliedCountries?.toSet() ?: emptySet()
  }
  val rivalSet = remember(activeCampaign?.rivalCountries) {
    activeCampaign?.rivalCountries?.toSet() ?: emptySet()
  }

  // Helper to smoothly animate camera
  suspend fun animateCameraTo(targetX: Float, targetY: Float, targetZoom: Float) = coroutineScope {
    val clampedZoom = targetZoom.coerceIn(minZoom, maxZoom)
    val clampedX = targetX.coerceIn(0f, WorldGeoRepository.MAP_WIDTH)
    val clampedY = targetY.coerceIn(0f, WorldGeoRepository.MAP_HEIGHT)
    launch { centerX.animateTo(clampedX, tween(650, easing = FastOutSlowInEasing)) }
    launch { centerY.animateTo(clampedY, tween(650, easing = FastOutSlowInEasing)) }
    launch { zoom.animateTo(clampedZoom, tween(650, easing = FastOutSlowInEasing)) }
  }

  fun flyToCountryCode(code: String, forLauncher: Boolean) {
    val country = countries.firstOrNull { it.code.equals(code, ignoreCase = true) } ?: return
    val spanX = (country.maxX - country.minX).coerceAtLeast(36f)
    val spanY = (country.maxY - country.minY).coerceAtLeast(28f)
    val fitRatioX = (WorldGeoRepository.MAP_WIDTH / spanX) * 0.36f
    val fitRatioY = (WorldGeoRepository.MAP_HEIGHT / spanY) * 0.42f
    val targetZoom = min(fitRatioX, fitRatioY).coerceIn(1.65f, 7.5f)
    // In launcher mode, shift camera center slightly west so the country appears to the right of the left drawer
    val offsetX = if (forLauncher) -(WorldGeoRepository.MAP_WIDTH * 0.08f / targetZoom) else 0f
    scope.launch {
      animateCameraTo(country.mapCenterX + offsetX, country.mapCenterY, targetZoom)
    }
  }

  // Handle imperative camera commands from ViewModel
  LaunchedEffect(viewModel, countries) {
    viewModel.mapCommands.collect { cmd ->
      when (cmd) {
        is MapCommand.HighlightCountry -> flyToCountryCode(cmd.countryCode, forLauncher = true)
        is MapCommand.FlyToCountry -> flyToCountryCode(cmd.countryCode, forLauncher = false)
        is MapCommand.FlyToCoordinates -> {
          val pt = WorldGeoRepository.lngLatToMap(cmd.lng, cmd.lat)
          scope.launch { animateCameraTo(pt.x, pt.y, cmd.zoom) }
        }
        MapCommand.ResetCamera -> {
          val offsetX = if (activeCampaign == null) 0.43f else 0.50f
          scope.launch {
            animateCameraTo(
              WorldGeoRepository.MAP_WIDTH * offsetX,
              WorldGeoRepository.MAP_HEIGHT * 0.47f,
              1.08f,
            )
          }
        }
      }
    }
  }

  // Reusable native Canvas Paint objects (zero per-frame allocations)
  val paints = remember { MapPaintCache() }

  // Precomputed lat/lon graticule positions in map space
  val graticules = remember {
    val vLines = (-150..150 step 30).map { lon -> WorldGeoRepository.lngLatToMap(lon.toDouble(), 0.0).x }
    val hLines = (-45..75 step 15).map { lat ->
      lat to WorldGeoRepository.lngLatToMap(0.0, lat.toDouble()).y
    }
    vLines to hLines
  }

  val currentCampaign by rememberUpdatedState(activeCampaign)
  val currentCountries by rememberUpdatedState(countries)
  val currentProvIndex by rememberUpdatedState(provinceIndex)

  Box(
    modifier = modifier
      .fillMaxSize()
      .background(
        Brush.radialGradient(
          colors = listOf(
            Color(0xFF103454),
            Color(0xFF092138),
            Color(0xFF051322),
          ),
        )
      )
      .onSizeChanged { size ->
        viewportSize = size
        if (size.width > 0 && size.height > 0) {
          baseScale = min(
            size.width.toFloat() / WorldGeoRepository.MAP_WIDTH,
            size.height.toFloat() / WorldGeoRepository.MAP_HEIGHT,
          ) * 1.12f
        }
      },
  ) {
    Canvas(
      modifier = Modifier
        .fillMaxSize()
        .graphicsLayer {
          cameraDistance = 18f * density
          rotationX = tiltDegrees
        }
        .pointerInput(Unit) {
          detectTransformGestures { centroid, pan, gestureZoom, _ ->
            val vw = size.width.toFloat()
            val vh = size.height.toFloat()
            if (vw <= 0f || vh <= 0f) return@detectTransformGestures

            val oldZoom = zoom.value
            val oldScale = baseScale * oldZoom
            val newZoom = (oldZoom * gestureZoom).coerceIn(minZoom, maxZoom)
            val newScale = baseScale * newZoom

            val focalMapX = centerX.value + (centroid.x - vw / 2f) / oldScale
            val focalMapY = centerY.value + (centroid.y - vh / 2f) / oldScale

            val nextCenterX = (focalMapX - (centroid.x + pan.x - vw / 2f) / newScale)
              .coerceIn(0f, WorldGeoRepository.MAP_WIDTH)
            val nextCenterY = (focalMapY - (centroid.y + pan.y - vh / 2f) / newScale)
              .coerceIn(0f, WorldGeoRepository.MAP_HEIGHT)

            scope.launch {
              zoom.snapTo(newZoom)
              centerX.snapTo(nextCenterX)
              centerY.snapTo(nextCenterY)
            }
          }
        }
        .pointerInput(Unit) {
          detectTapGestures(
            onDoubleTap = { tapOffset ->
              val vw = size.width.toFloat()
              val vh = size.height.toFloat()
              if (vw <= 0f || vh <= 0f) return@detectTapGestures
              val scale = baseScale * zoom.value
              val mapX = centerX.value + (tapOffset.x - vw / 2f) / scale
              val mapY = centerY.value + (tapOffset.y - vh / 2f) / scale
              scope.launch {
                animateCameraTo(mapX, mapY, (zoom.value * 1.9f).coerceAtMost(maxZoom))
              }
            },
            onTap = { tapOffset ->
              val vw = size.width.toFloat()
              val vh = size.height.toFloat()
              if (vw <= 0f || vh <= 0f) return@detectTapGestures

              val scale = baseScale * zoom.value
              val mapX = centerX.value + (tapOffset.x - vw / 2f) / scale
              val mapY = centerY.value + (tapOffset.y - vh / 2f) / scale

              val camp = currentCampaign
              if (camp == null) {
                val tappedCountry = WorldGeoRepository.findCountryAt(mapX, mapY, currentCountries)
                if (tappedCountry != null) {
                  viewModel.onCountryTappedOnMap(tappedCountry.code, tappedCountry.name)
                  flyToCountryCode(tappedCountry.code, forLauncher = true)
                }
              } else {
                val provs = currentProvIndex?.provinces.orEmpty()
                val tappedProv = WorldGeoRepository.findProvinceAt(mapX, mapY, provs)
                if (tappedProv != null) {
                  viewModel.onProvinceSelected(
                    provinceKey = tappedProv.key,
                    name = tappedProv.name,
                    countryName = tappedProv.countryName,
                    countryCode = tappedProv.countryCode,
                    typeEn = tappedProv.typeEn,
                    elevation = tappedProv.elevationMeters,
                    lng = tappedProv.centroidLng,
                    lat = tappedProv.centroidLat,
                  )
                } else {
                  val tappedCountry = WorldGeoRepository.findCountryAt(mapX, mapY, currentCountries)
                  if (tappedCountry != null) {
                    val (lng, lat) = WorldGeoRepository.mapToLngLat(mapX, mapY)
                    viewModel.onProvinceSelected(
                      provinceKey = "${tappedCountry.code}_region",
                      name = "Región de ${tappedCountry.name}",
                      countryName = tappedCountry.name,
                      countryCode = tappedCountry.code,
                      typeEn = "Territorio",
                      elevation = 140L,
                      lng = lng,
                      lat = lat,
                    )
                  }
                }
              }
            },
          )
        }
        .testTag("native_world_map"),
    ) {
      val vw = size.width
      val vh = size.height
      if (vw <= 0f || vh <= 0f) return@Canvas

      val curZoom = zoom.value
      val curCenterX = centerX.value
      val curCenterY = centerY.value
      val scale = baseScale * curZoom

      val halfW = (vw / 2f) / scale
      val halfH = (vh / 2f) / scale
      val viewMinX = curCenterX - halfW
      val viewMaxX = curCenterX + halfW
      val viewMinY = curCenterY - halfH
      val viewMaxY = curCenterY + halfH

      val native = drawContext.canvas.nativeCanvas
      native.save()
      native.translate(vw / 2f, vh / 2f)
      native.scale(scale, scale)
      native.translate(-curCenterX, -curCenterY)

      // 1. Graticule lines
      paints.graticule.strokeWidth = 0.8f / scale
      paints.equator.strokeWidth = 1.2f / scale
      for (gx in graticules.first) {
        if (gx in viewMinX..viewMaxX) {
          native.drawLine(gx, max(0f, viewMinY), gx, min(WorldGeoRepository.MAP_HEIGHT, viewMaxY), paints.graticule)
        }
      }
      for ((lat, gy) in graticules.second) {
        if (gy in viewMinY..viewMaxY) {
          val linePaint = if (lat == 0) paints.equator else paints.graticule
          native.drawLine(max(0f, viewMinX), gy, min(WorldGeoRepository.MAP_WIDTH, viewMaxX), gy, linePaint)
        }
      }

      // 2. 2.5D Landmass Drop Shadow for depth
      if (is3D || showRelief) {
        val shadowShift = 3.2f / scale
        native.save()
        native.translate(shadowShift, shadowShift * 1.2f)
        for (country in countries) {
          if (country.maxX < viewMinX || country.minX > viewMaxX ||
            country.maxY < viewMinY || country.minY > viewMaxY
          ) {
            continue
          }
          native.drawPath(country.androidPath, paints.landShadow)
        }
        native.restore()
      }

      // 3. Country fills (biome relief or clean tactical cartography)
      for (country in countries) {
        if (country.maxX < viewMinX || country.minX > viewMaxX ||
          country.maxY < viewMinY || country.minY > viewMaxY
        ) {
          continue
        }
        val fillPaint = if (showRelief) {
          paints.reliefFills[country.reliefBucket.coerceIn(0, paints.reliefFills.lastIndex)]
        } else {
          paints.flatLandFill
        }
        native.drawPath(country.androidPath, fillPaint)

        // Subtle inner highlight for selected country during launcher mode
        if (activeCampaign == null && previewCountryCode != null &&
          country.code.equals(previewCountryCode, ignoreCase = true)
        ) {
          native.drawPath(country.androidPath, paints.selectedCountryFill)
        }

        // Country-level diplomatic tinting in Campaign mode when zoomed out
        if (activeCampaign != null) {
          when {
            country.code in allySet -> native.drawPath(country.androidPath, paints.allyCountryTint)
            country.code in rivalSet -> native.drawPath(country.androidPath, paints.rivalCountryTint)
          }
        }
      }

      // 4. Province fills & borders (faction-owned provinces always draw; all visible provinces draw when zoomed)
      val provs = provinceIndex?.provinces
      if (provs != null && showProvinces) {
        val drawAllBorders = curZoom >= 1.9f
        paints.provinceBorder.strokeWidth = 0.7f / scale

        for (prov in provs) {
          if (prov.maxX < viewMinX || prov.minX > viewMaxX ||
            prov.maxY < viewMinY || prov.minY > viewMaxY
          ) {
            continue
          }
          val managedProv = managedByProvinceKey[prov.key]
          val faction = managedProv?.faction
          val isSelectedProv = prov.key == selectedProvinceKey

          if (faction != null) {
            val fPaint = when (faction) {
              Faction.PLAYER.wireValue -> paints.playerFill
              Faction.ALLY.wireValue -> paints.allyFill
              Faction.ENEMY.wireValue -> paints.rivalFill
              else -> null
            }
            if (fPaint != null) {
              native.drawPath(prov.androidPath, fPaint)
            }
          }
          if (isSelectedProv) {
            native.drawPath(prov.androidPath, paints.selectedProvFill)
          }
          if (drawAllBorders || faction != null || isSelectedProv) {
            native.drawPath(prov.androidPath, paints.provinceBorder)
          }
          if (isSelectedProv) {
            paints.selectedBorder.strokeWidth = 2.6f / scale
            native.drawPath(prov.androidPath, paints.selectedBorder)
          }

          if (curZoom >= 2.8f && managedProv != null && faction == Faction.PLAYER.wireValue) {
            if (managedProv.developmentLevel > 1L) {
              native.drawCircle(
                prov.mapCenterX - (3f / scale),
                prov.mapCenterY - (5f / scale),
                2.5f / scale,
                paints.devBadgePaint,
              )
            }
            if (managedProv.fortificationLevel > 0L) {
              native.drawCircle(
                prov.mapCenterX + (3.5f / scale),
                prov.mapCenterY - (5f / scale),
                2.5f / scale,
                paints.fortBadgePaint,
              )
            }
          }
        }
      }

      // 5. Country Borders (drawn cleanly on top of provinces)
      paints.countryBorder.strokeWidth = (1.1f / scale).coerceAtLeast(0.18f)
      paints.selectedBorder.strokeWidth = 2.8f / scale
      for (country in countries) {
        if (country.maxX < viewMinX || country.minX > viewMaxX ||
          country.maxY < viewMinY || country.minY > viewMaxY
        ) {
          continue
        }
        val isPreviewed = activeCampaign == null && previewCountryCode != null &&
          country.code.equals(previewCountryCode, ignoreCase = true)
        val isPlayerCountry = activeCampaign != null &&
          country.code.equals(activeCampaign.countryCode, ignoreCase = true)
        native.drawPath(
          country.androidPath,
          when {
            isPreviewed -> paints.selectedBorder
            isPlayerCountry -> paints.playerCountryBorder.apply { strokeWidth = 2.2f / scale }
            else -> paints.countryBorder
          },
        )
      }

      native.restore()

      // 6. Screen-space crisp labels (collision-free, legible at every zoom)
      val placedRects = ArrayList<RectF>(48)
      val minLabelSpanPx = 38f
      for (country in countries) {
        if (country.maxX < viewMinX || country.minX > viewMaxX ||
          country.maxY < viewMinY || country.minY > viewMaxY
        ) {
          continue
        }
        val boxWidthPx = (country.maxX - country.minX) * scale
        val isHighlighted = country.code == previewCountryCode || country.code == activeCampaign?.countryCode
        if (boxWidthPx < minLabelSpanPx && !isHighlighted) continue

        val sx = vw / 2f + (country.mapCenterX - curCenterX) * scale
        val sy = vh / 2f + (country.mapCenterY - curCenterY) * scale
        if (sx < 24f || sx > vw - 24f || sy < 24f || sy > vh - 24f) continue

        val label = country.name.uppercase()
        val halfTw = paints.countryTextFill.measureText(label) * 0.54f
        val rect = RectF(sx - halfTw, sy - 11f, sx + halfTw, sy + 7f)
        if (!isHighlighted && overlapsAny(rect, placedRects)) continue
        placedRects.add(rect)

        native.drawText(label, sx, sy, paints.countryTextHalo)
        native.drawText(label, sx, sy, paints.countryTextFill)
      }

      // Province labels when zoomed deep into a country
      if (provs != null && showProvinces && curZoom >= 4.2f) {
        for (prov in provs) {
          if (prov.maxX < viewMinX || prov.minX > viewMaxX ||
            prov.maxY < viewMinY || prov.minY > viewMaxY
          ) {
            continue
          }
          val boxW = (prov.maxX - prov.minX) * scale
          if (boxW < 42f && prov.key != selectedProvinceKey) continue

          val sx = vw / 2f + (prov.mapCenterX - curCenterX) * scale
          val sy = vh / 2f + (prov.mapCenterY - curCenterY) * scale
          if (sx < 16f || sx > vw - 16f || sy < 16f || sy > vh - 16f) continue

          val halfTw = paints.provTextFill.measureText(prov.name) * 0.54f
          val rect = RectF(sx - halfTw, sy - 9f, sx + halfTw, sy + 6f)
          if (prov.key != selectedProvinceKey && overlapsAny(rect, placedRects)) continue
          placedRects.add(rect)

          native.drawText(prov.name, sx, sy, paints.provTextHalo)
          native.drawText(prov.name, sx, sy, paints.provTextFill)
        }
      }
    }

    // Compact Zoom +/- controls (friendly for mouse/emulator & touch users)
    Surface(
      color = TacticalSlate.copy(alpha = 0.88f),
      border = BorderStroke(1.dp, BorderGlass),
      shape = RoundedCornerShape(12.dp),
      modifier = Modifier
        .safeDrawingPadding()
        .align(Alignment.TopEnd)
        .padding(top = 60.dp, end = 12.dp),
    ) {
      Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(2.dp),
        modifier = Modifier.padding(2.dp),
      ) {
        IconButton(
          onClick = {
            scope.launch {
              animateCameraTo(centerX.value, centerY.value, (zoom.value * 1.45f).coerceAtMost(maxZoom))
            }
          },
          modifier = Modifier.size(38.dp).minimumInteractiveComponentSize().testTag("map_zoom_in_btn"),
        ) {
          Icon(Icons.Default.Add, contentDescription = "Acercar mapa", tint = ImperialCyan, modifier = Modifier.size(18.dp))
        }
        IconButton(
          onClick = {
            scope.launch {
              animateCameraTo(centerX.value, centerY.value, (zoom.value / 1.45f).coerceAtLeast(minZoom))
            }
          },
          modifier = Modifier.size(38.dp).minimumInteractiveComponentSize().testTag("map_zoom_out_btn"),
        ) {
          Icon(Icons.Default.Remove, contentDescription = "Alejar mapa", tint = Color.White, modifier = Modifier.size(18.dp))
        }
      }
    }
  }
}

private fun overlapsAny(candidate: RectF, existing: List<RectF>): Boolean {
  for (r in existing) {
    if (RectF.intersects(candidate, r)) return true
  }
  return false
}

private class MapPaintCache {
  val graticule = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    color = AndroidColor.argb(38, 148, 197, 235)
    pathEffect = DashPathEffect(floatArrayOf(6f, 6f), 0f)
  }

  val equator = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    color = AndroidColor.argb(72, 56, 189, 248)
  }

  val landShadow = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
    color = AndroidColor.argb(120, 3, 12, 22)
  }

  val flatLandFill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
    color = AndroidColor.rgb(46, 98, 72)
  }

  val reliefFills = listOf(
    Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.FILL
      color = AndroidColor.rgb(54, 112, 74) // Lowland emerald
    },
    Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.FILL
      color = AndroidColor.rgb(74, 124, 78) // Temperate forest / valley
    },
    Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.FILL
      color = AndroidColor.rgb(138, 128, 78) // Arid plateau / steppe
    },
    Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.FILL
      color = AndroidColor.rgb(122, 98, 70) // Mountain cordillera
    },
    Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.FILL
      color = AndroidColor.rgb(92, 120, 114) // Boreal / tundra
    },
  )

  val selectedCountryFill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
    color = AndroidColor.argb(125, 56, 189, 248)
  }

  val allyCountryTint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
    color = AndroidColor.argb(82, 34, 197, 94)
  }

  val rivalCountryTint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
    color = AndroidColor.argb(82, 239, 68, 68)
  }

  val playerFill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
    color = AndroidColor.argb(145, 37, 99, 235)
  }

  val allyFill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
    color = AndroidColor.argb(125, 22, 163, 74)
  }

  val rivalFill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
    color = AndroidColor.argb(125, 220, 38, 38)
  }

  val selectedProvFill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
    color = AndroidColor.argb(165, 56, 189, 248)
  }

  val provinceBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    color = AndroidColor.argb(135, 226, 232, 240)
  }

  val countryBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    color = AndroidColor.argb(215, 241, 245, 249)
  }

  val playerCountryBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    color = AndroidColor.rgb(96, 165, 250)
  }

  val selectedBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    color = AndroidColor.rgb(251, 191, 36)
  }

  val countryTextHalo = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    textAlign = Paint.Align.CENTER
    textSize = 23f
    typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    style = Paint.Style.STROKE
    strokeWidth = 4.2f
    color = AndroidColor.argb(215, 7, 20, 34)
  }

  val countryTextFill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    textAlign = Paint.Align.CENTER
    textSize = 23f
    typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    style = Paint.Style.FILL
    color = AndroidColor.argb(240, 248, 250, 252)
  }

  val provTextHalo = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    textAlign = Paint.Align.CENTER
    textSize = 19f
    typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    style = Paint.Style.STROKE
    strokeWidth = 3.5f
    color = AndroidColor.argb(220, 7, 20, 34)
  }

  val provTextFill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    textAlign = Paint.Align.CENTER
    textSize = 19f
    typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    style = Paint.Style.FILL
    color = AndroidColor.rgb(253, 230, 138)
  }

  val devBadgePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
    color = AndroidColor.rgb(245, 158, 11)
  }

  val fortBadgePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
    color = AndroidColor.rgb(56, 189, 248)
  }
}
