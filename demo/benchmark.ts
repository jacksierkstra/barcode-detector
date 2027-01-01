// The computer's side of the benchmark: plays the film.
import { clockSymbol } from './clock.ts'
import { loadData } from './data.ts'
import { byId } from './dom.ts'
import { CARDS, CLOCK_SCALE, momentAt, SET, STAGE, type Moment } from './film.ts'
import { PAPER, printLabel } from './label.ts'
import { greyPixels } from './picture.ts'
import { render } from './symbol.ts'

/** A drawing that comes later than this, in ms, spoils the times. */
const MAX_STALL = 100

const { benchmark } = await loadData()
const canvas = Object.assign(byId('film', HTMLCanvasElement), STAGE)
const context = canvas.getContext('2d')
if (!context) throw new Error('could not get a 2D canvas')
const start = byId('start', HTMLButtonElement)
const status = byId('status', HTMLElement)

const phonePage = byId('phone', HTMLElement)
phonePage.append(printLabel(benchmark.phonePage, 4))
const cards = CARDS.map(({ drawing }, i) => {
  const { data, width, height } = render(benchmark.cards[i], { ...drawing, ...STAGE })
  return greyPixels(data, width, height)
})

function drawClock(time?: number): void {
  const print = printLabel(clockSymbol(SET, time), CLOCK_SCALE)
  context!.drawImage(print, (STAGE.width - print.width) >> 1, (STAGE.height - print.height) >> 1)
}

function draw(moment: Moment): void {
  context!.fillStyle = PAPER
  context!.fillRect(0, 0, STAGE.width, STAGE.height)
  if (moment === 'blank') return
  if (moment === 'over') drawClock()
  else if ('clock' in moment) drawClock(moment.clock)
  else context!.putImageData(cards[moment.card], 0, 0)
}

let request = 0

function stop(message: string): void {
  cancelAnimationFrame(request)
  request = 0
  draw('over')
  phonePage.style.visibility = ''
  start.textContent = 'Start'
  status.textContent = message
}

function play(): void {
  let shown = ''
  let began = 0
  let last = 0
  const tick = (now: number) => {
    began ||= now
    if (last && now - last > MAX_STALL) return stop('This computer paused during the film, so that run does not count. Start again.')
    last = now
    const moment = momentAt(now - began)
    if (moment === 'over') return stop('Done. The results are on the phone.')
    const key = JSON.stringify(moment)
    if (key !== shown) draw(moment)
    shown = key
    request = requestAnimationFrame(tick)
  }
  // The phone may have this code in view too, and reading it would take time.
  phonePage.style.visibility = 'hidden'
  start.textContent = 'Stop'
  status.textContent = 'Keep the phone still and this window in view.'
  request = requestAnimationFrame(tick)
}

start.addEventListener('click', () => (request ? stop('Stopped.') : play()))
document.addEventListener('visibilitychange', () => {
  if (document.hidden && request) stop('This window was hidden during the film, so that run does not count. Start again.')
})
draw('over')
start.disabled = false
