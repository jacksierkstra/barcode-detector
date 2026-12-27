// Tests for the Blood adapter: node --test scripts/maintainability/blood-metrics.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import { findings, parameterCount, toSarif } from "./blood-metrics.mjs";
import { PARSERS } from "./ratchet.mjs";

test("parameters: nested types and return types do not count", () => {
  assert.equal(parameterCount("pub fn a.f() -> Option<(u64, u64)>"), 0);
  assert.equal(parameterCount("priv left(self) -> u64"), 1);
  assert.equal(parameterCount("fn a.f(m: Map<str, u8>, p: (i64, i64), mut t: [[u8; 40]; 4]) -> Vec<u8>"), 3);
  assert.equal(parameterCount("fn a.f(g: fn(i64, i64) -> bool, n: u64) -> (u8, u8)"), 2);
});

test("findings: only values over a limit, plus dead definitions, survive the trip through SARIF", () => {
  const max = { complexity: 15, expressions: 300, parameters: 2 };
  const defs = [
    { name: "a.ok", kind: "fn", file: "src/a.blood", sig: "fn a.ok(x: u8, y: u8)", cc: 15, exprs: 300 },
    { name: "a.bad", kind: "fn", file: "src/a.blood", sig: "fn a.bad(x: u8, y: u8, z: u8)", cc: 16, exprs: 301 },
    { name: "a.TABLE", kind: "const", file: "src/a.blood", sig: "const a.TABLE: [u8; 999]", cc: 1, exprs: 999 },
  ];
  const parsed = PARSERS.sarif(JSON.stringify(toSarif(findings(defs, [{ name: "a.old", file: "src/a.blood" }], max))));
  assert.deepEqual(
    parsed.map((f) => `${f.rule} ${f.id}`),
    [
      "blood/complexity a.bad has # branches, maximum #",
      "blood/size a.bad has # expressions, maximum #",
      "blood/parameters a.bad has # parameters, maximum #",
      "blood/dead a.old is never used",
    ],
  );
});
