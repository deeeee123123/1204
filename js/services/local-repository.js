import { defaultPreferences, mergeSeedCatalog, ownerEmail, platforms, seedTitles, sharedTags } from "../data/mock-data.js?v=community-reviews-20261212";

const STORAGE_KEY = "muse-picks-demo-v1";

const clone = value => JSON.parse(JSON.stringify(value));

const initialState = () => ({
  catalog: { titles: clone(seedTitles), sharedTags: clone(sharedTags), platforms: clone(platforms) },
  profiles: {
    guest: { preferences: clone(defaultPreferences), interactions: {}, privateTags: [], titlePersonalTags: {} },
    users: {}
  },
  adminEmails: [ownerEmail],
  tagRequests: [],
  titleTagRequests: [],
  titleRequests: [],
  titleReviews: [],
  reports: [],
  auditLog: [],
  sessionEmail: null
});

export class LocalRepository {
  constructor(storage = globalThis.localStorage, key = STORAGE_KEY) {
    this.storage = storage || null;
    this.key = key;
    this.memoryValue = null;
  }

  readState() {
    if (this.storage) {
      try {
        const saved = this.storage.getItem(this.key);
        if (saved) {
          const state = { ...initialState(), ...JSON.parse(saved) };
          state.catalog = mergeSeedCatalog(state.catalog);
          return state;
        }
      } catch {
        // A damaged demo cache is replaced with its local seed on the next write.
      }
    }
    if (!this.memoryValue) this.memoryValue = initialState();
    return clone(this.memoryValue);
  }

  writeState(state) {
    const safe = clone(state);
    if (this.storage) this.storage.setItem(this.key, JSON.stringify(safe));
    this.memoryValue = safe;
    return clone(safe);
  }

  update(mutator) {
    const state = this.readState();
    const result = mutator(state);
    this.writeState(state);
    return result === undefined ? clone(state) : clone(result);
  }

  getCatalog() {
    return this.readState().catalog;
  }

  saveCatalog(catalog) {
    return this.update(state => { state.catalog = catalog; });
  }

  getProfile(identity = "guest") {
    const state = this.readState();
    if (identity === "guest") {
      if (!state.profiles.guest.titlePersonalTags) {
        state.profiles.guest.titlePersonalTags = {};
        this.writeState(state);
      }
      return state.profiles.guest;
    }
    const key = identity.replace(/^user:/, "").toLowerCase();
    if (!state.profiles.users[key]) {
      state.profiles.users[key] = { preferences: clone(defaultPreferences), interactions: {}, privateTags: [], titlePersonalTags: {} };
      this.writeState(state);
    }
    if (!state.profiles.users[key].titlePersonalTags) {
      state.profiles.users[key].titlePersonalTags = {};
      this.writeState(state);
    }
    return state.profiles.users[key];
  }

  saveProfile(identity, profile) {
    return this.update(state => {
      const normalized = { preferences: clone(defaultPreferences), interactions: {}, privateTags: [], titlePersonalTags: {}, ...profile };
      normalized.titlePersonalTags ||= {};
      if (identity === "guest") state.profiles.guest = normalized;
      else state.profiles.users[identity.replace(/^user:/, "").toLowerCase()] = normalized;
    });
  }

  getSessionEmail() {
    return this.readState().sessionEmail;
  }

  setSessionEmail(email) {
    return this.update(state => { state.sessionEmail = email ? email.toLowerCase() : null; });
  }

  getAdminEmails() {
    return this.readState().adminEmails;
  }

  setAdminEmails(emails) {
    return this.update(state => { state.adminEmails = [...new Set(emails.map(v => v.toLowerCase()))]; });
  }

  getTagRequests() { return this.readState().tagRequests; }
  saveTagRequests(items) { return this.update(state => { state.tagRequests = items; }); }
  addTagRequest(item) { return this.saveTagRequests([item, ...this.getTagRequests()]); }
  updateTagRequest(item) { return this.saveTagRequests(this.getTagRequests().map(existing => existing.id === item.id ? item : existing)); }
  saveReviewedTagRequest(item, catalog) {
    this.updateTagRequest(item);
    if (catalog) this.saveCatalog(catalog);
  }
  getTitleTagRequests() { return this.readState().titleTagRequests; }
  saveTitleTagRequests(items) { return this.update(state => { state.titleTagRequests = items; }); }
  addTitleTagRequest(item) { return this.saveTitleTagRequests([item, ...this.getTitleTagRequests()]); }
  updateTitleTagRequest(item) { return this.saveTitleTagRequests(this.getTitleTagRequests().map(existing => existing.id === item.id ? item : existing)); }
  saveReviewedTitleTagRequest(item, catalog) {
    return this.update(state => {
      state.titleTagRequests = state.titleTagRequests.map(existing => existing.id === item.id ? item : existing);
      if (catalog) state.catalog = catalog;
    });
  }
  getTitleRequests() { return this.readState().titleRequests; }
  saveTitleRequests(items) { return this.update(state => { state.titleRequests = items; }); }
  addTitleRequest(item) { return this.saveTitleRequests([item, ...this.getTitleRequests()]); }
  updateTitleRequest(item) { return this.saveTitleRequests(this.getTitleRequests().map(existing => existing.id === item.id ? item : existing)); }
  saveReviewedTitleRequest(item, catalog) {
    return this.update(state => {
      state.titleRequests = state.titleRequests.map(existing => existing.id === item.id ? item : existing);
      if (catalog) state.catalog = catalog;
    });
  }
  getTitleReviews(titleId) { return this.readState().titleReviews.filter(item => item.titleId === titleId).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))); }
  loadTitleReviews(titleId) { return Promise.resolve(this.getTitleReviews(titleId)); }
  loadTitleReviewsForTitles(titleIds) {
    return Promise.resolve(Object.fromEntries([...new Set(titleIds)].map(titleId => [titleId, this.getTitleReviews(titleId)])));
  }
  addTitleReview(item) { return this.update(state => { state.titleReviews = [item, ...state.titleReviews.filter(existing => existing.id !== item.id)]; }); }
  updateTitleReview(item) { return this.update(state => { state.titleReviews = state.titleReviews.map(existing => existing.id === item.id ? item : existing); }); }
  toggleTitleReviewLike(titleId, reviewId, uid, currentlyLiked) {
    return this.update(state => {
      state.titleReviews = state.titleReviews.map(item => item.id !== reviewId ? item : {
        ...item,
        likedBy: currentlyLiked ? (item.likedBy || []).filter(value => value !== uid) : [...new Set([...(item.likedBy || []), uid])]
      });
    });
  }
  deleteTitleReview(titleId, reviewId) { return this.update(state => { state.titleReviews = state.titleReviews.filter(item => item.id !== reviewId); }); }
  getReports() { return this.readState().reports; }
  saveReports(items) { return this.update(state => { state.reports = items; }); }
  addReport(item) { return this.saveReports([item, ...this.getReports()]); }
  updateReport(item) { return this.saveReports(this.getReports().map(existing => existing.id === item.id ? item : existing)); }
  getAuditLog() { return this.readState().auditLog; }
  saveAuditLog(items) { return this.update(state => { state.auditLog = items; }); }
  addAuditLog(item) { return this.saveAuditLog([item, ...this.getAuditLog()].slice(0, 100)); }

  reset() {
    this.writeState(initialState());
  }
}

export { STORAGE_KEY };
