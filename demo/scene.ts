import { canvasOf, type Feed, type Size } from './feed.ts'
import { printLabel } from './label.ts'
import type { SymbolData } from './symbol.ts'

const SIZE: Size = { width: 1280, height: 720 }
const CARDBOARD = '#c8a67a'
const TAPE = '#d8bd97'

interface Place {
  format: SymbolData['format']
  x: number
  y: number
  scale: number
  /** Degrees per second, all the way round. Without it a label only rocks: 1D codes need nearly straight rows. */
  spin?: number
}

const PLACES: Place[] = [
  { format: 'ean_13', x: 205, y: 180, scale: 2.5 },
  { format: 'qr_code', x: 625, y: 190, scale: 7, spin: 14 },
  { format: 'upc_a', x: 1060, y: 180, scale: 2.5 },
  { format: 'code_128', x: 290, y: 530, scale: 2.5 },
  { format: 'data_matrix', x: 765, y: 540, scale: 9, spin: -18 },
  { format: 'ean_8', x: 1075, y: 540, scale: 3 },
]

/** Labels drifting over cardboard, with one code of every default format. */
export class Scene implements Feed {
  element: HTMLCanvasElement
  #context: CanvasRenderingContext2D
  #labels: (Place & { print: HTMLCanvasElement })[]
  #still = matchMedia('(prefers-reduced-motion: reduce)')
  #observer: IntersectionObserver
  #visible = false
  #held = false
  #request = 0
  #time = 0
  #last = 0
  #waiting: (() => void)[] = []

  constructor(symbols: SymbolData[]) {
    const { canvas, context } = canvasOf(SIZE)
    this.element = canvas
    this.#context = context
    this.#labels = PLACES.map((place) => {
      const symbol = symbols.find(({ format }) => format === place.format)
      if (!symbol) throw new Error(`no symbol for ${place.format}`)
      return { ...place, print: printLabel(symbol, place.scale) }
    })
    this.#draw()
    // Out of sight it stands still, and so does the scanner that waits for its frames.
    this.#observer = new IntersectionObserver((entries) => {
      // Several changes can arrive at once, the newest last.
      this.#visible = entries[entries.length - 1].isIntersecting
      this.#move()
    })
    this.#observer.observe(canvas)
  }

  size(): Size {
    return SIZE
  }

  source(maxFps: number): ReadableStream<ImageBitmap> {
    this.#held = false
    this.#move()
    let cancelled = false
    let due = 0
    return new ReadableStream<ImageBitmap>({
      pull: async (controller) => {
        do await this.#nextDrawing()
        while (performance.now() < due && !cancelled)
        due = performance.now() + 1000 / maxFps - 5
        const frame = await createImageBitmap(this.element)
        if (cancelled) frame.close()
        else controller.enqueue(frame)
      },
      cancel: () => {
        cancelled = true
      },
    }, { highWaterMark: 0 })
  }

  hold(): void {
    this.#held = true
    this.#move()
  }

  close(): void {
    this.hold()
    this.#observer.disconnect()
  }

  #nextDrawing(): Promise<void> {
    return new Promise((resolve) => this.#waiting.push(resolve))
  }

  /** Runs the animation exactly while it is visible and not held. */
  #move(): void {
    cancelAnimationFrame(this.#request)
    if (this.#held || !this.#visible) return
    this.#last = performance.now()
    this.#request = requestAnimationFrame(this.#tick)
  }

  #tick = (now: number): void => {
    // A page that was hidden goes on where it was.
    if (!this.#still.matches) this.#time += Math.min(Math.max(now - this.#last, 0), 100) / 1000
    this.#last = now
    this.#draw()
    for (const wake of this.#waiting.splice(0)) wake()
    this.#request = requestAnimationFrame(this.#tick)
  }

  #draw(): void {
    const context = this.#context
    context.fillStyle = CARDBOARD
    context.fillRect(0, 0, SIZE.width, SIZE.height)
    context.fillStyle = TAPE
    context.fillRect(0, 330, SIZE.width, 70)
    this.#labels.forEach(({ x, y, spin, print }, i) => {
      const phase = this.#time * 0.5 + i * 1.7
      const degrees = spin ? 12 + spin * this.#time : 4 * Math.sin(phase * 1.3)
      context.save()
      context.translate(x + 16 * Math.sin(phase), y + 12 * Math.cos(phase * 0.8))
      context.rotate((degrees * Math.PI) / 180)
      context.shadowColor = 'rgb(0 0 0 / 35%)'
      context.shadowBlur = 10
      context.shadowOffsetY = 4
      context.drawImage(print, -print.width / 2, -print.height / 2)
      context.restore()
    })
  }
}
