import { Playfair_Display } from "next/font/google";

/** For the large title of the sign-in pages only, so no other page downloads it. */
export const playfair = Playfair_Display({ subsets: ["latin"], weight: "400", variable: "--font-playfair", display: "swap" });
