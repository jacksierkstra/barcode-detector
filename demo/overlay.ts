import type { Barcode, Point, Region } from '@jacksierkstra/barcode-detector'
import type { Size } from './feed.ts'
import { INK, PAPER, readable } from './label.ts'

const RED = '#e10600'
/** The most characters in a tag, and on a narrow stage, where tags would cover each other. */
const LONGEST = 26
const LONGEST_NARROW = 13
const NARROW = 600

/** Draws outlines over the stage, in CSS pixels so that lines stay equally thick at any frame size. */
export class Overlay {
  #canvas: HTMLCanvasElement
  #context: CanvasRenderingContext2D

  constructor(canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d')
    if (!context) throw new Error('could not get a 2D canvas')
    this.#canvas = canvas
    this.#context = context
  }

  draw(barcodes: Barcode[], frame: Size, region?: Region): void {
    const { clientWidth: width, clientHeight: height } = this.#canvas
    const density = devicePixelRatio
    this.#canvas.width = Math.round(width * density)
    this.#canvas.height = Math.round(height * density)
    this.#context.scale(density, density)
    if (region) this.#shade(region, { width, height })
    const place = ({ x, y }: Point) => ({ x: (x * width) / frame.width, y: (y * height) / frame.height })
    const placed = barcodes.map(({ text, cornerPoints }) => ({ text, corners: cornerPoints.map(place) }))
    for (const { corners } of placed) this.#outline(corners)
    for (const { text, corners } of placed) this.#tag(text, corners, width)
  }

  /** Darkens what the detector does not look at. */
  #shade(region: Region, { width, height }: Size): void {
    const context = this.#context
    context.fillStyle = 'rgb(0 0 0 / 55%)'
    context.beginPath()
    context.rect(0, 0, width, height)
    context.rect(region.x * width, region.y * height, region.width * width, region.height * height)
    context.fill('evenodd')
  }

  #outline(corners: Point[]): void {
    const context = this.#context
    context.beginPath()
    for (const { x, y } of corners) context.lineTo(x, y)
    context.closePath()
    context.lineWidth = 3
    context.lineJoin = 'round'
    context.strokeStyle = RED
    context.stroke()
  }

  #tag(text: string, corners: Point[], stageWidth: number): void {
    const context = this.#context
    const shown = readable(text)
    const longest = stageWidth < NARROW ? LONGEST_NARROW : LONGEST
    const short = shown.length > longest ? `${shown.slice(0, longest - 1)}…` : shown
    context.font = '600 12px ui-monospace, Menlo, Consolas, monospace'
    const width = context.measureText(short).width + 12
    const middle = corners.reduce((sum, { x }) => sum + x, 0) / corners.length
    const x = Math.max(0, Math.min(stageWidth - width, middle - width / 2))
    const y = Math.max(0, Math.min(...corners.map((corner) => corner.y)) - 24)
    context.fillStyle = PAPER
    context.fillRect(x, y, width, 20)
    context.lineWidth = 1.5
    context.strokeStyle = INK
    context.strokeRect(x, y, width, 20)
    context.fillStyle = INK
    context.fillText(short, x + 6, y + 14)
  }
}
