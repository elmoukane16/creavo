import type { MetadataRoute } from "next";

/** Lets phones and desktops install STORAVID to the home screen. No offline mode: it needs a connection to load. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "STORAVID — Create. Market. Sell.",
    short_name: "Storavid",
    description: "AI-powered ecommerce workspace for products, creative and landing pages.",
    start_url: "/",
    display: "standalone",
    background_color: "#161316",
    theme_color: "#161316",
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}