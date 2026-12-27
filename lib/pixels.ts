import type { Barcode, DetectOptions, ImageSource, RawImage, Region } from './types.ts'

const MISMATCH = 'image size, stride and data length do not match, or the image is too large'

export type Pixels = Required<RawImage>

/** Pixels cut from a frame, and how to get back: frame = view * scale + offset. */
export interface View {
  pixels: Pixels
  x: number
  y: number
  scaleX: number
  scaleY: number
}

type ViewOptions = Pick<DetectOptions, 'region' | 'maxSize'>

export function checkViewOptions({ region, maxSize }: ViewOptions): void {
  if (maxSize !== undefined && !(maxSize >= 1)) throw new RangeError('maxSize must be at least 1')
  if (!region) return
  const { x, y, width, height } = region
  // Fractions such as 0.7 + 0.3 may end up just above 1.
  const inside = x >= 0 && y >= 0 && width > 0 && height > 0 && x + width <= 1 + 1e-9 && y + height <= 1 + 1e-9
  if (!inside) throw new RangeError('region must lie within the frame, as fractions from 0 to 1')
}

/** The region in whole pixels, at least one each way. */
function cropOf(width: number, height: number, region: Region = { x: 0, y: 0, width: 1, height: 1 }): Region {
  const x = Math.min(Math.floor(region.x * width), width - 1)
  const y = Math.min(Math.floor(region.y * height), height - 1)
  return {
    x,
    y,
    width: Math.max(1, Math.min(Math.ceil((region.x + region.width) * width), width) - x),
    height: Math.max(1, Math.min(Math.ceil((region.y + region.height) * height), height) - y),
  }
}

export function isRaw(source: ImageSource): source is RawImage | ImageData {
  return !!source && 'data' in source && !!source.data && !!source.width
}

function complete({ data, width, height, stride, channels }: RawImage): Pixels {
  if (!(data instanceof Uint8Array || data instanceof Uint8ClampedArray)) throw new TypeError('pixels must be bytes')
  const row = stride ?? width * 4
  channels ??= row >= width * 4 && data.length >= row * (height - 1) + width * 4 ? 4 : 1
  stride ??= width * channels
  const fits = stride >= width * channels && data.length >= stride * (height - 1) + width * channels
  if (!fits || (channels !== 1 && channels !== 4)) throw new RangeError(MISMATCH)
  return { data, width, height, stride, channels }
}

/** Cuts the region out of raw pixels without copying them. */
export function cropRaw(image: RawImage, region?: Region): View {
  const { data, width, height, stride, channels } = complete(image)
  const crop = cropOf(width, height, region)
  const start = crop.y * stride + crop.x * channels
  const end = start + (crop.height - 1) * stride + crop.width * channels
  const pixels = { data: data.subarray(start, end), width: crop.width, height: crop.height, stride, channels }
  return { pixels, x: crop.x, y: crop.y, scaleX: 1, scaleY: 1 }
}

/** The grey value of the RGBA pixel at `i`, on white paper, as `to_luma` in `src/image.blood` computes it. */
function greyAt(data: Uint8Array | Uint8ClampedArray, i: number): number {
  const grey = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8
  const alpha = data[i + 3]
  return alpha === 255 ? grey : (grey * alpha + 255 * (255 - alpha)) / 255
}

/**
 * Shrinks to grey by a whole factor until the longest side fits. Each pixel averages four from its block:
 * reading the whole block costs more time than the smaller frame saves.
 */
function shrink(view: View, maxSize = Infinity): View {
  const { data, width, height, stride, channels } = view.pixels
  const factor = Math.ceil(Math.max(width, height) / maxSize)
  if (factor <= 1) return view
  const scaleX = Math.min(factor, width)
  const scaleY = Math.min(factor, height)
  const small = { width: Math.floor(width / scaleX), height: Math.floor(height / scaleY) }
  const out = new Uint8Array(small.width * small.height)
  const right = (scaleX >> 1) * channels
  const down = (scaleY >> 1) * stride
  let to = 0
  for (let y = 0; y < small.height; y++) {
    let i = y * scaleY * stride
    for (let x = 0; x < small.width; x++, i += scaleX * channels) {
      const j = i + down
      out[to++] =
        channels === 1
          ? (data[i] + data[i + right] + data[j] + data[j + right]) >> 2
          : (greyAt(data, i) + greyAt(data, i + right) + greyAt(data, j) + greyAt(data, j + right)) >> 2
    }
  }
  return { ...view, pixels: { data: out, ...small, stride: small.width, channels: 1 }, scaleX, scaleY }
}

