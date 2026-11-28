const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_commander";
const BOB_UID = "bob_rival";

const [emulatorHost, emulatorPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

function buildCampaignPayload(uid, overrides = {}) {
  const now = new Date(Date.now() - 2000);
  return {
    userId: uid,
    countryCode: "ARG",
    countryName: "Argentina",
    turn: 1,
    year: 2026,
    treasury: 1400,
    gdpPerTurn: 120,
    militaryPower: 150,
    stability: 78,
    approval: 74,
    diplomacyPoints: 30,
    taxRate: "MEDIUM",
    infraLevel: 2,
    defenseLevel: 2,
    welfareLevel: 2,
    activeDecrees: ["FREE_TRADE"],
    alliedCountries: ["CHL"],
    rivalCountries: ["GBR"],
    ownedProvinceCount: 24,
    status: "ACTIVE",
    lastHeadline: "Nueva administración asume el mando nacional.",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function buildProvincePayload(uid, campaignId, overrides = {}) {
  const now = new Date(Date.now() - 2000);
  return {
    userId: uid,
    campaignId,
    provinceKey: "402",
    name: "Buenos Aires",
    countryCode: "ARG",
    countryName: "Argentina",
    faction: "player",
    elevationMeters: 25,
    developmentLevel: 2,
    fortificationLevel: 1,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

test("Unauthenticated user cannot list, read, or create campaigns", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauthDb.collection(`users/${ALICE_UID}/campaigns`).get());
  await assertFails(
    unauthDb.collection(`users/${ALICE_UID}/campaigns`).doc("camp_1").set(buildCampaignPayload(ALICE_UID))
  );
});

test("Owner can create, update, list, and delete their campaign; invalid payloads fail", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const campRef = aliceDb.collection(`users/${ALICE_UID}/campaigns`).doc("camp_arg_1");

  // Valid create
  await assertSucceeds(campRef.set(buildCampaignPayload(ALICE_UID)));

  // Valid list (matches Kotlin observeCampaigns)
  await assertSucceeds(aliceDb.collection(`users/${ALICE_UID}/campaigns`).get());

  // Valid partial update (turn advance + budget + decrees)
  await assertSucceeds(
    campRef.update({
      turn: 2,
      year: 2027,
      treasury: 1520,
      infraLevel: 3,
      activeDecrees: ["FREE_TRADE", "GREEN_GRID"],
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Reject ghost field ("Shadow Update")
  await assertFails(
    campRef.update({
      isAdmin: true,
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Reject immutable createdAt modification
  await assertFails(
    campRef.update({
      createdAt: new Date(Date.now() - 500),
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Reject future timestamp
  await assertFails(
    aliceDb.collection(`users/${ALICE_UID}/campaigns`).doc("camp_future").set(
      buildCampaignPayload(ALICE_UID, { createdAt: new Date(Date.now() + 60000) })
    )
  );

  // Reject @DocumentId "id" key inside payload
  await assertFails(
    aliceDb.collection(`users/${ALICE_UID}/campaigns`).doc("camp_with_id").set(
      buildCampaignPayload(ALICE_UID, { id: "camp_with_id" })
    )
  );

  // Terminal status VICTORY locks subsequent updates
  await assertSucceeds(
    campRef.update({
      status: "VICTORY",
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    campRef.update({
      treasury: 9999,
      updatedAt: new Date(Date.now() - 200),
    })
  );

  await assertSucceeds(campRef.delete());
});

test("Cross-user isolation: Bob cannot read or mutate Alice's campaigns or provinces", async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection(`users/${ALICE_UID}/campaigns`).doc("camp_1").set(buildCampaignPayload(ALICE_UID));
    await db
      .collection(`users/${ALICE_UID}/campaigns/camp_1/provinces`)
      .doc("prov_402")
      .set(buildProvincePayload(ALICE_UID, "camp_1"));
  });

  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  await assertFails(bobDb.collection(`users/${ALICE_UID}/campaigns`).get());
  await assertFails(bobDb.collection(`users/${ALICE_UID}/campaigns`).doc("camp_1").get());
  await assertFails(
    bobDb.collection(`users/${ALICE_UID}/campaigns`).doc("camp_1").update({
      treasury: 0,
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(bobDb.collection(`users/${ALICE_UID}/campaigns/camp_1/provinces`).get());
  await assertFails(
    bobDb.collection(`users/${ALICE_UID}/campaigns/camp_1/provinces`).doc("prov_402").update({
      faction: "enemy1",
      updatedAt: new Date(Date.now() - 500),
    })
  );
});

test("Provinces enforce parent campaign existence (batch atomic create) and valid updates", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();

  // Orphan province without parent campaign must fail
  await assertFails(
    aliceDb
      .collection(`users/${ALICE_UID}/campaigns/missing_camp/provinces`)
      .doc("prov_1")
      .set(buildProvincePayload(ALICE_UID, "missing_camp"))
  );

  // Atomic batch write creating campaign + initial province succeeds via existsAfter
  const batch = aliceDb.batch();
  const campRef = aliceDb.collection(`users/${ALICE_UID}/campaigns`).doc("camp_esp");
  const provRef = campRef.collection("provinces").doc("prov_101");
  batch.set(campRef, buildCampaignPayload(ALICE_UID, { countryCode: "ESP", countryName: "España" }));
  batch.set(provRef, buildProvincePayload(ALICE_UID, "camp_esp", { provinceKey: "101", name: "Madrid", countryCode: "ESP", countryName: "España" }));
  await assertSucceeds(batch.commit());

  // Valid province development & fortification update
  await assertSucceeds(
    provRef.update({
      developmentLevel: 3,
      fortificationLevel: 2,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Valid list of provinces in empty or populated campaign
  await assertSucceeds(campRef.collection("provinces").get());

  // Reject invalid faction enum
  await assertFails(
    provRef.update({
      faction: "pirates",
      updatedAt: new Date(Date.now() - 500),
    })
  );
});
