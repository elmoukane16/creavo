import { MARK } from "@/lib/mark";

/**
 * The night colour on the whole page before any style file has arrived, so nothing white shows between the logo and the page.
 * React puts both in the head of the page as it is sent. Only merchant and sign-in pages use it: buyers' pages stay light.
 */
export const Night = () => (
  <>
    <meta name="color-scheme" content="dark" />
    <style href="storavid-night" precedence="first">{`html,body{background:${MARK.night}}`}</style>
  </>
);
