import { accessTypeLabels, endingOptions, hardExclusionOptions } from "./data/mock-data.js?v=review-preview-20261212";
import { firebaseAuth, googleProvider, firestore } from "./firebase/firebase-client.js";
import { FirebaseAuthService } from "./services/firebase-auth-service.js?v=auth-account-picker-20261212";
import { FirebaseRepository } from "./services/firebase-repository.js?v=title-tag-selection-20261213";
import { CatalogService } from "./services/catalog-service.js?v=title-tag-selection-20261213";
import { LocalRepository } from "./services/local-repository.js?v=title-tag-selection-20261213";
import { getRecommendations } from "./services/recommendation-engine.js?v=minimum-three-matches";

const app = document.querySelector("#app");
const toastRoot = document.querySelector("#toast-root");
app.innerHTML = '<main class="page-content"><section class="panel"><h1>正在連線幕選服務…</h1><p class="small muted">正在載入 Firebase 與作品資料。</p></section></main>';
const localCatalogRepository = new LocalRepository();
const repository = new FirebaseRepository(firestore, localCatalogRepository);
const waitForStartup = async (promise, timeoutMs) => {
  let timer;
  const ready = await Promise.race([
    promise.then(() => true, () => false),
    new Promise(resolve => { timer = window.setTimeout(() => resolve(false), timeoutMs); })
  ]);
  window.clearTimeout(timer);
  return ready;
};
const repositoryInitialization = repository.initialize();
repositoryInitialization.then(() => window.dispatchEvent(new CustomEvent("repository-state-updated")));
const auth = new FirebaseAuthService(firebaseAuth, googleProvider, repository);
const [repositoryReady, authReady] = await Promise.all([
  waitForStartup(repositoryInitialization, 4000),
  waitForStartup(auth.ready, 4000)
]);
if (!repositoryReady || !authReady) {
  repository.connectionError ||= new Error("Firebase 回應時間較長，已先載入本機示範資料。");
}
const catalog = new CatalogService(repository, auth);
const state = {
  modal: null,
  editingTitleId: null,
  editingTagId: null,
  toastTimer: null,
  loadedTitleReviews: new Set(),
  loadingTitleReviews: new Set(),
  titleReviewLoadErrors: new Map(),
  featuredTitleReviewCache: new Map()
};

