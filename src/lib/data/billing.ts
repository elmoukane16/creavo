export interface Plan {
  id: string;
  name: string;
  price: number;
  credits: number;
  features: string[];
  current?: boolean;
  highlight?: boolean;
}

export const plans: Plan[] = [
  { id: "starter", name: "Starter", price: 29, credits: 500, features: ["1 store", "500 credits / month", "Standard video quality", "Email support"] },
  { id: "growth", name: "Growth", price: 79, credits: 2000, features: ["3 stores", "2,000 credits / month", "HD video & UGC", "Landing page builder", "Priority support"], current: true, highlight: true },
  { id: "scale", name: "Scale", price: 199, credits: 6000, features: ["Unlimited stores", "6,000 credits / month", "4K video exports", "Team seats (5)", "Dedicated manager"] },
];

export const creditPacks = [
  { id: "pk1", credits: 500, price: 25 },
  { id: "pk2", credits: 1500, price: 65, tag: "Best value" },
  { id: "pk3", credits: 5000, price: 189 },
];

export const usageByTool = [
  { tool: "AI UGC Studio", credits: 310, share: 41 },
  { tool: "AI Video Studio", credits: 228, share: 30 },
  { tool: "AI Image Studio", credits: 142, share: 19 },
  { tool: "AI Copywriter", credits: 54, share: 7 },
  { tool: "Landing Page Builder", credits: 26, share: 3 },
];

export const invoices = [
  { id: "INV-2026-012", date: "2026-12-01", amount: 79, status: "Paid", description: "Growth plan — monthly" },
  { id: "INV-2026-011", date: "2026-11-14", amount: 65, status: "Paid", description: "Credit pack — 1,500" },
  { id: "INV-2026-010", date: "2026-11-01", amount: 79, status: "Paid", description: "Growth plan — monthly" },
  { id: "INV-2026-009", date: "2026-10-01", amount: 79, status: "Paid", description: "Growth plan — monthly" },
];