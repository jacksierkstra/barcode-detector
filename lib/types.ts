export const BarcodeFormat = {
  Ean13: 'ean_13',
  Ean8: 'ean_8',
  UpcA: 'upc_a',
  Code128: 'code_128',
  QrCode: 'qr_code',
  DataMatrix: 'data_matrix',
  Code39: 'code_39',
  Itf: 'itf',
  Codabar: 'codabar',
  Code93: 'code_93',
  Code11: 'code_11',
} as const
/** What is looked for when `formats` is left out: formats added later must be asked for (ADR-0003). */
export const DEFAULT_FORMATS: readonly BarcodeFormat[] = ['ean_13', 'ean_8', 'upc_a', 'code_128', 'qr_code', 'data_matrix']
export type BarcodeFormat = (typeof BarcodeFormat)[keyof typeof BarcodeFormat]

export const ScanMode = {
  /** Keeps going until the source ends, the timeout passes or `stop` is called. */
  Continuous: 'continuous',
  /** Stops at the first frame with a barcode. */
  Single: 'single',
} as const
export type ScanMode = (typeof ScanMode)[keyof typeof ScanMode]

export interface Point {
  x: number
  y: number
}

export interface Barcode {
  format: BarcodeFormat
  text: string
  /** The payload before text decoding. */
  bytes: Uint8Array
  /** True for GS1-128, GS1 QR and GS1 DataMatrix. `\x1d` separates variable-length fields in `text`. */
  gs1: boolean
  /**
   * Clockwise, in pixels of the original frame, whatever `region` and `maxSize` are. 2D codes start at the
   * symbol's own top left, 1D codes at the image's.
   */
  cornerPoints: Point[]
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

/** One picture. A `<video>` counts as its current frame. */
export type ImageSource = RawImage | ImageData | CanvasImageSource | Blob

/** What a `Scanner` can follow. Any other source is a single frame. */
export type LiveSource = HTMLVideoElement | MediaStream | ReadableStream<ImageSource>

/** Part of the frame, as fractions from 0 to 1. */
export interface Region {
  x: number
  y: number
  width: number
  height: number
}

export interface DetectOptions {
  /** Defaults to `DEFAULT_FORMATS`. All 1D formats together cost about as much as one of them. */
  formats?: readonly BarcodeFormat[]
  /** Looks only at this part of the frame. Defaults to all of it. */
  region?: Region
  /** Shrinks the frame, or its region, until the longest side has at most this many pixels. Small codes can get lost. */
  maxSize?: number
}

export interface ScannerOptions extends DetectOptions {
  /** Defaults to `ScanMode.Continuous`. */
  mode?: ScanMode
  /** The most frames to examine per second. Defaults to 15. */
  maxFps?: number
  /** Continuous mode: how many milliseconds a barcode must be out of view before it is reported again. Defaults to 1000. */
  repeatAfter?: number
  /** Stops after this many milliseconds. Defaults to never. */
  timeout?: number
}

/** Finds barcodes in one image at a time, on this thread or in a worker. */
export interface FrameDetector {
  detect(source: ImageSource, options?: DetectOptions): Promise<Barcode[]>
  /** Frees the memory and ends the worker. Unfinished and later `detect` calls reject. */
  close(): void
}

/** The picture to ask a camera for, in landscape. The browser picks the nearest that it has. */
export interface CameraSize {
  /** Defaults to 1920. */
  width?: number
  /** Defaults to 1080. */
  height?: number
}

export interface ZoomRange {
  min: number
  max: number
  step: number
}

export type WasmSource = string | URL | Response | BufferSource | WebAssembly.Module

export interface DetectorOptions {
  /** Where to get `barcode.wasm`. Defaults to the file next to this module. */
  wasm?: WasmSource
  /** Runs detection in a Web Worker, so it never blocks the page. Browsers only. Defaults to false. */
  worker?: boolean
}
