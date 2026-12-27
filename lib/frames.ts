import type { ImageSource, LiveSource } from './types.ts'

export interface Frame {
  image: ImageSource
  /** Call it as soon as the frame has been examined: cameras stall when too many frames stay open. */
  close(): void
}

/** How to follow a source: until `signal` aborts, awaiting `pace` before each next frame. */
export interface Following {
  signal: AbortSignal
  pace(): Promise<void>
}

const keepOpen = () => {}

/** The frames of a live source, always continuing with the newest, or a still image as one frame. */
export function framesOf(source: ImageSource | LiveSource, following: Following): AsyncIterable<Frame> {
  if (source instanceof ReadableStream) return newestOf(source, following)
  if (typeof MediaStream !== 'undefined' && source instanceof MediaStream) return cameraFrames(source, following)
  if (typeof HTMLVideoElement !== 'undefined' && source instanceof HTMLVideoElement) return videoFrames(source, following)
  return still(source as ImageSource)
}

async function* still(image: ImageSource): AsyncGenerator<Frame> {
  yield { image, close: keepOpen }
}

function closeImage(image?: ImageSource): void {
  if (image && 'close' in image) image.close()
}

async function* newestOf(stream: ReadableStream<ImageSource>, { signal, pace }: Following): AsyncGenerator<Frame> {
  const reader = stream.getReader()
  let newest: ImageSource | undefined
  let failure: { error: unknown } | undefined
  let wake: (() => void) | undefined
  let done = false
  const stop = () => {
    done = true
    wake?.()
  }
  signal.addEventListener('abort', stop)
  const read = async () => {
    while (!done) {
      const next = await reader.read()
      if (next.done) break
      closeImage(newest)
      newest = next.value
      wake?.()
    }
  }
  const pump = read().catch((error: unknown) => (failure = { error })).finally(stop)
  try {
    while (!signal.aborted) {
      if (newest) {
        const image = newest
        newest = undefined
        yield { image, close: () => closeImage(image) }
        await pace()
      } else if (done) {
        break
      } else {
        await new Promise<void>((resolve) => (wake = resolve))
      }
    }
    if (failure && !signal.aborted) throw failure.error
  } finally {
    signal.removeEventListener('abort', stop)
    done = true
    await reader.cancel().catch(() => {})
    await pump
    closeImage(newest)
  }
}

async function* cameraFrames(stream: MediaStream, following: Following): AsyncGenerator<Frame> {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.srcObject = stream
  // Letting go of the stream also ends a `play` that is still waiting for the camera.
  const release = () => (video.srcObject = null)
  following.signal.addEventListener('abort', release)
  try {
    await video.play()
    yield* videoFrames(video, following)
  } finally {
    following.signal.removeEventListener('abort', release)
    release()
  }
}

/** A video does not end when the tracks of its camera stop, and not every browser has an event for that. */
function isOver(video: HTMLVideoElement): boolean {
  const { srcObject } = video
  return video.ended || (srcObject instanceof MediaStream && !srcObject.active)
}

async function* videoFrames(video: HTMLVideoElement, { signal, pace }: Following): AsyncGenerator<Frame> {
  let wake: (() => void) | undefined
  const stop = () => wake?.()
  const nextFrame = () =>
    new Promise<void>((resolve) => {
      wake = resolve
      if ('requestVideoFrameCallback' in video) video.requestVideoFrameCallback(() => resolve())
      else requestAnimationFrame(() => resolve())
    })
  const poll = setInterval(() => isOver(video) && stop(), 500)
  signal.addEventListener('abort', stop)
  video.addEventListener('ended', stop)
  video.addEventListener('error', stop)
  try {
    while (!signal.aborted) {
      if (video.error) throw video.error
      if (video.readyState >= 2 && video.videoWidth) {
        yield { image: video, close: keepOpen }
        await pace()
      }
      if (signal.aborted || isOver(video)) return
      await nextFrame()
    }
  } finally {
    clearInterval(poll)
    signal.removeEventListener('abort', stop)
    video.removeEventListener('ended', stop)
    video.removeEventListener('error', stop)
  }
}
