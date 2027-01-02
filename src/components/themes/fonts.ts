import { Outfit } from "next/font/google";

/** Loaded by the pages of a shop with a theme only. Not preloaded, so shops without a theme download nothing more. */
export const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap", preload: false });
