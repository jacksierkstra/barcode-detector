#!/usr/bin/env node
// Complexity, size, parameter and dead-code findings for the Blood sources, as SARIF on stdout.
// The numbers come from `blood map` and `blood lint --dead`; this script only applies the limits.
// SARIF rather than plain lines: when blood fails, the ratchet gets nothing to parse and fails too.
// maintainability-version: 1.2.0 (maintainability skill). Copy verbatim to scripts/maintainability/.
//
//   node scripts/maintainability/blood-metrics.mjs <max-complexity> <max-expressions> <max-parameters>
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** Number of parameters in a signature such as `priv fn a.f(mut out: Vec<u8>, p: (i64, i64)) -> bool`. */
export function parameterCount(sig) {
  let depth = 0;
  let commas = 0;
  let text = "";
  for (const ch of sig.slice(sig.indexOf("(")).replaceAll("->", "")) {
    if (")]>}".includes(ch) && --depth === 0) break;
    if (ch === "," && depth === 1) commas++;
    if (depth > 0) text += ch;
    if ("([<{".includes(ch)) depth++;
  }
  return text.trim() ? commas + 1 : 0;
}

/** Findings for `blood map --outline --json` definitions and the `dead` list of `blood lint --dead --json`. */
export function findings(defs, dead, max) {
  const out = [];
  for (const d of defs.filter((d) => d.kind === "fn")) {
    const over = (rule, value, limit, what) => {
      if (value > limit) out.push({ rule, file: d.file, message: `${d.name} has ${value} ${what}, maximum ${limit}` });
    };
    over("blood/complexity", d.cc, max.complexity, "branches");
    over("blood/size", d.exprs, max.expressions, "expressions");
    over("blood/parameters", parameterCount(d.sig), max.parameters, "parameters");
  }
  for (const d of dead) out.push({ rule: "blood/dead", file: d.file, message: `${d.name} is never used` });
  return out;
}

export const toSarif = (list) => ({
  version: "2.1.0",
  runs: [
    {
      tool: { driver: { name: "blood-metrics" } },
      results: list.map((f) => ({
        ruleId: f.rule,
        message: { text: f.message },
        locations: [{ physicalLocation: { artifactLocation: { uri: f.file } } }],
      })),
    },
  ],
});

/** Blood exits 1 when it has findings, so the output decides: a failed run has no list and throws. */
function blood(pick, ...args) {
  // The Blood installer does not touch PATH; the Makefile adds the same directory.
  const PATH = process.env.PATH + path.delimiter + path.join(os.homedir(), ".blood", "bin");
  const env = { ...process.env, PATH };
  const res = spawnSync("blood", [...args, "--json"], { cwd: ROOT, encoding: "utf8", env, maxBuffer: 2 ** 28 });
  if (res.error) throw res.error;
  const list = pick(JSON.parse(res.stdout));
  if (!Array.isArray(list)) throw new Error(`blood ${args.join(" ")} failed: ${res.stdout.slice(0, 500)}`);
  return list;
}

function main(args) {
  const [complexity, expressions, parameters] = args.map(Number);
  if (![complexity, expressions, parameters].every(Number.isInteger))
    throw new Error("usage: blood-metrics.mjs <max-complexity> <max-expressions> <max-parameters>");
  const outline = blood((o) => o.outline, "map", "--outline", "--limit", "100000");
  if (!outline.length) throw new Error("`blood map --outline` listed no definitions");
  const dead = blood((o) => o.dead?.dead, "lint", "--dead");
  console.log(JSON.stringify(toSarif(findings(outline, dead, { complexity, expressions, parameters }))));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main(process.argv.slice(2));
