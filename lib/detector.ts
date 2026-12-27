import { checkViewOptions, PixelReader, toFrame, type View } from './pixels.ts'
import type { Barcode, DetectOptions, FrameDetector, ImageSource } from './types.ts'
import { formatMask, WasmInstance } from './wasm.ts'

/** Detects on the calling thread. Synchronous alternative to `createDetector` for an already compiled module. */
export class Detector implements FrameDetector {
  #module?: WebAssembly.Module
  #wasm?: WasmInstance
  #pixels = new PixelReader()

  constructor(module: WebAssembly.Module) {
    this.#module = module
  }

  async detect(source: ImageSource, options: DetectOptions = {}): Promise<Barcode[]> {
    const mask = formatMask(options.formats)
    checkViewOptions(options)
    const view = await this.#pixels.read(source, options)
    return toFrame(this.#run(view, mask), view)
  }

  close(): void {
    this.#module = undefined
    this.#wasm = undefined
  }

  // Synchronous, so concurrent `detect` calls can share the instance and its buffers.
  #run({ pixels }: View, mask: number): Barcode[] {
    if (!this.#module) throw new Error('the detector is closed')
    try {
      this.#wasm ??= new WasmInstance(this.#module)
      return this.#wasm.detect(pixels, mask)
    } catch (error) {
      // A trap leaves the instance in an unknown state: the next call starts with a new one.
      if (error instanceof WebAssembly.RuntimeError) this.#wasm = undefined
      throw error
    }
  }
}
