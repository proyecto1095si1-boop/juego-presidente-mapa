package com.example.data

import android.content.Context
import android.graphics.Path
import android.util.JsonReader
import androidx.compose.runtime.Immutable
import androidx.compose.ui.geometry.Offset
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.InputStreamReader
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sinh
import kotlin.math.tan

@Immutable
data class VectorCountry(
  val code: String,
  val name: String,
  val centroidLng: Double,
  val centroidLat: Double,
  val mapCenterX: Float,
  val mapCenterY: Float,
  val minX: Float,
  val minY: Float,
  val maxX: Float,
  val maxY: Float,
  val reliefBucket: Int,
  val rings: List<FloatArray>,
  val androidPath: Path,
)

@Immutable
data class VectorProvince(
  val key: String,
  val countryCode: String,
  val countryName: String,
  val name: String,
  val typeEn: String,
  val centroidLng: Double,
  val centroidLat: Double,
  val mapCenterX: Float,
  val mapCenterY: Float,
  val elevationMeters: Long,
  val minX: Float,
  val minY: Float,
  val maxX: Float,
  val maxY: Float,
  val rings: List<FloatArray>,
  val androidPath: Path,
)

@Immutable
data class WorldProvinceIndex(
  val provinces: List<VectorProvince>,
  val byCountry: Map<String, List<VectorProvince>>,
  val totalsByCountry: Map<String, Int>,
)

object WorldGeoRepository {
  const val MAP_WIDTH = 2048f
  const val MAP_HEIGHT = 1248f

  private const val MIN_LAT = -58.0
  private const val MAX_LAT = 81.0
  private val MERC_Y_TOP = rawMercatorY(MAX_LAT)
  private val MERC_Y_BOTTOM = rawMercatorY(MIN_LAT)
  private val MERC_Y_SPAN = MERC_Y_BOTTOM - MERC_Y_TOP

  private val countriesMutex = Mutex()
  private val provincesMutex = Mutex()

  @Volatile
  private var cachedCountries: List<VectorCountry>? = null

  @Volatile
  private var cachedProvinces: WorldProvinceIndex? = null

  private fun rawMercatorY(latDeg: Double): Double {
    val clamped = latDeg.coerceIn(MIN_LAT, MAX_LAT)
    val rad = Math.toRadians(clamped)
    return (1.0 - ln(tan(rad) + 1.0 / cos(rad)) / PI) / 2.0
  }

  fun lngLatToMap(lng: Double, lat: Double): Offset {
    val nx = ((lng.coerceIn(-180.0, 180.0) + 180.0) / 360.0).toFloat() * MAP_WIDTH
    val my = ((rawMercatorY(lat) - MERC_Y_TOP) / MERC_Y_SPAN).toFloat().coerceIn(0f, 1f) * MAP_HEIGHT
    return Offset(nx, my)
  }

  fun mapToLngLat(mapX: Float, mapY: Float): Pair<Double, Double> {
    val lng = ((mapX / MAP_WIDTH) * 360.0 - 180.0).coerceIn(-180.0, 180.0)
    val mercY = MERC_Y_TOP + (mapY / MAP_HEIGHT).toDouble().coerceIn(0.0, 1.0) * MERC_Y_SPAN
    val n = PI - 2.0 * PI * mercY
    val lat = Math.toDegrees(kotlin.math.atan(sinh(n))).coerceIn(MIN_LAT, MAX_LAT)
    return lng to lat
  }

  suspend fun loadCountries(context: Context): List<VectorCountry> {
    cachedCountries?.let { return it }
    return countriesMutex.withLock {
      cachedCountries?.let { return it }
      val parsed = withContext(Dispatchers.Default) {
        parseCountries(context.applicationContext)
      }
      cachedCountries = parsed
      parsed
    }
  }

  suspend fun loadProvinces(context: Context): WorldProvinceIndex {
    cachedProvinces?.let { return it }
    return provincesMutex.withLock {
      cachedProvinces?.let { return it }
      val parsed = withContext(Dispatchers.Default) {
        parseProvinces(context.applicationContext)
      }
      cachedProvinces = parsed
      parsed
    }
  }

  fun findProvinceByKey(key: String): VectorProvince? =
    cachedProvinces?.provinces?.firstOrNull { it.key == key }

