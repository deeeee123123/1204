import test from "node:test";
import assert from "node:assert/strict";
import { LocalRepository } from "../js/services/local-repository.js";
import { MockAuthService } from "../js/services/auth-service.js";
import { MockCatalogService } from "../js/services/catalog-service.js";
import { getRecommendations } from "../js/services/recommendation-engine.js";
import { defaultPreferences, ownerEmail, seedTitles } from "../js/data/mock-data.js";

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

function setup() {
  const repository = new LocalRepository(new MemoryStorage());
  const auth = new MockAuthService(repository);
  const catalog = new MockCatalogService(repository, auth);
  return { repository, auth, catalog };
}

test("guest and signed-in profiles remain independent", () => {
  const { auth, catalog } = setup();
  const guest = catalog.getProfile("guest");
  guest.preferences.genres = ["mystery"];
  guest.privateTags.push({ id: "guest-tag", name: "慢熱" });
  catalog.saveProfile("guest", guest);

  auth.signIn("viewer@example.com");
  const accountProfile = catalog.getProfile("user:viewer@example.com");
  assert.deepEqual(accountProfile.preferences.genres, defaultPreferences.genres);
  assert.equal(accountProfile.privateTags.length, 0);

  accountProfile.preferences.genres = ["scifi"];
  catalog.saveProfile("user:viewer@example.com", accountProfile);
  auth.signOut();
  assert.deepEqual(catalog.getProfile("guest").preferences.genres, ["mystery"]);

  auth.signIn("viewer@example.com");
  assert.deepEqual(catalog.getProfile("user:viewer@example.com").preferences.genres, ["scifi"]);
});

test("owner alone manages admins, while listed admins can maintain catalog", () => {
  const { auth, catalog } = setup();
  auth.signIn("viewer@example.com");
  assert.throws(() => catalog.addAdmin("editor@example.com"), /系統擁有者/);
  assert.throws(() => catalog.saveTitle({ title: "No access", synopsis: "No access" }), /已授權管理者/);

  auth.signIn(ownerEmail);
  catalog.addAdmin("editor@example.com");
  assert.ok(catalog.listAdmins().includes("editor@example.com"));
  assert.throws(() => catalog.removeAdmin(ownerEmail), /不能移除系統擁有者/);

  auth.signIn("editor@example.com");
  catalog.saveTitle({ title: "測試作品", synopsis: "測試簡介", availability: [] });
  assert.ok(catalog.listTitles().some(item => item.title === "測試作品"));
  assert.throws(() => catalog.addAdmin("another@example.com"), /系統擁有者/);
});

test("category applications require login and approved requests become shared tags", () => {
  const { auth, catalog } = setup();
  assert.throws(() => catalog.submitTagRequest(null, "慢節奏", "步調舒緩"), /請先登入/);
  auth.signIn("viewer@example.com");
  catalog.submitTagRequest("viewer@example.com", "慢節奏", "步調舒緩");
  const request = catalog.listTagRequests()[0];
  assert.equal(request.status, "pending");
  assert.throws(() => catalog.submitTagRequest("viewer@example.com", "慢節奏", "重複申請"), /待審申請/);

  auth.signIn(ownerEmail);
  catalog.reviewTagRequest(request.id, "approved");
  assert.equal(catalog.listTagRequests()[0].status, "approved");
  assert.ok(catalog.listSharedTags().some(item => item.name === "慢節奏"));
});

test("shared tags can be edited and archived by admins", () => {
  const { auth, catalog } = setup();
  const tag = catalog.listSharedTags()[0];
  auth.signIn("viewer@example.com");
  assert.throws(() => catalog.archiveSharedTag(tag.id), /已授權管理者/);

  auth.signIn(ownerEmail);
  catalog.saveSharedTag({ id: tag.id, name: "新分類名稱", synonyms: ["新詞"], description: "說明" });
  assert.equal(catalog.listSharedTags().find(item => item.id === tag.id).name, "新分類名稱");
  catalog.archiveSharedTag(tag.id);
  assert.equal(catalog.listSharedTags().find(item => item.id === tag.id).status, "archived");
});

