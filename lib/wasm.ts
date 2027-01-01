import type { Pixels } from './pixels.ts'
import { BarcodeFormat, DEFAULT_FORMATS, type Barcode } from './types.ts'

/** Formats by id, as `src/root.blood` numbers them. */
const FORMATS: readonly BarcodeFormat[] = [
  BarcodeFormat.Ean13, BarcodeFormat.Ean8, BarcodeFormat.UpcA,
  BarcodeFormat.Code128, BarcodeFormat.QrCode, BarcodeFormat.DataMatrix, BarcodeFormat.Code39,
  BarcodeFormat.Itf, BarcodeFormat.Codabar, BarcodeFormat.Code93, BarcodeFormat.Code11,
]
const FLAG_GS1 = 1
const FLAG_KANJI = 2
const NO_ECI = 0xffffffff
const OUTPUT_FULL = -2

interface Exports {
  memory: WebAssembly.Memory
  blood_alloc(size: number, align: number): number
  blood_free(ptr: number, size: number): void
  __wasm_call_ctors?(): void
  bd_detect(...args: number[]): number
}

const ECI: Record<number, string> = {
  20: 'shift_jis', 21: 'windows-1250', 22: 'windows-1251', 23: 'windows-1252', 24: 'windows-1256',
  25: 'utf-16be', 26: 'utf-8', 28: 'big5', 29: 'gb18030', 30: 'euc-kr',
}

function latin1(bytes: Uint8Array): string {
  let text = ''
  for (const b of bytes) text += String.fromCharCode(b)
  return text
}

function charsetOf(format: BarcodeFormat, flags: number, eci: number): string | undefined {
  // QR without an ECI is officially Latin-1, but in practice UTF-8.
  if (eci === NO_ECI && format === BarcodeFormat.QrCode) return flags & FLAG_KANJI ? 'shift_jis' : 'utf-8'
  return ECI[eci] ?? (eci >= 4 && eci <= 18 ? `iso-8859-${eci - 2}` : undefined)
}

function decodeText(bytes: Uint8Array, charset?: string): string {
  if (charset) {
    try {
      return new TextDecoder(charset, { fatal: true, ignoreBOM: true }).decode(bytes)
    } catch {}
  }
  return latin1(bytes)
}

function readResults(view: DataView<ArrayBuffer>, count: number): Barcode[] {
  const results: Barcode[] = []
  for (let at = 0; results.length < count; ) {
    const format = FORMATS[view.getUint8(at)]
    const flags = view.getUint8(at + 1)
    const eci = view.getUint32(at + 4, true)
    const cornerPoints = [0, 1, 2, 3].map((i) => ({
      x: view.getFloat32(at + 8 + i * 8, true),
      y: view.getFloat32(at + 12 + i * 8, true),
    }))
    const length = view.getUint32(at + 40, true)
    const bytes = new Uint8Array(view.buffer, view.byteOffset + at + 44, length).slice()
    results.push({ format, text: decodeText(bytes, charsetOf(format, flags, eci)), bytes, gs1: (flags & FLAG_GS1) !== 0, cornerPoints })
    at += 44 + ((length + 3) & ~3)
  }
  return results
}

export function formatMask(formats: readonly BarcodeFormat[] = DEFAULT_FORMATS): number {
  let mask = 0
  for (const name of formats) {
    const id = FORMATS.indexOf(name)
    if (id < 0) throw new TypeError(`unknown barcode format: ${name}`)
    mask |= 1 << id
  }
  return mask
}

/** One instance of the module, with buffers that grow to the largest frame and are then reused. */
export class WasmInstance {
  #wasm: Exports
  #input = { ptr: 0, size: 0 }
  #output = { ptr: 0, size: 0 }

  constructor(module: WebAssembly.Module) {
    this.#wasm = new WebAssembly.Instance(module, {}).exports as unknown as Exports
    this.#wasm.__wasm_call_ctors?.()
  }

  detect({ data, width, height, stride, channels }: Pixels, mask: number): Barcode[] {
    const input = this.#reserve(this.#input, data.length)
    new Uint8Array(this.#wasm.memory.buffer).set(data, input)
    for (let size = this.#output.size || 16384; ; size *= 4) {
      const output = this.#reserve(this.#output, size)
      const count = this.#wasm.bd_detect(input, data.length, width, height, stride, channels, mask, output, size)
      if (count === OUTPUT_FULL) continue
      if (count < 0) throw new RangeError('the image is empty or too large')
      return readResults(new DataView(this.#wasm.memory.buffer as ArrayBuffer, output, size), count)
    }
  }

  #reserve(buffer: { ptr: number; size: number }, size: number): number {
    if (buffer.size >= size) return buffer.ptr
    if (buffer.ptr) this.#wasm.blood_free(buffer.ptr, buffer.size)
    buffer.size = 0
    buffer.ptr = this.#wasm.blood_alloc(size, 16) >>> 0
    if (!buffer.ptr) throw new RangeError('out of WebAssembly memory')
    buffer.size = size
    return buffer.ptr
  }
}
