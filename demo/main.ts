import { StopReason } from '@jacksierkstra/barcode-detector'
import { cameraMessage, openCamera } from './camera.ts'
import { byId, copyButton } from './dom.ts'
import type { Feed } from './feed.ts'
import { printLabel } from './label.ts'
import { Overlay } from './overlay.ts'
import { find, isSample, openFile, openSample } from './picture.ts'
import { Results } from './results.ts'
import { Scene } from './scene.ts'
import { Stage } from './stage.ts'
import type { SymbolData } from './symbol.ts'
import { startTorture } from './torture.ts'
import { addFormats, codeFor, settingsOf } from './tuning.ts'

/** Written by `build.mjs`. Sizes are gzipped bytes. */
interface Data {
  sizes: { wasm: number; js: number }
  symbols: SymbolData[]
}

type SourceName = 'scene' | 'camera' | 'image'

const response = await fetch('./data.json')
if (!response.ok) throw new Error(`could not load the demo data: HTTP ${response.status}`)
const { sizes, symbols } = (await response.json()) as Data

const form = byId('tuning', HTMLFormElement)
const code = byId('code', HTMLElement)
const status = byId('status', HTMLElement)
const speed = byId('speed', HTMLElement)
const again = byId('again', HTMLButtonElement)
const samples = byId('samples', HTMLElement)
const cameraHint = byId('camera-hint', HTMLElement)
const drop = byId('stage', HTMLElement)
const results = new Results(byId('results', HTMLElement), byId('no-results', HTMLElement))

const kilobytes = (bytes: number) => `${Math.round(bytes / 1024)} KB`
byId('size-wasm', HTMLElement).textContent = kilobytes(sizes.wasm)
byId('size-js', HTMLElement).textContent = kilobytes(sizes.js)
byId('phone', HTMLElement).append(printLabel(find(symbols, 'qr_code'), 4))

const STOPPED: Partial<Record<StopReason, string>> = {
  [StopReason.Found]: 'Found, so the scanner stopped.',
  [StopReason.Ended]: 'Done.',
}

/** The latest durations; their median is steadier than any one of them. */
let durations: number[] = []
let source: SourceName = 'scene'

addFormats(byId('formats', HTMLElement))
const stage = new Stage(byId('view', HTMLElement), new Overlay(byId('overlay', HTMLCanvasElement)), settingsOf(form), {
  detected: (barcodes) => results.add(barcodes),
  examined: (duration) => {
    durations = [duration, ...durations].slice(0, 30)
    const median = durations.toSorted((a, b) => a - b)[durations.length >> 1]
    speed.textContent = `${median.toFixed(1)} ms`
  },
  stopped: (reason) => {
    status.textContent = source === 'camera' && reason === StopReason.Ended ? 'The camera stopped.' : (STOPPED[reason] ?? '')
    again.hidden = reason !== StopReason.Found
  },
  failed: (error) => {
    status.textContent = `Scanning failed: ${error instanceof Error ? error.message : error}`
  },
})

function fresh(): void {
  durations = []
  speed.textContent = '–'
  status.textContent = ''
  again.hidden = true
}

function markSource(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-source]')) button.ariaPressed = String(button.dataset.source === source)
  samples.hidden = source !== 'image'
  cameraHint.hidden = source !== 'camera'
}

async function show(name: SourceName, open: () => Feed | Promise<Feed>, explain: (error: unknown) => string): Promise<void> {
  const before = source
  source = name
  fresh()
  results.clear()
  markSource()
  try {
    await stage.show(open)
  } catch (error) {
    source = before
    markSource()
    status.textContent = explain(error)
  }
}

const showScene = () => show('scene', () => new Scene(symbols), String)
const showFile = (file: Blob) => show('image', () => openFile(file), () => 'The browser cannot read this file as an image.')
const OPEN: Record<SourceName, () => Promise<void>> = {
  scene: showScene,
  camera: () => show('camera', openCamera, cameraMessage),
  image: () => show('image', () => openSample('label', symbols), String),
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-source]')) {
  button.addEventListener('click', () => {
    const name = button.dataset.source as SourceName
    if (name !== source) void OPEN[name]()
  })
}
samples.addEventListener('click', ({ target }) => {
  const name = target instanceof HTMLElement ? target.dataset.sample : undefined
  if (isSample(name)) void show('image', () => openSample(name, symbols), String)
})
const picker = byId('file', HTMLInputElement)
picker.addEventListener('change', () => {
  const file = picker.files?.[0]
  if (file) void showFile(file)
  picker.value = '' // So that the same file can be chosen again.
})
const takeFile = (event: Event, files?: FileList) => {
  if (!files?.length) return
  event.preventDefault()
  void showFile(files[0])
}
drop.addEventListener('dragover', (event) => event.preventDefault())
drop.addEventListener('drop', (event) => takeFile(event, event.dataTransfer?.files))
document.addEventListener('paste', (event) => takeFile(event, event.clipboardData?.files))

form.addEventListener('change', ({ target }) => {
  // Without any format there is nothing to look for, so the last one stays on.
  if (target instanceof HTMLInputElement && target.name === 'format' && !form.querySelector('[name=format]:checked')) target.checked = true
  const settings = settingsOf(form)
  code.textContent = codeFor(settings)
  fresh()
  void stage.configure(settings)
})
form.addEventListener('submit', (event) => event.preventDefault())
again.addEventListener('click', () => {
  fresh()
  void stage.restart()
})
code.textContent = codeFor(settingsOf(form))
byId('code-panel', HTMLElement).append(copyButton(() => code.textContent ?? ''))

await Promise.all([showScene(), startTorture(symbols)])
