import { createDetector, DEFAULT_FORMATS, type Barcode } from '@jacksierkstra/barcode-detector'
import { byId, element } from './dom.ts'
import { readable } from './label.ts'
import { greyPixels } from './picture.ts'
import { FORMAT_NAMES } from './results.ts'
import { render, type Distortion, type SymbolData } from './symbol.ts'

const SIDE = 600
const MIDDLE = 128

function distortionOf(form: HTMLFormElement): Distortion {
  const data = new FormData(form)
  const value = (name: string) => Number(data.get(name))
  const contrast = (value('contrast') / 100) * MIDDLE
  return {
    width: SIDE,
    height: SIDE,
    scale: value('scale'),
    angle: value('angle'),
    tilt: value('tilt') / 100,
    blur: value('blur'),
    noise: value('noise'),
    dark: MIDDLE - contrast,
    light: MIDDLE + contrast,
  }
}

function verdictOf(codes: Barcode[], symbol: SymbolData): string {
  if (!codes.length) return 'NOT READ'
  return codes.some(({ format, text }) => format === symbol.format && text === symbol.text) ? 'READ' : 'MISREAD'
}

/** Runs the newest of the requested jobs, one at a time and at most once per frame. */
function latest(job: () => Promise<void>): () => void {
  let wanted = false
  let busy = false
  const run = async () => {
    busy = true
    while (wanted) {
      await new Promise(requestAnimationFrame)
      wanted = false
      await job()
    }
    busy = false
  }
  return () => {
    wanted = true
    if (!busy) void run()
  }
}

/** Lets the visitor distort one symbol until it no longer reads. */
export async function startTorture(symbols: SymbolData[]): Promise<void> {
  const form = byId('torture-form', HTMLFormElement)
  const picker = byId('torture-symbol', HTMLSelectElement)
  const stamp = byId('torture-stamp', HTMLElement)
  const detail = byId('torture-detail', HTMLElement)
  const context = byId('torture-canvas', HTMLCanvasElement).getContext('2d')
  if (!context) throw new Error('could not get a 2D canvas')
  symbols.forEach(({ format, gs1 }, i) => picker.append(element('option', { value: String(i), textContent: `${FORMAT_NAMES[format]}${gs1 ? ' (GS1)' : ''}` })))
  const detector = await createDetector()

  const examine = latest(async () => {
    const symbol = symbols[picker.selectedIndex]
    const image = render(symbol, distortionOf(form))
    context.putImageData(greyPixels(image.data, SIDE, SIDE), 0, 0)
    const start = performance.now()
    const codes = await detector.detect(image, { formats: [...DEFAULT_FORMATS, symbol.format] })
    const duration = performance.now() - start
    const verdict = verdictOf(codes, symbol)
    stamp.textContent = verdict
    stamp.dataset.verdict = verdict
    detail.textContent = `${codes.length ? readable(codes[0].text) : 'nothing found'} · ${duration.toFixed(1)} ms`
  })
  const showValues = () => {
    for (const output of form.querySelectorAll('output')) output.value = byId(output.htmlFor.value, HTMLInputElement).value
  }
  const update = () => {
    showValues()
    examine()
  }
  form.addEventListener('input', update)
  form.addEventListener('reset', () => setTimeout(update)) // The fields change after the event.
  update()
}