test("hard exclusions and negative feedback always remove titles from recommendations", () => {
  const prefs = { ...defaultPreferences, hardExclusions: ["violence"] };
  const feedback = { "south-of-echo": { notSuitable: true } };
  const result = getRecommendations(seedTitles, prefs, feedback, 5);
  assert.ok(!result.items.some(item => item.id === "paper-islands"));
  assert.ok(!result.items.some(item => item.id === "south-of-echo"));
  assert.ok(result.items.length > 0);
});

test("fewer than three matches are returned without relaxing hard exclusions", () => {
  const oneSafeTitle = seedTitles.find(item => item.id === "south-of-echo");
  const violentTitle = { ...oneSafeTitle, id: "violent", title: "暴力作品", hardTags: ["violence"] };
  const prefs = { ...defaultPreferences, hardExclusions: ["violence"] };
  const result = getRecommendations([oneSafeTitle, violentTitle], prefs, {}, 5);
  assert.equal(result.items.length, 1);
  assert.equal(result.needsBroaderPreferences, true);
  assert.ok(!result.items.some(item => item.id === "violent"));
});

test("strict platform filtering keeps titles on selected providers only", () => {
  const prefs = { ...defaultPreferences, selectedPlatforms: ["public-tv"], onlySelectedPlatforms: true };
  const result = getRecommendations(seedTitles, prefs, {}, 5);
  assert.ok(result.items.length > 0);
  assert.ok(result.items.every(item => item.availability.some(value => value.providerId === "public-tv")));
});

test("recommendations must meet every active preference when fewer than three are set", () => {
  const matchesOnlyRuntime = {
    ...seedTitles[0],
    id: "runtime-only",
    sharedTagIds: ["drama"],
    runtimeMinutes: 100
  };
  const matchesBoth = {
    ...matchesOnlyRuntime,
    id: "genre-and-runtime",
    sharedTagIds: ["romance"]
  };
  const prefs = { ...defaultPreferences, genres: ["romance"], filmRuntime: "120", seriesRuntime: "any", endings: [] };
  const result = getRecommendations([matchesOnlyRuntime, matchesBoth], prefs, {}, 5);

  assert.deepEqual(result.items.map(item => item.id), ["genre-and-runtime"]);
});

test("with three or more active preferences, a title must match at least three", () => {
  const base = seedTitles[0];
  const exactThreeMatches = {
    ...base,
    id: "exactly-three-matches",
    sharedTagIds: ["drama"],
    runtimeMinutes: 110,
    endingTags: ["warm"],
    castPreferenceTags: [],
    availability: [{ ...base.availability[0], providerId: "apple-tv" }]
  };
  const onlyTwoMatches = {
    ...exactThreeMatches,
    id: "only-two-matches",
    endingTags: ["open"]
  };
  const prefs = {
    ...defaultPreferences,
    genres: ["drama"],
    filmRuntime: "120",
    seriesRuntime: "any",
    endings: ["warm"],
    actorAppeal: true,
    selectedPlatforms: ["disney"],
    onlySelectedPlatforms: false
  };
  const result = getRecommendations([exactThreeMatches, onlyTwoMatches], prefs, {}, 5);

  assert.deepEqual(result.items.map(item => item.id), ["exactly-three-matches"]);
  assert.equal(result.items[0].reasons.length, 3);
});

test("title reports persist for administrators to review", () => {
  const { auth, catalog } = setup();
  catalog.submitReport({ targetId: "south-of-echo", type: "availability", description: "示範回報內容" });
  const report = catalog.listReports()[0];
  assert.equal(report.status, "pending");
  assert.equal(report.reporter, "訪客");
  auth.signIn(ownerEmail);
  catalog.updateReport(report.id, "resolved");
  assert.equal(catalog.listReports()[0].status, "resolved");
});
