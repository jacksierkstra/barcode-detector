/** Format names by id, as `src/root.blood` numbers them. */
export const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'code_128', 'qr_code', 'data_matrix']
const QR = 4
const FLAG_GS1 = 1
const FLAG_KANJI = 2
const NO_ECI = 0xffffffff
const OUTPUT_FULL = -2

const latin1 = (bytes) => {
  let text = ''
  for (const b of bytes) text += String.fromCharCode(b)
  return text
}

const ECI = {
  20: 'shift_jis', 21: 'windows-1250', 22: 'windows-1251', 23: 'windows-1252', 24: 'windows-1256',
  25: 'utf-16be', 26: 'utf-8', 28: 'big5', 29: 'gb18030', 30: 'euc-kr',
}

function decodeText(bytes, id, flags, eci) {
  let label = ECI[eci] ?? (eci >= 4 && eci <= 18 ? `iso-8859-${eci - 2}` : undefined)
  // QR without an ECI is officially Latin-1, but in practice UTF-8.
  if (eci === NO_ECI && id === QR) label = flags & FLAG_KANJI ? 'shift_jis' : 'utf-8'
  if (label) {
    try {
      return new TextDecoder(label, { fatal: true, ignoreBOM: true }).decode(bytes)
    } catch {}
  }
  return latin1(bytes)
}

function formatMask(formats) {
  if (!formats) return (1 << FORMATS.length) - 1
  let mask = 0
  for (const name of formats) {
    const id = FORMATS.indexOf(name)
    if (id < 0) throw new TypeError(`unknown barcode format: ${name}`)
    mask |= 1 << id
  }
  return mask
}

async function compile(source) {
  if (source instanceof WebAssembly.Module) return source
  if (source instanceof ArrayBuffer || ArrayBuffer.isView(source)) return WebAssembly.compile(source)
  if (source instanceof URL && source.protocol === 'file:') {
    const { readFile } = await import('node:fs/promises')
    return WebAssembly.compile(await readFile(source))
  }
  const response = source instanceof Response ? source : await fetch(source)
  if (!response.ok) throw new Error(`could not load the barcode module: HTTP ${response.status}`)
  return WebAssembly.compile(await response.arrayBuffer())
}

/** Loads the module: from a URL, bytes, a `Response` or a compiled `WebAssembly.Module`. */
export async function createDetector(source = new URL('./dist/barcode.wasm', import.meta.url)) {
  return new Detector(await compile(source))
}

export class Detector {
  #module
  #wasm
  #input = { ptr: 0, size: 0 }
  #output = { ptr: 0, size: 0 }
  #canvas

  /** Synchronous alternative to `createDetector` for an already compiled module. */
  constructor(module) {
    this.#module = module
  }

  /** Finds barcodes in one image, video frame or raw pixel buffer. */
  async detect(source, { formats } = {}) {
    const mask = formatMask(formats)
    if (typeof Blob !== 'undefined' && source instanceof Blob) {
      const bitmap = await createImageBitmap(source)
      try {
        return this.#run(this.#draw(bitmap), mask)
      } finally {
        bitmap.close()
      }
    }
    if (source?.data && source.width) return this.#run(source, mask)
    return this.#run((await lumaOf(source)) ?? this.#draw(source), mask)
  }

  /**
   * Yields the barcodes of each frame that has any, always continuing with the newest frame.
   * Takes a playing `<video>`, a camera `MediaStream`, or a `ReadableStream` of anything `detect` takes.
   */
  async *scan(source, { formats, signal } = {}) {
    formatMask(formats)
    const frames = source instanceof ReadableStream ? newestOf(source, signal) : videoFrames(source, signal)
    for await (const frame of frames) {
      let codes
      try {
        codes = await this.detect(frame, { formats })
      } finally {
        frame.close?.()
      }
      if (signal?.aborted) return
      if (codes.length) yield codes
    }
  }

  #draw(source) {
    const width = source?.videoWidth || source?.naturalWidth || source?.displayWidth || source?.width
    const height = source?.videoHeight || source?.naturalHeight || source?.displayHeight || source?.height
    if (!width || !height) throw new TypeError('expected an image, a video frame or { data, width, height }')
    if (!this.#canvas) {
      this.#canvas = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(1, 1)
    }
    if (this.#canvas.width !== width) this.#canvas.width = width
    if (this.#canvas.height !== height) this.#canvas.height = height
    const context = this.#canvas.getContext('2d', { willReadFrequently: true })
    context.clearRect(0, 0, width, height)
    context.drawImage(source, 0, 0, width, height)
    return context.getImageData(0, 0, width, height)
  }

  #reserve(buffer, size) {
    if (buffer.size >= size) return buffer.ptr
    if (buffer.ptr) this.#wasm.blood_free(buffer.ptr, buffer.size)
    buffer.size = 0
    buffer.ptr = this.#wasm.blood_alloc(size, 16) >>> 0
    if (!buffer.ptr) throw new RangeError('out of WebAssembly memory')
    buffer.size = size
    return buffer.ptr
  }