  fun getStarterProvinces(countryCode: String, countryName: String): List<StarterProvinceInput> {
    val index = cachedProvinces
    val list = index?.byCountry?.get(countryCode)
    if (!list.isNullOrEmpty()) {
      return list.map { prov ->
        StarterProvinceInput(
          provinceKey = prov.key,
          name = prov.name,
          countryCode = prov.countryCode,
          countryName = prov.countryName,
          faction = Faction.PLAYER.wireValue,
          elevationMeters = prov.elevationMeters,
        )
      }
    }
    return listOf(
      StarterProvinceInput(
        provinceKey = "${countryCode}_capital",
        name = "Capital de $countryName",
        countryCode = countryCode,
        countryName = countryName,
        faction = Faction.PLAYER.wireValue,
        elevationMeters = 140L,
      )
    )
  }

  fun findCountryAt(mapX: Float, mapY: Float, countries: List<VectorCountry>): VectorCountry? {
    for (country in countries) {
      if (mapX < country.minX || mapX > country.maxX || mapY < country.minY || mapY > country.maxY) {
        continue
      }
      for (ring in country.rings) {
        if (pointInRing(mapX, mapY, ring)) return country
      }
    }
    return null
  }

  fun findProvinceAt(mapX: Float, mapY: Float, provinces: List<VectorProvince>): VectorProvince? {
    for (prov in provinces) {
      if (mapX < prov.minX || mapX > prov.maxX || mapY < prov.minY || mapY > prov.maxY) {
        continue
      }
      for (ring in prov.rings) {
        if (pointInRing(mapX, mapY, ring)) return prov
      }
    }
    return null
  }

  private fun pointInRing(px: Float, py: Float, ring: FloatArray): Boolean {
    val n = ring.size / 2
    if (n < 3) return false
    var inside = false
    var j = n - 1
    for (i in 0 until n) {
      val xi = ring[i * 2]
      val yi = ring[i * 2 + 1]
      val xj = ring[j * 2]
      val yj = ring[j * 2 + 1]
      val dy = yj - yi
      val safeDy = if (abs(dy) < 1e-6f) 1e-6f else dy
      if (((yi > py) != (yj > py)) && (px < (xj - xi) * (py - yi) / safeDy + xi)) {
        inside = !inside
      }
      j = i
    }
    return inside
  }

  private fun parseCountries(context: Context): List<VectorCountry> {
    val result = ArrayList<VectorCountry>(180)
    context.assets.open("world_countries.json").use { stream ->
      JsonReader(InputStreamReader(stream, Charsets.UTF_8)).use { reader ->
        reader.beginArray()
        while (reader.hasNext()) {
          var code = ""
          var name = ""
          var cx = 0.0
          var cy = 0.0
          var rawRings: List<FloatArray> = emptyList()

          reader.beginObject()
          while (reader.hasNext()) {
            when (reader.nextName()) {
              "c" -> code = reader.nextString()
              "n" -> name = reader.nextString()
              "x" -> cx = reader.nextDouble()
              "y" -> cy = reader.nextDouble()
              "r" -> rawRings = readRings(reader)
              else -> reader.skipValue()
            }
          }
          reader.endObject()

          if (code.isNotEmpty() && rawRings.isNotEmpty()) {
            val projected = projectRings(rawRings)
            val center = lngLatToMap(cx, cy)
            val bucket = estimateReliefBucket(cx, cy, code)
            result.add(
              VectorCountry(
                code = code,
                name = name.ifEmpty { code },
                centroidLng = cx,
                centroidLat = cy,
                mapCenterX = center.x,
                mapCenterY = center.y,
                minX = projected.minX,
                minY = projected.minY,
                maxX = projected.maxX,
                maxY = projected.maxY,
                reliefBucket = bucket,
                rings = projected.rings,
                androidPath = projected.path,
              )
            )
          }
        }
        reader.endArray()
      }
    }
    return result
  }

