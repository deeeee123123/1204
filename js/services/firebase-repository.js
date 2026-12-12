import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { defaultPreferences, mergeSeedCatalog } from "../data/mock-data.js?v=community-reviews-20261212";

const clone = value => JSON.parse(JSON.stringify(value));
const defaultProfile = () => ({ preferences: clone(defaultPreferences), interactions: {}, privateTags: [], titlePersonalTags: {} });
const clean = value => {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined).map(([key, item]) => [key, clean(item)]));
  }
  return value;
};
const rows = snapshot => snapshot.docs.map(item => ({ ...item.data(), id: item.id }));

export class FirebaseRepository {
  constructor(firestore, localCatalogRepository) {
    this.firestore = firestore;
    this.localCatalogRepository = localCatalogRepository;
    this.catalog = localCatalogRepository.getCatalog();
    this.profiles = new Map();
    this.tagRequests = [];
    this.titleTagRequests = [];
    this.titleRequests = [];
    this.titleReviews = new Map();
    this.reports = [];
    this.auditLog = [];
    this.adminEmails = [];
    this.adminInvites = [];
    this.role = null;
    this.activeUid = null;
    this.activeEmail = null;
    this.catalogExists = false;
    this.catalogReadCompleted = false;
    this.catalogNeedsSeedSync = false;
    this.initializationPromise = null;
    this.connectionError = null;
    this.authStateLoaded = false;
  }

  initialize() {
    if (!this.initializationPromise) this.initializationPromise = this.loadCatalog();
    return this.initializationPromise;
  }

  async loadCatalog() {
    try {
      const snapshot = await getDoc(doc(this.firestore, "catalog", "current"));
      this.catalogReadCompleted = true;
      this.catalogExists = snapshot.exists();
      if (this.catalogExists) {
        const storedCatalog = snapshot.data();
        this.catalog = mergeSeedCatalog(storedCatalog);
        this.catalogNeedsSeedSync = this.catalog.titles.length !== (storedCatalog.titles || []).length
          || this.catalog.sharedTags.length !== (storedCatalog.sharedTags || []).length
          || this.catalog.platforms.length !== (storedCatalog.platforms || []).length;
      }
      this.connectionError = null;
    } catch (error) {
      this.connectionError = error;
    }
  }