  // Synchronous from here on, so concurrent `detect` calls can share the buffers.
  #run({ data, width, height, stride, channels }, mask) {
    channels ??= data.length >= (stride ?? width * 4) * (height - 1) + width * 4 && (stride ?? width * 4) >= width * 4 ? 4 : 1
    stride ??= width * channels
    if (!(data instanceof Uint8Array || data instanceof Uint8ClampedArray)) throw new TypeError('pixels must be bytes')
    try {
      if (!this.#wasm) {
        this.#wasm = new WebAssembly.Instance(this.#module, {}).exports
        this.#wasm.__wasm_call_ctors?.()
      }
      const input = this.#reserve(this.#input, data.length)
      new Uint8Array(this.#wasm.memory.buffer).set(data, input)
      for (let size = this.#output.size || 16384; ; size *= 4) {
        const output = this.#reserve(this.#output, size)
        const count = this.#wasm.bd_detect(input, data.length, width, height, stride, channels, mask, output, size)
        if (count === OUTPUT_FULL) continue
        if (count < 0) throw new RangeError('image size, stride and data length do not match, or the image is too large')
        return readResults(new DataView(this.#wasm.memory.buffer, output, size), count)
      }
    } catch (error) {
      // A trap leaves the instance in an unknown state: the next call starts with a new one.
      if (error instanceof WebAssembly.RuntimeError) {
        this.#wasm = undefined
        this.#input = { ptr: 0, size: 0 }
        this.#output = { ptr: 0, size: 0 }
      }
      throw error
    }
  }
}

function readResults(view, count) {
  const results = []
  for (let at = 0; results.length < count; ) {
    const id = view.getUint8(at)
    const flags = view.getUint8(at + 1)
    const eci = view.getUint32(at + 4, true)
    const cornerPoints = [0, 1, 2, 3].map((i) => ({
      x: view.getFloat32(at + 8 + i * 8, true),
      y: view.getFloat32(at + 12 + i * 8, true),
    }))
    const length = view.getUint32(at + 40, true)
    const bytes = new Uint8Array(view.buffer, view.byteOffset + at + 44, length).slice()
    results.push({ format: FORMATS[id], text: decodeText(bytes, id, flags, eci), bytes, gs1: (flags & FLAG_GS1) !== 0, cornerPoints })
    at += 44 + ((length + 3) & ~3)
  }
  return results
}

/** Most cameras deliver YUV, whose first plane already is the grey image. */
async function lumaOf(frame) {
  if (typeof VideoFrame === 'undefined' || !(frame instanceof VideoFrame)) return
  if (!/^(I420|I422|I444|NV12)A?$/.test(frame.format ?? '')) return
  const data = new Uint8Array(frame.allocationSize())
  const [{ offset, stride }] = await frame.copyTo(data)
  const { width, height } = frame.visibleRect
  return { data: data.subarray(offset, offset + stride * (height - 1) + width), width, height, stride, channels: 1 }
}

async function* newestOf(stream, signal) {
  const reader = stream.getReader()
  let newest, failure, wake
  let done = false
  const stop = () => {
    done = true
    wake?.()
  }
  signal?.addEventListener('abort', stop)
  const pump = (async () => {
    while (!done) {
      const next = await reader.read()
      if (next.done) break
      newest?.close?.()
      newest = next.value
      if (done) break
      wake?.()
    }
  })().catch((error) => (failure = error)).finally(stop)
  try {
    while (!signal?.aborted) {
      if (newest) {
        const frame = newest
        newest = undefined
        yield frame
      } else if (done) {
        break
      } else {
        await new Promise((resolve) => (wake = resolve))
      }
    }
    if (failure && !signal?.aborted) throw failure
  } finally {
    signal?.removeEventListener('abort', stop)
    done = true
    await reader.cancel().catch(() => {})
    await pump
    newest?.close?.()
  }
}

async function* videoFrames(source, signal) {
  const own = typeof MediaStream !== 'undefined' && source instanceof MediaStream
  const video = own ? document.createElement('video') : source
  if (own) {
    video.muted = true
    video.playsInline = true
    video.srcObject = source
    await video.play()
  }
  let wake
  const stop = () => wake?.()
  signal?.addEventListener('abort', stop)
  video.addEventListener('ended', stop)
  try {
    while (!signal?.aborted && !video.ended) {
      await new Promise((resolve) => {
        wake = resolve
        if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(resolve)
        else requestAnimationFrame(resolve)
      })
      if (signal?.aborted) return
      if (video.readyState >= 2 && video.videoWidth) yield video
    }
  } finally {
    signal?.removeEventListener('abort', stop)
    video.removeEventListener('ended', stop)
    if (own) video.srcObject = null
  }
}
