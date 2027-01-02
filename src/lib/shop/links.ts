import { supabaseUrl } from "@/lib/supabase/env";

export const STORE_MEDIA = "store-media";
/** Public photo copies have fixed addresses, so phones and the CDN can keep them. Full addresses pass through (previews). */
export const mediaUrl = (path: string) => (!path || /^(https?:|data:|blob:)/.test(path) ? path : `${supabaseUrl}/storage/v1/object/public/${STORE_MEDIA}/${path.split("/").map(encodeURIComponent).join("/")}`);

/** Short videos of landing pages have a folder of their own, with its own size limit. */
export const STORE_VIDEOS = "store-videos";
export const videoUrl = (path: string) => mediaUrl(path).replace(`/${STORE_MEDIA}/`, `/${STORE_VIDEOS}/`);

export const telLink = (phone: string) => `tel:${phone.replace(/[^0-9+]/g, "")}`;
