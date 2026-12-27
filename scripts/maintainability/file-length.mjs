#!/usr/bin/env node
// File length for stacks whose analysers have no file-size rule (clippy has none).
// maintainability-version: 1.1.1 (maintainability skill). Copy verbatim to scripts/maintainability/.
//
//   node scripts/maintainability/file-length.mjs <max> <ext> <dir...>
//
// Prints one `lines`-parser finding per file over <max> lines (blank lines included, like ESLint
// max-lines), e.g. `src/ui/mod.rs:1: file-length file has more than 400 lines`. Always exits 0.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const [max, ext, ...dirs] = process.argv.slice(2);
const limit = Number(max);
if (!Number.isInteger(limit) || !ext?.startsWith(".") || !dirs.length) {
  console.error("usage: file-length.mjs <max> <.ext> <dir...>");
  process.exit(2);
}

function* walk(dir) {
  for (const e of [...readdirSync(dir, { withFileTypes: true })].sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.name.endsWith(ext)) yield p;
  }
}

for (const dir of dirs)
  for (const file of walk(dir)) {
    const n = readFileSync(file, "utf8").split(/\r?\n/).length;
    if (n > limit) console.log(`${file.replace(/\\/g, "/")}:1: file-length file has more than ${limit} lines`);
  }
