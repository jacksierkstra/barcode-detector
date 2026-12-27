import { DetectEvent, EventType, FrameEvent, ScanErrorEvent, StopEvent, StopReason, type ScannerListener } from './events.ts'
import { framesOf } from './frames.ts'
import { checkViewOptions } from './pixels.ts'
import { ScanMode, type Barcode, type FrameDetector, type ImageSource, type LiveSource, type ScannerOptions } from './types.ts'
import { formatMask } from './wasm.ts'

/** How much too early a frame may be, in ms. Without it, 15 fps from a 30 fps camera drops to 10 now and then. */
const JITTER = 5
/** Timers with a longer delay fire at once. */
const MAX_DELAY = 2 ** 31 - 1

interface Run {
  controller: AbortController
  failed: boolean
}

type Settings = ScannerOptions & Required<Pick<ScannerOptions, 'mode' | 'maxFps' | 'repeatAfter'>>

function settle(options: ScannerOptions): Settings {
  const { mode = ScanMode.Continuous, maxFps = 15, repeatAfter = 1000, timeout } = options
  formatMask(options.formats)
  checkViewOptions(options)
  if (!Object.values(ScanMode).includes(mode)) throw new TypeError(`unknown scan mode: ${mode}`)
  if (!(maxFps > 0)) throw new RangeError('maxFps must be above 0')
  if (!(repeatAfter >= 0)) throw new RangeError('repeatAfter must be 0 or more')
  if (timeout !== undefined && !(timeout > 0 && timeout <= MAX_DELAY)) throw new RangeError(`timeout must be above 0 and at most ${MAX_DELAY}`)
  return { ...options, mode, maxFps, repeatAfter }
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0 || signal.aborted) return Promise.resolve()
  return new Promise((resolve) => {
    const wake = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', wake)
      resolve()
    }
    const timer = setTimeout(wake, Math.min(ms, MAX_DELAY))
    signal.addEventListener('abort', wake)
  })
}

/** Spaces frames so that their average rate stays below `maxFps`. */
class Pacer {
  #interval: number
  #due = 0

  constructor(maxFps: number) {
    this.#interval = 1000 / maxFps
  }

  frameStarted(now: number): void {
    this.#due = Math.max(this.#due, now) + this.#interval
  }

  wait(signal: AbortSignal): Promise<void> {
    return sleep(this.#due - JITTER - performance.now(), signal)
  }
}

/** Knows which barcodes are in view, so that each is reported once per appearance. */
class Appearances {
  #lastSeen = new Map<string, number>()
  #repeatAfter: number

  constructor(repeatAfter: number) {
    this.#repeatAfter = repeatAfter
  }

  /** Takes the barcodes of a frame and returns those that just came into view. */
  update(barcodes: Barcode[], now: number): Barcode[] {
    const current = new Map(barcodes.map((code) => [`${code.format} ${code.text}`, code]))
    // Only a frame without the barcode can end its appearance; time alone would repeat it at a low frame rate.
    for (const [key, seen] of this.#lastSeen) if (!current.has(key) && now - seen >= this.#repeatAfter) this.#lastSeen.delete(key)
    const fresh = [...current].filter(([key]) => !this.#lastSeen.has(key)).map(([, code]) => code)
    for (const key of current.keys()) this.#lastSeen.set(key, now)
    return fresh
  }
}

// Narrows what `EventTarget` accepts to the scanner's own events, without any code.
export interface Scanner {
  addEventListener<T extends EventType>(type: T, listener: ScannerListener<T> | null, options?: AddEventListenerOptions | boolean): void
  removeEventListener<T extends EventType>(type: T, listener: ScannerListener<T> | null, options?: EventListenerOptions | boolean): void
}

/** Follows a source and reports barcodes as events. */
export class Scanner extends EventTarget {
  #detector: FrameDetector
  #settings: Settings
  #run?: Run

  constructor(detector: FrameDetector, options: ScannerOptions = {}) {
    super()
    this.#detector = detector
    this.#settings = settle(options)
  }

  get running(): boolean {
    return this.#run !== undefined
  }

  /**
   * Starts a run. Results and failures arrive as events. The caller keeps the source: a camera stays on when the
   * run stops. Only a `ReadableStream` is used up: it is cancelled, and its frames are closed.
   */
  start(source: ImageSource | LiveSource): void {
    if (this.#run) throw new Error('the scanner is already running')
    const run: Run = { controller: new AbortController(), failed: false }
    this.#run = run
    const { timeout } = this.#settings
    if (timeout !== undefined) {
      const timer = setTimeout(() => this.#finish(run, StopReason.Timeout), timeout)
      run.controller.signal.addEventListener('abort', () => clearTimeout(timer))
    }
    void this.#follow(source, run)
  }

  /** Ends the run, if there is one. A frame that is still being examined is not reported. */
  stop(): void {
    if (this.#run) this.#finish(this.#run, StopReason.Stopped)
  }

  async #follow(source: ImageSource | LiveSource, run: Run): Promise<void> {
    const { signal } = run.controller
    const pacer = new Pacer(this.#settings.maxFps)
    const appearances = new Appearances(this.#settings.repeatAfter)
    try {
      for await (const frame of framesOf(source, { signal, pace: () => pacer.wait(signal) })) {
        const started = performance.now()
        pacer.frameStarted(started)
        let barcodes: Barcode[]
        try {
          barcodes = await this.#detector.detect(frame.image, this.#settings)
        } finally {
          frame.close()
        }
        if (signal.aborted) return
        this.dispatchEvent(new FrameEvent(barcodes, performance.now() - started))
        if (!signal.aborted) this.#report(barcodes, appearances, run)
      }
      this.#finish(run, StopReason.Ended)
    } catch (error) {
      this.#fail(run, error)
    }
  }

  #report(barcodes: Barcode[], appearances: Appearances, run: Run): void {
    const single = this.#settings.mode === ScanMode.Single
    const news = single ? barcodes : appearances.update(barcodes, performance.now())
    if (!news.length) return
    this.dispatchEvent(new DetectEvent(news))
    if (single) this.#finish(run, StopReason.Found)
  }

  #fail(run: Run, error: unknown): void {
    if (this.#run !== run) return
    // A listener may call `stop`; the reason is still the error.
    run.failed = true
    this.dispatchEvent(new ScanErrorEvent(error))
    this.#finish(run, StopReason.Error)
  }

  #finish(run: Run, reason: StopReason): void {
    if (this.#run !== run) return
    this.#run = undefined
    run.controller.abort()
    this.dispatchEvent(new StopEvent(run.failed ? StopReason.Error : reason))
  }
}