const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));
const routePath = () => decodeURIComponent((location.hash.replace(/^#\/?/, "") || "welcome").split("?")[0]);
const routeQuery = () => new URLSearchParams(location.hash.includes("?") ? location.hash.slice(location.hash.indexOf("?") + 1) : "");
const go = path => { location.hash = "/" + path.replace(/^\//, ""); };
const getUser = () => auth.currentUser();
const identity = () => {
  const user = getUser();
  if (!user?.uid) throw new Error("請先使用 Google 帳號登入。");
  return "user:" + user.uid;
};
const profile = () => catalog.getProfile(identity());
const saveProfile = value => catalog.saveProfile(identity(), value);
const isAdmin = () => Boolean(getUser() && auth.isAdmin(getUser().email));
const isOwner = () => Boolean(getUser() && auth.isOwner(getUser().email));
const titleById = id => catalog.listTitles().find(title => title.id === id);
const titleTypeName = title => title.titleType === "series" ? "影集" : "電影";
const providerName = id => catalog.listPlatforms().find(item => item.id === id)?.name || "其他平台";
const formatLength = title => title.titleType === "series"
  ? (title.episodeCount || "—") + " 集" + (title.episodeRuntimeMinutes ? " · 單集約 " + title.episodeRuntimeMinutes + " 分鐘" : "")
  : (title.runtimeMinutes || "片長待補") + (title.runtimeMinutes ? " 分鐘" : "");
const localDate = value => value ? new Date(value).toLocaleDateString("zh-TW") : "尚未確認";
const statusName = status => ({ pending: "待審核", approved: "已核准", rejected: "已退回", resolved: "已處理", confirmed: "已確認", archived: "已下架" }[status] || status || "—");

function notify(message, error = false) {
  window.clearTimeout(state.toastTimer);
  toastRoot.innerHTML = '<div class="toast' + (error ? ' error' : '') + '" role="status">' + esc(message) + '</div>';
  state.toastTimer = window.setTimeout(() => { toastRoot.innerHTML = ""; }, 3200);
}

function chip(label, name, value, checked, type = "checkbox") {
  return '<label class="choice-chip"><input type="' + type + '" name="' + esc(name) + '" value="' + esc(value) + '"' +
    (checked ? " checked" : "") + '><span>' + esc(label) + '</span></label>';
}

function workMoodClass(title) {
  const endings = title.endingTags || [];
  const genres = title.sharedTagIds || [];
  if ((title.hardTags || []).length || endings.includes("dark") || endings.includes("bittersweet")) return "tone-deep";
  if (endings.includes("warm") || genres.includes("comedy") || genres.includes("family")) return "tone-bright";
  return "tone-balanced";
}

function poster(title, extraClass = "", sharedTags = catalog.listSharedTags()) {
  return '<div class="poster ' + workMoodClass(title) + ' ' + extraClass + '" aria-label="' + esc(title.title + " 示意封面") + '">' +
    '<div class="poster-art ' + esc(title.art || "tide") + '"></div>' +
    '<span class="poster-type">' + titleTypeName(title) + " · " + esc((title.sharedTagIds || []).slice(0, 2).map(id => sharedTags.find(tag => tag.id === id)?.name || id).join("／")) + '</span>' +
    '<div class="poster-copy"><h3>' + esc(title.title) + '</h3><small>' + esc(title.originalTitle || "") + '</small></div></div>';
}

function renderHeader() {
  const user = getUser();
  const current = routePath();
  const isCurrent = key => current === key || current.startsWith(key + "/") || (key === "recommendations" && current.startsWith("detail/"));
  const savedCount = Object.values(profile().interactions || {}).filter(item => item.favorite).length;
  return '<header class="site-header">' +
    '<a class="brand" href="#/welcome" aria-label="幕選首頁"><span class="brand-mark">幕</span><span class="brand-copy"><strong>幕選</strong><small>故事，剛好對味</small></span></a>' +
    '<nav class="primary-nav" aria-label="主要導覽">' +
    '<a class="nav-link" href="#/catalog" ' + (isCurrent("catalog") ? 'aria-current="page"' : "") + '>作品一覽</a>' +
    '<a class="nav-link" href="#/recommendations" ' + (isCurrent("recommendations") ? 'aria-current="page"' : "") + '>為你推薦</a>' +
    '<a class="nav-link" href="#/preferences" ' + (isCurrent("preferences") ? 'aria-current="page"' : "") + '>偏好設定</a>' +
    '<a class="nav-link" href="#/saved" ' + (isCurrent("saved") ? 'aria-current="page"' : "") + '>稍後想看 <span class="small"> ' + savedCount + '</span></a>' +
    (isAdmin() ? '<a class="nav-link" href="#/admin" ' + (isCurrent("admin") ? 'aria-current="page"' : "") + '>管理後台</a>' : "") +
    '</nav>' +
    '<div class="header-actions"><span class="session-label"><i class="session-dot ' + (user ? "signed" : "") + '"></i>' + (user ? esc(user.email) : "尚未登入") + '</span>' +
    (user ? '<button class="btn btn-secondary btn-small" data-action="sign-out">登出</button>' :
      '<button class="btn btn-secondary" data-action="open-login">使用 Google 登入</button>') +
    '</div></header>';
}

function renderDemoBanner() {
  if (repository.connectionError) return '<div class="demo-banner"><strong>Firebase 連線待確認</strong><span>目前先以本機示範資料提供瀏覽；Firebase 恢復回應後，重新整理即可載入雲端資料。</span></div>';
  return '<div class="demo-banner"><strong>作品示範資料</strong><span>作品、心得摘要與平台供應資訊為示範內容，並非即時或實際授權資訊。</span></div>';
}

function renderFooter() {
  return '<footer class="site-footer"><span>幕選 · 讓下一部作品，更像是為你挑的。</span><span>資料來源透明，觀看方式清楚。</span></footer>';
}

function renderWelcome() {
  const result = getRecommendations(catalog.listTitles(), profile().preferences, profile().interactions, 3);
  const preview = result.items.slice(0, 3).map(title => renderMovieCard(title)).join("");
  return '<main class="page-content">' +
    '<section class="hero"><div class="hero-copy"><p class="eyebrow">YOUR NEXT STORY</p><h1>今晚，挑一部<br>真正對味的。</h1>' +
    '<p class="lead">先用幾個偏好整理出可能合適的作品，再看推薦理由、觀眾心得與合法觀看方式。</p>' +
    '<div class="button-row"><button class="btn btn-primary" data-action="start-exploring">開始探索 <span aria-hidden="true">→</span></button>' +
    '<a class="btn btn-secondary" href="#/recommendations">看看推薦</a></div>' +
    '<form id="catalog-search-form" class="home-search" role="search"><label class="sr-only" for="home-catalog-query">搜尋作品</label><span class="home-search-icon" aria-hidden="true">⌕</span><input id="home-catalog-query" name="query" type="search" maxlength="80" placeholder="搜尋作品名稱、類型或劇情" autocomplete="off"><button class="btn btn-primary" type="submit">搜尋</button></form>' +
    '<p class="small muted spacer-top">登入後，偏好、收藏與回饋會保存至你的帳號，並可在其他裝置繼續使用。</p></div>' +
    '<div class="hero-art" role="img" aria-label="以海岸與月色呈現的故事封面示意"><span class="hero-art-label">每個故事，都有自己的時區</span></div></section>' +
    '<section class="feature-strip" aria-label="探索流程">' +
    '<article class="feature-card"><span class="feature-number">01</span><strong>選擇偏好</strong><p>類型、片長與結局走向可選擇或略過。</p></article>' +
    '<article class="feature-card"><span class="feature-number">02</span><strong>先避開不想看的元素</strong><p>硬性排除會直接從候選作品移除。</p></article>' +
    '<article class="feature-card"><span class="feature-number">03</span><strong>查看推薦與來源</strong><p>推薦理由、心得摘要及觀看資訊集中呈現。</p></article></section>' +
    '<section class="home-preview"><div class="results-heading"><div><p class="eyebrow">A FEW STORIES TO START</p><h2>先看看可能適合你的作品</h2></div><a class="text-link" href="#/recommendations">查看全部推薦 →</a></div>' +
    '<div class="result-grid">' + preview + '</div></section></main>';
}

function ensureTitleReviewsLoaded(titleIds) {
  const ids = [...new Set(titleIds)].filter(titleId => titleId &&
    !state.loadedTitleReviews.has(titleId) &&
    !state.loadingTitleReviews.has(titleId) &&
    !state.titleReviewLoadErrors.has(titleId));
  if (!ids.length || !getUser()) return;
  ids.forEach(titleId => state.loadingTitleReviews.add(titleId));
  void catalog.loadTitleReviewsForTitles(ids)
    .then(() => {
      ids.forEach(titleId => {
        state.loadingTitleReviews.delete(titleId);
        state.loadedTitleReviews.add(titleId);
      });
      render();
    })
    .catch(error => {
      ids.forEach(titleId => {
        state.loadingTitleReviews.delete(titleId);
        state.titleReviewLoadErrors.set(titleId, error);
      });
      render();
    });
}

function getTitleReviewAverage(titleId) {
  if (!getUser()) return '<span class="review-preview-locked">登入後查看使用者評分</span>';
  if (state.titleReviewLoadErrors.has(titleId)) return '<span class="review-preview-error">評分暫時無法載入</span>';
  if (!state.loadedTitleReviews.has(titleId)) return '<span class="review-preview-loading">正在載入評分…</span>';
  const reviews = catalog.listTitleReviews(titleId);
  if (!reviews.length) return '<span class="review-preview-empty">尚未有使用者評分</span>';
  const average = reviews.reduce((total, item) => total + Number(item.rating || 0), 0) / reviews.length;
  return '<strong>' + average.toFixed(1) + '</strong><span>/ 10 · ' + reviews.length + ' 則評分</span>';
}

function getTitleReviewAverageValue(titleId) {
  if (!getUser() || !state.loadedTitleReviews.has(titleId)) return null;
  const reviews = catalog.listTitleReviews(titleId);
  if (!reviews.length) return null;
  return reviews.reduce((total, item) => total + Number(item.rating || 0), 0) / reviews.length;
}

function getFeaturedTitleReview(titleId, reviews) {
  if (!reviews.length) return null;
  const signature = JSON.stringify(reviews.map(review => [review.id, (review.likedBy || []).length, review.updatedAt || "", review.body || ""]).sort((a, b) => a[0].localeCompare(b[0])));
  const cached = state.featuredTitleReviewCache.get(titleId);
  if (cached?.signature === signature) return cached.review;
  const topLikes = Math.max(...reviews.map(review => (review.likedBy || []).length));
  const tied = reviews.filter(review => (review.likedBy || []).length === topLikes);
  const selected = tied[Math.floor(Math.random() * tied.length)];
  state.featuredTitleReviewCache.set(titleId, { signature, review: selected });
  return selected;
}

function renderReviewPreview(titleId) {
  const loaded = state.loadedTitleReviews.has(titleId);
  const reviews = loaded ? catalog.listTitleReviews(titleId) : [];
  const featured = loaded ? getFeaturedTitleReview(titleId, reviews) : null;
  let summary;
  let likes = "";
  if (!getUser()) summary = "登入後查看使用者心得。";
  else if (state.titleReviewLoadErrors.has(titleId)) summary = "心得暫時無法載入。";
  else if (!loaded) summary = "正在載入心得…";
  else if (!featured) summary = "尚未有使用者評分";
  else {
    const characters = [...String(featured.body || "").trim()];
    summary = characters.length > 20 ? characters.slice(0, 20).join("") + "......" : characters.join("");
    likes = '<span class="featured-review-likes">♡ ' + (featured.likedBy || []).length + '</span>';
  }
  return '<div class="digest-preview"><div class="preview-review-average"><small>使用者評分平均</small><span>' + getTitleReviewAverage(titleId) + '</span></div>' +
    '<div class="preview-review-heading"><small>觀眾心得摘要 · 最高讚</small>' + likes + '</div><p>' + esc(summary) + '</p></div>';
}

function renderMovieCard(title, context = {}) {
  const sharedTags = Array.isArray(context?.sharedTags) ? context.sharedTags : catalog.listSharedTags();
  const platforms = Array.isArray(context?.platforms) ? context.platforms : catalog.listPlatforms();
  const p = profile();
  const interaction = p.interactions?.[title.id] || {};
  const preferredTagIds = new Set(p.preferences?.genres || []);
  const matchingPreferenceTags = (title.sharedTagIds || [])
    .filter(id => preferredTagIds.has(id))
    .map(id => sharedTags.find(tag => tag.id === id)?.name || id);
  const personalTags = p.titlePersonalTags?.[title.id] || [];
  const availability = (title.availability || []).find(item => item.status === "confirmed");
  const provider = availability ? (platforms.find(item => item.id === availability.providerId)?.name || "其他平台") : "觀看資料待確認";
  return '<article class="card movie-card ' + workMoodClass(title) + '" data-title-id="' + esc(title.id) + '">' + poster(title, "", sharedTags) +
    '<div class="movie-card-body"><p class="movie-meta">' + titleTypeName(title) + " · " + esc(title.releaseYear) + " · " + esc(formatLength(title)) + '</p>' +
    '<h3 class="movie-title">' + esc(title.title) + '</h3>' +
    '<div class="reason-list">' + matchingPreferenceTags.map(tag => '<span class="tag">' + esc(tag) + '</span>').join("") + '</div>' +
    (personalTags.length ? '<div class="title-personal-tag-preview"><small>我的作品分類</small><div class="chip-list">' + personalTags.map(tag => renderTitlePersonalTag(tag)).join("") + '</div></div>' : '') +
    '<p class="movie-description">' + esc(title.synopsis) + '</p>' +
    renderReviewPreview(title.id) +
    '<div class="availability-preview"><strong>' + esc(provider) + " · 示意" + '</strong><span class="' + (availability?.accessType === "rent" ? "rent" : "") + '">' + esc(availability ? accessTypeLabels[availability.accessType] : "狀態待確認") + '</span></div>' +
    '<div class="movie-actions"><a class="btn btn-primary btn-small" href="#/detail/' + encodeURIComponent(title.id) + '">查看作品</a>' +
    '<button class="btn btn-secondary btn-small" data-action="toggle-favorite" data-id="' + esc(title.id) + '">' + (interaction.favorite ? "已收藏" : "+ 收藏") + '</button></div>' +
    '<div class="inline-actions"><button class="link-button" data-action="toggle-watched" data-id="' + esc(title.id) + '">' + (interaction.watched ? "已看過 ✓" : "看過了") + '</button>' +
    '<button class="link-button" data-action="not-suitable" data-id="' + esc(title.id) + '">不合喜好</button></div></div></article>';
}

function renderTitlePersonalTag(tag) {
  if (tag.source === "shared") return '<span class="tag title-personal-shared-tag">' + esc(tag.name) + '</span>';
  const palette = ["sage", "amber", "rose", "blue", "violet", "teal"];
  const color = palette.includes(tag.color) ? tag.color : "sage";
  return '<span class="title-personal-tag title-personal-tag--' + color + '">' + esc(tag.name) + '</span>';
}

function renderTitlePersonalTagChoice(tag, checked) {
  const palette = ["sage", "amber", "rose", "blue", "violet", "teal"];
  const color = palette.includes(tag.color) ? tag.color : "sage";
  return '<label class="choice-chip personal-tag-choice' + (tag.source === "private" ? ' personal-tag-choice--' + color : '') + '">' +
    '<input type="checkbox" name="tagKeys" value="' + esc(tag.key) + '"' + (checked ? " checked" : "") + '><span>' + esc(tag.name) + '</span></label>';
}

function renderSummary() {
  const prefs = profile().preferences;
  const selected = (prefs.genres || []).map(id => catalog.listSharedTags().find(tag => tag.id === id)?.name || id);
  const ending = (prefs.endings || []).map(id => endingOptions.find(item => item.id === id)?.label || id);
  const platforms = (prefs.selectedPlatforms || []).map(providerName);
  return '<div class="summary-bar"><span class="summary-label">推薦依據</span>' +
    (selected.length ? '<span class="summary-chip">類型 ' + esc(selected.join("、")) + '</span>' : '<span class="summary-chip">類型不限</span>') +
    '<span class="summary-chip">電影 ' + (prefs.filmRuntime && prefs.filmRuntime !== "any" ? esc(prefs.filmRuntime + " 分鐘內") : "片長不限") + '</span>' +
    '<span class="summary-chip">影集單集 ' + (prefs.seriesRuntime && prefs.seriesRuntime !== "any" ? esc(prefs.seriesRuntime + " 分鐘內") : "片長不限") + '</span>' +
    (ending.length ? '<span class="summary-chip">結局 ' + esc(ending.join("、")) + '</span>' : '<span class="summary-chip">結局不在意</span>') +
    (prefs.actorAppeal ? '<span class="summary-chip">演員偏好</span>' : "") +
    (platforms.length ? '<span class="summary-chip">平台 ' + esc(platforms.join("、")) + '</span>' : "") +
    (prefs.onlySelectedPlatforms && platforms.length ? '<span class="summary-chip soft">僅看所選平台</span>' : "") +
    ((prefs.hardExclusions || []).length ? '<span class="summary-chip soft">避雷條件已套用</span>' : "") +
    '<a class="text-link" href="#/preferences" style="margin-left:auto">編輯偏好 →</a></div>';
}

function renderResultsAside() {
  const prefs = profile().preferences;
  const tags = profile().privateTags || [];
  const selected = (prefs.genres || []).map(id => catalog.listSharedTags().find(item => item.id === id)?.name || id);
  return '<aside class="results-aside"><section class="panel aside-card"><h3>你的觀影線索</h3><p class="small muted">偏好可以略過，也能隨時修改。</p>' +
    '<div class="aside-section"><small>喜歡的方向</small><p>' + (selected.length ? selected.map(esc).join("、") : "不限") +
    (tags.length ? " · 個人：" + tags.map(item => esc(item.name)).join("、") : "") + '</p></div>' +
    '<div class="aside-section"><small>片長偏好</small><p>電影 ' + (prefs.filmRuntime && prefs.filmRuntime !== "any" ? esc(prefs.filmRuntime + " 分鐘內") : "不限") +
    " · 影集單集 " + (prefs.seriesRuntime && prefs.seriesRuntime !== "any" ? esc(prefs.seriesRuntime + " 分鐘內") : "不限") + '</p></div>' +
    '<div class="aside-section"><small>演員偏好</small><p>' + (prefs.actorAppeal ? "外型吸引力列入匹配條件" : "未設定，不計入匹配") + '</p></div>' +
    '<div class="aside-section"><label class="check-line"><input type="checkbox" data-action="include-watched"' + (prefs.includeWatched ? " checked" : "") + '> <span>包含看過作品</span></label>' +
    '<small>已看作品預設隱藏</small></div></section>' +
    '<section class="side-panel spacer-top"><h3>平台偏好</h3><p class="small muted">所選平台會列入偏好命中計算；勾選「只看所選平台」時，其他平台作品會直接排除。</p>' +
    '<div class="watch-controls">' + catalog.listPlatforms().map(item => chip(item.name, "result-platform", item.id, (prefs.selectedPlatforms || []).includes(item.id))).join("") + '</div>' +
    '<label class="check-line spacer-top"><input type="checkbox" data-action="only-platforms"' + (prefs.onlySelectedPlatforms ? " checked" : "") + '> <span>只看所選平台</span></label></section></aside>';
}

function renderRecommendations() {
  const p = profile();
  const result = getRecommendations(catalog.listTitles(), p.preferences, p.interactions, 5);
  const cards = result.items.map(title => renderMovieCard(title)).join("");
  return '<main class="page-content"><div class="page-heading page-heading-row"><div><p class="eyebrow">YOUR NEXT STORY</p><h1>今晚，挑一部真正對味的。</h1><p class="lead">依照你的喜好，先整理出幾部值得認識的作品。每一部都附上推薦理由與觀看方式。</p></div>' +
    '<div class="button-row"><a class="btn btn-secondary btn-small" href="#/preferences">快速探索 · 少一點盲猜</a></div></div>' +
    renderSummary() +
    '<div class="results-layout"><section><div class="results-heading"><div><h2>為你挑出的作品</h2><p>' + result.items.length + ' 部符合 · 每部至少符合 3 項偏好；設定不足 3 項時須全部符合</p></div></div>' +
    (result.items.length ? '<div class="result-grid">' + cards + '</div>' :
      '<div class="no-results"><h3>目前沒有符合條件的作品</h3><p>作品需符合至少 3 項已設定偏好；若設定不足 3 項，則須全部符合。硬性避雷仍會排除作品，你可以調整偏好後再試一次。</p><a class="btn btn-primary" href="#/preferences">調整偏好</a></div>') +
    (result.items.length > 0 && result.needsBroaderPreferences ? '<div class="alert-note spacer-top"><strong>目前符合條件的作品不到 3 部</strong>可以放寬一般偏好查看更多；硬性排除不會自動取消。</div>' : "") +
    '</section>' + renderResultsAside() + '</div></main>';
}

function catalogUrl(category = "all", query = "", ratingSort = "") {
  const params = new URLSearchParams();
  if (category && category !== "all") params.set("category", category);
  if (query.trim()) params.set("q", query.trim());
  if (ratingSort === "desc" || ratingSort === "asc") params.set("ratingSort", ratingSort);
  const encodedParams = params.toString();
  return "#/catalog" + (encodedParams ? "?" + encodedParams : "");
}

function renderCatalog() {
  const params = routeQuery();
  const query = (params.get("q") || "").trim();
  const selectedCategory = params.get("category") || "all";
  const ratingSort = ["desc", "asc"].includes(params.get("ratingSort")) ? params.get("ratingSort") : "";
  const availableTags = catalog.listSharedTags().filter(item => item.status !== "archived");
  const availablePlatforms = catalog.listPlatforms();
  const publishedTitles = catalog.listTitles().filter(title => title.status === "published");
  const tagById = new Map(availableTags.map(item => [item.id, item]));
  const normalizedQuery = query.toLocaleLowerCase();
  const matchesQuery = title => {
    if (!normalizedQuery) return true;
    const tagNames = (title.sharedTagIds || []).map(id => tagById.get(id)?.name || id);
    const searchableText = [title.title, title.originalTitle, title.synopsis, ...tagNames].join(" ").toLocaleLowerCase();
    return searchableText.includes(normalizedQuery);
  };
  const matchesCategory = title => selectedCategory === "all" || (title.sharedTagIds || []).includes(selectedCategory);
  const visibleTitles = publishedTitles.filter(title => matchesCategory(title) && matchesQuery(title));
  if (ratingSort) {
    visibleTitles.sort((left, right) => {
      const leftAverage = getTitleReviewAverageValue(left.id);
      const rightAverage = getTitleReviewAverageValue(right.id);
      if (leftAverage === null && rightAverage !== null) return 1;
      if (rightAverage === null && leftAverage !== null) return -1;
      if (leftAverage === null && rightAverage === null) return 0;
      return ratingSort === "desc" ? rightAverage - leftAverage : leftAverage - rightAverage;
    });
  }
  const categoryCount = tagId => publishedTitles.filter(title => (title.sharedTagIds || []).includes(tagId)).length;
  const categories = [
    '<a class="catalog-filter' + (selectedCategory === "all" ? " is-active" : "") + '" href="' + catalogUrl("all", query, ratingSort) + '"' + (selectedCategory === "all" ? ' aria-current="true"' : "") + '>全部 <span>' + publishedTitles.length + '</span></a>',
    ...availableTags.map(item => '<a class="catalog-filter' + (selectedCategory === item.id ? " is-active" : "") + '" href="' + catalogUrl(item.id, query, ratingSort) + '"' + (selectedCategory === item.id ? ' aria-current="true"' : "") + '>' + esc(item.name) + ' <span>' + categoryCount(item.id) + '</span></a>')
  ].join("");
  const sortLabel = !getUser() ? "登入後依評分排序" : ratingSort === "desc" ? "評分：高 → 低" : ratingSort === "asc" ? "評分：低 → 高" : "依評分排序";
  return '<main class="page-content"><div class="page-heading page-heading-row"><div><p class="eyebrow">THE LIBRARY</p><h1>作品一覽</h1><p class="lead">瀏覽完整作品目錄，依分類挑選下一部想認識的故事。</p></div>' +
    (!isAdmin() ? '<a class="btn btn-secondary btn-small" href="#/title-request">＋ 申請新增作品</a>' : '') + '</div>' +
    '<section class="catalog-tools"><form id="catalog-search-form" class="catalog-search" role="search"><label class="sr-only" for="catalog-query">搜尋作品</label><span class="home-search-icon" aria-hidden="true">⌕</span><input id="catalog-query" name="query" type="search" maxlength="80" value="' + esc(query) + '" placeholder="搜尋作品名稱、類型或劇情" autocomplete="off"><button class="btn btn-primary" type="submit">搜尋作品</button>' +
    (query ? '<a class="btn btn-quiet" href="' + catalogUrl(selectedCategory, "", ratingSort) + '">清除搜尋</a>' : "") + '</form>' +
    '<nav class="catalog-filters" aria-label="依作品分類篩選">' + categories + '</nav></section>' +
    '<div class="results-heading catalog-results-heading"><div><h2>' + (selectedCategory === "all" ? "所有上架作品" : esc(tagById.get(selectedCategory)?.name || "分類作品")) + '</h2><p>' + visibleTitles.length + ' 部作品' + (query ? '符合「' + esc(query) + '」' : "") + '</p></div><div class="catalog-sort-control"><button class="btn btn-secondary btn-small" data-action="toggle-catalog-rating-sort" aria-pressed="' + Boolean(ratingSort) + '">' + sortLabel + '</button><small>' + (getUser() ? "無評分作品列於最後" : "登入後可查看使用者評分") + '</small></div></div>' +
    (visibleTitles.length ? '<div class="result-grid catalog-grid">' + visibleTitles.map(title => renderMovieCard(title, { sharedTags: availableTags, platforms: availablePlatforms })).join("") + '</div>' :
      '<div class="empty-state"><h2>沒有找到符合的作品</h2><p>試試其他關鍵字，或切換作品分類。</p><a class="btn btn-secondary" href="' + catalogUrl("all", "") + '">顯示全部作品</a></div>') +
    '</main>';
}

function renderPreferences() {
  const prefs = profile().preferences;
  const privateTags = profile().privateTags || [];
  const tagRequests = catalog.listTagRequests().filter(item => item.requester === getUser()?.email);
  return '<main class="page-content"><div class="page-heading"><p class="eyebrow">YOUR TASTE, YOUR RULES</p><h1>把喜好交給我們，不用一次答完。</h1><p class="lead">已設定偏好會用來篩選推薦：作品至少符合 3 項；若設定不足 3 項，則須全部符合。你明確避開的元素會直接排除。</p></div>' +
    '<div class="prefs-layout"><section class="panel"><form id="prefs-form" class="preference-form">' +
    '<section class="pref-section"><h2 class="section-title">你喜歡哪些類型？</h2><p class="section-note">可複選；類型用來尋找方向，不會限制你探索新類型。</p><div class="chip-list">' +
    catalog.listSharedTags().filter(item => item.status !== "archived").map(item => chip(item.name, "genres", item.id, prefs.genres?.includes(item.id))).join("") + '</div></section>' +
    '<section class="pref-section"><h2 class="section-title">偏好的片長</h2><p class="section-note">電影與影集可分開設定；不在意的項目可以略過。</p><div class="form-grid">' +
    '<div><p class="small muted">電影</p><div class="chip-list">' + chip("120 分鐘內", "filmRuntime", "120", prefs.filmRuntime === "120", "radio") + chip("90 分鐘內", "filmRuntime", "90", prefs.filmRuntime === "90", "radio") + chip("長篇也可以", "filmRuntime", "any", prefs.filmRuntime === "any", "radio") + '</div></div>' +
    '<div><p class="small muted">影集單集</p><div class="chip-list">' + chip("45 分鐘內", "seriesRuntime", "45", prefs.seriesRuntime === "45", "radio") + chip("30 分鐘內", "seriesRuntime", "30", prefs.seriesRuntime === "30", "radio") + chip("長篇也可以", "seriesRuntime", "any", prefs.seriesRuntime === "any", "radio") + '</div></div></div></section>' +
    '<section class="pref-section"><h2 class="section-title">結局走向</h2><p class="section-note">使用無劇透的概略標籤，不顯示具體結局內容。</p><div class="chip-list">' +
    endingOptions.map(item => chip(item.label, "endings", item.id, prefs.endings?.includes(item.id))).join("") + '</div></section>' +
    '<section class="pref-section"><h2 class="section-title">演員偏好</h2><p class="section-note">勾選後會列入偏好匹配；未選時不計入匹配條件。</p>' +
    '<label class="toggle-card"><span><strong>偏好演員外型吸引人的作品</strong><small>勾選後會計入推薦條件命中數。</small></span><input type="checkbox" name="actorAppeal" ' + (prefs.actorAppeal ? "checked" : "") + '></label></section>' +
    '<section class="pref-section"><h2 class="section-title">想避開的元素</h2><p class="section-note">符合任一避雷條件的作品會從推薦中排除。</p><div class="chip-list">' +
    hardExclusionOptions.map(item => chip(item.label, "hardExclusions", item.id, prefs.hardExclusions?.includes(item.id))).join("") + '</div></section>' +
    '<section class="pref-section"><h2 class="section-title">個人標籤</h2><p class="section-note">私人標籤只影響你的探索；如想成為共用分類，可另外申請審核。</p>' +
    '<div class="chip-list">' + (privateTags.length ? privateTags.map(item => '<span class="personal-tag">' + esc(item.name) + '<button type="button" aria-label="移除 ' + esc(item.name) + '" data-action="remove-private-tag" data-id="' + esc(item.id) + '">×</button></span>').join("") : '<span class="small muted">尚未新增個人標籤。</span>') + '</div>' +
    '<div id="private-tag-form" class="inline-form"><label class="sr-only" for="new-private-tag">新增個人標籤</label><input id="new-private-tag" name="tagName" maxlength="20" placeholder="例如：慢熱、暖心收尾"><button class="btn btn-secondary btn-small" type="button" data-action="add-private-tag">＋ 新增個人標籤</button></div>' +
    (!isAdmin() ? '<div class="button-row spacer-top"><a class="btn btn-secondary btn-small" href="#/category-request">申請成為共用分類</a>' +
    (getUser() ? '<span class="small muted">我的申請：' + tagRequests.length + ' 件</span>' : '<span class="small muted">申請共用分類需先登入。</span>') + '</div>' : '') + '</section>' +
    '<section class="pref-section"><h2 class="section-title">已訂閱的平台（可選）</h2><p class="section-note">先優先顯示目前可直接觀看的作品。</p><div class="chip-list">' +
    catalog.listPlatforms().map(item => chip(item.name, "selectedPlatforms", item.id, prefs.selectedPlatforms?.includes(item.id))).join("") + '</div>' +
    '<label class="check-line spacer-top"><input type="checkbox" name="onlySelectedPlatforms" ' + (prefs.onlySelectedPlatforms ? "checked" : "") + '> <span>只顯示所選平台有提供的作品</span></label></section>' +
    '<div class="form-footer"><a class="btn btn-secondary" href="#/recommendations">取消</a><button class="btn btn-primary" type="submit">儲存偏好並重新推薦 <span aria-hidden="true">→</span></button></div></form></section>' +
    '<aside class="side-stack"><section class="panel"><h3>讓推薦更貼近你</h3><p class="small muted">每個偏好都有明確用途。先排除不想看的元素，再依照其他喜好排序作品。</p>' +
    '<div class="steps-list"><div class="step-row"><span class="step-number">01</span><span><strong>選擇偏好</strong><small>類型、片長、結局走向都可略過；每部推薦至少符合 3 項，偏好不足 3 項時須全部符合。</small></span></div>' +
    '<div class="step-row"><span class="step-number">02</span><span><strong>加入避雷</strong><small>明確不想看的元素會直接排除。</small></span></div>' +
    '<div class="step-row"><span class="step-number">03</span><span><strong>回饋結果</strong><small>看過或不合喜好會調整之後的推薦。</small></span></div></div></section>' +
    '<section class="alert-note"><strong>帳號資料獨立保存</strong>偏好與互動依 Google 帳號分開保存，使用同一帳號即可跨裝置繼續。</section></aside></div></main>';
}

function renderDetail(id) {
  const title = titleById(id);
  if (!title) return '<main class="page-content"><div class="empty-state"><h2>找不到這部作品</h2><a class="btn btn-primary" href="#/recommendations">返回推薦</a></div></main>';
  const providers = (title.availability || []).filter(item => item.status === "confirmed");
  const interaction = profile().interactions?.[title.id] || {};
  const sharedTags = catalog.listSharedTags();
  const titleTags = (title.sharedTagIds || []).map(tagId => sharedTags.find(tag => tag.id === tagId) || { id: tagId, name: tagId });
  const preferredTagIds = new Set(profile().preferences.genres || []);
  const matchingPreferenceTags = titleTags.filter(tag => preferredTagIds.has(tag.id));
  const personalTags = catalog.listTitlePersonalTags(identity(), title.id);
  const personalTagOptions = catalog.listTitlePersonalTagOptions(identity());
  const selectedTagKeys = new Set(personalTags.map(tag => tag.key || (tag.source && tag.tagId ? tag.source + ":" + tag.tagId : "")));
  const sharedTagOptions = personalTagOptions.filter(tag => tag.source === "shared");
  const privateTagOptions = personalTagOptions.filter(tag => tag.source === "private");
  const myTagRequests = getUser() ? catalog.listTitleTagRequests().filter(item => item.titleId === title.id && item.requester === getUser().email) : [];
  const titleReviewsMarkup = renderTitleReviews(title);
  const relatedTitles = title.seriesGroupId
    ? catalog.listTitles().filter(item => item.id !== title.id && item.status === "published" && item.seriesGroupId === title.seriesGroupId)
    : title.seriesGroupName
      ? catalog.listTitles().filter(item => item.id !== title.id && item.status === "published" && item.seriesGroupName === title.seriesGroupName)
      : [];
  return '<main class="page-content"><div class="detail-topline"><a class="text-link" href="#/recommendations">← 回到推薦結果</a><button class="btn btn-secondary btn-small" data-action="report-title" data-id="' + esc(title.id) + '">回報資料錯誤</button></div>' +
    '<div class="detail-layout"><div class="poster detail-poster ' + workMoodClass(title) + '"><div class="poster-art ' + esc(title.art || "tide") + '"></div><span class="poster-type">' + titleTypeName(title) + ' · ' + esc(title.releaseYear) + '</span><div class="poster-copy"><h3>' + esc(title.title) + '</h3><small>' + esc(title.originalTitle || "") + '</small></div></div>' +
    '<section class="detail-main"><div><p class="detail-meta">' + titleTypeName(title) + ' · ' + esc(title.releaseYear) + ' · ' + esc(formatLength(title)) + '</p><h1 class="detail-title">' + esc(title.title) + '</h1>' +
    '<div class="detail-community-rating"><span>使用者評分平均</span><div class="review-average">' + getTitleReviewAverage(title.id) + '</div></div>' +
    '</div><section class="title-tags-section"><div class="section-heading-row"><h2>此作品的所有標籤</h2>' +
    (isAdmin() ? '<button class="btn btn-secondary btn-small" data-action="edit-title" data-id="' + esc(title.id) + '">編輯作品標籤</button>' : '<a class="btn btn-secondary btn-small" href="#/title-tag-request/' + encodeURIComponent(title.id) + '">＋ 建議補充標籤</a>') + '</div>' +
    (titleTags.length ? '<div class="chip-list">' + titleTags.map(tag => '<span class="tag">' + esc(tag.name) + '</span>').join("") + '</div>' : '<p class="small muted">這部作品目前尚未設定共用標籤。</p>') +
    (myTagRequests.length ? '<div class="title-tag-request-status"><p class="small muted">我的標籤建議</p>' + myTagRequests.map(request => '<div class="manager-row"><span><strong>' + esc((request.tagIds || []).map(tagId => sharedTags.find(tag => tag.id === tagId)?.name || tagId).join("、")) + '</strong><small>' + esc(request.reviewNote || "送出日期：" + localDate(request.createdAt)) + '</small></span><span class="status-pill ' + esc(request.status) + '">' + esc(statusName(request.status)) + '</span></div>').join("") + '</div>' : '') + '</section>' +
    '<section class="title-personal-tags-section"><div class="section-heading-row"><h2>此作品的個人分類</h2><span class="small muted">只有你看得到</span></div>' +
    '<p class="small muted">勾選系統分類或你在偏好設定建立的個人標籤，整理這部作品的專屬分類。</p>' +
    (personalTags.length ? '<div class="title-personal-tag-preview"><small>目前已套用</small><div class="chip-list">' + personalTags.map(tag => renderTitlePersonalTag(tag)).join("") + '</div></div>' : '') +
    '<form id="title-personal-tag-form" class="title-personal-tag-form"><input type="hidden" name="titleId" value="' + esc(title.id) + '">' +
    '<div class="personal-tag-choice-group"><p>系統預設標籤</p><div class="chip-list">' + sharedTagOptions.map(tag => renderTitlePersonalTagChoice(tag, selectedTagKeys.has(tag.key))).join("") + '</div></div>' +
    '<div class="personal-tag-choice-group"><p>我的個人標籤</p>' +
    (privateTagOptions.length ? '<div class="chip-list">' + privateTagOptions.map(tag => renderTitlePersonalTagChoice(tag, selectedTagKeys.has(tag.key))).join("") + '</div>' : '<p class="small muted">尚未建立個人標籤；可先到<a class="text-link" href="#/preferences">偏好設定</a>新增。</p>') + '</div>' +
    '<button class="btn btn-secondary btn-small spacer-top" type="submit">儲存此作品分類</button></form>' +
    '<p class="field-hint">此處的選擇只會分類你帳號中的這部作品，不會更改共用作品標籤或送交審核。</p></section>' +
    '<section><h2>劇情簡介</h2><p>' + esc(title.synopsis) + '</p></section>' +
    '<section class="info-card"><h3>這部作品為什麼符合你</h3><p class="small muted">顯示此作品標籤與你偏好類型的交集。</p><div class="match-reasons">' + (matchingPreferenceTags.length ? matchingPreferenceTags.map(tag => '<span class="tag">' + esc(tag.name) + '</span>').join("") : '<span class="small muted">' + (preferredTagIds.size ? "此作品標籤與你目前選擇的偏好類型沒有交集。" : "你尚未設定偏好類型，暫無交集標籤。") + '</span>') + '</div><p class="small muted spacer-top">結局標籤僅描述整體感受，不透露具體情節。</p></section>' +
    '<section><h2>網路心得摘要</h2><p class="small muted">整理常見觀點，保留不同意見；可查看來源自行判斷。</p><div class="digest-grid">' +
    '<article class="digest-card positive"><small>常見好評</small><p>' + esc(title.positiveSummary || "資料待整理。") + '</p></article>' +
    '<article class="digest-card critical"><small>常見批評</small><p>' + esc(title.criticalSummary || "資料待整理。") + '</p></article></div>' +
    '<p class="source-line spacer-top">摘要來源：' + esc(title.digestSourceName || "資料待整理") + '　·　資料確認日：' + esc(title.digestCheckedAt || "尚未確認") + '　·　示意資料</p></section></section>' +
    '<aside class="panel detail-side"><h2>台灣合法觀看方式</h2><p class="small muted">實際供應情形可能變動，請以平台頁面為準。</p>' +
    (providers.length ? '<div class="provider-list">' + providers.map(item => '<div class="provider-item"><span><strong>' + esc(providerName(item.providerId)) + '</strong><small>台灣供應 · ' + esc(item.sourceName || "示意資料") + '</small></span><span class="provider-type ' + (item.accessType === "rent" ? "rent" : "") + '">' + esc(accessTypeLabels[item.accessType]) + '</span></div>').join("") + '</div>' :
      '<div class="empty-state small">目前沒有已確認的觀看管道。</div>') +
    '<p class="source-line">最後確認：' + esc(providers[0]?.checkedAt || "尚未確認") + '（示意）</p><div class="aside-section">' +
    '<button class="btn btn-primary btn-block" data-action="toggle-favorite" data-id="' + esc(title.id) + '">' + (interaction.favorite ? "✓ 已收藏稍後觀看" : "+ 收藏稍後觀看") + '</button>' +
    '<button class="btn btn-secondary btn-block spacer-top" data-action="toggle-watched" data-id="' + esc(title.id) + '">' + (interaction.watched ? "已看過 ✓" : "看過了") + '</button>' +
    '<button class="btn btn-quiet btn-block spacer-top" data-action="not-suitable" data-id="' + esc(title.id) + '">不合喜好</button></div></aside></div>' +
    titleReviewsMarkup +
    (relatedTitles.length ? '<section class="series-section"><div class="results-heading"><div><p class="eyebrow">MORE FROM THIS STORY WORLD</p><h2>同系列作品</h2><p>' + esc(title.seriesGroupName || "同一系列") + ' · ' + relatedTitles.length + ' 部其他作品</p></div></div><div class="series-grid">' +
      relatedTitles.map(item => '<a class="series-card" href="#/detail/' + encodeURIComponent(item.id) + '"><div class="poster-art ' + esc(item.art || "tide") + '"></div><span class="series-card-type">' + titleTypeName(item) + ' · ' + esc(item.releaseYear) + '</span><strong>' + esc(item.title) + '</strong><span class="series-card-meta">' + esc(formatLength(item)) + '</span></a>').join("") +
      '</div></section>' : "") + '</main>';
}

function renderTitleReviews(title) {
  const titleId = title.id;
  const user = getUser();
  if (!user) {
    return '<section class="community-reviews"><div class="review-section-heading"><div><p class="eyebrow">COMMUNITY REVIEWS</p><h2>使用者評分與心得</h2></div></div>' +
      '<div class="empty-state review-empty"><p>登入後可查看其他帳號的評分與心得。</p><button class="btn btn-primary btn-small" data-action="open-login">登入查看心得</button></div></section>';
  }
  ensureTitleReviewsLoaded([titleId]);

  const loaded = state.loadedTitleReviews.has(titleId);
  const reviews = loaded ? catalog.listTitleReviews(titleId) : [];
  const ownReview = user ? reviews.find(item => item.authorUid === user.uid) : null;
  const average = reviews.length
    ? (reviews.reduce((total, item) => total + Number(item.rating || 0), 0) / reviews.length).toFixed(1)
    : null;
  const form = isAdmin()
    ? '<p class="small muted review-role-note">管理者不能發表或按讚，但可刪除不適當的使用者心得。</p>'
    : !user
      ? '<div class="review-login-note"><p class="small muted">登入後可評分、發表心得及對其他使用者按讚。</p><button class="btn btn-primary btn-small" data-action="open-login">登入以發表心得</button></div>'
      : loaded
        ? '<form id="title-review-form" class="review-form"><input type="hidden" name="titleId" value="' + esc(titleId) + '">' +
          '<div class="field"><label for="review-rating">我的評分</label><select id="review-rating" name="rating" required><option value="" disabled ' + (ownReview ? "" : "selected") + '>選擇 1 至 10 分</option>' +
          Array.from({ length: 10 }, (_, index) => index + 1).map(score => '<option value="' + score + '" ' + (Number(ownReview?.rating) === score ? "selected" : "") + '>' + score + ' 分</option>').join("") + '</select></div>' +
          '<div class="field full"><label for="review-body">心得</label><textarea id="review-body" name="body" required minlength="5" maxlength="600" placeholder="分享你對這部作品的看法（5 至 600 字）">' + esc(ownReview?.body || "") + '</textarea></div>' +
          '<div class="review-form-actions"><button class="btn btn-primary btn-small" type="submit">' + (ownReview ? "更新我的心得" : "送出評分與心得") + '</button>' +
          (ownReview ? '<button class="btn btn-quiet btn-small" type="button" data-action="delete-title-review" data-id="' + esc(ownReview.id) + '" data-title-id="' + esc(titleId) + '">刪除我的心得</button>' : '') + '</div></form>'
        : '<p class="small muted">正在載入作品心得…</p>';
  const cards = reviews.map(review => {
    const likedBy = review.likedBy || [];
    const liked = Boolean(user && likedBy.includes(user.uid));
    const canLike = Boolean(user && !isAdmin() && review.authorUid !== user.uid);
    const canDelete = Boolean(user && (isAdmin() || review.authorUid === user.uid));
    const likeControl = canLike
      ? '<button class="btn btn-quiet btn-small" data-action="toggle-title-review-like" data-id="' + esc(review.id) + '" data-title-id="' + esc(titleId) + '" aria-pressed="' + liked + '">' + (liked ? "♥ 已按讚" : "♡ 按讚") + ' · ' + likedBy.length + '</button>'
      : !user
        ? '<button class="btn btn-quiet btn-small" data-action="open-login">♡ 登入後按讚 · ' + likedBy.length + '</button>'
        : '<span class="review-like-count">♡ ' + likedBy.length + '</span>';
    return '<article class="panel review-card"><div class="review-card-heading"><div><strong>' + (user?.uid === review.authorUid ? "我的心得" : "幕友") + '</strong><span class="review-date">' + esc(localDate(review.createdAt)) + (review.updatedAt !== review.createdAt ? " · 已編輯" : "") + '</span></div><span class="review-score">' + esc(review.rating) + ' / 10</span></div>' +
      '<p class="review-body">' + esc(review.body).replace(/\n/g, "<br>") + '</p><div class="review-card-actions">' + likeControl +
      (canDelete ? '<button class="btn btn-quiet btn-small" data-action="delete-title-review" data-id="' + esc(review.id) + '" data-title-id="' + esc(titleId) + '">' + (isAdmin() ? "管理者刪除" : "刪除") + '</button>' : '') + '</div></article>';
  }).join("");
  const loadError = state.titleReviewLoadErrors.get(titleId);
  const list = loaded
    ? (reviews.length ? '<div class="review-list">' + cards + '</div>' : '<div class="empty-state review-empty"><h3>還沒有人分享心得</h3><p>可以先留下第一則評分與心得。</p></div>')
    : loadError
      ? '<div class="empty-state review-empty"><p>心得暫時無法載入。</p><button class="btn btn-secondary btn-small" data-action="retry-title-reviews" data-id="' + esc(titleId) + '">重新載入</button></div>'
      : '<p class="small muted">正在載入作品心得…</p>';
  return '<section class="community-reviews"><div class="review-section-heading"><div><p class="eyebrow">COMMUNITY REVIEWS</p><h2>使用者評分與心得</h2></div><div class="review-average"><strong>' + (average || "—") + '</strong><span>' + (average ? "/ 10" : "尚未有使用者評分") + '</span><small>' + reviews.length + ' 則心得</small></div></div>' +
    '<div class="panel review-composer">' + form + '</div>' + list + '</section>';
}

function renderTitleTagRequest(id) {
  if (isAdmin()) return renderDetail(id);
  const title = titleById(id);
  if (!title || title.status !== "published") return '<main class="page-content"><div class="empty-state"><h1>找不到這部作品</h1><a class="btn btn-secondary" href="#/catalog">回到作品一覽</a></div></main>';
  if (!getUser()) return '<main class="page-content"><div class="panel admin-editor"><p class="eyebrow">SUGGEST A TITLE TAG</p><h1>建議作品標籤</h1><p class="lead">登入後可為「' + esc(title.title) + '」提出標籤建議，管理員審核通過後才會加入作品資料。</p><button class="btn btn-primary" data-action="open-login">使用 Google 登入</button> <a class="btn btn-secondary" href="#/detail/' + encodeURIComponent(title.id) + '">返回作品</a></div></main>';
  const assigned = new Set(title.sharedTagIds || []);
  const pending = new Set(catalog.listTitleTagRequests()
    .filter(item => item.titleId === title.id && item.requester === getUser().email && item.status === "pending")
    .flatMap(item => item.tagIds || []));
  const options = catalog.listSharedTags().filter(tag => tag.status !== "archived" && !assigned.has(tag.id) && !pending.has(tag.id));
  return '<main class="page-content"><div class="page-heading"><p class="eyebrow">SUGGEST A TITLE TAG</p><h1>建議作品標籤</h1><p class="lead">為「' + esc(title.title) + '」選擇合適的共用標籤。送出後由管理員審核，核准才會顯示在作品頁。</p></div>' +
    '<section class="panel admin-editor"><form id="title-tag-request-form" class="form-grid"><input type="hidden" name="titleId" value="' + esc(title.id) + '">' +
    '<div class="field full"><span class="field-label">可建議的標籤</span><div class="chip-list">' + (options.length ? options.map(tag => chip(tag.name, "tagIds", tag.id, false)).join("") : '<p class="small muted">目前沒有可建議的標籤；已套用或待審中的標籤不會重複列出。</p>') + '</div><small class="field-hint">可複選，一次提交後由管理員審核。</small></div>' +
    '<div class="form-footer field full"><a class="btn btn-secondary" href="#/detail/' + encodeURIComponent(title.id) + '">取消</a><button class="btn btn-primary" type="submit"' + (options.length ? "" : " disabled") + '>送交管理員審核</button></div></form></section></main>';
}

function renderSaved() {
  // Interactions are keyed by title id; use the key for deterministic lookup.
  const keyed = profile().interactions || {};
  const titles = Object.entries(keyed).filter(([, value]) => value.favorite).map(([id]) => titleById(id)).filter(Boolean);
  return '<main class="page-content"><div class="page-heading"><p class="eyebrow">YOUR WATCHLIST</p><h1>稍後想看</h1><p class="lead">把感興趣的作品先收在這裡；看過後可以更新狀態。</p></div>' +
    (titles.length ? '<div class="saved-list">' + titles.map(title => '<article class="panel saved-row ' + workMoodClass(title) + '"><div class="poster-art saved-art ' + esc(title.art || "tide") + '"></div>' +
      '<div><p class="movie-meta">' + titleTypeName(title) + ' · ' + esc(title.releaseYear) + ' · ' + esc(formatLength(title)) + '</p><h3>' + esc(title.title) + '</h3><p>' + esc(title.synopsis) + '</p></div>' +
      '<div class="saved-actions"><a class="btn btn-secondary btn-small" href="#/detail/' + encodeURIComponent(title.id) + '">查看作品</a>' +
      '<button class="btn btn-quiet btn-small" data-action="toggle-watched" data-id="' + esc(title.id) + '">看過了</button>' +
      '<button class="btn btn-quiet btn-small" data-action="toggle-favorite" data-id="' + esc(title.id) + '">移除</button></div></article>').join("") + '</div>' :
      '<div class="empty-state"><div class="icon" aria-hidden="true">♡</div><h2>這個登入帳號的清單是空的</h2><p>遇到有興趣的作品時，按「收藏」就會放在這裡；同一帳號可在其他裝置查看。</p><div class="button-row" style="justify-content:center"><a class="btn btn-primary" href="#/recommendations">探索推薦</a></div></div>') +
    '</main>';
}

function renderTagRequest() {
  if (isAdmin()) return renderPreferences();
  if (!getUser()) return '<main class="page-content"><div class="panel admin-editor"><p class="eyebrow">SHARED CATEGORIES</p><h1>申請共用分類</h1><p class="lead">請先使用 Google 帳號登入後再提出申請。</p><button class="btn btn-primary" data-action="google-sign-in">使用 Google 登入</button></div></main>';
  const requests = catalog.listTagRequests().filter(item => item.requester === getUser().email);
  return '<main class="page-content"><div class="page-heading"><p class="eyebrow">SHARED CATEGORIES</p><h1>申請共用分類</h1><p class="lead">提出你建立的個人標籤，讓管理者檢查後納入共用作品分類。</p></div>' +
    '<div class="prefs-layout"><section class="panel"><form id="tag-request-form" class="form-grid">' +
    '<div class="field"><label for="request-name">分類名稱</label><input id="request-name" name="name" maxlength="24" required></div>' +
    '<div class="field full"><label for="request-description">用途說明</label><textarea id="request-description" name="description" maxlength="240" placeholder="說明這個分類適合描述什麼作品"></textarea></div>' +
    '<div class="form-footer field full"><a class="btn btn-secondary" href="#/preferences">返回偏好</a><button class="btn btn-primary" type="submit">送出審核</button></div></form></section>' +
    '<section class="panel"><h2>我的申請</h2>' + (requests.length ? requests.map(item => '<div class="manager-row"><span><strong>' + esc(item.name) + '</strong><small>' + esc(item.reviewNote || "送出日期：" + localDate(item.createdAt)) + '</small></span><span class="status-pill ' + esc(item.status) + '">' + esc(statusName(item.status)) + '</span></div>').join("") : '<p class="muted small">目前沒有申請紀錄。</p>') + '</section></div></main>';
}

function renderTitleRequest() {
  if (isAdmin()) return renderCatalog();
  if (!getUser()) return '<main class="page-content"><div class="panel admin-editor"><p class="eyebrow">TITLE SUGGESTION</p><h1>申請新增作品</h1><p class="lead">登入後即可填寫作品資料並送交管理者審核。</p><button class="btn btn-primary" data-action="open-login">使用 Google 登入</button></div></main>';
  const requests = catalog.listTitleRequests().filter(item => item.requester === getUser().email);
  const tags = catalog.listSharedTags().filter(item => item.status !== "archived");
  return '<main class="page-content"><div class="page-heading"><p class="eyebrow">TITLE SUGGESTION</p><h1>申請新增作品</h1><p class="lead">輸入作品基本資料，管理者審核通過後會加入作品一覽。觀看平台與心得來源由管理者後續確認。</p></div>' +
    '<div class="prefs-layout"><section class="panel"><form id="title-request-form" class="form-grid">' +
    '<div class="field"><label for="request-title">作品名稱 *</label><input id="request-title" name="title" maxlength="100" required></div>' +
    '<div class="field"><label for="request-original-title">原文名稱</label><input id="request-original-title" name="originalTitle" maxlength="120"></div>' +
    '<div class="field"><label for="request-title-type">作品類型 *</label><select id="request-title-type" name="titleType" required><option value="movie">電影</option><option value="series">影集</option></select></div>' +
    '<div class="field"><label for="request-release-year">上映／首播年份 *</label><input id="request-release-year" name="releaseYear" type="number" min="1888" max="' + (new Date().getFullYear() + 5) + '" value="' + new Date().getFullYear() + '" required></div>' +
    '<div class="field"><label for="request-runtime">電影片長（分鐘）</label><input id="request-runtime" name="runtimeMinutes" type="number" min="1" placeholder="電影適用"></div>' +
    '<div class="field"><label for="request-episodes">影集集數</label><input id="request-episodes" name="episodeCount" type="number" min="1" placeholder="影集適用"></div>' +
    '<div class="field"><label for="request-episode-runtime">影集單集片長（分鐘）</label><input id="request-episode-runtime" name="episodeRuntimeMinutes" type="number" min="1"></div>' +
    '<div class="field"><label for="request-series-name">系列名稱</label><input id="request-series-name" name="seriesGroupName" maxlength="80" placeholder="若屬同一系列，請填系列名稱"></div>' +
    '<div class="field full"><span class="field-label">作品分類 *</span><div class="chip-list">' + tags.map(item => chip(item.name, "sharedTagIds", item.id, false)).join("") + '</div><small class="field-hint">至少選擇一個分類。</small></div>' +
    '<div class="field full"><label for="request-synopsis">劇情簡介 *</label><textarea id="request-synopsis" name="synopsis" minlength="10" maxlength="1200" required placeholder="請輸入至少 10 個字的作品簡介"></textarea></div>' +
    '<div class="form-footer field full"><a class="btn btn-secondary" href="#/catalog">返回作品一覽</a><button class="btn btn-primary" type="submit">送出作品申請</button></div></form></section>' +
    '<section class="panel"><h2>我的作品申請</h2>' + (requests.length ? requests.map(item => '<div class="manager-row"><span><strong>' + esc(item.title) + '</strong><small>' + titleTypeName(item) + ' · ' + esc(item.releaseYear) + ' · 送出日期：' + esc(localDate(item.createdAt)) + (item.reviewNote ? '<br>' + esc(item.reviewNote) : '') + '</small></span><span class="status-pill ' + esc(item.status) + '">' + esc(statusName(item.status)) + '</span></div>').join("") : '<p class="muted small">尚無作品申請紀錄。</p>') + '</section></div></main>';
}

function renderReport(id) {
  const title = titleById(id);
  return '<main class="page-content"><div class="page-heading"><p class="eyebrow">DATA REPORT</p><h1>回報資料</h1><p class="lead">協助我們更正作品、心得來源或觀看管道的資料。</p></div>' +
    '<section class="panel admin-editor"><form id="report-form" class="form-grid"><input type="hidden" name="targetId" value="' + esc(id || "") + '">' +
    '<div class="field full"><label>回報作品</label><input value="' + esc(title?.title || "一般資料回報") + '" readonly></div>' +
    '<div class="field"><label for="report-type">回報類型</label><select id="report-type" name="type" required><option value="title">作品資料</option><option value="digest">心得摘要或來源</option><option value="availability">觀看管道</option></select></div>' +
    '<div class="field full"><label for="report-description">錯誤說明</label><textarea id="report-description" name="description" minlength="5" maxlength="300" required placeholder="請描述需要核對的內容"></textarea></div>' +
    '<div class="form-footer field full"><a class="btn btn-secondary" href="#/detail/' + encodeURIComponent(id || "") + '">取消</a><button class="btn btn-primary" type="submit">送出回報</button></div></form></section></main>';
}

const adminSections = [
  ["admin", "總覽"], ["admin/titles", "作品資料"], ["admin/title-requests", "作品申請"], ["admin/title-tag-requests", "作品標籤申請"], ["admin/tags", "分類申請"],
  ["admin/reports", "錯誤回報"], ["admin/managers", "管理者名單"]
];

function renderAdminFrame(content) {
  const path = routePath();
  const selected = path === "admin" ? "admin" : path;
  return '<main class="page-content"><div class="page-heading"><p class="eyebrow">CONTENT MANAGEMENT</p><h1>管理後台</h1><p class="lead">維護作品資料、來源與使用者回報。此畫面使用模擬資料服務。</p></div>' +
    '<div class="admin-layout"><nav class="admin-nav" aria-label="管理功能">' + adminSections.map(([route, label]) => '<a href="#/' + route + '" ' + (selected === route ? 'aria-current="page"' : "") + '>' + esc(label) + '</a>').join("") + '</nav>' +
    '<section class="admin-content">' + content + '</section></div></main>';
}

function renderAdmin() {
  if (!isAdmin()) return '<main class="page-content"><div class="empty-state"><h1>此頁面僅供管理者使用</h1><p>請以已授權的 Google 帳號登入。</p><button class="btn btn-primary" data-action="open-login">登入</button></div></main>';
  const path = routePath();
  if (path === "admin") return renderAdminFrame(renderAdminHome());
  if (path === "admin/titles") return renderAdminFrame(renderAdminTitles());
  if (path === "admin/title-requests") return renderAdminFrame(renderAdminTitleRequests());
  if (path === "admin/title-tag-requests") return renderAdminFrame(renderAdminTitleTagRequests());
  if (path === "admin/editor") return renderAdminFrame(renderTitleEditor());
  if (path === "admin/tags") return renderAdminFrame(renderAdminTags());
  if (path === "admin/reports") return renderAdminFrame(renderAdminReports());
  if (path === "admin/managers") return renderAdminFrame(renderAdminManagers());
  return renderAdminFrame(renderAdminHome());
}

function renderAdminHome() {
  const titles = catalog.listTitles();
  const requests = catalog.listTagRequests().filter(item => item.status === "pending");
  const titleRequests = catalog.listTitleRequests().filter(item => item.status === "pending");
  const titleTagRequests = catalog.listTitleTagRequests().filter(item => item.status === "pending");
  const reports = catalog.listReports().filter(item => item.status === "pending");
  const recent = catalog.listAuditLog().slice(0, 5);
  return '<div class="admin-stat-grid"><div class="stat-card"><strong>' + titles.filter(item => item.status === "published").length + '</strong><span>已上架作品</span></div>' +
    '<div class="stat-card"><strong>' + catalog.listSharedTags().length + '</strong><span>共用分類</span></div>' +
    '<div class="stat-card"><strong>' + requests.length + '</strong><span>待審分類申請</span></div>' +
    '<div class="stat-card"><strong>' + titleRequests.length + '</strong><span>待審作品申請</span></div>' +
    '<div class="stat-card"><strong>' + titleTagRequests.length + '</strong><span>待審作品標籤</span></div>' +
    '<div class="stat-card"><strong>' + reports.length + '</strong><span>待處理回報</span></div></div>' +
    '<section class="panel"><h2>最近管理紀錄</h2>' + (recent.length ? '<div class="audit-list">' + recent.map(item => '<div class="audit-row"><span><strong>' + esc(item.action) + '</strong> · ' + esc(item.entityId) + '</span><span class="muted">' + esc(localDate(item.createdAt)) + '</span></div>').join("") + '</div>' : '<p class="muted">尚無管理紀錄。</p>') + '</section>';
}

function renderAdminTitles() {
  const titles = catalog.listTitles();
  return '<div class="admin-toolbar"><div><h2>作品資料</h2><p class="small muted">維護作品、摘要來源及合法觀看資訊。</p></div><a class="btn btn-primary btn-small" href="#/admin/editor" data-action="new-title">＋ 新增作品</a></div>' +
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>作品</th><th>類型／年份</th><th>狀態</th><th>觀看資料確認</th><th>操作</th></tr></thead><tbody>' +
    titles.map(title => '<tr><td><strong>' + esc(title.title) + '</strong><br><span class="muted">' + esc(title.originalTitle || "") + '</span></td><td>' + titleTypeName(title) + ' · ' + esc(title.releaseYear) + '</td>' +
      '<td><span class="status-pill ' + (title.status === "archived" ? "archived" : "confirmed") + '">' + (title.status === "archived" ? "已下架" : "已上架") + '</span></td><td>' + esc(title.availability?.[0]?.checkedAt || "尚未確認") + '</td>' +
      '<td><div class="button-row"><button class="btn btn-secondary btn-small" data-action="edit-title" data-id="' + esc(title.id) + '">編輯</button><button class="btn btn-quiet btn-small" data-action="archive-title" data-id="' + esc(title.id) + '">' + (title.status === "archived" ? "重新上架" : "下架") + '</button></div></td></tr>').join("") +
    '</tbody></table></div>';
}

function renderAdminTitleRequests() {
  const requests = catalog.listTitleRequests();
  return '<div class="admin-toolbar"><div><h2>使用者作品申請</h2><p class="small muted">檢視使用者提供的作品資訊，核准後會加入公開作品目錄。</p></div></div>' +
    (requests.length ? '<div class="title-request-list">' + requests.map(item => '<article class="panel title-request-card"><div class="title-request-heading"><div><h3>' + esc(item.title) + '</h3><p class="small muted">' + titleTypeName(item) + ' · ' + esc(item.releaseYear) + ' · 申請者：' + esc(item.requester) + '</p></div><span class="status-pill ' + esc(item.status) + '">' + esc(statusName(item.status)) + '</span></div>' +
      '<details><summary>查看完整資料</summary><dl class="request-details"><dt>原文名稱</dt><dd>' + esc(item.originalTitle || "—") + '</dd><dt>片長／集數</dt><dd>' + esc(formatLength(item)) + '</dd><dt>系列</dt><dd>' + esc(item.seriesGroupName || "—") + '</dd><dt>分類</dt><dd>' + esc((item.sharedTagIds || []).map(id => catalog.listSharedTags().find(tag => tag.id === id)?.name || id).join("、") || "—") + '</dd><dt>劇情簡介</dt><dd>' + esc(item.synopsis) + '</dd></dl></details>' +
      (item.status === "pending" ? '<div class="button-row spacer-top"><button class="btn btn-primary btn-small" data-action="approve-title-request" data-id="' + esc(item.id) + '">核准並上架</button><button class="btn btn-danger btn-small" data-action="reject-title-request" data-id="' + esc(item.id) + '">退回申請</button></div>' : '<p class="small muted spacer-top">審核者：' + esc(item.reviewer || "—") + ' · ' + esc(item.reviewNote || "無審核備註") + '</p>') + '</article>').join("") + '</div>' : '<div class="empty-state"><h3>目前沒有作品申請</h3><p>使用者送出新增作品申請後會列在這裡。</p></div>');
}

function renderAdminTitleTagRequests() {
  const requests = catalog.listTitleTagRequests();
  const sharedTags = catalog.listSharedTags();
  return '<div class="admin-toolbar"><div><h2>作品標籤申請</h2><p class="small muted">核准後會將選取的共用標籤加到指定作品；退回不會修改作品資料。</p></div></div>' +
    (requests.length ? '<div class="title-request-list">' + requests.map(item => {
      const title = titleById(item.titleId);
      const tagNames = (item.tagIds || []).map(tagId => sharedTags.find(tag => tag.id === tagId)?.name || tagId);
      return '<article class="panel title-request-card"><div class="title-request-heading"><div><h3>' + esc(title?.title || item.titleName || item.titleId) + '</h3><p class="small muted">建議標籤：' + esc(tagNames.join("、")) + ' · 申請者：' + esc(item.requester) + ' · ' + esc(localDate(item.createdAt)) + '</p></div><span class="status-pill ' + esc(item.status) + '">' + esc(statusName(item.status)) + '</span></div>' +
        (item.status === "pending" ? '<div class="button-row spacer-top"><button class="btn btn-primary btn-small" data-action="approve-title-tag" data-id="' + esc(item.id) + '">核准並套用</button><button class="btn btn-danger btn-small" data-action="reject-title-tag" data-id="' + esc(item.id) + '">退回</button></div>' : '<p class="small muted spacer-top">審核者：' + esc(item.reviewer || "—") + ' · ' + esc(item.reviewNote || "無審核備註") + '</p>') + '</article>';
    }).join("") + '</div>' : '<div class="empty-state"><h3>目前沒有作品標籤申請</h3><p>使用者從作品頁提出的標籤建議會列在這裡。</p></div>');
}

function renderAvailabilityRow(item = {}, index = 0) {
  return '<div class="provider-edit-row" data-provider-row><div class="field"><label for="provider-id-' + index + '">平台</label><select id="provider-id-' + index + '" name="providerId">' +
    catalog.listPlatforms().map(platform => '<option value="' + esc(platform.id) + '" ' + (item.providerId === platform.id ? "selected" : "") + '>' + esc(platform.name) + '</option>').join("") + '</select></div>' +
    '<div class="field"><label for="access-type-' + index + '">供應方式</label><select id="access-type-' + index + '" name="accessType">' +
    Object.entries(accessTypeLabels).map(([key, label]) => '<option value="' + key + '" ' + ((item.accessType || "subscription") === key ? "selected" : "") + '>' + label + '</option>').join("") + '</select></div>' +
    '<div class="field"><label for="provider-url-' + index + '">平台連結</label><input id="provider-url-' + index + '" name="providerUrl" type="url" value="' + esc(item.url || "") + '"></div>' +
    '<div class="field"><label for="provider-source-' + index + '">供應資料來源</label><input id="provider-source-' + index + '" name="providerSource" value="' + esc(item.sourceName || "管理者人工確認") + '"></div>' +
    '<div class="field"><label for="provider-date-' + index + '">最後確認日期</label><input id="provider-date-' + index + '" name="providerCheckedAt" type="date" value="' + esc(item.checkedAt || "") + '"></div>' +
    '<div class="provider-remove"><button class="btn btn-quiet btn-small" type="button" data-action="remove-provider-row" aria-label="移除平台資料">移除這個平台</button></div></div>';
}

function renderTitleEditor() {
  const title = state.editingTitleId ? titleById(state.editingTitleId) : null;
  const selectedTags = title?.sharedTagIds || [];
  const availabilityRows = title?.availability?.length ? title.availability : [{}];
  return '<div class="panel admin-editor"><div class="admin-toolbar"><div><h2>' + (title ? "編輯作品" : "新增作品") + '</h2><p class="small muted">公開資料須有來源與最後確認日期。</p></div><a class="btn btn-quiet btn-small" href="#/admin/titles">返回</a></div>' +
    '<form id="title-form" class="form-grid"><input type="hidden" name="id" value="' + esc(title?.id || "") + '">' +
    '<h3 class="form-section-title">作品基本資料</h3>' +
    '<div class="field"><label for="title-name">作品名稱 *</label><input id="title-name" name="title" required value="' + esc(title?.title || "") + '"></div>' +
    '<div class="field"><label for="title-original">原文名稱</label><input id="title-original" name="originalTitle" value="' + esc(title?.originalTitle || "") + '"></div>' +
    '<div class="field"><label for="title-type">作品類型 *</label><select id="title-type" name="titleType"><option value="movie" ' + (!title || title.titleType === "movie" ? "selected" : "") + '>電影</option><option value="series" ' + (title?.titleType === "series" ? "selected" : "") + '>影集</option></select></div>' +
    '<div class="field"><label for="title-year">年份</label><input id="title-year" name="releaseYear" type="number" min="1900" max="2100" value="' + esc(title?.releaseYear || new Date().getFullYear()) + '"></div>' +
    '<div class="field"><label for="title-runtime">電影片長（分鐘）</label><input id="title-runtime" name="runtimeMinutes" type="number" min="1" value="' + esc(title?.runtimeMinutes || "") + '"></div>' +
    '<div class="field"><label for="title-episodes">影集集數</label><input id="title-episodes" name="episodeCount" type="number" min="1" value="' + esc(title?.episodeCount || "") + '"></div>' +
    '<div class="field"><label for="title-episode-runtime">影集單集片長（分鐘）</label><input id="title-episode-runtime" name="episodeRuntimeMinutes" type="number" min="1" value="' + esc(title?.episodeRuntimeMinutes || "") + '"></div>' +
    '<div class="field full"><label>共用分類</label><div class="chip-list">' + catalog.listSharedTags().filter(item => item.status !== "archived").map(item => chip(item.name, "sharedTagIds", item.id, selectedTags.includes(item.id))).join("") + '</div></div>' +
    '<div class="field full"><label for="title-synopsis">劇情簡介 *</label><textarea id="title-synopsis" name="synopsis" required>' + esc(title?.synopsis || "") + '</textarea></div>' +
    '<div class="field"><label for="title-endings">無劇透結局標籤（逗號分隔）</label><input id="title-endings" name="endingTags" value="' + esc((title?.endingTags || []).join(", ")) + '"></div>' +
    '<div class="field"><label for="title-hard-tags">避雷元素 ID（逗號分隔）</label><input id="title-hard-tags" name="hardTags" value="' + esc((title?.hardTags || []).join(", ")) + '"></div>' +
    '<h3 class="form-section-title">心得摘要與來源</h3>' +
    '<div class="field full"><label for="title-positive">常見好評摘要</label><textarea id="title-positive" name="positiveSummary">' + esc(title?.positiveSummary || "") + '</textarea></div>' +
    '<div class="field full"><label for="title-critical">常見批評摘要</label><textarea id="title-critical" name="criticalSummary">' + esc(title?.criticalSummary || "") + '</textarea></div>' +
    '<div class="field"><label for="digest-source">心得來源名稱</label><input id="digest-source" name="digestSourceName" value="' + esc(title?.digestSourceName || "") + '"></div>' +
    '<div class="field"><label for="digest-url">心得來源網址</label><input id="digest-url" name="digestSourceUrl" type="url" value="' + esc(title?.digestSourceUrl || "") + '"></div>' +
    '<div class="field"><label for="digest-date">心得確認日期</label><input id="digest-date" name="digestCheckedAt" type="date" value="' + esc(title?.digestCheckedAt || "") + '"></div>' +
    '<h3 class="form-section-title">台灣觀看管道</h3>' +
    '<div class="field full"><div id="provider-rows">' + availabilityRows.map((item, index) => renderAvailabilityRow(item, index)).join("") + '</div>' +
    '<button class="btn btn-secondary btn-small spacer-top" type="button" data-action="add-provider-row">＋ 新增觀看平台</button></div>' +
    '<div class="field"><label for="title-status">作品狀態</label><select id="title-status" name="status"><option value="published" ' + (!title || title.status === "published" ? "selected" : "") + '>上架</option><option value="archived" ' + (title?.status === "archived" ? "selected" : "") + '>下架</option></select></div>' +
    '<div class="form-footer field full"><a class="btn btn-secondary" href="#/admin/titles">取消</a><button class="btn btn-primary" type="submit">儲存作品</button></div></form></div>';
}

function renderAdminTags() {
  const requests = catalog.listTagRequests();
  const tags = catalog.listSharedTags();
  const editing = state.editingTagId ? tags.find(item => item.id === state.editingTagId) : null;
  const editor = '<section class="panel spacer-top"><div class="admin-toolbar"><div><h2>' + (editing ? "編輯共用分類" : "新增共用分類") + '</h2><p class="small muted">共用分類可指派至作品，使用者可將個人標籤申請為共用分類。</p></div></div>' +
    '<form id="shared-tag-form" class="form-grid"><input type="hidden" name="id" value="' + esc(editing?.id || "") + '">' +
    '<div class="field"><label for="shared-tag-name">分類名稱</label><input id="shared-tag-name" name="name" required maxlength="24" value="' + esc(editing?.name || "") + '"></div>' +
    '<div class="field"><label for="shared-tag-synonyms">同義詞（逗號分隔）</label><input id="shared-tag-synonyms" name="synonyms" value="' + esc((editing?.synonyms || []).join(", ")) + '"></div>' +
    '<div class="field full"><label for="shared-tag-description">分類說明</label><textarea id="shared-tag-description" name="description">' + esc(editing?.description || "") + '</textarea></div>' +
    '<div class="form-footer field full"><button class="btn btn-primary" type="submit">' + (editing ? "儲存分類" : "新增分類") + '</button>' +
    (editing ? '<button class="btn btn-secondary" type="button" data-action="cancel-tag-edit">取消編輯</button>' : "") + '</div></form></section>';
  const sharedList = '<section class="panel"><h2>共用作品分類</h2><div class="table-wrap"><table class="data-table"><thead><tr><th>分類</th><th>同義詞</th><th>狀態</th><th>操作</th></tr></thead><tbody>' +
    tags.map(item => '<tr><td><strong>' + esc(item.name) + '</strong><br><span class="muted">' + esc(item.description || "") + '</span></td><td>' + esc((item.synonyms || []).join("、") || "—") + '</td>' +
      '<td><span class="status-pill ' + (item.status === "archived" ? "archived" : "confirmed") + '">' + (item.status === "archived" ? "已停用" : "使用中") + '</span></td><td><div class="button-row">' +
      '<button class="btn btn-secondary btn-small" data-action="edit-shared-tag" data-id="' + esc(item.id) + '">編輯</button>' +
      '<button class="btn btn-quiet btn-small" data-action="toggle-shared-tag" data-id="' + esc(item.id) + '">' + (item.status === "archived" ? "啟用" : "停用") + '</button></div></td></tr>').join("") +
    '</tbody></table></div></section>';
  const requestList = '<section class="panel spacer-top"><h2>使用者分類申請</h2>' +
    (requests.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>分類</th><th>申請者</th><th>說明</th><th>狀態</th><th>操作</th></tr></thead><tbody>' +
      requests.map(item => '<tr><td><strong>' + esc(item.name) + '</strong></td><td>' + esc(item.requester) + '</td><td>' + esc(item.description || "—") + '</td><td><span class="status-pill ' + esc(item.status) + '">' + esc(statusName(item.status)) + '</span></td><td>' +
        (item.status === "pending" ? '<div class="button-row"><button class="btn btn-primary btn-small" data-action="approve-tag" data-id="' + esc(item.id) + '">核准</button><button class="btn btn-danger btn-small" data-action="reject-tag" data-id="' + esc(item.id) + '">退回</button></div>' : "—") + '</td></tr>').join("") +
      '</tbody></table></div>' : '<div class="empty-state"><h3>目前沒有分類申請</h3><p>使用者送出申請後會列在這裡。</p></div>') + '</section>';
  return '<div class="admin-toolbar"><div><h2>分類管理</h2><p class="small muted">管理共用詞彙、同義詞與使用者申請。</p></div></div>' + editor + sharedList + requestList;
}

function renderAdminReports() {
  const reports = catalog.listReports();
  return '<div class="admin-toolbar"><div><h2>資料錯誤回報</h2><p class="small muted">核對來源後更新資料並結案。</p></div></div>' +
    (reports.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>目標</th><th>類型／描述</th><th>回報者</th><th>狀態</th><th>操作</th></tr></thead><tbody>' +
      reports.map(item => '<tr><td>' + esc(titleById(item.targetId)?.title || item.targetId || "一般回報") + '</td><td>' + esc(item.type) + '<br>' + esc(item.description) + '</td><td>' + esc(item.reporter) + '</td><td><span class="status-pill ' + esc(item.status) + '">' + esc(statusName(item.status)) + '</span></td><td>' +
        (item.status !== "resolved" ? '<button class="btn btn-secondary btn-small" data-action="resolve-report" data-id="' + esc(item.id) + '">標記已處理</button>' : "—") + '</td></tr>').join("") +
      '</tbody></table></div>' : '<div class="empty-state"><h3>目前沒有資料回報</h3><p>使用者提交的回報會出現在這裡。</p></div>');
}

function renderAdminManagers() {
  if (!isOwner()) return '<div class="panel"><h2>管理者名單</h2><p class="muted">只有系統擁有者可以新增或移除管理者。</p></div>';
  const admins = catalog.listAdmins();
  return '<section class="panel"><h2>管理者名單</h2><p class="small muted">新增的 Google 帳號登入後即可看到管理介面；其他管理者不能變更這份名單。</p>' +
    '<form id="manager-form" class="inline-form"><label class="sr-only" for="manager-email">管理者 Google 電子郵件</label><input id="manager-email" name="email" type="email" required placeholder="name@example.com"><button class="btn btn-primary btn-small" type="submit">新增管理者</button></form>' +
    '<div class="spacer-top">' + admins.map(email => '<div class="manager-row"><span><strong>' + esc(email) + '</strong><small>' + (auth.isOwner(email) ? "系統擁有者" : "管理者") + '</small></span>' +
      (auth.isOwner(email) ? '<span class="status-pill approved">不可移除</span>' : '<button class="btn btn-danger btn-small" data-action="remove-admin" data-email="' + esc(email) + '">移除</button>') + '</div>').join("") + '</div></section>';
}

function renderRoute() {
  const path = routePath();
  if (path === "welcome") return renderWelcome();
  if (path === "catalog") return renderCatalog();
  if (path === "title-request") return renderTitleRequest();
  if (path === "preferences") return renderPreferences();
  if (path === "recommendations") return renderRecommendations();
  if (path === "saved") return renderSaved();
  if (path.startsWith("detail/")) return renderDetail(path.slice(7));
  if (path.startsWith("title-tag-request/")) return renderTitleTagRequest(path.slice("title-tag-request/".length));
  if (path === "category-request") return renderTagRequest();
  if (path.startsWith("report/")) return renderReport(path.slice(7));
  if (path === "report") return renderReport("");
  if (path === "admin" || path.startsWith("admin/")) return renderAdmin();
  return renderWelcome();
}

function renderLoginModal() {
  if (state.modal !== "login") return "";
  return '<div class="modal-backdrop" data-action="backdrop-close"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="login-title">' +
    '<div class="modal-head"><div><p class="eyebrow">ACCOUNT REQUIRED</p><h2 id="login-title">登入以繼續使用</h2><p class="small muted">此網站需使用 Google 帳號登入。登入後只會載入這個帳號的資料。</p></div><button class="icon-button" data-action="close-modal" aria-label="關閉">×</button></div>' +
    '<div class="modal-actions"><button class="btn btn-secondary" type="button" data-action="close-modal">取消</button><button class="btn btn-primary" type="button" data-action="google-sign-in">使用 Google 登入</button></div></section></div>';
}

function renderLoginRequired() {
  return '<main class="page-content login-required"><section class="panel login-required-card"><span class="brand-mark">幕</span><p class="eyebrow">ACCOUNT REQUIRED</p><h1>登入後開始探索</h1>' +
    '<p class="lead">幕選需使用 Google 帳號登入。登入後即可瀏覽作品、設定偏好並保存你的收藏與回饋。</p>' +
    '<button class="btn btn-primary" data-action="google-sign-in">使用 Google 登入</button>' +
    '<p class="small muted spacer-top">每次登入都可選擇 Google 帳號；不同帳號的資料彼此獨立。</p></section></main>';
}

function render() {
  try {
    app.innerHTML = getUser()
      ? '<div class="app-shell">' + renderHeader() + renderDemoBanner() + renderRoute() + renderFooter() + '</div>' + renderLoginModal()
      : renderLoginRequired();
    ensureTitleReviewsLoaded([...app.querySelectorAll(".movie-card[data-title-id]")].map(card => card.dataset.titleId));
  } catch (error) {
    console.error("幕選頁面渲染失敗", error);
    app.innerHTML = '<main class="page-content"><section class="panel"><h1>頁面載入遇到問題</h1><p class="small muted">請重新整理頁面再試一次；如果問題持續，請回報給管理者。</p><a class="btn btn-secondary" href="#/welcome">回到首頁</a></section></main>';
  }
}

async function toggleInteraction(titleId, key) {
  const p = profile();
  p.interactions ||= {};
  const item = p.interactions[titleId] || {};
  item[key] = !item[key];
  item.titleId = titleId;
  if (!item.favorite && !item.watched && !item.notSuitable && !item.suitabilityRating) delete p.interactions[titleId];
  else p.interactions[titleId] = item;
  await saveProfile(p);
}

function readFormData(form) {
  return new FormData(form);
}

function showLogin() {
  state.modal = "login";
  render();
}

function applyHashRouting() {
  if (routePath() === "admin/managers" && !isOwner()) {
    // Firestore Rules enforce the owner-only control even if this route is entered manually.
  }
  render();
}

app.addEventListener("click", async event => {
  try {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const action = target.dataset.action;
  const id = target.dataset.id;
  if (action === "start-exploring") return go("preferences");
  if (action === "open-login") return showLogin();
  if (action === "google-sign-in") {
    try {
      await auth.signIn();
      state.modal = null;
      notify("Google 登入成功。已載入此帳號的資料。");
      render();
    } catch (error) { notify(error.message || "Google 登入失敗，請再試一次。", true); }
    return;
  }
  if (action === "close-modal") { state.modal = null; return render(); }
  if (action === "backdrop-close" && event.target === target) { state.modal = null; return render(); }
  if (action === "sign-out") {
    await auth.signOut();
    notify("已登出。再次使用幕選前請先登入 Google 帳號。");
    return render();
  }
  if (action === "toggle-catalog-rating-sort") {
    if (!getUser()) return showLogin();
    const params = routeQuery();
    const currentSort = params.get("ratingSort") || "";
    const nextSort = currentSort === "desc" ? "asc" : currentSort === "asc" ? "" : "desc";
    const category = params.get("category") || "all";
    const query = params.get("q") || "";
    location.hash = catalogUrl(category, query, nextSort);
    return;
  }
  if (action === "toggle-favorite" || action === "toggle-watched") {
    await toggleInteraction(id, action === "toggle-favorite" ? "favorite" : "watched");
    notify(action === "toggle-favorite" ? "已更新收藏清單。" : "已更新看過狀態。");
    return render();
  }
  if (action === "retry-title-reviews") {
    state.titleReviewLoadErrors.delete(id);
    state.loadedTitleReviews.delete(id);
    state.featuredTitleReviewCache.delete(id);
    return render();
  }
  if (action === "toggle-title-review-like") {
    try {
      await catalog.toggleTitleReviewLike(target.dataset.titleId, id);
      render();
    } catch (error) { notify(error.message || "按讚失敗，請稍後再試。", true); }
    return;
  }
  if (action === "delete-title-review") {
    if (!window.confirm("確定刪除此心得？此操作無法復原。")) return;
    try {
      await catalog.deleteTitleReview(target.dataset.titleId, id);
      notify("心得已刪除。");
      render();
    } catch (error) { notify(error.message || "刪除心得失敗，請稍後再試。", true); }
    return;
  }
  if (action === "not-suitable") {
    await toggleInteraction(id, "notSuitable");
    notify("已更新不合喜好回饋，推薦會避開這部作品。");
    return render();
  }
  if (action === "remove-private-tag") {
    await catalog.removePrivateTag(identity(), id);
    notify("已移除個人標籤。");
    return render();
  }
  if (action === "add-private-tag") {
    try {
      await catalog.addPrivateTag(identity(), document.querySelector("#new-private-tag")?.value);
      notify("已新增個人標籤。");
      render();
    } catch (error) { notify(error.message, true); }
    return;
  }
  if (action === "report-title") return go("report/" + encodeURIComponent(id));
  if (action === "new-title") { state.editingTitleId = null; return go("admin/editor"); }
  if (action === "edit-title") { state.editingTitleId = id; return go("admin/editor"); }
  if (action === "edit-shared-tag") { state.editingTagId = id; return render(); }
  if (action === "cancel-tag-edit") { state.editingTagId = null; return render(); }
  if (action === "add-provider-row") {
    const container = document.querySelector("#provider-rows");
    if (!container) return;
    container.insertAdjacentHTML("beforeend", renderAvailabilityRow({}, Date.now()));
    return;
  }
  if (action === "remove-provider-row") {
    const container = document.querySelector("#provider-rows");
    const rows = container?.querySelectorAll("[data-provider-row]") || [];
    if (rows.length <= 1) return notify("作品至少保留一列觀看管道。", true);
    target.closest("[data-provider-row]")?.remove();
    return;
  }
  if (action === "toggle-shared-tag") {
    try { await catalog.archiveSharedTag(id); notify("共用分類狀態已更新。"); render(); }
    catch (error) { notify(error.message, true); }
    return;
  }
  if (action === "archive-title") {
    try { await catalog.archiveTitle(id); notify("作品狀態已更新。"); render(); } catch (error) { notify(error.message, true); }
    return;
  }
  if (action === "approve-tag" || action === "reject-tag") {
    try {
      await catalog.reviewTagRequest(id, action === "approve-tag" ? "approved" : "rejected");
      notify(action === "approve-tag" ? "分類已核准並加入共用分類。" : "申請已退回。");
      render();
    } catch (error) { notify(error.message, true); }
    return;
  }
  if (action === "approve-title-tag" || action === "reject-title-tag") {
    const decision = action === "approve-title-tag" ? "approved" : "rejected";
    try {
      await catalog.reviewTitleTagRequest(id, decision);
      notify(decision === "approved" ? "作品標籤已核准並套用。" : "作品標籤申請已退回。");
      render();
    } catch (error) { notify(error.message, true); }
    return;
  }
  if (action === "approve-title-request" || action === "reject-title-request") {
    const decision = action === "approve-title-request" ? "approved" : "rejected";
    try {
      await catalog.reviewTitleRequest(id, decision);
      notify(decision === "approved" ? "作品申請已核准並加入作品一覽。" : "作品申請已退回。");
      render();
    } catch (error) { notify(error.message, true); }
    return;
  }
  if (action === "resolve-report") {
    try { await catalog.updateReport(id, "resolved"); notify("回報已標記為處理完成。"); render(); }
    catch (error) { notify(error.message, true); }
    return;
  }
  if (action === "remove-admin") {
    if (!window.confirm("確定移除 " + target.dataset.email + " 的管理者權限？")) return;
    try { await catalog.removeAdmin(target.dataset.email); notify("管理者已移除。"); render(); }
    catch (error) { notify(error.message, true); }
    return;
  }
  } catch (error) {
    notify(error.message || "Firebase 操作失敗，請檢查連線與安全規則後重試。", true);
  }
});

app.addEventListener("change", async event => {
  try {
  const target = event.target;
  if (target.dataset.action === "include-watched") {
    const p = profile(); p.preferences.includeWatched = target.checked; await saveProfile(p); render();
  }
  if (target.dataset.action === "only-platforms") {
    const p = profile(); p.preferences.onlySelectedPlatforms = target.checked; await saveProfile(p); render();
  }
  if (target.name === "result-platform") {
    const p = profile();
    const selected = new Set(p.preferences.selectedPlatforms || []);
    if (target.checked) selected.add(target.value); else selected.delete(target.value);
    p.preferences.selectedPlatforms = [...selected];
    await saveProfile(p); render();
  }
  } catch (error) {
    notify(error.message || "Firebase 儲存失敗，請檢查連線後重試。", true);
  }
});

app.addEventListener("submit", async event => {
  const form = event.target;
  event.preventDefault();
  const formId = form.getAttribute("id");
  const data = readFormData(form);
  try {
    if (formId === "catalog-search-form") {
      const category = routePath() === "catalog" ? (routeQuery().get("category") || "all") : "all";
      const ratingSort = routePath() === "catalog" ? (routeQuery().get("ratingSort") || "") : "";
      location.hash = catalogUrl(category, String(data.get("query") || ""), ratingSort);
      return;
    }
    if (formId === "prefs-form") {
      const p = profile();
      p.preferences = {
        ...p.preferences,
        genres: data.getAll("genres"),
        filmRuntime: data.get("filmRuntime") || "any",
        seriesRuntime: data.get("seriesRuntime") || "any",
        endings: data.getAll("endings"),
        actorAppeal: data.get("actorAppeal") === "on",
        hardExclusions: data.getAll("hardExclusions"),
        selectedPlatforms: data.getAll("selectedPlatforms"),
        onlySelectedPlatforms: data.get("onlySelectedPlatforms") === "on"
      };
      await saveProfile(p);
      notify("偏好已儲存，推薦已更新。");
      return go("recommendations");
    }
    if (formId === "tag-request-form") {
      await catalog.submitTagRequest(getUser()?.email, data.get("name"), data.get("description"));
      notify("分類申請已送出。");
      return render();
    }
    if (formId === "title-tag-request-form") {
      const titleId = String(data.get("titleId") || "");
      await catalog.submitTitleTagRequest(titleId, data.getAll("tagIds"));
      notify("作品標籤建議已送出，管理員審核後會更新作品頁。");
      return go("detail/" + encodeURIComponent(titleId));
    }
    if (formId === "title-personal-tag-form") {
      const titleId = String(data.get("titleId") || "");
      await catalog.saveTitlePersonalTags(identity(), titleId, data.getAll("tagKeys"));
      notify("此作品的個人分類已儲存。");
      return render();
    }
    if (formId === "title-review-form") {
      const titleId = String(data.get("titleId") || "");
      await catalog.submitTitleReview(titleId, data.get("rating"), data.get("body"));
      notify("評分與心得已儲存。");
      return render();
    }
    if (formId === "title-request-form") {
      await catalog.submitTitleRequest({
        title: data.get("title"),
        originalTitle: data.get("originalTitle"),
        titleType: data.get("titleType"),
        releaseYear: data.get("releaseYear"),
        runtimeMinutes: data.get("runtimeMinutes"),
        episodeCount: data.get("episodeCount"),
        episodeRuntimeMinutes: data.get("episodeRuntimeMinutes"),
        seriesGroupName: data.get("seriesGroupName"),
        sharedTagIds: data.getAll("sharedTagIds"),
        synopsis: data.get("synopsis")
      });
      notify("作品申請已送出，管理者審核後會更新狀態。");
      return render();
    }
    if (formId === "report-form") {
      const description = String(data.get("description") || "").trim();
      if (description.length < 5) throw new Error("請至少輸入 5 個字說明問題。");
      await catalog.submitReport({ targetId: data.get("targetId"), type: data.get("type"), description });
      notify("感謝回報，資料管理者會核對內容。");
      return go("recommendations");
    }
    if (formId === "manager-form") {
      await catalog.addAdmin(data.get("email"));
      notify("管理者已加入名單。");
      return render();
    }
    if (formId === "shared-tag-form") {
      await catalog.saveSharedTag({
        id: data.get("id") || undefined,
        name: data.get("name"),
        synonyms: String(data.get("synonyms") || "").split(",").map(value => value.trim()).filter(Boolean),
        description: data.get("description"),
        status: "active"
      });
      state.editingTagId = null;
      notify("共用分類已儲存。");
      return render();
    }
    if (formId === "title-form") {
      const current = data.get("id") ? titleById(data.get("id")) : null;
      const providerIds = data.getAll("providerId");
      const accessTypes = data.getAll("accessType");
      const providerUrls = data.getAll("providerUrl");
      const providerSources = data.getAll("providerSource");
      const providerDates = data.getAll("providerCheckedAt");
      const availability = providerIds.map((providerId, index) => ({
        providerId,
        accessType: accessTypes[index] || "subscription",
        url: providerUrls[index] || "",
        sourceName: providerSources[index] || "管理者人工確認",
        sourceUrl: providerUrls[index] || "",
        checkedAt: providerDates[index] || "",
        status: providerDates[index] ? "confirmed" : "pending",
        region: "TW"
      })).filter(item => item.providerId || item.url);
      await catalog.saveTitle({
        ...(current || {}),
        id: data.get("id") || undefined,
        title: data.get("title"),
        originalTitle: data.get("originalTitle"),
        titleType: data.get("titleType"),
        releaseYear: Number(data.get("releaseYear")) || null,
        runtimeMinutes: Number(data.get("runtimeMinutes")) || null,
        episodeCount: Number(data.get("episodeCount")) || null,
        episodeRuntimeMinutes: Number(data.get("episodeRuntimeMinutes")) || null,
        sharedTagIds: data.getAll("sharedTagIds"),
        synopsis: data.get("synopsis"),
        endingTags: String(data.get("endingTags") || "").split(",").map(value => value.trim()).filter(Boolean),
        hardTags: String(data.get("hardTags") || "").split(",").map(value => value.trim()).filter(Boolean),
        positiveSummary: data.get("positiveSummary"),
        criticalSummary: data.get("criticalSummary"),
        digestSourceName: data.get("digestSourceName"),
        digestSourceUrl: data.get("digestSourceUrl"),
        digestCheckedAt: data.get("digestCheckedAt"),
        availability,
        status: data.get("status"),
        art: current?.art || "tide"
      });
      state.editingTitleId = null;
      notify("作品資料已儲存。");
      return go("admin/titles");
    }
  } catch (error) {
    notify(error.message || "操作失敗，請再試一次。", true);
  }
});

window.addEventListener("hashchange", applyHashRouting);
window.addEventListener("auth-state-updated", () => {
  render();
  migrateLegacyTitleTags();
});
window.addEventListener("repository-state-updated", render);
window.addEventListener("keydown", event => {
  if (event.key === "Escape" && state.modal) { state.modal = null; render(); }
});
function migrateLegacyTitleTags() {
  const user = getUser();
  if (!user || state.migratingLegacyTitleTagsFor === user.uid) return;
  state.migratingLegacyTitleTagsFor = user.uid;
  void catalog.migrateLegacyTitlePersonalTags(identity())
    .then(changed => { if (changed) render(); })
    .catch(error => {
      state.migratingLegacyTitleTagsFor = null;
      console.warn("舊版作品個人標籤轉換失敗", error);
    });
}
migrateLegacyTitleTags();
render();
