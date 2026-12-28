import type { ImageSource, LiveSource } from '@jacksierkstra/barcode-detector'

export interface Size {
  width: number
  height: number
}

/** Something the stage can show and scan. */
export interface Feed {
  element: HTMLElement
  /** The size of its frames in pixels. */
  size(): Size
  /** Moves again if held, and returns what a `Scanner` can follow. Call it anew for each run. */
  source(maxFps: number): ImageSource | LiveSource
  /** Freezes the picture. */
  hold(): void
  close(): void
}

export function canvasOf({ width, height }: Size): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  const context = canvas.getContext('2d')
  if (!context) throw new Error('could not get a 2D canvas')
  return { canvas, context }
}