  async attachUser(user) {
    if (this.initializationPromise) await this.initializationPromise;
    this.authStateLoaded = false;
    this.activeUid = user?.uid || null;
    this.activeEmail = user?.email?.trim().toLowerCase() || null;
    this.role = null;
    this.adminEmails = [];
    this.adminInvites = [];
    this.tagRequests = [];
    this.titleTagRequests = [];
    this.titleRequests = [];
    this.reports = [];
    this.auditLog = [];
    if (!user) {
      this.authStateLoaded = true;
      return;
    }
    if (!this.catalogReadCompleted) await this.loadCatalog();

    const profileRef = doc(this.firestore, "users", user.uid);
    const profileSnapshot = await getDoc(profileRef);
    if (profileSnapshot.exists()) this.profiles.set(user.uid, { ...defaultProfile(), ...profileSnapshot.data(), titlePersonalTags: profileSnapshot.data().titlePersonalTags || {} });
    else {
      const profile = defaultProfile();
      await setDoc(profileRef, clean(profile));
      this.profiles.set(user.uid, profile);
    }

    const adminRef = doc(this.firestore, "admins", user.uid);
    let adminSnapshot = await getDoc(adminRef);
    if (!adminSnapshot.exists()) {
      try {
        await setDoc(adminRef, {
          uid: user.uid,
          email: this.activeEmail,
          role: "owner",
          createdAt: new Date().toISOString()
        });
      } catch (error) {
        if (error?.code !== "permission-denied") throw error;
        const inviteSnapshot = await getDoc(doc(this.firestore, "adminInvites", this.activeEmail));
        if (inviteSnapshot.exists()) {
          await setDoc(adminRef, {
            uid: user.uid,
            email: this.activeEmail,
            role: "admin",
            createdAt: new Date().toISOString()
          });
        }
      }
      adminSnapshot = await getDoc(adminRef);
    }

    const adminData = adminSnapshot.exists() ? adminSnapshot.data() : null;
    if (adminData?.role === "owner") this.role = "owner";
    else if (adminData?.role === "admin") {
      const invite = await getDoc(doc(this.firestore, "adminInvites", this.activeEmail));
      if (invite.exists()) this.role = "admin";
    }

    if (this.role) {
      if (this.catalogReadCompleted && !this.catalogExists) {
        await setDoc(doc(this.firestore, "catalog", "current"), clean(this.catalog));
        this.catalogExists = true;
        this.catalogNeedsSeedSync = false;
      } else if (this.catalogReadCompleted && this.catalogNeedsSeedSync) {
        await setDoc(doc(this.firestore, "catalog", "current"), clean(this.catalog));
        this.catalogNeedsSeedSync = false;
      }
      if (this.role === "owner") {
        const [invites, adminAccounts] = await Promise.all([
          getDocs(collection(this.firestore, "adminInvites")),
          getDocs(collection(this.firestore, "admins"))
        ]);
        this.adminInvites = rows(invites);
        this.adminEmails = [...new Set([this.activeEmail, ...this.adminInvites.map(item => item.email).filter(Boolean)])];
        this.adminAccounts = rows(adminAccounts);
      }
      const [requests, titleTagRequests, titleRequests, reports, audit] = await Promise.all([
        getDocs(collection(this.firestore, "tagRequests")),
        getDocs(collection(this.firestore, "titleTagRequests")),
        getDocs(collection(this.firestore, "titleRequests")),
        getDocs(collection(this.firestore, "reports")),
        getDocs(collection(this.firestore, "auditLog"))
      ]);
      this.tagRequests = rows(requests);
      this.titleTagRequests = rows(titleTagRequests);
      this.titleRequests = rows(titleRequests);
      this.reports = rows(reports);
      this.auditLog = rows(audit).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 100);
    } else {
      const [ownRequests, ownTitleTagRequests, ownTitleRequests] = await Promise.all([
        getDocs(query(collection(this.firestore, "tagRequests"), where("requester", "==", this.activeEmail))),
        getDocs(query(collection(this.firestore, "titleTagRequests"), where("requester", "==", this.activeEmail))),
        getDocs(query(collection(this.firestore, "titleRequests"), where("requester", "==", this.activeEmail)))
      ]);
      this.tagRequests = rows(ownRequests);
      this.titleTagRequests = rows(ownTitleTagRequests);
      this.titleRequests = rows(ownTitleRequests);
    }
    this.connectionError = null;
    this.authStateLoaded = true;
  }

  getCatalog() { return clone(this.catalog); }
  async saveCatalog(catalog) {
    await setDoc(doc(this.firestore, "catalog", "current"), clean(catalog));
    this.catalog = clone(catalog);
    this.catalogExists = true;
    return this.catalog;
  }

  getProfile(identity) {
    const uid = this.requireActiveProfile(identity);
    const profile = this.profiles.get(uid) || defaultProfile();
    return { ...clone(defaultProfile()), ...clone(profile), titlePersonalTags: clone(profile.titlePersonalTags || {}) };
  }
  async saveProfile(identity, profile) {
    const uid = this.requireActiveProfile(identity);
    const normalized = { ...defaultProfile(), ...profile, titlePersonalTags: profile.titlePersonalTags || {} };
    await setDoc(doc(this.firestore, "users", uid), clean(normalized));
    this.profiles.set(uid, clone(normalized));
  }
  requireActiveProfile(identity) {
    const uid = String(identity || "").replace(/^user:/, "");
    if (!this.activeUid || uid !== this.activeUid) {
      throw new Error("請先使用 Google 帳號登入後再存取個人資料。");
    }
    return uid;
  }

  getSessionEmail() { return this.activeEmail; }
  setSessionEmail() { throw new Error("Firebase 登入狀態由 Google Authentication 管理。"); }
  getAdminEmails() { return [...this.adminEmails]; }
  async setAdminEmails(emails) {
    const ownerEmail = this.activeEmail;
    const next = [...new Set(emails.map(value => value.trim().toLowerCase()))].filter(value => value !== ownerEmail);
    const previous = this.adminInvites.map(item => item.email).filter(Boolean);
    const batch = writeBatch(this.firestore);
    const removedAccounts = await Promise.all(previous
      .filter(email => !next.includes(email))
      .map(email => getDocs(query(collection(this.firestore, "admins"), where("email", "==", email)))));
    for (const email of next) {
      if (!previous.includes(email)) batch.set(doc(this.firestore, "adminInvites", email), {
        email, invitedBy: this.activeUid, createdAt: new Date().toISOString()
      });
    }
    for (const email of previous) {
      if (next.includes(email)) continue;
      batch.delete(doc(this.firestore, "adminInvites", email));
    }
    for (const snapshot of removedAccounts) for (const account of snapshot.docs) batch.delete(account.ref);
    await batch.commit();
    this.adminInvites = next.map(email => ({ email }));
    this.adminEmails = [...new Set([ownerEmail, ...next])];
    this.adminAccounts = (this.adminAccounts || []).filter(item => next.includes(item.email) || item.role === "owner");
  }

  getTagRequests() { return clone(this.tagRequests); }
  async addTagRequest(item) {
    await setDoc(doc(this.firestore, "tagRequests", item.id), clean(item));
    this.tagRequests.unshift(clone(item));
  }
  async updateTagRequest(item) {
    await setDoc(doc(this.firestore, "tagRequests", item.id), clean(item));
    this.tagRequests = this.tagRequests.map(existing => existing.id === item.id ? clone(item) : existing);
  }
  async saveReviewedTagRequest(item, catalog) {
    const batch = writeBatch(this.firestore);
    batch.set(doc(this.firestore, "tagRequests", item.id), clean(item));
    if (catalog) batch.set(doc(this.firestore, "catalog", "current"), clean(catalog));
    await batch.commit();
    this.tagRequests = this.tagRequests.map(existing => existing.id === item.id ? clone(item) : existing);
    if (catalog) {
      this.catalog = clone(catalog);
      this.catalogExists = true;
    }
  }
  getTitleTagRequests() { return clone(this.titleTagRequests); }
  async addTitleTagRequest(item) {
    await setDoc(doc(this.firestore, "titleTagRequests", item.id), clean(item));
    this.titleTagRequests.unshift(clone(item));
  }
  async updateTitleTagRequest(item) {
    await setDoc(doc(this.firestore, "titleTagRequests", item.id), clean(item));
    this.titleTagRequests = this.titleTagRequests.map(existing => existing.id === item.id ? clone(item) : existing);
  }
  async saveReviewedTitleTagRequest(item, catalog) {
    const batch = writeBatch(this.firestore);
    batch.set(doc(this.firestore, "titleTagRequests", item.id), clean(item));
    if (catalog) batch.set(doc(this.firestore, "catalog", "current"), clean(catalog));
    await batch.commit();
    this.titleTagRequests = this.titleTagRequests.map(existing => existing.id === item.id ? clone(item) : existing);
    if (catalog) {
      this.catalog = clone(catalog);
      this.catalogExists = true;
    }
  }
  getTitleRequests() { return clone(this.titleRequests); }
  async addTitleRequest(item) {
    await setDoc(doc(this.firestore, "titleRequests", item.id), clean(item));
    this.titleRequests.unshift(clone(item));
  }
  async updateTitleRequest(item) {
    await setDoc(doc(this.firestore, "titleRequests", item.id), clean(item));
    this.titleRequests = this.titleRequests.map(existing => existing.id === item.id ? clone(item) : existing);
  }
  async saveReviewedTitleRequest(item, catalog) {
    const batch = writeBatch(this.firestore);
    batch.set(doc(this.firestore, "titleRequests", item.id), clean(item));
    if (catalog) batch.set(doc(this.firestore, "catalog", "current"), clean(catalog));
    await batch.commit();
    this.titleRequests = this.titleRequests.map(existing => existing.id === item.id ? clone(item) : existing);
    if (catalog) {
      this.catalog = clone(catalog);
      this.catalogExists = true;
    }
  }
  getTitleReviews(titleId) { return clone(this.titleReviews.get(titleId) || []); }
  async loadTitleReviews(titleId) {
    const snapshot = await getDocs(query(collection(this.firestore, "titleReviews"), where("titleId", "==", titleId)));
    const items = rows(snapshot).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    this.titleReviews.set(titleId, items);
    return clone(items);
  }
  async loadTitleReviewsForTitles(titleIds) {
    const ids = [...new Set(titleIds)].filter(Boolean);
    const missingIds = ids.filter(titleId => !this.titleReviews.has(titleId));
    for (let offset = 0; offset < missingIds.length; offset += 30) {
      const batchIds = missingIds.slice(offset, offset + 30);
      const snapshot = await getDocs(query(collection(this.firestore, "titleReviews"), where("titleId", "in", batchIds)));
      const grouped = new Map(batchIds.map(titleId => [titleId, []]));
      for (const item of rows(snapshot)) grouped.get(item.titleId)?.push(item);
      for (const [titleId, items] of grouped) {
        this.titleReviews.set(titleId, items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))));
      }
    }
    return Object.fromEntries(ids.map(titleId => [titleId, this.getTitleReviews(titleId)]));
  }
  async addTitleReview(item) {
    await setDoc(doc(this.firestore, "titleReviews", item.id), clean(item));
    const items = this.titleReviews.get(item.titleId) || [];
    this.titleReviews.set(item.titleId, [clone(item), ...items.filter(existing => existing.id !== item.id)]);
  }
  async updateTitleReview(item) {
    await updateDoc(doc(this.firestore, "titleReviews", item.id), {
      rating: item.rating,
      body: item.body,
      updatedAt: item.updatedAt
    });
    const items = this.titleReviews.get(item.titleId) || [];
    this.titleReviews.set(item.titleId, items.map(existing => existing.id === item.id ? clone(item) : existing));
  }
  async toggleTitleReviewLike(titleId, reviewId, uid, currentlyLiked) {
    await updateDoc(doc(this.firestore, "titleReviews", reviewId), {
      likedBy: currentlyLiked ? arrayRemove(uid) : arrayUnion(uid)
    });
    const items = this.titleReviews.get(titleId) || [];
    this.titleReviews.set(titleId, items.map(item => item.id === reviewId
      ? { ...item, likedBy: currentlyLiked ? (item.likedBy || []).filter(value => value !== uid) : [...new Set([...(item.likedBy || []), uid])] }
      : item));
  }
  async deleteTitleReview(titleId, reviewId) {
    await deleteDoc(doc(this.firestore, "titleReviews", reviewId));
    const items = this.titleReviews.get(titleId) || [];
    this.titleReviews.set(titleId, items.filter(item => item.id !== reviewId));
  }
  async saveTagRequests(items) {
    const batch = writeBatch(this.firestore);
    for (const item of items) batch.set(doc(this.firestore, "tagRequests", item.id), clean(item));
    await batch.commit();
    this.tagRequests = clone(items);
  }
  getReports() { return clone(this.reports); }
  async addReport(item) {
    await setDoc(doc(this.firestore, "reports", item.id), clean(item));
    this.reports.unshift(clone(item));
  }
  async updateReport(item) {
    await setDoc(doc(this.firestore, "reports", item.id), clean(item));
    this.reports = this.reports.map(existing => existing.id === item.id ? clone(item) : existing);
  }
  async saveReports(items) {
    const batch = writeBatch(this.firestore);
    for (const item of items) batch.set(doc(this.firestore, "reports", item.id), clean(item));
    await batch.commit();
    this.reports = clone(items);
  }
  getAuditLog() { return clone(this.auditLog); }
  async addAuditLog(item) {
    await setDoc(doc(this.firestore, "auditLog", item.id), clean(item));
    this.auditLog = [clone(item), ...this.auditLog].slice(0, 100);
  }
  async saveAuditLog(items) {
    const batch = writeBatch(this.firestore);
    for (const item of items) batch.set(doc(this.firestore, "auditLog", item.id), clean(item));
    await batch.commit();
    this.auditLog = clone(items);
  }
  reset() { this.localCatalogRepository.reset(); }
}