/** Moves corners found in the view to where they are in the frame. */
export function toFrame(codes: Barcode[], { x, y, scaleX, scaleY }: View): Barcode[] {
  for (const code of codes) code.cornerPoints = code.cornerPoints.map((p) => ({ x: p.x * scaleX + x, y: p.y * scaleY + y }))
  return codes
}

/** Most cameras deliver YUV, whose first plane already is the grey image. */
async function lumaOf(frame: VideoFrame): Promise<Pixels | undefined> {
  if (!/^(I420|I422|I444|NV12)A?$/.test(frame.format ?? '') || !frame.visibleRect) return
  const data = new Uint8Array(frame.allocationSize())
  const { width, height } = frame.visibleRect
  const [{ offset, stride }] = await frame.copyTo(data)
  return { data: data.subarray(offset, offset + stride * (height - 1) + width), width, height, stride, channels: 1 }
}

/** Where drawable sources keep their size in pixels, most specific first. */
const SIZES = [['videoWidth', 'videoHeight'], ['naturalWidth', 'naturalHeight'], ['displayWidth', 'displayHeight'], ['width', 'height']]

function sizeOf(source: CanvasImageSource): { width: number; height: number } {
  const sizes = Object(source) as Record<string, number | undefined>
  for (const [across, down] of SIZES) {
    const width = sizes[across]
    const height = sizes[down]
    if (width && height) return { width, height }
  }
  throw new TypeError('expected an image, a video frame or { data, width, height }')
}

export function isVideoFrame(source: ImageSource): source is VideoFrame {
  return typeof VideoFrame !== 'undefined' && source instanceof VideoFrame
}

/** Turns every kind of source into pixels, reusing one canvas. */
export class PixelReader {
  #canvas?: HTMLCanvasElement | OffscreenCanvas

  async read(source: ImageSource, options: ViewOptions): Promise<View> {
    if (typeof Blob !== 'undefined' && source instanceof Blob) {
      const bitmap = await createImageBitmap(source)
      try {
        return this.#draw(bitmap, options)
      } finally {
        bitmap.close()
      }
    }
    if (isRaw(source)) return shrink(cropRaw(source, options.region), options.maxSize)
    const luma = isVideoFrame(source) ? await lumaOf(source) : undefined
    if (luma) return shrink(cropRaw(luma, options.region), options.maxSize)
    return this.#draw(source as CanvasImageSource, options)
  }

  #draw(source: CanvasImageSource, { region, maxSize = Infinity }: ViewOptions): View {
    const size = sizeOf(source)
    const crop = cropOf(size.width, size.height, region)
    const scale = Math.min(1, maxSize / Math.max(crop.width, crop.height))
    const width = Math.max(1, Math.floor(crop.width * scale))
    const height = Math.max(1, Math.floor(crop.height * scale))
    const context = this.#context(width, height)
    context.clearRect(0, 0, width, height)
    context.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height)
    const { data } = context.getImageData(0, 0, width, height)
    const pixels: Pixels = { data, width, height, stride: width * 4, channels: 4 }
    return { pixels, x: crop.x, y: crop.y, scaleX: crop.width / width, scaleY: crop.height / height }
  }

  #context(width: number, height: number): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D {
    this.#canvas ??= typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(1, 1)
    if (this.#canvas.width !== width) this.#canvas.width = width
    if (this.#canvas.height !== height) this.#canvas.height = height
    const context = this.#canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | null
    if (!context) throw new Error('could not get a 2D canvas')
    return context
  }
}
