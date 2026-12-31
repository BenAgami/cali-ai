import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ASSETS_DIR = join(import.meta.dirname, "../apps/native/assets");
const BUDGETS = [
  { title: "Auth images and videos", folder: "auth", maxBytes: 600_000 },
  { title: "Body figures", folder: "figures", maxBytes: 2_500_000 },
];

const toKb = (bytes) => `${(bytes / 1000).toFixed(1)} KB`;

const isWithinBudget = ({ title, folder, maxBytes }) => {
  const dir = join(ASSETS_DIR, folder);
  const files = readdirSync(dir, { recursive: true })
    .map((name) => ({ name, stats: statSync(join(dir, name)) }))
    .filter(({ stats }) => stats.isFile())
    .map(({ name, stats }) => ({ name, bytes: stats.size }))
    .sort((a, b) => b.bytes - a.bytes);

  if (files.length === 0) {
    console.error(`${title}: no files found in ${dir}.`);
    return false;
  }

  const totalBytes = files.reduce((sum, { bytes }) => sum + bytes, 0);
  const summary = `${title}: ${toKb(totalBytes)} of ${toKb(maxBytes)}.`;

  if (totalBytes > maxBytes) {
    console.error(`${summary} Over budget. Largest first:`);
    files.forEach(({ name, bytes }) =>
      console.error(`  ${toKb(bytes)}  ${name}`),
    );
    return false;
  }

  console.log(summary);
  return true;
};

// Checks every folder before failing, so one run shows all problems.
const results = BUDGETS.map(isWithinBudget);
if (results.includes(false)) process.exit(1);
