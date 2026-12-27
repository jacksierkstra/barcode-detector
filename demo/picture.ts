import { canvasOf, type Feed } from './feed.ts'
import { INK, PAPER, printLabel } from './label.ts'
import { render, type Distortion, type SymbolData } from './symbol.ts'

/** Canvases much larger than this fail on phones. */
const MAX_SIDE = 3000

/** Shows and scans a picture. Closes the bitmap. */
function pictureOf(image: ImageBitmap | HTMLCanvasElement): Feed {
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
  const { canvas, context } = canvasOf({ width: Math.round(image.width * scale), height: Math.round(image.height * scale) })
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  if (image instanceof ImageBitmap) image.close()
  return { element: canvas, size: () => canvas, source: () => canvas, hold: () => {}, close: () => {} }
}

export async function openFile(file: Blob): Promise<Feed> {
  return pictureOf(await createImageBitmap(file))
}

function distorted(symbol: SymbolData, distortion: Distortion): HTMLCanvasElement {
  const { data, width, height } = render(symbol, distortion)
  const { canvas, context } = canvasOf({ width, height })
  context.putImageData(greyPixels(data, width, height), 0, 0)
  return canvas
}

export function greyPixels(grey: Uint8Array, width: number, height: number): ImageData {
  const pixels = new ImageData(width, height)
  grey.forEach((value, i) => pixels.data.set([value, value, value, 255], i * 4))
  return pixels
}

function shippingLabel(symbols: SymbolData[]): HTMLCanvasElement {
  const { canvas, context } = canvasOf({ width: 900, height: 1100 })
  const print = (symbol: SymbolData, scale: number, x: number, y: number) => context.drawImage(printLabel(symbol, scale), x, y)
  const line = (text: string, size: number, x: number, y: number) => {
    context.font = `bold ${size}px system-ui, sans-serif`
    context.fillText(text, x, y)
  }
  context.fillStyle = PAPER
  context.fillRect(0, 0, 900, 1100)
  context.fillStyle = INK
  for (const y of [20, 300, 660, 1072]) context.fillRect(20, y, 860, 8)
  line('SHIP TO', 22, 50, 70)
  line('Sample Receiver', 44, 50, 130)
  line('1 Example Street', 34, 50, 180)
  line('Anytown', 34, 50, 225)
  line('CONTENT', 22, 50, 350)
  line('TRACK', 22, 520, 350)
  print(find(symbols, 'data_matrix', true), 11, 80, 370)
  print(find(symbols, 'qr_code'), 7, 530, 370)
  line('SSCC', 22, 50, 710)
  print(find(symbols, 'code_128', true), 4, 90, 760)
  return canvas
}

export function find(symbols: SymbolData[], format: SymbolData['format'], gs1 = false): SymbolData {
  const found = symbols.find((symbol) => symbol.format === format && symbol.gs1 === gs1)
  if (!found) throw new Error(`no ${format} symbol`)
  return found
}

export const SAMPLES = {
  label: shippingLabel,
  tilted: (symbols) => distorted(find(symbols, 'qr_code'), { width: 900, height: 700, scale: 11, angle: 24, tilt: 0.12, dark: 40, light: 215, noise: 14 }),
  faint: (symbols) => distorted(find(symbols, 'ean_13'), { width: 900, height: 600, scale: 6, angle: 5, dark: 120, light: 165, noise: 6 }),
} satisfies Record<string, (symbols: SymbolData[]) => HTMLCanvasElement>

export type SampleName = keyof typeof SAMPLES

export function isSample(name: string | undefined): name is SampleName {
  return name !== undefined && name in SAMPLES
}

export function openSample(name: SampleName, symbols: SymbolData[]): Feed {
  return pictureOf(SAMPLES[name](symbols))
}
