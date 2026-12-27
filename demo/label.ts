import { canvasOf, type Size } from './feed.ts'
import { modules, type SymbolData } from './symbol.ts'

export const INK = '#141414'
export const PAPER = '#fff'
const CAPTION = 26

/** Barcode text for people: control characters such as the GS1 separator become visible signs. */
export function readable(text: string): string {
  return text.replace(/[\x00-\x1f]/g, (c) => String.fromCharCode(0x2400 + c.charCodeAt(0)))
}

/** Prints a symbol on white paper, with its quiet zone and, for 1D codes, the text below. */
export function printLabel(symbol: SymbolData, scale: number): HTMLCanvasElement {
  const { grid, cols, rows, linear, quiet } = modules(symbol)
  const border = quiet * scale
  const top = linear ? 18 : border
  const size: Size = { width: cols * scale + 2 * border, height: rows * scale + 2 * top + (linear ? CAPTION : 0) }
  const { canvas, context } = canvasOf(size)
  context.fillStyle = PAPER
  context.fillRect(0, 0, size.width, size.height)
  context.fillStyle = INK
  for (let y = 0; y < rows; y++) {
    const row = grid[linear ? 0 : y]
    for (let x = 0; x < cols; x++) if (row[x]) context.fillRect(border + x * scale, top + y * scale, scale, scale)
  }
  if (linear) {
    context.font = '20px ui-monospace, Menlo, Consolas, monospace'
    context.textAlign = 'center'
    context.fillText(readable(symbol.text), size.width / 2, size.height - 14)
  }
  return canvas
}
