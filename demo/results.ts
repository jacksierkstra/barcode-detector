import type { Barcode, BarcodeFormat } from '@jacksierkstra/barcode-detector'
import { copyButton, element } from './dom.ts'
import { readable } from './label.ts'

const MOST = 40

export const FORMAT_NAMES: Record<BarcodeFormat, string> = {
  ean_13: 'EAN-13',
  ean_8: 'EAN-8',
  upc_a: 'UPC-A',
  code_128: 'Code 128',
  qr_code: 'QR Code',
  data_matrix: 'Data Matrix',
  code_39: 'Code 39',
  itf: 'Interleaved 2 of 5',
  codabar: 'Codabar',
  code_93: 'Code 93',
  code_11: 'Code 11',
}

/** The list of what was read, newest first, each code once. */
export class Results {
  #list: HTMLElement
  #empty: HTMLElement
  #rows = new Map<string, HTMLElement>()

  constructor(list: HTMLElement, empty: HTMLElement) {
    this.#list = list
    this.#empty = empty
  }

  add(barcodes: Barcode[]): void {
    for (const barcode of barcodes) {
      const key = `${barcode.format} ${barcode.text}`
      if (this.#rows.has(key)) continue
      const row = rowOf(barcode)
      this.#rows.set(key, row)
      this.#list.prepend(row)
    }
    for (const [key, row] of this.#rows) {
      if (this.#rows.size <= MOST) break
      row.remove()
      this.#rows.delete(key)
    }
    this.#empty.hidden = this.#rows.size > 0
  }

  clear(): void {
    this.#rows.clear()
    this.#list.replaceChildren()
    this.#empty.hidden = false
  }
}

function rowOf({ format, text, gs1 }: Barcode): HTMLElement {
  const name = element('span', { className: 'format', textContent: FORMAT_NAMES[format] })
  if (gs1) name.append(' ', element('b', { textContent: 'GS1' }))
  const row = element('li')
  row.append(name, textOf(text), copyButton(() => text))
  return row
}

/** What a stranger's barcode says is only shown. Web addresses become links, which the visitor may follow. */
function textOf(text: string): HTMLElement {
  if (/^https?:\/\/\S+$/i.test(text) && URL.canParse(text)) {
    return element('a', { className: 'text', textContent: text, href: text, target: '_blank', rel: 'noopener noreferrer nofollow' })
  }
  return element('span', { className: 'text', textContent: readable(text) })
}
