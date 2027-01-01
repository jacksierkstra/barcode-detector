import type { FrameDetector } from '@jacksierkstra/barcode-detector'
import { canvasOf, type Size } from './feed.ts'
import { median } from './stats.ts'

const TURNS = 8

/** Where the time of a frame goes, in ms. */
export interface Cost {
  /** Getting the pixels out of the video. */
  pixels: number
  /** Finding and decoding barcodes. */
  decoding: number
}

/** Examines the video and, in turn, pixels that were taken out before. The difference is the cost of taking them out. */
export async function costOf(video: HTMLVideoElement, size: Size, detector: FrameDetector): Promise<Cost> {
  const { context } = canvasOf(size)
  context.drawImage(video, 0, 0)
  const pixels = context.getImageData(0, 0, size.width, size.height)
  const timed = async (source: HTMLVideoElement | ImageData) => {
    const start = performance.now()
    await detector.detect(source)
    return performance.now() - start
  }
  const whole: number[] = []
  const decoding: number[] = []
  for (let i = 0; i < TURNS; i++) {
    whole.push(await timed(video))
    decoding.push(await timed(pixels))
  }
  return { pixels: Math.max(0, median(whole) - median(decoding)), decoding: median(decoding) }
}
