import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PATIENCE, standalone } from "./recovery.ts";

const part = (name: string) => readFileSync(join(process.cwd(), "src/worker", `${name}.js`), "utf8");

/**
 * The service worker, sent as /sw.js. Phones look for a new one each time the app opens, without asking the old one, so this
 * is the remote switch: set SERVICE_WORKER=off in Netlify and publish again, and every phone drops the start screen and the
 * kept files at its next opening. Remove the setting and publish to bring them back.
 */
export const workerSource = (off = process.env.SERVICE_WORKER === "off") => (off ? part("off") : `const PATIENCE = ${PATIENCE};\nconst START = ${JSON.stringify(standalone("start"))};\nconst STUCK = ${JSON.stringify(standalone("stuck"))};\n${part("app")}`) + part("notify");
