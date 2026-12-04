export class MockCatalogService {
  constructor(repository, auth) {
    this.repository = repository;
    this.auth = auth;
  }

  requireAdmin() {
    const user = this.auth.currentUser();
    if (!user || !this.auth.isAdmin(user.email)) throw new Error("只有已授權管理者可以進行這項操作。");
    return user;
  }

  requireOwner() {
    const user = this.auth.currentUser();
    if (!user || !this.auth.isOwner(user.email)) throw new Error("只有系統擁有者可以管理管理者名單。");
    return user;
  }

  listTitles() { return this.repository.getCatalog().titles; }
  listSharedTags() { return this.repository.getCatalog().sharedTags; }
  listPlatforms() { return this.repository.getCatalog().platforms; }
  saveSharedTag(input) {
    const user = this.requireAdmin();
    const name = String(input.name || "").trim();
    if (!name || name.length > 24) throw new Error("共用分類名稱請輸入 1 至 24 個字。");
    const catalog = this.repository.getCatalog();
    const duplicate = catalog.sharedTags.find(item => item.name.toLowerCase() === name.toLowerCase() && item.id !== input.id);
    if (duplicate) throw new Error("已有相同名稱的共用分類。");
    const existing = catalog.sharedTags.find(item => item.id === input.id);
    if (existing) Object.assign(existing, input, { name, updatedAt: new Date().toISOString() });
    else catalog.sharedTags.push({ ...input, id: "tag-" + Date.now(), name, status: "active", createdAt: new Date().toISOString() });
    this.repository.saveCatalog(catalog);
    this.audit(user.email, existing ? "編輯共用分類" : "新增共用分類", "sharedTag", existing?.id || catalog.sharedTags[catalog.sharedTags.length - 1].id);
  }

  archiveSharedTag(tagId) {
    const user = this.requireAdmin();
    const catalog = this.repository.getCatalog();
    const item = catalog.sharedTags.find(tag => tag.id === tagId);
    if (!item) throw new Error("找不到共用分類。");
    item.status = item.status === "archived" ? "active" : "archived";
    item.updatedAt = new Date().toISOString();
    this.repository.saveCatalog(catalog);
    this.audit(user.email, item.status === "archived" ? "停用共用分類" : "啟用共用分類", "sharedTag", tagId);
  }
  getProfile(identity) { return this.repository.getProfile(identity); }
  saveProfile(identity, profile) { return this.repository.saveProfile(identity, profile); }
  listTagRequests() { return this.repository.getTagRequests(); }
  listReports() { return this.repository.getReports(); }
  listAdmins() { return this.repository.getAdminEmails(); }
  listAuditLog() { return this.repository.getAuditLog(); }

  addPrivateTag(identity, name) {
    const normalized = String(name || "").trim();
    if (!normalized || normalized.length > 20) throw new Error("標籤請輸入 1 至 20 個字。");
    const profile = this.repository.getProfile(identity);
    if (profile.privateTags.some(item => item.name.toLowerCase() === normalized.toLowerCase())) throw new Error("這個個人標籤已存在。");
    profile.privateTags.push({ id: "personal-" + Date.now(), name: normalized });
    this.repository.saveProfile(identity, profile);
  }

  removePrivateTag(identity, tagId) {
    const profile = this.repository.getProfile(identity);
    profile.privateTags = profile.privateTags.filter(item => item.id !== tagId);
    this.repository.saveProfile(identity, profile);
  }

  submitTagRequest(userEmail, name, description) {
    if (!userEmail) throw new Error("申請共用分類前，請先登入 Google 帳號。");
    const normalized = String(name || "").trim();
    if (!normalized || normalized.length > 24) throw new Error("分類名稱請輸入 1 至 24 個字。");
    const catalog = this.repository.getCatalog();
    const duplicate = catalog.sharedTags.some(tag => tag.name.toLowerCase() === normalized.toLowerCase());
    const requests = this.repository.getTagRequests();
    if (duplicate || requests.some(item => item.name.toLowerCase() === normalized.toLowerCase() && item.status === "pending")) {
      throw new Error("共用分類或待審申請中已有相同名稱。");
    }
    requests.unshift({
      id: "tag-request-" + Date.now(),
      requester: userEmail,
      name: normalized,
      description: String(description || "").trim(),
      status: "pending",
      createdAt: new Date().toISOString(),
      reviewer: null,
      reviewNote: ""
    });
    this.repository.saveTagRequests(requests);
  }

  reviewTagRequest(requestId, decision, note = "") {
    const reviewer = this.requireAdmin();
    if (!["approved", "rejected"].includes(decision)) throw new Error("審核狀態無效。");
    const requests = this.repository.getTagRequests();
    const item = requests.find(request => request.id === requestId);
    if (!item || item.status !== "pending") throw new Error("找不到待審核的分類申請。");
    item.status = decision;
    item.reviewer = reviewer.email;
    item.reviewNote = String(note || "").trim();
    item.reviewedAt = new Date().toISOString();
    this.repository.saveTagRequests(requests);
    if (decision === "approved") {
      const catalog = this.repository.getCatalog();
      const id = "tag-" + item.name.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-") + "-" + Date.now();
      catalog.sharedTags.push({ id, name: item.name, synonyms: [], description: item.description || "", status: "active" });
      this.repository.saveCatalog(catalog);
    }
    this.audit(reviewer.email, "分類申請" + (decision === "approved" ? "核准" : "退回"), "tagRequest", requestId);
  }

  saveTitle(titleInput) {
    const user = this.requireAdmin();
    if (!titleInput.title?.trim() || !titleInput.synopsis?.trim()) throw new Error("作品名稱與簡介為必填欄位。");
    const catalog = this.repository.getCatalog();
    const existing = catalog.titles.find(item => item.id === titleInput.id);
    const normalized = { ...titleInput, title: titleInput.title.trim(), updatedAt: new Date().toISOString() };
    if (existing) {
      Object.assign(existing, normalized);
      this.audit(user.email, "編輯作品", "title", existing.id);
    } else {
      normalized.id = titleInput.id || "title-" + Date.now();
      normalized.status = normalized.status || "published";
      catalog.titles.unshift(normalized);
      this.audit(user.email, "新增作品", "title", normalized.id);
    }
    this.repository.saveCatalog(catalog);
    return normalized;
  }

  archiveTitle(titleId) {
    const user = this.requireAdmin();
    const catalog = this.repository.getCatalog();
    const item = catalog.titles.find(title => title.id === titleId);
    if (!item) throw new Error("找不到作品。");
    item.status = item.status === "published" ? "archived" : "published";
    item.updatedAt = new Date().toISOString();
    this.repository.saveCatalog(catalog);
    this.audit(user.email, item.status === "archived" ? "下架作品" : "重新上架作品", "title", titleId);
  }

  addAdmin(email) {
    const owner = this.requireOwner();
    const normalized = String(email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error("請輸入有效的 Google 帳號電子郵件。");
    const admins = this.repository.getAdminEmails();
    if (admins.includes(normalized)) throw new Error("這個帳號已在管理者名單中。");
    admins.push(normalized);
    this.repository.setAdminEmails(admins);
    this.audit(owner.email, "新增管理者", "admin", normalized);
  }

  removeAdmin(email) {
    const owner = this.requireOwner();
    const normalized = String(email || "").toLowerCase();
    const admins = this.repository.getAdminEmails();
    if (normalized === owner.email) throw new Error("不能移除系統擁有者。");
    if (!admins.includes(normalized)) throw new Error("找不到這位管理者。");
    this.repository.setAdminEmails(admins.filter(item => item !== normalized));
    this.audit(owner.email, "移除管理者", "admin", normalized);
  }

  submitReport(report) {
    const reports = this.repository.getReports();
    reports.unshift({
      ...report,
      id: "report-" + Date.now(),
      status: "pending",
      createdAt: new Date().toISOString(),
      reporter: this.auth.currentUser()?.email || "訪客"
    });
    this.repository.saveReports(reports);
  }

  updateReport(reportId, status) {
    const reviewer = this.requireAdmin();
    const reports = this.repository.getReports();
    const item = reports.find(report => report.id === reportId);
    if (!item) throw new Error("找不到回報資料。");
    item.status = status;
    item.handledBy = reviewer.email;
    item.handledAt = new Date().toISOString();
    this.repository.saveReports(reports);
    this.audit(reviewer.email, "更新資料回報", "report", reportId);
  }

  audit(actor, action, entityType, entityId) {
    const logs = this.repository.getAuditLog();
    logs.unshift({ id: "audit-" + Date.now(), actor, action, entityType, entityId, createdAt: new Date().toISOString() });
    this.repository.saveAuditLog(logs.slice(0, 100));
  }
}
