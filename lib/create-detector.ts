import { Detector } from './detector.ts'
import type { DetectorOptions, FrameDetector, WasmSource } from './types.ts'
import { WorkerDetector } from './worker-detector.ts'

async function compile(source: WasmSource): Promise<WebAssembly.Module> {
  if (source instanceof WebAssembly.Module) return source
  if (source instanceof ArrayBuffer || ArrayBuffer.isView(source)) return WebAssembly.compile(source)
  if (source instanceof URL && source.protocol === 'file:') {
    const { readFile } = await import('node:fs/promises')
    return WebAssembly.compile(await readFile(source))
  }
  const response = source instanceof Response ? source : await fetch(source)
  if (!response.ok) throw new Error(`could not load the barcode module: HTTP ${response.status}`)
  return WebAssembly.compile(await response.arrayBuffer())
}

/** Loads the wasm module and, on request, starts the worker. */
export async function createDetector({ wasm, worker = false }: DetectorOptions = {}): Promise<FrameDetector> {
  const module = await compile(wasm ?? new URL('./barcode.wasm', import.meta.url))
  return worker ? WorkerDetector.start(module) : new Detector(module)
}
