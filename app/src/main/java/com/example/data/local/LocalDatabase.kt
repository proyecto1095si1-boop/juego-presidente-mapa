package com.example.data.local

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "local_campaigns")
data class LocalCampaignEntity(
  @PrimaryKey val id: String,
  val userId: String,
  val countryCode: String,
  val countryName: String,
  val turn: Long,
  val year: Long,
  val treasury: Long,
  val gdpPerTurn: Long,
  val militaryPower: Long,
  val stability: Long,
  val approval: Long,
  val diplomacyPoints: Long,
  val taxRate: String,
  val infraLevel: Long,
  val defenseLevel: Long,
  val welfareLevel: Long,
  val activeDecreesJson: String,
  val alliedCountriesJson: String,
  val rivalCountriesJson: String,
  val ownedProvinceCount: Long,
  val status: String,
  val lastHeadline: String?,
  val researchPoints: Long = 25L,
  val activeTechId: String? = null,
  val activeTechProgress: Long = 0L,
  val researchedTechsJson: String = "[]",
  val energyStock: Long = 60L,
  val mineralsStock: Long = 50L,
  val foodStock: Long = 70L,
  val industryLevel: Long = 1L,
  val researchLevel: Long = 1L,
  val educationLevel: Long = 1L,
  val intelligenceLevel: Long = 1L,
  val createdAtMillis: Long,
  val updatedAtMillis: Long,
)

@Entity(
  tableName = "local_provinces",
  foreignKeys = [
    ForeignKey(
      entity = LocalCampaignEntity::class,
      parentColumns = ["id"],
      childColumns = ["campaignId"],
      onDelete = ForeignKey.CASCADE,
    ),
  ],
  indices = [Index("campaignId")],
)
data class LocalProvinceEntity(
  @PrimaryKey val id: String,
  val userId: String,
  val campaignId: String,
  val provinceKey: String,
  val name: String,
  val countryCode: String,
  val countryName: String,
  val faction: String,
  val elevationMeters: Long,
  val developmentLevel: Long,
  val fortificationLevel: Long,
  val createdAtMillis: Long,
  val updatedAtMillis: Long,
)

@Dao
interface LocalCampaignDao {
  @Query("SELECT * FROM local_campaigns WHERE userId = :userId ORDER BY updatedAtMillis DESC")
  fun observeCampaigns(userId: String): Flow<List<LocalCampaignEntity>>

  @Query("SELECT * FROM local_campaigns WHERE id = :campaignId LIMIT 1")
  suspend fun getCampaign(campaignId: String): LocalCampaignEntity?

  @Query("SELECT * FROM local_provinces WHERE campaignId = :campaignId")
  fun observeProvinces(campaignId: String): Flow<List<LocalProvinceEntity>>

  @Query("SELECT * FROM local_provinces WHERE id = :provinceId LIMIT 1")
  suspend fun getProvince(provinceId: String): LocalProvinceEntity?

  @Insert(onConflict = OnConflictStrategy.REPLACE)
  suspend fun upsertCampaign(entity: LocalCampaignEntity)

  @Insert(onConflict = OnConflictStrategy.REPLACE)
  suspend fun upsertProvinces(entities: List<LocalProvinceEntity>)

  @Insert(onConflict = OnConflictStrategy.REPLACE)
  suspend fun upsertProvince(entity: LocalProvinceEntity)

  @Query("DELETE FROM local_campaigns WHERE id = :campaignId")
  suspend fun deleteCampaign(campaignId: String)
}

@Database(
  entities = [LocalCampaignEntity::class, LocalProvinceEntity::class],
  version = 2,
  exportSchema = false,
)
abstract class AtlasLocalDatabase : RoomDatabase() {
  abstract fun campaignDao(): LocalCampaignDao

  companion object {
    @Volatile
    private var INSTANCE: AtlasLocalDatabase? = null

    private val MIGRATION_1_2 = object : Migration(1, 2) {
      override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE local_campaigns ADD COLUMN researchPoints INTEGER NOT NULL DEFAULT 25")
        db.execSQL("ALTER TABLE local_campaigns ADD COLUMN activeTechId TEXT")
        db.execSQL("ALTER TABLE local_campaigns ADD COLUMN activeTechProgress INTEGER NOT NULL DEFAULT 0")
        db.execSQL("ALTER TABLE local_campaigns ADD COLUMN researchedTechsJson TEXT NOT NULL DEFAULT '[]'")
        db.execSQL("ALTER TABLE local_campaigns ADD COLUMN energyStock INTEGER NOT NULL DEFAULT 60")
        db.execSQL("ALTER TABLE local_campaigns ADD COLUMN mineralsStock INTEGER NOT NULL DEFAULT 50")
        db.execSQL("ALTER TABLE local_campaigns ADD COLUMN foodStock INTEGER NOT NULL DEFAULT 70")
        db.execSQL("ALTER TABLE local_campaigns ADD COLUMN industryLevel INTEGER NOT NULL DEFAULT 1")
        db.execSQL("ALTER TABLE local_campaigns ADD COLUMN researchLevel INTEGER NOT NULL DEFAULT 1")
        db.execSQL("ALTER TABLE local_campaigns ADD COLUMN educationLevel INTEGER NOT NULL DEFAULT 1")
        db.execSQL("ALTER TABLE local_campaigns ADD COLUMN intelligenceLevel INTEGER NOT NULL DEFAULT 1")
      }
    }

    fun getInstance(context: Context): AtlasLocalDatabase {
      return INSTANCE ?: synchronized(this) {
        INSTANCE ?: Room.databaseBuilder(
          context.applicationContext,
          AtlasLocalDatabase::class.java,
          "atlas_imperio_local.db",
        )
          .addMigrations(MIGRATION_1_2)
          .build()
          .also { INSTANCE = it }
      }
    }
  }
}
