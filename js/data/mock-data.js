export const ownerEmail = "owner@demo.local";

export const sharedTags = [
  { id: "drama", name: "劇情", synonyms: ["人生", "家庭"] },
  { id: "romance", name: "愛情", synonyms: ["戀愛"] },
  { id: "mystery", name: "懸疑", synonyms: ["推理"] },
  { id: "scifi", name: "科幻", synonyms: ["未來"] },
  { id: "comedy", name: "喜劇", synonyms: ["幽默"] },
  { id: "documentary", name: "紀錄片", synonyms: [] },
  { id: "family", name: "家庭", synonyms: ["親情"] },
  { id: "fantasy", name: "奇幻", synonyms: ["魔法"] },
  { id: "lgbtq", name: "LGBTQ+", synonyms: ["多元性別戀愛", "同志愛情"] }
];

export const platforms = [
  { id: "netflix", name: "Netflix", accessType: "subscription" },
  { id: "disney", name: "Disney+", accessType: "subscription" },
  { id: "public-tv", name: "公視+", accessType: "free" },
  { id: "apple-tv", name: "Apple TV", accessType: "rent" },
  { id: "catchplay", name: "Catchplay+", accessType: "rent" }
];

const demoAvailability = (providerId, accessType, status = "confirmed") => ({
  providerId,
  accessType,
  url: "",
  sourceName: "示意資料",
  sourceUrl: "",
  checkedAt: "2026-11-20",
  status,
  region: "TW"
});

