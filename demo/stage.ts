import { createDetector, EventType, Scanner, StopReason, type Barcode, type FrameDetector } from '@jacksierkstra/barcode-detector'
import type { Feed } from './feed.ts'
import type { Overlay } from './overlay.ts'
import type { Settings } from './tuning.ts'

export interface StageListener {
  detected(barcodes: Barcode[]): void
  /** Milliseconds from frame to answer. */
  examined(duration: number): void
  /** The run is over by itself. */
  stopped(reason: StopReason): void
  failed(error: unknown): void
}

/** Shows one feed at a time and scans it with the current settings. */
export class Stage {
  #view: HTMLElement
  #overlay: Overlay
  #listener: StageListener
  #settings: Settings
  #detector?: { worker: boolean; ready: Promise<FrameDetector> }
  #feed?: Feed
  #scanner?: Scanner
  #opening = 0
  #restarts = 0

  constructor(view: HTMLElement, overlay: Overlay, settings: Settings, listener: StageListener) {
    this.#view = view
    this.#overlay = overlay
    this.#settings = settings
    this.#listener = listener
  }

  /** Replaces the feed. Returns false when a later call won; on failure the old feed stays. */
  async show(open: () => Feed | Promise<Feed>): Promise<boolean> {
    const turn = ++this.#opening
    const feed = await open()
    if (turn !== this.#opening) {
      feed.close()
      return false
    }
    this.#halt()
    this.#feed?.close()
    this.#feed?.element.remove()
    this.#feed = feed
    this.#view.prepend(feed.element)
    await this.restart()
    return true
  }

  configure(settings: Settings): Promise<void> {
    this.#settings = settings
    return this.restart()
  }

  async restart(): Promise<void> {
    const turn = ++this.#restarts
    this.#halt()
    try {
      const detector = await this.#detectorFor(this.#settings.worker)
      if (turn === this.#restarts && this.#feed) this.#scan(detector, this.#feed)
    } catch (error) {
      if (turn === this.#restarts) this.#listener.failed(error)
    }
  }

  #halt(): void {
    const scanner = this.#scanner
    this.#scanner = undefined
    scanner?.stop()
  }

  #detectorFor(worker: boolean): Promise<FrameDetector> {
    if (this.#detector?.worker !== worker) {
      this.#detector?.ready.then((old) => old.close(), () => {})
      this.#detector = { worker, ready: createDetector({ worker }) }
    }
    return this.#detector.ready
  }

  #scan(detector: FrameDetector, feed: Feed): void {
    const options = this.#settings.scanner
    const scanner = new Scanner(detector, options)
    const draw = (barcodes: Barcode[]) => {
      const size = feed.size()
      this.#view.style.setProperty('--ratio', String(size.width / size.height))
      this.#overlay.draw(barcodes, size, options.region)
    }
    // A run that was replaced has nothing more to say.
    const current = () => this.#scanner === scanner
    scanner.addEventListener(EventType.Frame, ({ barcodes, duration }) => {
      if (!current()) return
      draw(barcodes)
      this.#listener.examined(duration)
    })
    scanner.addEventListener(EventType.Detect, ({ barcodes }) => current() && this.#listener.detected(barcodes))
    scanner.addEventListener(EventType.Error, ({ error }) => current() && this.#listener.failed(error))
    scanner.addEventListener(EventType.Stop, ({ reason }) => {
      if (!current()) return
      feed.hold()
      if (reason !== StopReason.Error) this.#listener.stopped(reason)
    })
    this.#scanner = scanner
    draw([])
    scanner.start(feed.source(options.maxFps))
  }
}
