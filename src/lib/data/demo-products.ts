import type { ProductInput } from "@/lib/products/types";

/**
 * SAMPLE DATA ONLY. Loaded on demand from the empty state ("Load sample products") and always
 * flagged isDemo so it is labelled in the UI. Never used as a fallback for real user data.
 */
const base = { images: [], status: "active" as const, currency: "USD", marketingTone: "Friendly" };

export const demoProducts: ProductInput[] = [
  { ...base, name: "Ceramic Pour-Over Set", category: "Home & Kitchen", price: 64, compareAtPrice: 89, description: "Hand-glazed ceramic dripper, carafe and two cups for a slow morning ritual.", features: ["Hand-glazed stoneware", "Fits standard #2 filters", "Dishwasher safe"], benefits: ["Better-tasting coffee at home", "A countertop piece you want to show off"], targetCountry: "USA", targetLanguage: "English", targetAudience: "Coffee lovers aged 25–44 who value design" },
  { ...base, name: "Soy Wax Candle — Cedar", category: "Home & Kitchen", price: 32, compareAtPrice: null, description: "A slow-burning cedar and amber candle poured by hand in small batches.", features: ["50-hour burn time", "100% natural soy wax", "Reusable glass vessel"], benefits: ["Instantly makes a room feel calm", "Clean burn with no soot"], targetCountry: "France", targetLanguage: "French", targetAudience: "Women 25–45 who like cozy home decor", marketingTone: "Premium" },
  { ...base, name: "Argan Hair Oil", category: "Beauty & Personal Care", price: 180, compareAtPrice: 240, currency: "MAD", description: "Cold-pressed Moroccan argan oil for shine and frizz control.", features: ["100% pure argan", "Lightweight, non-greasy", "50 ml pump bottle"], benefits: ["Smoother, shinier hair in minutes", "No residue or heavy feeling"], targetCountry: "Morocco", targetLanguage: "Arabic (Darija)", targetAudience: "Women 20–40 with dry or frizzy hair" },
  { ...base, name: "Posture Corrector Pro", category: "Health & Wellness", price: 12500, compareAtPrice: 18000, currency: "XOF", status: "draft", description: "Adjustable, breathable back support for desk workers.", features: ["Adjustable straps", "Breathable mesh", "One size fits most"], benefits: ["Reduces back and shoulder tension", "Wear discreetly under clothes"], targetCountry: "Côte d'Ivoire", targetLanguage: "French", targetAudience: "Office workers 25–50", marketingTone: "Urgent" },
];