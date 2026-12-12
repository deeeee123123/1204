export class CatalogService {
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
    const tagId = existing?.id || catalog.sharedTags[catalog.sharedTags.length - 1].id;
    const save = this.repository.saveCatalog(catalog);
    return Promise.resolve(save).then(() => this.audit(user.email, existing ? "編輯共用分類" : "新增共用分類", "sharedTag", tagId));
  }

  archiveSharedTag(tagId) {
    const user = this.requireAdmin();
    const catalog = this.repository.getCatalog();
    const item = catalog.sharedTags.find(tag => tag.id === tagId);
    if (!item) throw new Error("找不到共用分類。");
    item.status = item.status === "archived" ? "active" : "archived";
    item.updatedAt = new Date().toISOString();
    const save = this.repository.saveCatalog(catalog);
    return Promise.resolve(save).then(() => this.audit(user.email, item.status === "archived" ? "停用共用分類" : "啟用共用分類", "sharedTag", tagId));
  }

  getProfile(identity) { return this.repository.getProfile(identity); }
  saveProfile(identity, profile) { return this.repository.saveProfile(identity, profile); }
  listTagRequests() { return this.repository.getTagRequests(); }
  listTitleTagRequests() { return this.repository.getTitleTagRequests(); }
  listTitleReviews(titleId) { return this.repository.getTitleReviews(titleId); }
  loadTitleReviews(titleId) { return this.repository.loadTitleReviews(titleId); }
  loadTitleReviewsForTitles(titleIds) {
    return this.repository.loadTitleReviewsForTitles
      ? this.repository.loadTitleReviewsForTitles(titleIds)
      : Promise.all(titleIds.map(titleId => this.repository.loadTitleReviews(titleId)));
  }
  listTitleRequests() { return this.repository.getTitleRequests(); }
  listReports() { return this.repository.getReports(); }
  listAdmins() { return this.repository.getAdminEmails(); }
  listAuditLog() { return this.repository.getAuditLog(); }

  addPrivateTag(identity, name) {
    const normalized = String(name || "").trim();
    if (!normalized || normalized.length > 20) throw new Error("標籤請輸入 1 至 20 個字。");
    const profile = this.repository.getProfile(identity);
    if (profile.privateTags.some(item => item.name.toLowerCase() === normalized.toLowerCase())) throw new Error("這個個人標籤已存在。");
    const palette = ["sage", "amber", "rose", "blue", "violet", "teal"];
    const counts = palette.map(color => profile.privateTags.filter((item, index) =>
      (palette.includes(item.color) ? item.color : palette[index % palette.length]) === color
    ).length);
    const color = palette[counts.findIndex(count => count === Math.min(...counts))];
    profile.privateTags.push({ id: "personal-" + crypto.randomUUID(), name: normalized, color });
    return this.repository.saveProfile(identity, profile);
  }

  removePrivateTag(identity, tagId) {
    const profile = this.repository.getProfile(identity);
    const removed = profile.privateTags.find(item => item.id === tagId);
    profile.privateTags = profile.privateTags.filter(item => item.id !== tagId);
    for (const [titleId, tags] of Object.entries(profile.titlePersonalTags || {})) {
      profile.titlePersonalTags[titleId] = tags.filter(item =>
        item.key !== "private:" + tagId &&
        !(item.source === "private" && item.tagId === tagId) &&
        !(removed && !item.source && item.name === removed.name)
      );
      if (!profile.titlePersonalTags[titleId].length) delete profile.titlePersonalTags[titleId];
    }
    return this.repository.saveProfile(identity, profile);
  }

  listTitlePersonalTags(identity, titleId) {
    return this.repository.getProfile(identity).titlePersonalTags?.[titleId] || [];
  }

  listTitlePersonalTagOptions(identity) {
    const privateTags = this.repository.getProfile(identity).privateTags || [];
    const palette = ["sage", "amber", "rose", "blue", "violet", "teal"];
    return [
      ...this.listSharedTags().filter(tag => tag.status !== "archived").map(tag => ({
        key: "shared:" + tag.id, source: "shared", tagId: tag.id, name: tag.name
      })),
      ...privateTags.map((tag, index) => ({
        key: "private:" + tag.id, source: "private", tagId: tag.id, name: tag.name,
        color: palette.includes(tag.color) ? tag.color : palette[index % palette.length]
      }))
    ];
  }

  saveTitlePersonalTags(identity, titleId, selectedKeys) {
    const user = this.auth.currentUser();
    if (!user?.uid || String(identity || "").replace(/^user:/, "") !== user.uid) {
      throw new Error("請先使用 Google 帳號登入後再編輯作品個人分類。");
    }
    const title = this.listTitles().find(item => item.id === titleId && item.status === "published");
    if (!title) throw new Error("找不到已上架的作品。");
    const profile = this.repository.getProfile(identity);
    profile.titlePersonalTags ||= {};
    const existing = profile.titlePersonalTags[titleId] || [];
    const options = this.listTitlePersonalTagOptions(identity);
    const optionByKey = new Map(options.map(option => [option.key, option]));
    const uniqueKeys = [...new Set((selectedKeys || []).map(value => String(value)))];
    if (uniqueKeys.some(key => !optionByKey.has(key))) {
      throw new Error("部分標籤已不存在，請重新選擇後再儲存。");
    }
    const existingByKey = new Map(existing.filter(item => item.key || (item.source && item.tagId))
      .map(item => [item.key || item.source + ":" + item.tagId, item]));
    const selected = [];
    for (const key of uniqueKeys) {
      const option = optionByKey.get(key);
      if (option.source === "shared") {
        selected.push({ ...option, color: null });
        continue;
      }
      const previous = existingByKey.get(key);
      selected.push({ ...option, color: previous?.color || option.color });
    }
    if (selected.length) profile.titlePersonalTags[titleId] = selected;
    else delete profile.titlePersonalTags[titleId];
    return this.repository.saveProfile(identity, profile);
  }

  migrateLegacyTitlePersonalTags(identity) {
    const profile = this.repository.getProfile(identity);
    profile.privateTags ||= [];
    profile.titlePersonalTags ||= {};
    let changed = false;
    for (const [titleId, tags] of Object.entries(profile.titlePersonalTags)) {
      profile.titlePersonalTags[titleId] = tags.map(tag => {
        if (tag.key && tag.source && tag.tagId) return tag;
        const name = String(tag.name || "").trim();
        const privateMatch = profile.privateTags.find(item => item.name.toLowerCase() === name.toLowerCase());
        const sharedMatch = this.listSharedTags().find(item => item.status !== "archived" && item.name.toLowerCase() === name.toLowerCase());
        const match = privateMatch ? { source: "private", tagId: privateMatch.id, name: privateMatch.name } :
          sharedMatch ? { source: "shared", tagId: sharedMatch.id, name: sharedMatch.name } : null;
        let selection = match;
        if (!selection) {
          const palette = ["sage", "amber", "rose", "blue", "violet", "teal"];
          const privateTag = { id: tag.id || "personal-legacy-" + crypto.randomUUID(), name, color: palette[profile.privateTags.length % palette.length] };
          if (!privateTag.name) return tag;
          profile.privateTags.push(privateTag);
          selection = { source: "private", tagId: privateTag.id, name: privateTag.name };
        }
        changed = true;
        const privateTag = selection.source === "private" ? profile.privateTags.find(item => item.id === selection.tagId) : null;
        return { ...selection, key: selection.source + ":" + selection.tagId, color: tag.color || privateTag?.color || null };
      });
    }
    if (!changed) return Promise.resolve(false);
    return Promise.resolve(this.repository.saveProfile(identity, profile)).then(() => true);
  }

  submitTagRequest(userEmail, name, description) {
    if (!userEmail) throw new Error("申請共用分類前，請先登入 Google 帳號。");
    if (this.auth.isAdmin?.(userEmail)) throw new Error("管理者帳號不需申請共用分類。");
    const normalized = String(name || "").trim();
    if (!normalized || normalized.length > 24) throw new Error("分類名稱請輸入 1 至 24 個字。");
    const catalog = this.repository.getCatalog();
    const duplicate = catalog.sharedTags.some(tag => tag.name.toLowerCase() === normalized.toLowerCase());
    const requests = this.repository.getTagRequests();
    if (duplicate || requests.some(item => item.name.toLowerCase() === normalized.toLowerCase() && item.status === "pending")) {
      throw new Error("共用分類或待審申請中已有相同名稱。");
    }
    return this.repository.addTagRequest({
      id: "tag-request-" + crypto.randomUUID(),
      requester: userEmail.toLowerCase(),
      name: normalized,
      description: String(description || "").trim(),
      status: "pending",
      createdAt: new Date().toISOString(),
      reviewer: null,
      reviewNote: ""
    });
  }

  submitTitleTagRequest(titleId, tagIds) {
    const user = this.auth.currentUser();
    if (!user?.email) throw new Error("建議作品標籤前，請先登入 Google 帳號。");
    if (this.auth.isAdmin?.(user.email)) throw new Error("管理者帳號不需提交作品標籤建議。");
    const catalog = this.repository.getCatalog();
    const title = catalog.titles.find(item => item.id === titleId && item.status === "published");
    if (!title) throw new Error("找不到可提出標籤建議的上架作品。");
    const selected = [...new Set(Array.isArray(tagIds) ? tagIds.map(value => String(value)) : [])];
    if (!selected.length || selected.length > 9) throw new Error("請選擇 1 至 9 個標籤。");
    const activeTags = catalog.sharedTags.filter(tag => tag.status !== "archived");
    if (selected.some(id => !activeTags.some(tag => tag.id === id))) throw new Error("部分標籤已停用或不存在，請重新選擇。");
    const alreadyAssigned = new Set(title.sharedTagIds || []);
    if (selected.some(id => alreadyAssigned.has(id))) throw new Error("部分標籤已套用在這部作品上。");
    const pendingIds = new Set(this.repository.getTitleTagRequests()
      .filter(item => item.titleId === titleId && item.requester === user.email.toLowerCase() && item.status === "pending")
      .flatMap(item => item.tagIds || []));
    if (selected.some(id => pendingIds.has(id))) throw new Error("部分標籤已有待審申請，請勿重複提交。");
    return this.repository.addTitleTagRequest({
      id: "title-tag-request-" + crypto.randomUUID(),
      titleId,
      titleName: title.title,
      tagIds: selected,
      requester: user.email.toLowerCase(),
      status: "pending",
      createdAt: new Date().toISOString(),
      reviewer: null,
      reviewNote: ""
    });
  }

  submitTitleRequest(input) {
    const user = this.auth.currentUser();
    if (!user?.email) throw new Error("申請新增作品前，請先登入 Google 帳號。");
    if (this.auth.isAdmin?.(user.email)) throw new Error("管理者帳號不需申請新增作品。");
    const title = String(input.title || "").trim();
    const synopsis = String(input.synopsis || "").trim();
    const titleType = input.titleType;
    const releaseYear = Number(input.releaseYear);
    const catalog = this.repository.getCatalog();
    const sharedTagIds = [...new Set(input.sharedTagIds || [])]
      .filter(id => catalog.sharedTags.some(tag => tag.id === id && tag.status !== "archived"));
    if (!title || title.length > 100) throw new Error("作品名稱請輸入 1 至 100 個字。");
    if (!synopsis || synopsis.length < 10 || synopsis.length > 1200) throw new Error("劇情簡介請輸入 10 至 1200 個字。");
    if (!["movie", "series"].includes(titleType)) throw new Error("請選擇電影或影集。");
    if (!Number.isInteger(releaseYear) || releaseYear < 1888 || releaseYear > new Date().getFullYear() + 5) throw new Error("請輸入有效的上映年份。");
    if (!sharedTagIds.length) throw new Error("請至少選擇一個作品分類。");
    const normalizedTitle = title.toLocaleLowerCase();
    const duplicate = [...catalog.titles, ...this.repository.getTitleRequests().filter(item => item.status === "pending")]
      .some(item => String(item.title || "").toLocaleLowerCase() === normalizedTitle && Number(item.releaseYear) === releaseYear);
    if (duplicate) throw new Error("相同作品名稱與年份已存在或正在審核中。");

    const seriesGroupName = String(input.seriesGroupName || "").trim().slice(0, 80);
    const seriesGroupId = seriesGroupName
      ? "series-" + seriesGroupName.toLocaleLowerCase().replace(/\s+/g, "-")
      : "";
    return this.repository.addTitleRequest({
      id: "title-request-" + crypto.randomUUID(),
      titleId: "submitted-title-" + crypto.randomUUID(),
      title,
      originalTitle: String(input.originalTitle || "").trim().slice(0, 120),
      titleType,
      releaseYear,
      runtimeMinutes: titleType === "movie" ? Number(input.runtimeMinutes) || null : null,
      episodeCount: titleType === "series" ? Number(input.episodeCount) || null : null,
      episodeRuntimeMinutes: titleType === "series" ? Number(input.episodeRuntimeMinutes) || null : null,
      synopsis,
      sharedTagIds,
      seriesGroupId,
      seriesGroupName,
      status: "pending",
      requester: user.email.toLowerCase(),
      createdAt: new Date().toISOString(),
      reviewer: null,
      reviewNote: ""
    });
  }

  reviewTitleRequest(requestId, decision, note = "") {
    const reviewer = this.requireAdmin();
    if (!["approved", "rejected"].includes(decision)) throw new Error("審核狀態無效。");
    const requests = this.repository.getTitleRequests();
    const item = requests.find(request => request.id === requestId);
    if (!item || item.status !== "pending") throw new Error("找不到待審核的作品申請。");
    item.status = decision;
    item.reviewer = reviewer.email;
    item.reviewNote = String(note || "").trim();
    item.reviewedAt = new Date().toISOString();
    let catalog = null;
    if (decision === "approved") {
      catalog = this.repository.getCatalog();
      catalog.titles.unshift({
        id: item.titleId,
        title: item.title,
        originalTitle: item.originalTitle,
        titleType: item.titleType,
        releaseYear: item.releaseYear,
        runtimeMinutes: item.runtimeMinutes,
        episodeCount: item.episodeCount,
        episodeRuntimeMinutes: item.episodeRuntimeMinutes,
        synopsis: item.synopsis,
        sharedTagIds: item.sharedTagIds,
        seriesGroupId: item.seriesGroupId,
        seriesGroupName: item.seriesGroupName,
        endingTags: [],
        castPreferenceTags: [],
        hardTags: [],
        positiveSummary: "資料待整理。",
        criticalSummary: "資料待整理。",
        digestSourceName: "",
        digestSourceUrl: "",
        digestCheckedAt: "",
        availability: [],
        status: "published",
        art: "tide",
        createdAt: new Date().toISOString()
      });
    }
    const save = this.repository.saveReviewedTitleRequest
      ? this.repository.saveReviewedTitleRequest(item, catalog)
      : Promise.all([this.repository.updateTitleRequest(item), catalog ? this.repository.saveCatalog(catalog) : Promise.resolve()]);
    return Promise.resolve(save).then(() => this.audit(reviewer.email, "作品申請" + (decision === "approved" ? "核准上架" : "退回"), "titleRequest", requestId));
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
    let catalog = null;
    if (decision === "approved") {
      catalog = this.repository.getCatalog();
      const id = "tag-" + item.name.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-") + "-" + Date.now();
      catalog.sharedTags.push({ id, name: item.name, synonyms: [], description: item.description || "", status: "active" });
    }
    const save = this.repository.saveReviewedTagRequest
      ? this.repository.saveReviewedTagRequest(item, catalog)
      : Promise.all([this.repository.updateTagRequest(item), catalog ? this.repository.saveCatalog(catalog) : Promise.resolve()]);
    return Promise.resolve(save).then(() => this.audit(reviewer.email, "分類申請" + (decision === "approved" ? "核准" : "退回"), "tagRequest", requestId));
  }

  reviewTitleTagRequest(requestId, decision, note = "") {
    const reviewer = this.requireAdmin();
    if (!["approved", "rejected"].includes(decision)) throw new Error("審核狀態無效。");
    const requests = this.repository.getTitleTagRequests();
    const item = requests.find(request => request.id === requestId);
    if (!item || item.status !== "pending") throw new Error("找不到待審核的作品標籤申請。");
    item.status = decision;
    item.reviewer = reviewer.email;
    item.reviewNote = String(note || "").trim();
    item.reviewedAt = new Date().toISOString();
    let catalog = null;
    if (decision === "approved") {
      catalog = this.repository.getCatalog();
      const title = catalog.titles.find(entry => entry.id === item.titleId && entry.status === "published");
      if (!title) throw new Error("作品已不存在或已下架，無法核准這筆標籤申請。");
      const activeTagIds = new Set(catalog.sharedTags.filter(tag => tag.status !== "archived").map(tag => tag.id));
      const approvedTagIds = [...new Set(item.tagIds || [])].filter(id => activeTagIds.has(id));
      if (!approvedTagIds.length) throw new Error("申請中的標籤已停用或不存在，請退回申請。");
      title.sharedTagIds = [...new Set([...(title.sharedTagIds || []), ...approvedTagIds])];
      title.updatedAt = new Date().toISOString();
    }
    const save = this.repository.saveReviewedTitleTagRequest
      ? this.repository.saveReviewedTitleTagRequest(item, catalog)
      : Promise.all([this.repository.updateTitleTagRequest(item), catalog ? this.repository.saveCatalog(catalog) : Promise.resolve()]);
    return Promise.resolve(save).then(() => this.audit(reviewer.email, "作品標籤申請" + (decision === "approved" ? "核准" : "退回"), "titleTagRequest", requestId));
  }

  submitTitleReview(titleId, rating, body) {
    const user = this.auth.currentUser();
    if (!user?.uid || !user.email) throw new Error("發表評分與心得前，請先登入 Google 帳號。");
    if (this.auth.isAdmin?.(user.email)) throw new Error("管理者不能發表或編輯作品心得。");
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(String(titleId || ""))) throw new Error("作品識別碼格式無效。");
    const title = this.repository.getCatalog().titles.find(item => item.id === titleId && item.status === "published");
    if (!title) throw new Error("找不到可評論的上架作品。");
    const score = Number(rating);
    if (!Number.isInteger(score) || score < 1 || score > 10) throw new Error("請選擇 1 至 10 分。");
    const text = String(body || "").trim();
    if (text.length < 5 || text.length > 600) throw new Error("心得請輸入 5 至 600 個字。");
    const existing = this.repository.getTitleReviews(titleId).find(item => item.authorUid === user.uid);
    const now = new Date().toISOString();
    const item = {
      ...(existing || {}),
      id: existing?.id || "review-" + titleId + "-" + user.uid,
      titleId,
      titleName: title.title,
      authorUid: user.uid,
      authorName: "使用者",
      rating: score,
      body: text,
      likedBy: existing?.likedBy || [],
      createdAt: existing?.createdAt || now,
      updatedAt: now
    };
    return existing ? this.repository.updateTitleReview(item) : this.repository.addTitleReview(item);
  }

  toggleTitleReviewLike(titleId, reviewId) {
    const user = this.auth.currentUser();
    if (!user?.uid) throw new Error("登入後才能對心得按讚。");
    if (this.auth.isAdmin?.(user.email)) throw new Error("管理者不能對心得按讚。");
    const review = this.repository.getTitleReviews(titleId).find(item => item.id === reviewId);
    if (!review) throw new Error("找不到這則心得，請重新整理頁面。");
    if (review.authorUid === user.uid) throw new Error("不能對自己的心得按讚。");
    const currentlyLiked = (review.likedBy || []).includes(user.uid);
    return this.repository.toggleTitleReviewLike(titleId, reviewId, user.uid, currentlyLiked);
  }

  deleteTitleReview(titleId, reviewId) {
    const user = this.auth.currentUser();
    if (!user?.uid) throw new Error("登入後才能刪除心得。");
    const review = this.repository.getTitleReviews(titleId).find(item => item.id === reviewId);
    if (!review) throw new Error("找不到這則心得，請重新整理頁面。");
    const admin = Boolean(this.auth.isAdmin?.(user.email));
    if (!admin && review.authorUid !== user.uid) throw new Error("只能刪除自己的心得。");
    return Promise.resolve(this.repository.deleteTitleReview(titleId, reviewId)).then(() =>
      admin ? this.audit(user.email, "刪除使用者心得", "titleReview", reviewId) : undefined);
  }

  saveTitle(titleInput) {
    const user = this.requireAdmin();
    if (!titleInput.title?.trim() || !titleInput.synopsis?.trim()) throw new Error("作品名稱與簡介為必填欄位。");
    const catalog = this.repository.getCatalog();
    const existing = catalog.titles.find(item => item.id === titleInput.id);
    const normalized = { ...titleInput, title: titleInput.title.trim(), updatedAt: new Date().toISOString() };
    let action;
    if (existing) {
      Object.assign(existing, normalized);
      action = "編輯作品";
    } else {
      normalized.id = titleInput.id || "title-" + Date.now();
      normalized.status = normalized.status || "published";
      catalog.titles.unshift(normalized);
      action = "新增作品";
    }
    const save = this.repository.saveCatalog(catalog);
    return Promise.resolve(save).then(() => this.audit(user.email, action, "title", existing?.id || normalized.id)).then(() => normalized);
  }

  archiveTitle(titleId) {
    const user = this.requireAdmin();
    const catalog = this.repository.getCatalog();
    const item = catalog.titles.find(title => title.id === titleId);
    if (!item) throw new Error("找不到作品。");
    item.status = item.status === "published" ? "archived" : "published";
    item.updatedAt = new Date().toISOString();
    const save = this.repository.saveCatalog(catalog);
    return Promise.resolve(save).then(() => this.audit(user.email, item.status === "archived" ? "下架作品" : "重新上架作品", "title", titleId));
  }

  addAdmin(email) {
    const owner = this.requireOwner();
    const normalized = String(email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error("請輸入有效的 Google 帳號電子郵件。");
    const admins = this.repository.getAdminEmails();
    if (admins.includes(normalized)) throw new Error("這個帳號已在管理者名單中。");
    admins.push(normalized);
    const update = this.repository.setAdminEmails(admins);
    return Promise.resolve(update).then(() => this.audit(owner.email, "新增管理者", "admin", normalized));
  }

  removeAdmin(email) {
    const owner = this.requireOwner();
    const normalized = String(email || "").toLowerCase();
    const admins = this.repository.getAdminEmails();
    if (normalized === owner.email) throw new Error("不能移除系統擁有者。");
    if (!admins.includes(normalized)) throw new Error("找不到這位管理者。");
    const update = this.repository.setAdminEmails(admins.filter(item => item !== normalized));
    return Promise.resolve(update).then(() => this.audit(owner.email, "移除管理者", "admin", normalized));
  }

  submitReport(report) {
    const user = this.auth.currentUser();
    if (!user?.email) throw new Error("提交資料回報前，請先登入 Google 帳號。");
    return this.repository.addReport({
      ...report,
      id: "report-" + crypto.randomUUID(),
      status: "pending",
      createdAt: new Date().toISOString(),
      reporter: user.email
    });
  }

  updateReport(reportId, status) {
    const reviewer = this.requireAdmin();
    const reports = this.repository.getReports();
    const item = reports.find(report => report.id === reportId);
    if (!item) throw new Error("找不到回報資料。");
    item.status = status;
    item.handledBy = reviewer.email;
    item.handledAt = new Date().toISOString();
    const update = this.repository.updateReport(item);
    return Promise.resolve(update).then(() => this.audit(reviewer.email, "更新資料回報", "report", reportId));
  }

  audit(actor, action, entityType, entityId) {
    const item = { id: "audit-" + crypto.randomUUID(), actor, action, entityType, entityId, createdAt: new Date().toISOString() };
    return this.repository.addAuditLog(item);
  }
}

// Kept as an alias for the existing unit tests and local demo callers.
export { CatalogService as MockCatalogService };
