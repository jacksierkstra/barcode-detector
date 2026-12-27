import { checkViewOptions, cropRaw, isRaw, isVideoFrame, toFrame, type View } from './pixels.ts'
import type { Barcode, DetectOptions, FrameDetector, ImageSource } from './types.ts'
import type { Job, Reply, Request } from './worker.ts'

interface Parcel {
  source: ImageSource
  options: DetectOptions
  transfer: Transferable[]
  /** Set when the region was already cut out here. */
  view?: View
}

/** Packs a source for the worker. Whatever the caller passed in stays usable. */
async function pack(source: ImageSource, options: DetectOptions): Promise<Parcel> {
  if (isRaw(source)) {
    const view = cropRaw(source, options.region)
    const data = view.pixels.data.slice()
    return { source: { ...view.pixels, data }, options: { ...options, region: undefined }, transfer: [data.buffer], view }
  }
  if (source instanceof Blob) return { source, options, transfer: [] }
  const copy = isVideoFrame(source) ? source.clone() : await createImageBitmap(source as ImageBitmapSource)
  return { source: copy, options, transfer: [copy] }
}

/** Detects in a worker. */
export class WorkerDetector implements FrameDetector {
  #worker: Worker
  #jobs = new Map<number, { resolve(codes: Barcode[]): void; reject(error: unknown): void }>()
  #lastId = 0
  #failure?: Error

  private constructor(worker: Worker) {
    this.#worker = worker
    worker.addEventListener('message', ({ data }: MessageEvent<Reply>) => this.#settle(data))
    worker.addEventListener('error', (event) => this.#end(workerError(event)))
    worker.addEventListener('messageerror', () => this.#end(new Error('the barcode worker could not read a message')))
  }

  static async start(module: WebAssembly.Module): Promise<WorkerDetector> {
    if (typeof Worker === 'undefined') throw new TypeError('this environment has no Web Worker')
    // Bundlers look for exactly this form.
    const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
    try {
      await new Promise<void>((resolve, reject) => {
        worker.addEventListener('message', () => resolve(), { once: true })
        worker.addEventListener('error', (event) => reject(workerError(event)), { once: true })
        worker.postMessage(module satisfies Request)
      })
    } catch (error) {
      worker.terminate()
      throw error
    }
    return new WorkerDetector(worker)
  }

  async detect(source: ImageSource, options: DetectOptions = {}): Promise<Barcode[]> {
    checkViewOptions(options)
    const { transfer, view, ...parcel } = await pack(source, options)
    if (this.#failure) {
      if ('close' in parcel.source) parcel.source.close()
      throw this.#failure
    }
    const id = ++this.#lastId
    const codes = await new Promise<Barcode[]>((resolve, reject) => {
      this.#worker.postMessage({ id, ...parcel } satisfies Job, transfer)
      this.#jobs.set(id, { resolve, reject })
    })
    return view ? toFrame(codes, view) : codes
  }

  close(): void {
    this.#end(new Error('the detector is closed'))
  }

  #settle(reply: Reply): void {
    if (reply === 'ready') return
    const job = this.#jobs.get(reply.id)
    this.#jobs.delete(reply.id)
    if ('error' in reply) job?.reject(reply.error)
    else job?.resolve(reply.codes)
  }

  #end(failure: Error): void {
    this.#failure ??= failure
    this.#worker.terminate()
    for (const job of this.#jobs.values()) job.reject(this.#failure)
    this.#jobs.clear()
  }
}

function workerError(event: ErrorEvent): Error {
  return new Error(`the barcode worker failed: ${event.message || 'its script could not be loaded'}`)
}
