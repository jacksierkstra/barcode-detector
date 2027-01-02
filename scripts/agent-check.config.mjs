// agent-check configuration — every repo-specific value lives here; agent-check.mjs is generic.
import os from "node:os";
import path from "node:path";

const node = process.execPath;

// The Blood installer does not touch PATH; the Makefile adds the same directory.
process.env.PATH += path.delimiter + path.join(os.homedir(), ".blood", "bin");
const BLOOD = { cmd: "blood", args: ["--version"], fix: "Install Blood (see README.md, Build and test) or add it to PATH." };

// Cheapest first — `full` and `auto` run them in this order.
// cmds(ctx) returns [cmd, args, spawnOptions?] tuples, run in sequence; the first non-zero exit fails
// the check. `needs` are environment prerequisites checked first, each failing with a sentence
// that names the fix.
export const CHECKS = {
  tasks: { cmds: (ctx) => [[node, ["scripts/validate-tasks.mjs", "--strict", ...ctx.taskArgs]]] },
  structure: { cmds: () => [[node, ["scripts/validate-structure.mjs"]]] },
  guardrails: { cmds: () => [[node, ["scripts/guardrails/check.mjs"]]] },
  generated: { cmds: () => [[node, ["scripts/check-generated.mjs"]]] },
  "harness-tests": { cmds: () => [[node, ["--test", "scripts/harness.test.mjs", "scripts/maintainability/ratchet.test.mjs", "scripts/maintainability/blood-metrics.test.mjs", "scripts/strip-traps.test.mjs"]]] },
  blood: { needs: [BLOOD], cmds: () => [["blood", ["check"]], ["blood", ["lint"]], ["blood", ["test"]]] },
  maintainability: { needs: [BLOOD, "node_modules"], cmds: () => [[node, ["scripts/maintainability/ratchet.mjs"]]] },
  // The JS tests read dist/, which is not committed, so they always run on a fresh build.
  wasm: {
    needs: [BLOOD, "node_modules"],
    cmds: () => [
      ["npm", ["run", "build"]],
      ["npx", ["--no", "--", "tsc", "-p", "test"]],
      [node, ["--test", "test/api.test.mjs", "test/scanner.test.mjs", "test/camera.test.mjs", "test/decode.test.mjs", "test/misread.test.mjs", "test/benchmark.test.mjs", "test/frames.test.mjs"]],
    ],
  },
  // Compiles the page against the declarations in dist/, so it needs a fresh build too.
  demo: { needs: [BLOOD, "node_modules"], cmds: () => [["npm", ["run", "build"]], ["npm", ["run", "build:demo"]]] },
};

// Explicit-only: run when named, never by `auto` or `full`. Never add them to ALWAYS_ON or RULES.
export const EXPLICIT = {
  browser: { needs: [BLOOD, "node_modules", "chromium"], cmds: () => [["npm", ["run", "build"]], ["npm", ["run", "test:browser"]]] },
};

// Repo-wide inputs: always run in `auto`, never scoped. Keep these cheap. The engine adds its
// built-in `rules-table` check in front of these; do not list it here.
export const ALWAYS_ON = ["tasks", "structure", "guardrails", "generated", "harness-tests"];

// `auto` rule table — first match wins; `why` is printed by --dry-run. AGENTS.md carries this table
// as printed by `agent-check.mjs --print-rules`; the always-on `rules-table` check fails when the two
// differ. FULL escalates to every check.
// Unmapped paths fall through to FULL, so a stale table fails safe.
export const FULL = "FULL";
export const RULES = [
  { re: /^docs\//, targets: [], why: "docs and backlog; always-on checks cover them" },
  { re: /^LICENSE$/, targets: [], why: "licence text, not built" },
  { re: /^[^/]+\.md$/, targets: [], why: "root docs; always-on structure check covers them" },
  { re: /(^|\/)(AGENTS|CLAUDE)\.md$/, targets: [], why: "nested agent docs; always-on structure check covers them" },
  { re: /^\.scratch\//, targets: [], why: "owner scratch notes, not built" },
  { re: /^src\/[^/]+_tests\.blood$/, targets: ["blood", "maintainability"], why: "Blood tests are not in the module" },
  { re: /^src\/.*\.blood$/, targets: ["blood", "maintainability", "wasm", "demo"], why: "library source" },
  { re: /^lib\/.*\.ts$/, targets: ["maintainability", "wasm", "demo"], why: "TypeScript library" },
  { re: /^demo\//, targets: ["maintainability", "wasm", "demo"], why: "demo page; the JS tests share its symbol renderer" },
  { re: /^test\//, targets: ["wasm", "demo"], why: "JS tests and fixtures; the demo shows some of them" },
  { re: /^scripts\//, targets: FULL, why: "harness scripts" },
  { re: /^\.github\//, targets: FULL, why: "the workflow runs these checks" },
  { re: /^\.claude\//, targets: FULL, why: "harness commands" },
  { re: /^(package\.blood|package\.json|package-lock\.json|tsconfig\.json|Makefile|\.gitignore)$/, targets: FULL, why: "shared build config" },
];

// Backlog briefs: when a change touches only briefs, `tasks` validates just those files.
export const BRIEFS = { dir: "docs/backlog/", file: /\/BD-\d+[^/]*\.md$/ };
