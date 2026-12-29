export const revenueSeries = [
  { label: "Dec 6", value: 1180 }, { label: "Dec 7", value: 1460 }, { label: "Dec 8", value: 1320 },
  { label: "Dec 9", value: 1710 }, { label: "Dec 10", value: 1590 }, { label: "Dec 11", value: 2040 },
  { label: "Dec 12", value: 2210 }, { label: "Dec 13", value: 1880 }, { label: "Dec 14", value: 1740 },
  { label: "Dec 15", value: 2320 }, { label: "Dec 16", value: 2090 }, { label: "Dec 17", value: 2560 },
  { label: "Dec 18", value: 2430 }, { label: "Dec 19", value: 2780 },
];

export const topProducts = [
  { name: "Soy Wax Candle — Cedar", revenue: 9728, units: 304 },
  { name: "Ceramic Pour-Over Set", revenue: 13568, units: 212 },
  { name: "Walnut Desk Organizer", revenue: 7729, units: 131 },
  { name: "Brass Wall Hooks (3)", revenue: 3572, units: 94 },
];

export const recentGenerations = [
  { id: "g1", title: "Pour-Over Set — UGC unboxing", tool: "UGC Studio", when: "12 min ago", credits: 40 },
  { id: "g2", title: "Cedar Candle — lifestyle shots (6)", tool: "Image Studio", when: "1 h ago", credits: 18 },
  { id: "g3", title: "Duvet Cover — 15s product film", tool: "Video Studio", when: "3 h ago", credits: 35 },
  { id: "g4", title: "Holiday offer — ad copy set", tool: "Copywriter", when: "Yesterday", credits: 4 },
];
export const overviewStats = {
  totalProducts: 52,
  generatedVideos: 148,
  generatedImages: 612,
  totalOrders: 815,
};

export type ProjectKind = "UGC video" | "Product video" | "Images" | "Copy" | "Landing page";

export const recentProjects: { id: string; name: string; kind: ProjectKind; product: string; status: "Completed" | "Draft"; updated: string }[] = [
  { id: "r1", name: "Pour-Over unboxing", kind: "UGC video", product: "Ceramic Pour-Over Set", status: "Completed", updated: "12 min ago" },
  { id: "r2", name: "Holiday lifestyle set", kind: "Images", product: "Soy Wax Candle — Cedar", status: "Completed", updated: "1 h ago" },
  { id: "r3", name: "Duvet hero film", kind: "Product video", product: "Linen Duvet Cover — Sand", status: "Completed", updated: "3 h ago" },
  { id: "r4", name: "Cedar Candle — Holiday page", kind: "Landing page", product: "Soy Wax Candle — Cedar", status: "Draft", updated: "Yesterday" },
  { id: "r5", name: "Holiday offer ad copy", kind: "Copy", product: "Stoneware Dinner Plates (4)", status: "Completed", updated: "Yesterday" },
];

/** Generations per day over the last 14 days. */
export const activitySeries = [
  { label: "Dec 6", video: 6, image: 22, copy: 9 }, { label: "Dec 7", video: 8, image: 30, copy: 7 },
  { label: "Dec 8", video: 5, image: 18, copy: 11 }, { label: "Dec 9", video: 11, image: 41, copy: 8 },
  { label: "Dec 10", video: 9, image: 35, copy: 12 }, { label: "Dec 11", video: 14, image: 48, copy: 10 },
  { label: "Dec 12", video: 12, image: 44, copy: 14 }, { label: "Dec 13", video: 7, image: 29, copy: 6 },
  { label: "Dec 14", video: 6, image: 25, copy: 5 }, { label: "Dec 15", video: 13, image: 46, copy: 13 },
  { label: "Dec 16", video: 10, image: 39, copy: 9 }, { label: "Dec 17", video: 15, image: 52, copy: 12 },
  { label: "Dec 18", video: 12, image: 47, copy: 15 }, { label: "Dec 19", video: 16, image: 58, copy: 11 },
];