  private fun parseProvinces(context: Context): WorldProvinceIndex {
    val result = ArrayList<VectorProvince>(4650)
    val byCountry = HashMap<String, MutableList<VectorProvince>>(200)
    val totals = HashMap<String, Int>(200)

    context.assets.open("world_provinces.json").use { stream ->
      JsonReader(InputStreamReader(stream, Charsets.UTF_8)).use { reader ->
        reader.beginArray()
        while (reader.hasNext()) {
          var key = ""
          var adm0 = ""
          var admin = ""
          var name = ""
          var typeEn = "Provincia"
          var cx = 0.0
          var cy = 0.0
          var rawRings: List<FloatArray> = emptyList()

          reader.beginObject()
          while (reader.hasNext()) {
            when (reader.nextName()) {
              "i" -> key = reader.nextString()
              "c" -> adm0 = reader.nextString()
              "a" -> admin = reader.nextString()
              "n" -> name = reader.nextString()
              "t" -> typeEn = reader.nextString()
              "x" -> cx = reader.nextDouble()
              "y" -> cy = reader.nextDouble()
              "r" -> rawRings = readRings(reader)
              else -> reader.skipValue()
            }
          }
          reader.endObject()

          if (key.isNotEmpty() && adm0.isNotEmpty() && rawRings.isNotEmpty()) {
            val projected = projectRings(rawRings)
            val center = lngLatToMap(cx, cy)
            val elev = estimateElevationMeters(cx, cy, key)
            val prov = VectorProvince(
              key = key,
              countryCode = adm0,
              countryName = admin.ifEmpty { adm0 },
              name = name.ifEmpty { "Región $key" },
              typeEn = typeEn.ifEmpty { "Provincia" },
              centroidLng = cx,
              centroidLat = cy,
              mapCenterX = center.x,
              mapCenterY = center.y,
              elevationMeters = elev,
              minX = projected.minX,
              minY = projected.minY,
              maxX = projected.maxX,
              maxY = projected.maxY,
              rings = projected.rings,
              androidPath = projected.path,
            )
            result.add(prov)
            byCountry.getOrPut(adm0) { ArrayList() }.add(prov)
            totals[adm0] = (totals[adm0] ?: 0) + 1
          }
        }
        reader.endArray()
      }
    }
    return WorldProvinceIndex(
      provinces = result,
      byCountry = byCountry,
      totalsByCountry = totals,
    )
  }

  private fun readRings(reader: JsonReader): List<FloatArray> {
    val rings = ArrayList<FloatArray>(2)
    val buf = ArrayList<Float>(64)
    reader.beginArray()
    while (reader.hasNext()) {
      buf.clear()
      reader.beginArray()
      while (reader.hasNext()) {
        buf.add(reader.nextDouble().toFloat())
      }
      reader.endArray()
      if (buf.size >= 6) {
        val arr = FloatArray(buf.size)
        for (k in buf.indices) arr[k] = buf[k]
        rings.add(arr)
      }
    }
    reader.endArray()
    return rings
  }

  private class ProjectedResult(
    val rings: List<FloatArray>,
    val path: Path,
    val minX: Float,
    val minY: Float,
    val maxX: Float,
    val maxY: Float,
  )

  private fun projectRings(rawRings: List<FloatArray>): ProjectedResult {
    val outRings = ArrayList<FloatArray>(rawRings.size)
    val path = Path()
    var minX = Float.MAX_VALUE
    var minY = Float.MAX_VALUE
    var maxX = -Float.MAX_VALUE
    var maxY = -Float.MAX_VALUE

    for (raw in rawRings) {
      val projected = FloatArray(raw.size)
      var i = 0
      while (i + 1 < raw.size) {
        val pt = lngLatToMap(raw[i].toDouble(), raw[i + 1].toDouble())
        projected[i] = pt.x
        projected[i + 1] = pt.y
        minX = min(minX, pt.x)
        minY = min(minY, pt.y)
        maxX = max(maxX, pt.x)
        maxY = max(maxY, pt.y)
        if (i == 0) {
          path.moveTo(pt.x, pt.y)
        } else {
          path.lineTo(pt.x, pt.y)
        }
        i += 2
      }
      path.close()
      outRings.add(projected)
    }
    return ProjectedResult(outRings, path, minX, minY, maxX, maxY)
  }

  private fun estimateReliefBucket(lng: Double, lat: Double, code: String): Int {
    val hash = (code.hashCode() and 0x7fffffff) % 3
    val absLat = abs(lat)
    return when {
      absLat > 60.0 -> 4 // Boreal / Tundra
      (lng in 70.0..105.0 && lat in 25.0..42.0) || // Himalayas / Tibet
        (lng in -76.0..-64.0 && lat in -45.0..10.0) || // Andes
        (lng in -120.0..-104.0 && lat in 32.0..55.0) -> 3 // Rockies
      absLat in 15.0..33.0 && lng in -16.0..58.0 -> 2 // Arid / Plateau belt
      else -> hash % 2 // Coastal & temperate green tones
    }
  }

  private fun estimateElevationMeters(lng: Double, lat: Double, key: String): Long {
    val jitter = ((key.hashCode() and 0x7fffffff) % 240).toLong()
    val base = when {
      lng in 72.0..102.0 && lat in 27.0..39.0 -> 2600L // Himalayas / Tibet
      lng in -75.0..-65.0 && lat in -40.0..5.0 -> 1850L // Andes
      lng in -118.0..-105.0 && lat in 33.0..54.0 -> 1450L // Rockies
      lng in 5.0..17.0 && lat in 44.0..48.0 -> 1300L // Alps
      lng in 35.0..43.0 && lat in 6.0..14.0 -> 1650L // Ethiopian Highlands
      abs(lat) > 55.0 -> 320L
      else -> 140L
    }
    return base + jitter
  }
}
