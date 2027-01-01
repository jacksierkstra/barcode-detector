import { BarcodeFormat, DEFAULT_FORMATS, ScanMode, type Region, type ScannerOptions } from '@jacksierkstra/barcode-detector'
import { CAMERA } from './camera.ts'
import { FORMAT_NAMES } from './results.ts'
import { element } from './dom.ts'

export interface Settings {
  scanner: ScannerOptions & { maxFps: number }
  worker: boolean
}

const REGIONS: Record<string, Region | undefined> = {
  half: { x: 0.25, y: 0.25, width: 0.5, height: 0.5 },
  strip: { x: 0, y: 0.35, width: 1, height: 0.3 },
}

/** Puts a checkbox per format in the form. Those that are only read on request start unchecked. */
export function addFormats(parent: HTMLElement): void {
  for (const [name, value] of Object.entries(BarcodeFormat)) {
    const label = element('label')
    label.append(element('input', { type: 'checkbox', name: 'format', value, checked: DEFAULT_FORMATS.includes(value), id: `format-${name}` }), FORMAT_NAMES[value])
    parent.append(label)
  }
}

/** Reads the form. Options at their default are left out, so the shown code has only what matters. */
export function settingsOf(form: HTMLFormElement): Settings {
  const data = new FormData(form)
  const formats = Object.values(BarcodeFormat).filter((format) => data.getAll('format').includes(format))
  const isDefault = formats.length === DEFAULT_FORMATS.length && formats.every((format) => DEFAULT_FORMATS.includes(format))
  const maxSize = Number(data.get('maxSize'))
  const region = REGIONS[String(data.get('region'))]
  return {
    worker: data.has('worker'),
    scanner: {
      ...(data.has('single') && { mode: ScanMode.Single }),
      ...(!isDefault && { formats }),
      ...(region && { region }),
      ...(maxSize && { maxSize }),
      maxFps: Number(data.get('maxFps')),
    },
  }
}

const keyOf = (object: Record<string, string>, value: string) => Object.keys(object).find((key) => object[key] === value)

/** The TypeScript that scans with these settings. */
export function codeFor({ scanner, worker }: Settings): string {
  const { mode, formats, region, maxSize, maxFps } = scanner
  const options = [
    mode && `mode: ScanMode.${keyOf(ScanMode, mode)}`,
    formats && `formats: [${formats.map((format) => `BarcodeFormat.${keyOf(BarcodeFormat, format)}`).join(', ')}]`,
    region && `region: { x: ${region.x}, y: ${region.y}, width: ${region.width}, height: ${region.height} }`,
    maxSize && `maxSize: ${maxSize}`,
    `maxFps: ${maxFps}`,
  ].filter(Boolean)
  const names = [formats && 'BarcodeFormat', 'createDetector', 'EventType', mode && 'ScanMode', 'Scanner'].filter(Boolean)
  return `import { ${names.join(', ')} } from '@jacksierkstra/barcode-detector'

const detector = await createDetector(${worker ? '{ worker: true }' : ''})
const scanner = new Scanner(detector, {
${options.map((option) => `  ${option},`).join('\n')}
})

scanner.addEventListener(EventType.Detect, ({ barcodes }) => {
  for (const { format, text } of barcodes) {
    console.log(format, text)
  }
})

scanner.start(await navigator.mediaDevices.getUserMedia({
  video: {
    facingMode: '${CAMERA.facingMode}',
    width: { ideal: ${CAMERA.width.ideal} },
    height: { ideal: ${CAMERA.height.ideal} },
  },
}))`
}
