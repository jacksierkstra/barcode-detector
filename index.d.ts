export type BarcodeFormat = 'ean_13' | 'ean_8' | 'upc_a' | 'code_128' | 'qr_code' | 'data_matrix'

export interface Barcode {
  format: BarcodeFormat
  text: string
  /** The payload before text decoding. */
  bytes: Uint8Array
  /** True for GS1-128, GS1 QR and GS1 DataMatrix. `\x1d` separates variable-length fields in `text`. */
  gs1: boolean
  /** Clockwise, in pixels. 2D codes start at the symbol's own top left, 1D codes at the image's. */
  cornerPoints: { x: number; y: number }[]
}

export interface RawImage {
  data: Uint8Array | Uint8ClampedArray
  width: number
  height: number
  /** Bytes per row; defaults to `width * channels`. */
  stride?: number
  /** 1 for grey, 4 for RGBA; inferred from the size of `data` when left out. */
  channels?: 1 | 4
}

export type ImageSource = RawImage | ImageData | CanvasImageSource | Blob
export type FrameSource = HTMLVideoElement | MediaStream | ReadableStream<ImageSource>

export interface DetectOptions {
  /** Fewer formats is faster. Defaults to all. */
  formats?: BarcodeFormat[]
}

export const FORMATS: BarcodeFormat[]

export class Detector {
  constructor(module: WebAssembly.Module)
  detect(source: ImageSource, options?: DetectOptions): Promise<Barcode[]>
  scan(source: FrameSource, options?: DetectOptions & { signal?: AbortSignal }): AsyncGenerator<Barcode[], void, void>
}

export function createDetector(source?: string | URL | Response | BufferSource | WebAssembly.Module): Promise<Detector>
