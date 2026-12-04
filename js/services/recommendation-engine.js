const DEFAULT_WEIGHTS = { genres: 40, runtime: 25, ending: 20, actor: 15 };

const hasAny = (values, target) => values.some(value => target.includes(value));

function hasRuntimePreference(title, preferences) {
  const selected = title.titleType === "movie" ? preferences.filmRuntime : preferences.seriesRuntime;
  return Boolean(selected && selected !== "any");
}

function runtimeMatches(title, preferences) {
  if (title.titleType === "movie") {
    if (preferences.filmRuntime === "120") return (title.runtimeMinutes || 999) <= 120;
    if (preferences.filmRuntime === "90") return (title.runtimeMinutes || 999) <= 90;
    return true;
  }
  if (preferences.seriesRuntime === "45") return (title.episodeRuntimeMinutes || 999) <= 45;
  if (preferences.seriesRuntime === "30") return (title.episodeRuntimeMinutes || 999) <= 30;
  return true;
}

function preferenceCriteria(title, preferences) {
  const criteria = [];
  const genres = preferences.genres || [];
  if (genres.length) criteria.push({ key: "genres", reason: "類型符合", matched: hasAny(title.sharedTagIds || [], genres) });

  if (hasRuntimePreference(title, preferences)) {
    criteria.push({ key: "runtime", reason: "片長符合", matched: runtimeMatches(title, preferences) });
  }

  const endings = preferences.endings || [];
  if (endings.length) criteria.push({ key: "ending", reason: "結局走向符合", matched: hasAny(title.endingTags || [], endings) });

  if (preferences.actorAppeal) {
    criteria.push({ key: "actor", reason: "演員偏好符合", matched: (title.castPreferenceTags || []).includes("appealing") });
  }

  const platforms = preferences.selectedPlatforms || [];
  if (platforms.length) {
    criteria.push({
      key: "platform",
      reason: "可用平台符合",
      matched: hasAny((title.availability || []).map(item => item.providerId), platforms)
    });
  }

  return criteria;
}

function requiredMatchCount(criteria) {
  return Math.min(3, criteria.length);
}

export function explainMatch(title, preferences) {
  return preferenceCriteria(title, preferences).filter(item => item.matched).map(item => item.reason);
}

export function getRecommendations(titles, preferences, interactions = {}, limit = 5) {
  const exclusions = preferences.hardExclusions || [];
  const screened = titles.filter(title => {
    if (title.status !== "published") return false;
    const validAvailability = (title.availability || []).some(item => item.region === "TW" && item.status === "confirmed");
    if (!validAvailability) return false;
    if (hasAny(title.hardTags || [], exclusions)) return false;
    const activity = interactions[title.id] || {};
    if (activity.notSuitable) return false;
    if (activity.watched && !preferences.includeWatched) return false;
    if (preferences.onlySelectedPlatforms && preferences.selectedPlatforms?.length) {
      if (!hasAny((title.availability || []).map(item => item.providerId), preferences.selectedPlatforms)) return false;
    }

    const criteria = preferenceCriteria(title, preferences);
    const matchedCount = criteria.filter(item => item.matched).length;
    return matchedCount >= requiredMatchCount(criteria);
  }).map(title => {
    const criteria = preferenceCriteria(title, preferences);
    const weightedCriteria = criteria.filter(item => DEFAULT_WEIGHTS[item.key]);
    const weightTotal = weightedCriteria.reduce((sum, item) => sum + DEFAULT_WEIGHTS[item.key], 0);
    const score = weightTotal
      ? Math.round(weightedCriteria.reduce((sum, item) => sum + (item.matched ? DEFAULT_WEIGHTS[item.key] : 0), 0) / weightTotal * 100)
      : 0;
    return {
      ...title,
      score,
      reasons: criteria.filter(item => item.matched).map(item => item.reason),
      platformBoost: preferences.selectedPlatforms?.length && hasAny((title.availability || []).map(item => item.providerId), preferences.selectedPlatforms) ? 1 : 0
    };
  }).sort((a, b) => b.score - a.score ||
    b.platformBoost - a.platformBoost ||
    a.title.localeCompare(b.title, "zh-Hant"));

  const picked = [];
  const genreCounts = new Map();
  for (const title of screened) {
    const primaryGenre = title.sharedTagIds?.[0] || "other";
    const duplicateCount = genreCounts.get(primaryGenre) || 0;
    if (duplicateCount >= 2 && screened.length > 3 && picked.length < 5) continue;
    picked.push(title);
    genreCounts.set(primaryGenre, duplicateCount + 1);
    if (picked.length >= limit) break;
  }
  // If diversity rules leave too few items, fill with the best remaining eligible candidates.
  if (picked.length < Math.min(3, screened.length)) {
    for (const title of screened) {
      if (!picked.some(item => item.id === title.id)) picked.push(title);
      if (picked.length >= Math.min(3, screened.length)) break;
    }
  }
  return { items: picked, eligibleCount: screened.length, needsBroaderPreferences: screened.length < 3 };
}
