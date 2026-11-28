package com.example.data

import android.content.Context
import com.example.R
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import java.util.UUID

class CampaignRepository(
  private val db: FirebaseFirestore,
  private val auth: FirebaseAuth = Firebase.auth,
) : CampaignDataSource {
  constructor(context: Context) : this(
    FirebaseFirestore.getInstance(
      context.applicationContext.getString(R.string.firestore_database_id)
    )
  )

  private fun requireUserId(): String {
    return auth.currentUser?.uid
      ?: throw IllegalStateException("Debes iniciar sesión con Google para continuar.")
  }

  private fun safeDocId(raw: String): String {
    val cleaned = raw.replace(Regex("[^a-zA-Z0-9_\\-]"), "_")
    return cleaned.take(120).ifBlank { "doc_${UUID.randomUUID().toString().take(8)}" }
  }

  override fun observeCampaigns(userId: String): Flow<List<Campaign>> = flow {
    require(userId.isNotBlank()) { "El ID de usuario es obligatorio." }
    val path = "users/$userId/campaigns"
    emitAll(
      db.collection("users").document(userId).collection("campaigns")
        .snapshots()
        .map { snapshot ->
          snapshot.toObjects(Campaign::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
            .sortedByDescending { it.updatedAt ?: it.createdAt }
        }
        .catch { error ->
          val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
          if (firestoreError == null && error is CancellationException) throw error
          val exceptionToLog = firestoreError ?: (error as? Exception)
          if (exceptionToLog != null && auth.currentUser?.uid == userId) {
            handleFirestoreError(exceptionToLog, OperationType.LIST, path)
          }
          throw error
        }
    )
  }

  override fun observeProvinces(userId: String, campaignId: String): Flow<List<ManagedProvince>> = flow {
    require(userId.isNotBlank() && campaignId.isNotBlank()) { "Campaña inválida." }
    val path = "users/$userId/campaigns/$campaignId/provinces"
    emitAll(
      db.collection("users").document(userId)
        .collection("campaigns").document(campaignId)
        .collection("provinces")
        .snapshots()
        .map { snapshot ->
          snapshot.toObjects(ManagedProvince::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
        }
        .catch { error ->
          val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
          if (firestoreError == null && error is CancellationException) throw error
          val exceptionToLog = firestoreError ?: (error as? Exception)
          if (exceptionToLog != null && auth.currentUser?.uid == userId) {
            handleFirestoreError(exceptionToLog, OperationType.LIST, path)
          }
          throw error
        }
    )
  }

  override suspend fun createCampaignWithStarterProvinces(
    countryCode: String,
    countryName: String,
    preset: CountryPreset?,
    starterProvinces: List<StarterProvinceInput>,
  ): Result<String> {
    var opPath = "users/${auth.currentUser?.uid ?: "unauthenticated"}/campaigns"
    return try {
      val uid = requireUserId()
      val campaignId = safeDocId("camp_${countryCode.lowercase()}_${UUID.randomUUID().toString().take(8)}")
      val campRef = db.collection("users").document(uid).collection("campaigns").document(campaignId)
      opPath = campRef.path

      val cleanCode = countryCode.trim().take(8).ifBlank { "NATION" }
      val cleanName = countryName.trim().take(60).ifBlank { cleanCode }
      val playerCount = starterProvinces.count { it.faction == Faction.PLAYER.wireValue }.toLong()

      val campaignPayload = mapOf(
        "userId" to uid,
        "countryCode" to cleanCode,
        "countryName" to cleanName,
        "turn" to 1L,
        "year" to 2026L,
        "treasury" to (preset?.startTreasury ?: 1500L),
        "gdpPerTurn" to (preset?.startGdp ?: 135L),
        "militaryPower" to (preset?.startMilitary ?: 140L),
        "stability" to (preset?.startStability ?: 75L),
        "approval" to (preset?.startApproval ?: 72L),
        "diplomacyPoints" to (preset?.startDiplomacy ?: 30L),
        "taxRate" to TaxRate.MEDIUM.name,
        "infraLevel" to 2L,
        "defenseLevel" to 2L,
        "welfareLevel" to 2L,
        "activeDecrees" to emptyList<String>(),
        "alliedCountries" to (preset?.defaultAllies ?: emptyList()),
        "rivalCountries" to (preset?.defaultRivals ?: emptyList()),
        "ownedProvinceCount" to playerCount.coerceIn(0L, 10000L),
        "status" to CampaignStatus.ACTIVE.name,
        "lastHeadline" to "Nuevo gobierno instalado en $cleanName.",
        "researchPoints" to 25L,
        "activeTechProgress" to 0L,
        "researchedTechs" to emptyList<String>(),
        "energyStock" to 65L,
        "mineralsStock" to 55L,
        "foodStock" to 75L,
        "industryLevel" to 1L,
        "researchLevel" to 1L,
        "educationLevel" to 1L,
        "intelligenceLevel" to 1L,
        "createdAt" to FieldValue.serverTimestamp(),
        "updatedAt" to FieldValue.serverTimestamp(),
      )

      val chunks = starterProvinces.chunked(350)
      val firstBatch = db.batch()
      firstBatch.set(campRef, campaignPayload)
      chunks.firstOrNull()?.forEach { prov ->
        val provId = safeDocId("prov_${prov.provinceKey}")
        val provRef = campRef.collection("provinces").document(provId)
        firstBatch.set(provRef, buildProvinceCreateMap(uid, campaignId, prov))
      }
      firstBatch.commit().await()

      if (chunks.size > 1) {
        chunks.drop(1).forEach { extraChunk ->
          val batch = db.batch()
          extraChunk.forEach { prov ->
            val provId = safeDocId("prov_${prov.provinceKey}")
            val provRef = campRef.collection("provinces").document(provId)
            batch.set(provRef, buildProvinceCreateMap(uid, campaignId, prov))
          }
          batch.commit().await()
        }
      }

      Result.success(campaignId)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.CREATE, opPath)
      Result.failure(e)
    }
  }

  private fun buildProvinceCreateMap(
    uid: String,
    campaignId: String,
    prov: StarterProvinceInput,
  ): Map<String, Any> {
    return mapOf(
      "userId" to uid,
      "campaignId" to campaignId,
      "provinceKey" to prov.provinceKey.trim().take(32).ifBlank { "0" },
      "name" to prov.name.trim().take(100).ifBlank { "Provincia" },
      "countryCode" to prov.countryCode.trim().take(16).ifBlank { "UNK" },
      "countryName" to prov.countryName.trim().take(100).ifBlank { "Territorio" },
      "faction" to prov.faction,
      "elevationMeters" to prov.elevationMeters.coerceIn(-500L, 9000L),
      "developmentLevel" to 1L,
      "fortificationLevel" to 0L,
      "createdAt" to FieldValue.serverTimestamp(),
      "updatedAt" to FieldValue.serverTimestamp(),
    )
  }

  override suspend fun updateCampaignFields(
    campaignId: String,
    updates: Map<String, Any>,
  ): Result<Unit> {
    var docPath = "users/${auth.currentUser?.uid ?: "unauthenticated"}/campaigns/$campaignId"
    return try {
      val uid = requireUserId()
      val safeCampId = safeDocId(campaignId)
      val campRef = db.collection("users").document(uid).collection("campaigns").document(safeCampId)
      docPath = campRef.path
      val payload = updates.toMutableMap().apply {
        put("updatedAt", FieldValue.serverTimestamp())
      }
      campRef.update(payload).await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.UPDATE, docPath)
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
    var docPath = "users/${auth.currentUser?.uid ?: "unauthenticated"}/campaigns/$campaignId"
    return try {
      val uid = requireUserId()
      val safeCampId = safeDocId(campaignId)
      val campRef = db.collection("users").document(uid).collection("campaigns").document(safeCampId)
      val provId = existingProvinceId?.takeIf { it.isNotBlank() } ?: safeDocId("prov_${province.provinceKey}")
      val provRef = campRef.collection("provinces").document(provId)
      docPath = provRef.path

      val batch = db.batch()
      if (existingProvinceId == null) {
        val createMap = mapOf(
          "userId" to uid,
          "campaignId" to safeCampId,
          "provinceKey" to province.provinceKey.trim().take(32).ifBlank { "0" },
          "name" to province.name.trim().take(100).ifBlank { "Provincia" },
          "countryCode" to province.countryCode.trim().take(16).ifBlank { "UNK" },
          "countryName" to province.countryName.trim().take(100).ifBlank { "Territorio" },
          "faction" to faction,
          "elevationMeters" to province.elevationMeters.coerceIn(-500L, 9000L),
          "developmentLevel" to developmentLevel.coerceIn(1L, 5L),
          "fortificationLevel" to fortificationLevel.coerceIn(0L, 3L),
          "createdAt" to FieldValue.serverTimestamp(),
          "updatedAt" to FieldValue.serverTimestamp(),
        )
        batch.set(provRef, createMap)
      } else {
        batch.update(
          provRef,
          mapOf(
            "faction" to faction,
            "developmentLevel" to developmentLevel.coerceIn(1L, 5L),
            "fortificationLevel" to fortificationLevel.coerceIn(0L, 3L),
            "updatedAt" to FieldValue.serverTimestamp(),
          ),
        )
      }

      val campUpdatePayload = campaignUpdates.toMutableMap().apply {
        put("updatedAt", FieldValue.serverTimestamp())
      }
      batch.update(campRef, campUpdatePayload)
      batch.commit().await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.WRITE, docPath)
      Result.failure(e)
    }
  }

  override suspend fun deleteCampaign(campaignId: String): Result<Unit> {
    var docPath = "users/${auth.currentUser?.uid ?: "unauthenticated"}/campaigns/$campaignId"
    return try {
      val uid = requireUserId()
      val safeCampId = safeDocId(campaignId)
      val campRef = db.collection("users").document(uid).collection("campaigns").document(safeCampId)
      docPath = campRef.path

      // Clean up child provinces in batches before deleting parent campaign
      val provDocs = campRef.collection("provinces").get().await().documents
      provDocs.chunked(400).forEach { chunk ->
        val batch = db.batch()
        chunk.forEach { batch.delete(it.reference) }
        batch.commit().await()
      }
      campRef.delete().await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.DELETE, docPath)
      Result.failure(e)
    }
  }
}
