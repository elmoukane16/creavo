/** TEST ONLY. Sends what is meant for Google to the stand-in whose address is in GOOGLE_STAND_IN. Loaded with --import. */
const real = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  const to = process.env.GOOGLE_STAND_IN;
  if (!/^https:\/\/(oauth2|sheets)\.googleapis\.com\//.test(url)) return real(input, init);
  if (!to) throw new Error("A test tried to reach the real Google");
  return real(url.replace(/^https:\/\/[^/]+/, to), init);
};
