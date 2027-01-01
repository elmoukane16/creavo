/** BY HAND ONLY: makes a new tab in a real test Sheet with the key, and passes on the site's own reading and writing. */
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";
export { readTab, writeCells } from "../../src/lib/server/google.ts";

export async function addSheetForTest(sheet, title) {
  const k = JSON.parse(readFileSync(process.env.GOOGLE_SERVICE_ACCOUNT_FILE, "utf8")), part = (o) => Buffer.from(JSON.stringify(o)).toString("base64url"), t = Math.floor(Date.now() / 1000);
  const head = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iss: k.client_email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: "https://oauth2.googleapis.com/token", iat: t, exp: t + 600 })}`;
  const { access_token } = await (await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${createSign("RSA-SHA256").update(head).sign(k.private_key, "base64url")}` }) })).json();
  const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${sheet}:batchUpdate`, { method: "POST", headers: { authorization: `Bearer ${access_token}` }, body: JSON.stringify({ requests: [{ addSheet: { properties: { title } } }] }) });
  return (await r.json()).replies[0].addSheet.properties;
}
