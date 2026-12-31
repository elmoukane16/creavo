import { supabaseUrl } from "@/lib/supabase/env";

export const STORE_MEDIA = "store-media";
/** Public photo copies have fixed addresses, so phones and the CDN can keep them. Full addresses pass through (previews). */
export const mediaUrl = (path: string) => (!path || /^(https?:|data:|blob:)/.test(path) ? path : `${supabaseUrl}/storage/v1/object/public/${STORE_MEDIA}/${path.split("/").map(encodeURIComponent).join("/")}`);

export const telLink = (phone: string) => `tel:${phone.replace(/[^0-9+]/g, "")}`;
export const whatsappLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "").replace(/^00/, "")}`;
