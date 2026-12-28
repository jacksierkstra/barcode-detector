#!/usr/bin/env node
// Removes the source location that Blood records before each trap, 7% of the module:
//
//   node scripts/strip-traps.mjs <file.wasm>    (rewrites the file; run by the Makefile)
//
// `i32.const, i32.const, call, unreachable` becomes `unreachable`: every check still traps. Fails on
// an instruction it does not know, or when nothing matches, so a compiler change cannot pass unseen.
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const CODE_SECTION = 10;
const UNREACHABLE = 0x00;
const BR_TABLE = 0x0e;
const CALL = 0x10;
const I32_CONST = 0x41;
const PREFIX = 0xfc;

/** What follows each opcode, one letter per operand: `n` is a LEB128 number, a digit that many raw bytes. */
const OPERANDS = new Map();
const operands = (from, to, format) => { for (let op = from; op <= to; op++) OPERANDS.set(op, format); };
operands(0x00, 0x01, "");
operands(0x02, 0x04, "n"); // block, loop, if: the block type
operands(0x05, 0x05, "");
operands(0x0b, 0x0b, "");
operands(0x0c, 0x0d, "n"); // br, br_if
operands(0x0f, 0x0f, "");
operands(CALL, CALL, "n");
operands(0x11, 0x11, "nn"); // call_indirect
operands(0x1a, 0x1b, "");
operands(0x20, 0x24, "n"); // locals and globals
operands(0x28, 0x3e, "nn"); // loads and stores: alignment, offset
operands(0x3f, 0x40, "n"); // memory.size, memory.grow
operands(I32_CONST, 0x42, "n");
operands(0x43, 0x43, "4");
operands(0x44, 0x44, "8");
operands(0x45, 0xc4, "");
/** The same for the opcodes behind the 0xfc prefix: saturating casts, memory.copy, memory.fill. */
const PREFIXED = new Map([...Array.from({ length: 8 }, (_, op) => [op, ""]), [10, "nn"], [11, "n"]]);

class Reader {
  constructor(bytes, at = 0) { this.bytes = bytes; this.at = at; }

  number() {
    let value = 0;
    for (let scale = 1; ; scale *= 128) {
      if (this.at >= this.bytes.length) throw new Error("The file ends in the middle of a number.");
      const byte = this.bytes[this.at++];
      value += (byte & 127) * scale;
      if (byte < 128) return value;
    }
  }

  skip(format) {
    for (const operand of format) {
      if (operand === "n") this.number();
      else this.at += Number(operand);
    }
  }

  /** Moves past one instruction and returns its opcode. */
  instruction() {
    const start = this.at;
    const op = this.bytes[this.at++];
    if (op === BR_TABLE) {
      for (let left = this.number() + 1; left > 0; left--) this.number();
      return op;
    }
    const format = op === PREFIX ? PREFIXED.get(this.number()) : OPERANDS.get(op);
    if (format === undefined) throw new Error(`Unknown instruction 0x${op.toString(16)} at byte ${start}.`);
    this.skip(format);
    return op;
  }
}

function leb(value) {
  const out = [];
  for (; value > 127; value = Math.floor(value / 128)) out.push((value % 128) | 128);
  return Buffer.from([...out, value]);
}

const sized = (body) => Buffer.concat([leb(body.length), body]);

/** One function body without its trap locations. */
function stripBody(bytes, start, end) {
  const reader = new Reader(bytes, start);
  for (let groups = reader.number(); groups > 0; groups--) reader.skip("n1");
  const kept = [];
  let sites = 0;
  let from = start;
  let last = []; // The three instructions before this one.
  while (reader.at < end) {
    const at = reader.at;
    const op = reader.instruction();
    if (op === UNREACHABLE && last.map((i) => i.op).join() === [I32_CONST, I32_CONST, CALL].join()) {
      kept.push(bytes.subarray(from, last[0].at));
      from = at;
      sites++;
    }
    last = [...last.slice(-2), { op, at }];
  }
  if (reader.at !== end) throw new Error(`The function at byte ${start} does not end on an instruction.`);
  kept.push(bytes.subarray(from, end));
  return { body: Buffer.concat(kept), sites };
}

function stripCode(bytes, start) {
  const reader = new Reader(bytes, start);
  const count = reader.number();
  const bodies = [leb(count)];
  let sites = 0;
  for (let i = 0; i < count; i++) {
    const size = reader.number();
    const stripped = stripBody(bytes, reader.at, reader.at + size);
    bodies.push(sized(stripped.body));
    sites += stripped.sites;
    reader.at += size;
  }
  return { code: Buffer.concat(bodies), sites };
}

export function stripTraps(bytes) {
  if (!WebAssembly.validate(bytes)) throw new Error("The input is not a valid wasm module.");
  const reader = new Reader(bytes, 8);
  const out = [bytes.subarray(0, 8)];
  let sites = 0;
  while (reader.at < bytes.length) {
    const start = reader.at;
    const id = bytes[reader.at++];
    const size = reader.number();
    const body = reader.at;
    reader.at += size;
    if (id !== CODE_SECTION) {
      out.push(bytes.subarray(start, reader.at));
      continue;
    }
    const stripped = stripCode(bytes, body);
    out.push(Buffer.from([id]), sized(stripped.code));
    sites = stripped.sites;
  }
  if (sites === 0) throw new Error("No trap locations found: Blood compiles its checks differently now.");
  const result = Buffer.concat(out);
  if (!WebAssembly.validate(result)) throw new Error("Stripping broke the module.");
  return { bytes: result, sites };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  writeFileSync(file, stripTraps(readFileSync(file)).bytes);
}
