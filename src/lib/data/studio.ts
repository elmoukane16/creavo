export interface HistoryItem { id: string; title: string; meta: string; when: string }

export const ugcHistory: HistoryItem[] = [
  { id: "u1", title: "Pour-Over unboxing", meta: "Maya · 24s", when: "Today" },
  { id: "u2", title: "Candle review", meta: "Jordan · 31s", when: "Yesterday" },
  { id: "u3", title: "Desk setup reveal", meta: "Ines · 18s", when: "Dec 16" },
  { id: "u4", title: "Duvet before/after", meta: "Sam · 27s", when: "Dec 14" },
];

export const videoHistory: HistoryItem[] = [
  { id: "v1", title: "Duvet cover — hero film", meta: "15s · 9:16", when: "Today" },
  { id: "v2", title: "Carafe set — pour shot", meta: "10s · 1:1", when: "Dec 18" },
  { id: "v3", title: "Wall hooks — how it works", meta: "20s · 16:9", when: "Dec 15" },
  { id: "v4", title: "Candle — cozy ambience", meta: "12s · 9:16", when: "Dec 12" },
];

export const imageHistory: HistoryItem[] = [
  { id: "i1", title: "Candle lifestyle (6)", meta: "1:1 · 6 images", when: "Today" },
  { id: "i2", title: "Holiday banner set", meta: "16:9 · 3 images", when: "Dec 18" },
  { id: "i3", title: "Plates on marble", meta: "4:5 · 4 images", when: "Dec 16" },
  { id: "i4", title: "Organizer white bg", meta: "1:1 · 8 images", when: "Dec 13" },
];

export const creators = [
  { value: "maya", label: "Maya — warm, 25–34" },
  { value: "jordan", label: "Jordan — energetic, 25–34" },
  { value: "ines", label: "Ines — calm, 35–44" },
  { value: "sam", label: "Sam — casual, 18–24" },
];

export const copyTemplates = [
  { title: "Facebook ad — 3 hooks", uses: 128 },
  { title: "Product description (SEO)", uses: 96 },
  { title: "Abandoned cart email", uses: 54 },
  { title: "TikTok script — 20s", uses: 41 },
];

export const landingPages = [
  { id: "l1", name: "Pour-Over Set — Offer", url: "atlashome.co/pour-over", status: "Published", visits: 8420, conversion: 4.8 },
  { id: "l2", name: "Cedar Candle — Holiday", url: "atlashome.co/cedar-candle", status: "Published", visits: 12610, conversion: 6.2 },
  { id: "l3", name: "Linen Duvet — Story page", url: "atlashome.co/linen-duvet", status: "Draft", visits: 0, conversion: 0 },
];

export const pageSections = [
  { id: "hero", label: "Hero", on: true },
  { id: "benefits", label: "Benefits", on: true },
  { id: "gallery", label: "Gallery", on: true },
  { id: "reviews", label: "Reviews", on: true },
  { id: "faq", label: "FAQ", on: false },
  { id: "guarantee", label: "Guarantee", on: true },
  { id: "cta", label: "Order form", on: true },
];