// Compiled, never run: `tsc -p test` checks the published types the way a consumer sees them.
import {
  BarcodeFormat, createDetector, EventType, openCamera, ScanMode, Scanner, setZoom, StopReason, zoomRange,
  type Barcode, type FrameDetector, type ScannerOptions, type ZoomRange,
} from '@jacksierkstra/barcode-detector'

const options: ScannerOptions = {
  mode: ScanMode.Single,
  formats: [BarcodeFormat.Ean13, BarcodeFormat.QrCode],
  region: { x: 0, y: 0.25, width: 1, height: 0.5 },
  maxSize: 960,
  maxFps: 10,
  timeout: 10_000,
}
const detector: FrameDetector = await createDetector({ worker: true })
const scanner = new Scanner(detector, options)

scanner.addEventListener(EventType.Detect, ({ barcodes }) => barcodes satisfies Barcode[], { once: true })
scanner.addEventListener(EventType.Frame, ({ duration }) => duration satisfies number)
scanner.addEventListener(EventType.Error, { handleEvent: ({ error }) => console.error(error) })
scanner.addEventListener(EventType.Stop, ({ reason, type: name }) => {
  reason satisfies StopReason
  name satisfies 'stop'
  // @ts-expect-error not a stop reason
  if (reason === 'finished') return
})
const camera: MediaStream = await openCamera({ width: 1280 })
zoomRange(camera) satisfies ZoomRange | undefined
await setZoom(camera, 2) satisfies number
scanner.start(camera)
scanner.start(document.createElement('video'))
scanner.start(new ReadableStream<VideoFrame>())
scanner.start({ data: new Uint8Array(1), width: 1, height: 1 })

// @ts-expect-error not an event of the scanner
scanner.addEventListener('detcet', () => {})
// @ts-expect-error only `Stop` has a reason
scanner.addEventListener(EventType.Detect, ({ reason }) => reason)
// @ts-expect-error not a format
new Scanner(detector, { formats: ['ean13'] })
// @ts-expect-error not a mode
new Scanner(detector, { mode: 'once' })
// @ts-expect-error not a source
scanner.start('camera')
