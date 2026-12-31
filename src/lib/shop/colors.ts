/** WCAG contrast of white text on a colour. Buttons need at least 4.5 to be readable. */
export function contrastWithWhite(hex: string) {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 1.05 / (0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5) + 0.05);
}

export const isReadableAccent = (hex: string) => /^#[0-9a-f]{6}$/.test(hex) && contrastWithWhite(hex) >= 4.5;
