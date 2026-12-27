// Tests for the Blood adapter: node --test scripts/maintainability/blood-metrics.test.mjs
// maintainability-version: 1.2.0 (maintainability skill). Copy verbatim to scripts/maintainability/.
import assert from "node:assert/strict";
import { test } from "node:test";

import { findings, parameterCount, toSarif } from "./blood-metrics.mjs";

test("parameters: nested types and return types do not count", () => {
  assert.equal(parameterCount("pub fn a.f() -> Option<(u64, u64)>"), 0);
  assert.equal(parameterCount("priv left(self) -> u64"), 1);
  assert.equal(parameterCount("fn a.f(m: Map<str, u8>, p: (i64, i64), mut t: [[u8; 40]; 4]) -> Vec<u8>"), 3);
  assert.equal(parameterCount("fn a.f(g: fn(i64, i64) -> bool, n: u64) -> (u8, u8)"), 2);
});

test("findings: only functions over a limit, plus dead definitions", () => {
  const max = { complexity: 15, expressions: 300, parameters: 2 };
  const defs = [
    { name: "a.ok", kind: "fn", file: "src/a.blood", sig: "fn a.ok(x: u8, y: u8)", cc: 15, exprs: 300 },
    { name: "a.bad", kind: "fn", file: "src/a.blood", sig: "fn a.bad(x: u8, y: u8, z: u8)", cc: 16, exprs: 301 },
    { name: "a.TABLE", kind: "const", file: "src/a.blood", sig: "const a.TABLE: [u8; 999]", cc: 1, exprs: 999 },
  ];
  assert.deepEqual(
    findings(defs, [{ name: "a.old", file: "src/a.blood" }], max).map((f) => `${f.rule} ${f.message}`),
    [
      "blood/complexity a.bad has 16 branches, maximum 15",
      "blood/size a.bad has 301 expressions, maximum 300",
      "blood/parameters a.bad has 3 parameters, maximum 2",
      "blood/dead a.old is never used",
    ],
  );
});

test("toSarif: rule, message and file sit where SARIF readers look", () => {
  const [run] = toSarif([{ rule: "blood/dead", file: "src/a.blood", message: "a.old is never used" }]).runs;
  assert.equal(run.results[0].ruleId, "blood/dead");
  assert.equal(run.results[0].message.text, "a.old is never used");
  assert.equal(run.results[0].locations[0].physicalLocation.artifactLocation.uri, "src/a.blood");
});