const originalSeedTitles = [
  {
    id: "south-of-echo",
    titleType: "movie",
    title: "回聲以南",
    originalTitle: "Where the Tide Returns",
    releaseYear: 2025,
    runtimeMinutes: 112,
    episodeCount: null,
    episodeRuntimeMinutes: null,
    synopsis: "港灣小鎮裡，一段關於聲音、家人與重新開始的故事。沿海錄音師收到一卷沒有寄件人的舊錄音帶，在潮聲裡重新認識家人與故鄉，也慢慢找到願意留下來的理由。",
    sharedTagIds: ["drama", "romance"],
    endingTags: ["warm"],
    castPreferenceTags: ["appealing"],
    hardTags: [],
    positiveSummary: "常見好評提到海風與聲音細節，人物關係自然，情緒收束令人回味。",
    criticalSummary: "部分觀眾覺得前段節奏較慢，偏好快節奏敘事的人可能需要耐心。",
    digestSourceName: "模擬觀眾心得摘要",
    digestSourceUrl: "",
    digestCheckedAt: "2026-11-20",
    availability: [demoAvailability("disney", "subscription"), demoAvailability("apple-tv", "rent")],
    status: "published",
    art: "tide"
  },
  {
    id: "slow-summer-train",
    titleType: "series",
    title: "夏日慢車",
    originalTitle: "The Orchard Days",
    releaseYear: 2025,
    runtimeMinutes: null,
    episodeCount: 8,
    episodeRuntimeMinutes: 42,
    synopsis: "一個家庭在小鎮車站重逢，幾段看似平凡的旅程，讓每個人重新理解彼此的選擇。",
    sharedTagIds: ["drama", "family"],
    endingTags: ["warm", "bittersweet"],
    castPreferenceTags: ["appealing"],
    hardTags: [],
    positiveSummary: "觀眾常提到群像細膩，對話自然，適合分集慢慢觀看。",
    criticalSummary: "故事前半鋪陳較多，喜歡快速推進情節的觀眾可能覺得步調偏慢。",
    digestSourceName: "模擬觀眾心得摘要",
    digestSourceUrl: "",
    digestCheckedAt: "2026-11-20",
    availability: [demoAvailability("public-tv", "free")],
    status: "published",
    art: "orchard"
  },
  {
    id: "four-am-lights",
    titleType: "movie",
    title: "凌晨四點的燈火",
    originalTitle: "Before the City Wakes",
    releaseYear: 2024,
    runtimeMinutes: 98,
    episodeCount: null,
    episodeRuntimeMinutes: null,
    synopsis: "城市還沒醒來時，夜班公車司機與一位剛搬回家的音樂人，在幾個清晨裡分享各自的近況。",
    sharedTagIds: ["drama"],
    endingTags: ["open"],
    castPreferenceTags: [],
    hardTags: [],
    positiveSummary: "觀眾喜歡城市夜色與克制的表演，故事留有安靜的想像空間。",
    criticalSummary: "結尾採開放式處理，期待明確交代的觀眾可能覺得收束不足。",
    digestSourceName: "模擬觀眾心得摘要",
    digestSourceUrl: "",
    digestCheckedAt: "2026-11-20",
    availability: [demoAvailability("apple-tv", "rent")],
    status: "published",
    art: "city"
  },
  {
    id: "paper-islands",
    titleType: "movie",
    title: "紙上群島",
    originalTitle: "Archipelago of Paper",
    releaseYear: 2023,
    runtimeMinutes: 124,
    episodeCount: null,
    episodeRuntimeMinutes: null,
    synopsis: "一位地圖繪師收到一座不存在島嶼的舊地圖，循著線索找回失聯多年的朋友。",
    sharedTagIds: ["mystery", "scifi"],
    endingTags: ["open", "twist"],
    castPreferenceTags: ["appealing"],
    hardTags: ["violence"],
    positiveSummary: "觀眾稱讚謎題設計與美術細節，結尾留下值得討論的線索。",
    criticalSummary: "設定較多，部分觀眾認為中段需要集中注意力。",
    digestSourceName: "模擬觀眾心得摘要",
    digestSourceUrl: "",
    digestCheckedAt: "2026-11-20",
    availability: [demoAvailability("netflix", "subscription")],
    status: "published",
    art: "islands"
  },
  {
    id: "moon-under-sea",
    titleType: "series",
    title: "月亮睡在海底",
    originalTitle: "The Moon Below",
    releaseYear: 2024,
    runtimeMinutes: null,
    episodeCount: 10,
    episodeRuntimeMinutes: 38,
    synopsis: "在一座潮汐會改變街道的島上，兩位新鄰居合作尋找一間每晚都會消失的書店。",
    sharedTagIds: ["fantasy", "romance"],
    endingTags: ["warm", "open"],
    castPreferenceTags: [],
    hardTags: [],
    positiveSummary: "常見好評提到溫柔的奇幻設定與輕巧的人物互動。",
    criticalSummary: "部分觀眾希望奇幻世界觀能有更完整的說明。",
    digestSourceName: "模擬觀眾心得摘要",
    digestSourceUrl: "",
    digestCheckedAt: "2026-11-20",
    availability: [demoAvailability("disney", "subscription")],
    status: "published",
    art: "moon"
  },
  {
    id: "ninth-viewer",
    titleType: "movie",
    title: "第九號觀眾",
    originalTitle: "The Ninth Viewer",
    releaseYear: 2022,
    runtimeMinutes: 105,
    episodeCount: null,
    episodeRuntimeMinutes: null,
    synopsis: "老戲院修復師發現每一場午夜放映都有第九位觀眾，卻沒有人記得看過他。",
    sharedTagIds: ["mystery", "drama"],
    endingTags: ["twist", "dark"],
    castPreferenceTags: [],
    hardTags: ["violence", "scary"],
    positiveSummary: "喜歡推理的觀眾常提到線索回收與影廳氛圍。",
    criticalSummary: "部分場景氣氛偏暗，對驚悚題材敏感的觀眾可先查看內容標籤。",
    digestSourceName: "模擬觀眾心得摘要",
    digestSourceUrl: "",
    digestCheckedAt: "2026-11-20",
    availability: [demoAvailability("catchplay", "rent")],
    status: "published",
    art: "theater"
  }
];

const simulatedTitleWorlds = [
  { name: "霧城", english: "Mist City" },
  { name: "白鯨書店", english: "The Whale Bookshop" },
  { name: "南方車站", english: "Southern Station" },
  { name: "群島氣象台", english: "Island Observatory" },
  { name: "銀河修理所", english: "Starlight Workshop" },
  { name: "冬日旅館", english: "Winter Inn" },
  { name: "雲端市場", english: "Cloud Market" },
  { name: "深夜電台", english: "Night Radio" },
  { name: "玻璃森林", english: "Glasswood" },
  { name: "無人戲院", english: "The Empty Cinema" },
  { name: "潮汐公寓", english: "Tidewater Apartments" },
  { name: "山海郵局", english: "Mountain Sea Post" }
];

const simulatedTitleEndings = [
  { name: "的來信", english: "Letters" },
  { name: "最後一班車", english: "The Last Train" },
  { name: "失物招領", english: "Lost and Found" },
  { name: "另一個夏天", english: "Another Summer" },
  { name: "倒數第二個夢", english: "The Penultimate Dream" },
  { name: "未完成的地圖", english: "The Unfinished Map" }
];

