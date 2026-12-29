import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const MEDIA_DIR = join(import.meta.dirname, "../apps/native/assets/auth");
const BUDGET_BYTES = 600_000;

const toKb = (bytes) => `${(bytes / 1000).toFixed(1)} KB`;

const files = readdirSync(MEDIA_DIR, { recursive: true })
  .map((name) => ({ name, stats: statSync(join(MEDIA_DIR, name)) }))
  .filter(({ stats }) => stats.isFile())
  .map(({ name, stats }) => ({ name, bytes: stats.size }))
  .sort((a, b) => b.bytes - a.bytes);
const totalBytes = files.reduce((sum, { bytes }) => sum + bytes, 0);

if (files.length === 0) {
  console.error(`No auth images or videos found in ${MEDIA_DIR}.`);
  process.exit(1);
}

const summary = `Auth images and videos: ${toKb(totalBytes)} of ${toKb(BUDGET_BYTES)}.`;

if (totalBytes > BUDGET_BYTES) {
  console.error(`${summary} Over budget. Largest first:`);
  files.forEach(({ name, bytes }) =>
    console.error(`  ${toKb(bytes)}  ${name}`),
  );
  process.exit(1);
}

console.log(summary);
