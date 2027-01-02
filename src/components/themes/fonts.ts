import { Bricolage_Grotesque, Fraunces, Outfit } from "next/font/google";
import type { ThemeId } from "@/lib/themes/registry";

/** Loaded by the pages of a shop with a theme only. Not preloaded, so shops without a theme download nothing more. */
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap", preload: false });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-title", display: "swap", preload: false });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-title", display: "swap", preload: false });
/** Text in Outfit everywhere, and the theme's own letters for its titles. A browser downloads only the ones a page uses. */
export const fontsOf = (id: ThemeId) => [outfit.variable, id === "peche" ? fraunces.variable : id === "bazar" ? bricolage.variable : ""].join(" ");
