import assert from "node:assert/strict";
import { test } from "node:test";

import { stripTraps } from "./strip-traps.mjs";

const section = (id, ...body) => [id, body.length, ...body];

/** `run(x)` returns 7, or runs `check` when x is not 0. Function 1 stands in for Blood's trap recorder. */
function module(check) {
  const run = [0, 0x20, 0, 0x04, 0x40, ...check, 0x0b, 0x41, 7, 0x0b];
  const record = [0, 0x0b];
  return Buffer.from([
    0, 0x61, 0x73, 0x6d, 1, 0, 0, 0,
    ...section(1, 2, 0x60, 1, 0x7f, 1, 0x7f, 0x60, 2, 0x7f, 0x7f, 0),
    ...section(3, 2, 0, 1),
    ...section(7, 1, 3, 0x72, 0x75, 0x6e, 0, 0),
    ...section(10, 2, run.length, ...run, record.length, ...record),
  ]);
}

const located = [0x41, 1, 0x41, 2, 0x10, 1, 0x00];

test("a trap loses its location and still traps", () => {
  const before = module(located);
  const { bytes, sites } = stripTraps(before);
  assert.equal(sites, 1);
  assert.equal(before.length - bytes.length, 6);
  const { run } = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
  assert.equal(run(0), 7);
  assert.throws(() => run(1), WebAssembly.RuntimeError);
});

test("a call that is no trap stays", () => {
  const plain = [0x41, 1, 0x41, 2, 0x10, 1];
  assert.equal(stripTraps(module([...plain, ...located])).bytes.length, module(plain).length + 1);
});

test("a module without trap locations fails", () => {
  assert.throws(() => stripTraps(module([0x00])), /No trap locations/);
});

test("an unknown instruction fails", () => {
  const nullReference = [0xd0, 0x70, 0x1a]; // ref.null func, drop
  assert.throws(() => stripTraps(module([...nullReference, ...located])), /Unknown instruction 0xd0/);
});

test("a broken file fails", () => {
  assert.throws(() => stripTraps(Buffer.from("no wasm")), /not a valid wasm module/);
});
