#!/usr/bin/env node
/**
 * Release helper for CHANGELOG.md (used by GitHub Actions, also handy locally).
 *
 *   node scripts/changelog.mjs check          fails if package.json's version has no changelog section
 *   node scripts/changelog.mjs notes 0.3.0    prints that version's section as release notes
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const changelog = readFileSync(join(here, "../../CHANGELOG.md"), "utf8");
const pkg = JSON.parse(readFileSync(join(here, "../package.json"), "utf8"));

/** Returns { version, date, body } for every "## [x.y.z] - date" section. */
function sections(text) {
  const re = /^## \[(\d+\.\d+\.\d+)\](?: - (\S+))?\s*$/gm;
  const heads = [...text.matchAll(re)];
  return heads.map((m, i) => ({
    version: m[1],
    date: m[2] ?? "",
    body: text.slice(m.index + m[0].length, i + 1 < heads.length ? heads[i + 1].index : undefined).trim(),
  }));
}

const [cmd, arg] = process.argv.slice(2);
const all = sections(changelog);

if (cmd === "check") {
  const top = all[0];
  if (!top) { console.error("CHANGELOG.md has no version sections."); process.exit(1); }
  if (top.version !== pkg.version) {
    console.error(`web/package.json is ${pkg.version} but the newest CHANGELOG.md section is ${top.version}. Make them match.`);
    process.exit(1);
  }
  console.log(`Version ${pkg.version} has release notes.`);
} else if (cmd === "notes") {
  const s = all.find((x) => x.version === (arg ?? pkg.version));
  if (!s) { console.error(`No CHANGELOG.md section for ${arg}.`); process.exit(1); }
  process.stdout.write(s.body + "\n");
} else {
  console.error("Usage: changelog.mjs check | notes <version>");
  process.exit(2);
}
