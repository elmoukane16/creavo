/** Portrait screens of iPhones and iPads that can add STORAVID to the home screen: width, height, pixels per point. */
export const SCREENS = [
  [320, 568, 2], [375, 667, 2], [414, 736, 3], [375, 812, 3], [414, 896, 2], [414, 896, 3], [390, 844, 3], [428, 926, 3], [393, 852, 3],
  [430, 932, 3], [402, 874, 3], [420, 912, 3], [440, 956, 3],
  [768, 1024, 2], [810, 1080, 2], [820, 1180, 2], [834, 1112, 2], [834, 1194, 2], [834, 1210, 2], [1024, 1366, 2], [1032, 1376, 2],
] as const;

/** What an iPhone shows from the tap on the icon until the page is drawn. Without one it shows plain white. */
export const homeScreen = {
  capable: true,
  title: "Storavid",
  statusBarStyle: "black" as const,
  startupImage: SCREENS.map(([w, h, d]) => ({
    url: `/apple-splash/${w * d}x${h * d}`,
    media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: portrait)`,
  })),
};
