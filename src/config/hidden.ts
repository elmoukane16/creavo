/**
 * Tools kept out of sight until they really work. Nothing of them is deleted: remove a line here and the tool is back in the
 * menu, the search, the buttons and at its own address.
 * The AI tools wait for a provider, billing for a payment service.
 */
export const HIDDEN: readonly string[] = ["/launch", "/ugc-studio", "/video-studio", "/image-studio", "/copywriter", "/product-description", "/billing", "/owner"];

export const isHidden = (path: string) => HIDDEN.some((h) => path === h || path.startsWith(`${h}/`) || path.startsWith(`${h}?`));