const genreStorySeeds = {
  drama: {
    plot: "一封遲來的信讓多年未見的家人重新坐在同一張餐桌前，慢慢談起彼此錯過的日子",
    praise: "人物關係細膩，情緒收得溫柔",
    caveat: "故事以人物對話與日常細節推進，節奏較為舒緩"
  },
  romance: {
    plot: "兩位生活步調截然不同的人因一項臨時任務相遇，在一次次合作中開始理解對方",
    praise: "主角互動自然，感情發展清楚",
    caveat: "情感鋪陳需要時間，喜歡快速進展的觀眾可能覺得慢熱"
  },
  mystery: {
    plot: "主角在舊物中找到一張沒有署名的照片，循著細節追查一段被小鎮遺忘的往事",
    praise: "線索安排有層次，留有推理與討論空間",
    caveat: "部分線索需要留意對白與場景細節"
  },
  scifi: {
    plot: "一項改變日常生活的新發明突然故障，幾名陌生人必須在期限前找出系統背後的原因",
    praise: "科幻點子容易理解，也提出值得思考的問題",
    caveat: "故事包含較多科技設定，前段會先交代世界觀"
  },
  comedy: {
    plot: "一場小小的誤會讓原本平靜的社區忙成一團，鄰居們只好一起想辦法收拾局面",
    praise: "笑點來自人物性格，氣氛輕鬆明快",
    caveat: "幽默偏向生活觀察與群像互動"
  },
  documentary: {
    plot: "攝影團隊拜訪不同世代的居民，記錄一項逐漸消失的地方技藝如何在新生活中延續",
    praise: "訪談真誠，地方文化與生活細節充足",
    caveat: "以訪談和觀察為主，戲劇化情節較少"
  },
  family: {
    plot: "一群親友在假期裡共同照顧一座即將改建的老屋，從物件與回憶重新認識彼此",
    praise: "家庭互動溫暖，適合不同年齡層一起觀看",
    caveat: "群像人物較多，需要一點時間熟悉各自的故事"
  },
  fantasy: {
    plot: "主角意外收到一件只有夜晚才會發光的物品，並發現它連結著一個藏在日常之中的奇幻世界",
    praise: "奇幻設定溫柔有想像力，視覺氣氛鮮明",
    caveat: "部分世界規則會透過故事逐步揭露"
  }
};

const simulatedGenreIds = Object.keys(genreStorySeeds);
const lgbtqRomanceStorySeeds = [
  "兩位女性在整理一間即將歇業的唱片行時相識，從分享喜歡的歌曲開始，逐漸建立起一段新的關係",
  "一名非二元性別的舞台設計師與多年好友重新合作，在準備小劇場演出的過程中重新理解彼此的感情",
  "兩位男性在照顧共同好友留下的咖啡館時成為夥伴，也開始思考如何一起規劃未來"
];
const lgbtqRomancePraises = [
  "角色的親密關係自然真誠，日常互動令人投入",
  "多元性別角色有完整的生活與個性，感情描寫細膩",
  "主角之間的溝通與支持令人印象深刻"
];
const simulatedEndings = ["warm", "bittersweet", "open", "twist", "dark"];
const simulatedHardTags = ["violence", "scary", "gore", "animal-harm"];
const simulatedArtStyles = ["tide", "orchard", "city", "islands", "moon", "theater"];

