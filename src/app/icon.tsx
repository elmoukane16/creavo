import { ImageResponse } from "next/og";
import { AppIcon } from "@/lib/app-icon";

export const contentType = "image/png";
const sizes = [32, 192, 512];

export function generateImageMetadata() {
  return sizes.map((s) => ({ id: String(s), size: { width: s, height: s }, contentType }));
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  const size = Number(await id);
  return new ImageResponse(<AppIcon size={size} />, { width: size, height: size });
}