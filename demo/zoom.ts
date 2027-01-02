import { setZoom, zoomRange } from '@jacksierkstra/barcode-detector'
import { byId } from './dom.ts'

/** Keeps a whole label in view. Small codes need more, from where the phone can still focus. */
const START = 1

/** The slider that zooms the camera, hidden while there is none that can. */
export class ZoomControl {
  /** The zoom in effect, or the one that a next camera starts with. */
  value = START
  #panel = byId('zoom-panel', HTMLElement)
  #slider = byId('zoom', HTMLInputElement)
  #output = byId('zoom-value', HTMLOutputElement)
  #changed: () => void
  #camera?: MediaStream

  constructor(changed: () => void) {
    this.#changed = changed
    this.#slider.addEventListener('input', () => void this.#apply(this.#slider.valueAsNumber))
  }

  async attach(camera: MediaStream): Promise<void> {
    this.#camera = camera
    const range = zoomRange(camera)
    this.show(true)
    if (!range) return
    Object.assign(this.#slider, { min: String(range.min), max: String(range.max), step: String(range.step) })
    await this.#apply(START)
    this.#slider.valueAsNumber = this.value
  }

  /** Shows the slider if `wanted` and the camera can zoom. */
  show(wanted: boolean): void {
    this.#panel.hidden = !(wanted && this.#camera?.active && zoomRange(this.#camera))
  }

  async #apply(zoom: number): Promise<void> {
    if (!this.#camera) return
    // It fails only when the camera closes meanwhile.
    this.value = await setZoom(this.#camera, zoom).catch(() => this.value)
    this.#output.value = `${this.value.toFixed(1)}×`
    this.#changed()
  }
}
