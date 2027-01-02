// The computer's side of the benchmark: shows the chart.
import { CHART, drawChart } from './chart.ts'
import { loadData } from './data.ts'
import { byId } from './dom.ts'
import { printLabel } from './label.ts'
import { greyPixels } from './picture.ts'

const { benchmark } = await loadData()
byId('phone', HTMLElement).append(printLabel(benchmark.phonePage, 4))

const canvas = Object.assign(byId('chart', HTMLCanvasElement), CHART)
const context = canvas.getContext('2d')
if (!context) throw new Error('could not get a 2D canvas')
const { data, width, height } = drawChart(benchmark.cards)
context.putImageData(greyPixels(data, width, height), 0, 0)

/** Gives every pixel of the chart a whole number of screen pixels: otherwise bars get grey edges. */
function fit(): void {
  const ratio = devicePixelRatio
  canvas.style.width = `${(CHART.width * Math.max(1, Math.round(ratio))) / ratio}px`
}
fit()
// Zooming, and moving to another screen, also resize the window.
addEventListener('resize', fit)

// The phone may have the code with its address in view too, and reading it would take time.
const only = byId('only', HTMLButtonElement)
only.addEventListener('click', () => {
  const pressed = document.body.classList.toggle('chart-only')
  only.textContent = pressed ? 'Show the explanation' : 'Show only the chart'
})
only.disabled = false
