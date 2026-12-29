import type { Product } from "@/lib/products/types";
import type { ScriptSections } from "./types";

export const sectionMeta: { key: keyof ScriptSections; label: string; hint: string }[] = [
  { key: "hook", label: "Hook", hint: "The first 3 seconds. Stop the scroll." },
  { key: "problem", label: "Problem", hint: "The situation your audience recognises." },
  { key: "product", label: "Solution", hint: "Introduce the product as the answer to the problem." },
  { key: "benefits", label: "Benefits", hint: "What the customer gets." },
  { key: "cta", label: "Call to action", hint: "What the viewer should do next." },
];

export const emptySections: ScriptSections = { hook: "", problem: "", product: "", benefits: "", cta: "" };

export function scriptText(s: ScriptSections) {
  return sectionMeta.map((m) => s[m.key].trim()).filter(Boolean).join("\n\n");
}

export function wordCount(text: string) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

/** Rough spoken length at ~2.5 words per second. An estimate only. */
export function estimateSeconds(text: string) {
  return Math.round(wordCount(text) / 2.5);
}

/**
 * Non-AI starting point built ONLY from facts the user saved on the product (name, description,
 * benefits). It never writes a hook, problem or call to action, and invents nothing.
 */
export function outlineFromProduct(product: Product): ScriptSections {
  return {
    ...emptySections,
    product: [product.name, product.description].filter(Boolean).join(" — "),
    benefits: product.benefits.map((b) => `• ${b}`).join("\n"),
  };
}