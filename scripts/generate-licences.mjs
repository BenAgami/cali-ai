import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

/**
 * Lists the licences of everything the app is built with, for its Licences
 * page. With `--check`, only fails when the saved list is out of date.
 */

const ROOT = join(import.meta.dirname, "..");
const APP_DIR = join(ROOT, "apps/native");
const OUTPUT = join(APP_DIR, "src/generated/licences.json");
const TEXTS_DIR = join(import.meta.dirname, "licences");

const PERMISSIVE = new Set([
  "0BSD",
  "Apache-2.0",
  "BlueOak-1.0.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "CC0-1.0",
  "ISC",
  "MIT",
  "Python-2.0",
  "Unlicense",
]);

/** Not permissive, but only used to build the app, never part of it. */
const REVIEWED_BUILD_TOOLS = new Set(["caniuse-lite", "lightningcss"]);

/** Shown for packages that name their licence but don't include its text. */
const STANDARD_TEXTS = {
  MIT: "standard-mit.txt",
  "Apache-2.0": "standard-apache-2.0.txt",
  "BSD-3-Clause": "standard-bsd-3-clause.txt",
  ISC: "standard-isc.txt",
};

const readText = (path) =>
  readFileSync(path, "utf8")
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .trim();

const NOT_FROM_NPM = [
  {
    name: "Instrument Sans",
    licence: "OFL-1.1",
    text: readText(join(APP_DIR, "assets/fonts/OFL.txt")),
  },
  {
    name: "MediaPipe pose model",
    licence: "Apache-2.0",
    text: readText(join(TEXTS_DIR, "mediapipe.txt")),
  },
  {
    name: "Microsoft Rocketbox",
    licence: "MIT",
    text: readText(join(TEXTS_DIR, "microsoft-rocketbox.txt")),
  },
];

const readPackage = (dir) =>
  JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));

/** Finds a package the way Node does: from the folder that needs it, upwards. */
const findPackage = (name, fromDir) => {
  for (let dir = fromDir; ; dir = dirname(dir)) {
    const candidate = join(dir, "node_modules", name);
    if (existsSync(join(candidate, "package.json"))) return candidate;
    if (dir === dirname(dir)) {
      throw new Error(`${name} is not installed. Run "yarn install" first.`);
    }
  }
};

/**
 * Optional dependencies are left out: they differ between operating systems, so
 * the list would too.
 */
const collectPackages = () => {
  const packagesByDir = new Map();
  const visit = (dir) => {
    if (packagesByDir.has(dir)) return;
    const manifest = readPackage(dir);
    packagesByDir.set(dir, manifest);
    Object.keys(manifest.dependencies ?? {}).forEach((name) =>
      visit(findPackage(name, dir)),
    );
  };
  visit(APP_DIR);
  return [...packagesByDir]
    .map(([dir, manifest]) => ({ dir, manifest }))
    .filter(({ manifest }) => !manifest.private);
};

const LICENCE_FILE = /^(licen[cs]e|copying|notice|unlicense)([-_.].*)?$/i;

const readLicenceFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && LICENCE_FILE.test(entry.name))
    .map((entry) => entry.name)
    .sort()
    .map((name) => readText(join(dir, name)))
    .join("\n\n");

/** "(MIT OR GPL-2.0)" is fine, because the app can pick MIT. */
const isPermissive = (licence) =>
  licence
    .replace(/[()]/g, "")
    .split(" OR ")
    .some((option) => option.split(" AND ").every((id) => PERMISSIVE.has(id)));

const getStandardText = (licence) => {
  const id = Object.keys(STANDARD_TEXTS).find((candidate) =>
    licence.replace(/[()]/g, "").split(" OR ").includes(candidate),
  );
  return id && readText(join(TEXTS_DIR, STANDARD_TEXTS[id]));
};

const problems = [];

const toEntry = ({ dir, manifest: { name, license: licence } }) => {
  if (typeof licence !== "string") {
    problems.push(`${name} doesn't name its licence.`);
    return null;
  }
  if (!isPermissive(licence) && !REVIEWED_BUILD_TOOLS.has(name)) {
    problems.push(`${name} has the licence ${licence}, which nobody reviewed.`);
  }
  const ownText = readLicenceFiles(dir);
  const text = ownText || getStandardText(licence);
  if (!text) problems.push(`${name} (${licence}) has no licence text.`);
  return { name, licence, text, ...(!ownText && { isStandardText: true }) };
};

/** Several versions of a package often share one licence. */
const mergeVersions = (entries) => {
  const byName = new Map();
  for (const entry of entries) {
    const versions = byName.get(entry.name) ?? [];
    const isKnown = versions.some(
      ({ licence, text }) => licence === entry.licence && text === entry.text,
    );
    if (!isKnown) byName.set(entry.name, [...versions, entry]);
  }
  return [...byName.values()].flatMap((versions) => {
    // A version without a text adds nothing to one that has it.
    const withOwnText = versions.filter((entry) => !entry.isStandardText);
    return (withOwnText.length > 0 ? withOwnText : versions).sort((a, b) =>
      a.text < b.text ? -1 : 1,
    );
  });
};

const compareNames = (a, b) => {
  const [left, right] = [a, b].map(({ name }) =>
    name.replace(/^@/, "").toLowerCase(),
  );
  return left < right ? -1 : left > right ? 1 : 0;
};

const build = () => {
  const npmEntries = collectPackages().map(toEntry).filter(Boolean);
  if (problems.length > 0) {
    console.error(["Check these licences:", ...problems].join("\n  "));
    process.exit(1);
  }
  const entries = [...NOT_FROM_NPM, ...mergeVersions(npmEntries)].sort(
    compareNames,
  );
  const texts = [...new Set(entries.map(({ text }) => text))];
  return {
    entries: entries.map(({ text, ...entry }) => ({
      ...entry,
      textIndex: texts.indexOf(text),
    })),
    texts,
  };
};

const list = build();
const output = `${JSON.stringify(list, null, 2)}\n`;

if (process.argv.includes("--check")) {
  const saved = existsSync(OUTPUT)
    ? readFileSync(OUTPUT, "utf8").replace(/\r\n/g, "\n")
    : "";
  if (saved !== output) {
    console.error(
      'The licence list is out of date. Run "yarn licences:generate" and commit the result.',
    );
    process.exit(1);
  }
  console.log(`Licences: ${list.entries.length} entries, up to date.`);
} else {
  mkdirSync(dirname(OUTPUT), { recursive: true });
  writeFileSync(OUTPUT, output);
  console.log(`Licences: ${list.entries.length} entries saved.`);
}
