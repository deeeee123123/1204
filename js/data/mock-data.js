export const ownerEmail = "owner@demo.local";

export const sharedTags = [
  { id: "drama", name: "劇情", synonyms: ["人生", "家庭"] },
  { id: "romance", name: "愛情", synonyms: ["戀愛"] },
  { id: "mystery", name: "懸疑", synonyms: ["推理"] },
  { id: "scifi", name: "科幻", synonyms: ["未來"] },
  { id: "comedy", name: "喜劇", synonyms: ["幽默"] },
  { id: "documentary", name: "紀錄片", synonyms: [] },
  { id: "family", name: "家庭", synonyms: ["親情"] },
  { id: "fantasy", name: "奇幻", synonyms: ["魔法"] }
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

export const seedTitles = [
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