function stableHash(value) {
  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function stablePicks(values, count, seed) {
  return values
    .map(value => ({ value, rank: stableHash(seed + ":" + value) }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, count)
    .map(item => item.value);
}

const simulatedTitles = simulatedTitleWorlds.flatMap((world, worldIndex) =>
  simulatedTitleEndings.map((ending, endingIndex) => {
    const id = "sim-" + String(worldIndex + 1).padStart(2, "0") + "-" + String(endingIndex + 1).padStart(2, "0");
    const seed = stableHash(id);
    const sharedTagIds = stablePicks(simulatedGenreIds, 1 + (seed % 3), id + "-genres");
    const primaryGenre = genreStorySeeds[sharedTagIds[0]];
    const isLgbtqRomance = sharedTagIds.includes("romance") && seed % 2 === 0;
    if (isLgbtqRomance) sharedTagIds.push("lgbtq");
    const lgbtqStoryIndex = seed % lgbtqRomanceStorySeeds.length;
    const isSeries = seed % 2 === 0;
    const providerIds = stablePicks(platforms.map(platform => platform.id), 1 + (seed % 2), id + "-platforms");
    const endingTags = stablePicks(simulatedEndings, 1 + ((seed >>> 3) % 2), id + "-ending");
    const hardTags = seed % 9 === 0
      ? [simulatedHardTags[(seed >>> 5) % simulatedHardTags.length]]
      : [];

    return {
      id,
      seriesGroupId: "series-" + world.name.toLocaleLowerCase().replace(/\s+/g, "-"),
      seriesGroupName: world.name,
      titleType: isSeries ? "series" : "movie",
      title: world.name + ending.name,
      originalTitle: world.english + " " + ending.english,
      releaseYear: 2018 + (seed % 9),
      runtimeMinutes: isSeries ? null : 82 + (seed % 69),
      episodeCount: isSeries ? 6 + (seed % 19) : null,
      episodeRuntimeMinutes: isSeries ? 22 + (seed % 35) : null,
      synopsis: "在" + world.name + "，" + (isLgbtqRomance ? lgbtqRomanceStorySeeds[lgbtqStoryIndex] : primaryGenre.plot) + "。一段意外發現的線索，讓這場相遇有了新的方向。",
      sharedTagIds,
      endingTags,
      castPreferenceTags: seed % 3 === 0 ? ["appealing"] : [],
      hardTags,
      positiveSummary: "模擬觀眾心得：" + (isLgbtqRomance ? lgbtqRomancePraises[lgbtqStoryIndex] : primaryGenre.praise) + "。",
      criticalSummary: "模擬觀眾心得：" + primaryGenre.caveat + "。",
      digestSourceName: "模擬觀眾心得摘要",
      digestSourceUrl: "",
      digestCheckedAt: "2026-11-20",
      availability: providerIds.map(providerId => {
        const platform = platforms.find(item => item.id === providerId);
        return demoAvailability(providerId, platform.accessType);
      }),
      status: "published",
      art: simulatedArtStyles[seed % simulatedArtStyles.length]
    };
  })
);

export const simulatedTitleCount = simulatedTitles.length;
export const seedTitles = [...originalSeedTitles, ...simulatedTitles];

export function mergeSeedCatalog(catalog) {
  const source = catalog || {};
  const mergeById = (existing, seeds) => {
    const rows = Array.isArray(existing) ? existing : [];
    const ids = new Set(rows.map(item => item.id));
    return [...rows, ...seeds.filter(item => !ids.has(item.id))];
  };
  const titles = mergeById(source.titles, seedTitles);
  const seedById = new Map(seedTitles.map(item => [item.id, item]));
  return {
    ...source,
    titles: titles.map(title => {
      const seeded = seedById.get(title.id);
      if (!seeded?.seriesGroupId || title.seriesGroupId) return title;
      return {
        ...title,
        seriesGroupId: title.seriesGroupName
          ? "series-" + title.seriesGroupName.toLocaleLowerCase().replace(/\s+/g, "-")
          : seeded.seriesGroupId,
        seriesGroupName: title.seriesGroupName || seeded.seriesGroupName
      };
    }),
    sharedTags: mergeById(source.sharedTags, sharedTags),
    platforms: mergeById(source.platforms, platforms)
  };
}

export const defaultPreferences = {
  genres: ["drama", "romance"],
  filmRuntime: "120",
  seriesRuntime: "45",
  endings: [],
  actorAppeal: false,
  hardExclusions: [],
  selectedPlatforms: [],
  onlySelectedPlatforms: false,
  includeWatched: false
};

export const hardExclusionOptions = [
  { id: "violence", label: "強烈暴力" },
  { id: "scary", label: "驚悚畫面" },
  { id: "gore", label: "血腥內容" },
  { id: "animal-harm", label: "動物受傷" },
  { id: "sad-ending", label: "悲傷結局" }
];

export const endingOptions = [
  { id: "warm", label: "溫暖收束" },
  { id: "bittersweet", label: "苦樂參半" },
  { id: "dark", label: "沉重" },
  { id: "open", label: "開放式" },
  { id: "twist", label: "反轉" }
];

export const accessTypeLabels = {
  subscription: "訂閱內可看",
  rent: "租借／購買",
  free: "免費合法"
};
