// Uses the built demo page the way a visitor does, in headless Chromium: `npm run build:demo && node test/demo.mjs`.
import { BASE, camera, report, runInChromium, serveSite } from './chromium.mjs'

async function visit(want) {
  const results = {}
  const problems = []
  const { error } = console
  console.error = (...args) => { problems.push(args.join(' ')); error(...args) }
  addEventListener('error', (event) => problems.push(event.message))
  addEventListener('unhandledrejection', ({ reason }) => problems.push(String(reason)))
  const $ = (selector) => document.querySelector(selector)
  const until = async (what, test) => {
    const end = performance.now() + 6000
    while (!test()) {
      if (performance.now() > end) throw new Error(`waited in vain for ${what}; status: ${$('#status').textContent}`)
      await new Promise((resolve) => setTimeout(resolve, 30))
    }
  }
  const check = async (name, run) => {
    try { await run(); results[name] = 'ok' } catch (failure) { results[name] = String(failure) }
  }
  const texts = () => [...document.querySelectorAll('#results .text')].map((row) => row.textContent)
  const formats = () => new Set([...document.querySelectorAll('#results .format')].map((row) => row.firstChild.textContent))
  const set = (selector, value) => {
    const field = $(selector)
    if (field.type === 'checkbox') field.checked = value
    else field.value = value
    for (const type of ['input', 'change']) field.dispatchEvent(new Event(type, { bubbles: true }))
  }
  const running = () => /ms/.test($('#speed').textContent)
  const verdict = (value) => until(value, () => $('#torture-stamp').textContent === value)

  await check('scene: all six formats', () => until('six formats', () => formats().size === 6))
  await check('camera', async () => {
    $('[data-source=camera]').click()
    await until('the camera code', () => texts().includes(want))
    if (texts().length !== 1) throw new Error(`also got ${texts()}`)
  })
  await check('camera, on the page itself', async () => {
    set('[name=worker]', false)
    await until('a frame', running)
    if ($('#code').textContent.includes('worker')) throw new Error('the code still has a worker')
  })
  await check('camera, back in the worker', async () => {
    set('[name=worker]', true)
    await until('a frame', running)
  })
  await check('camera stops when left', async () => {
    const { srcObject } = $('#view video')
    $('[data-source=image]').click()
    await until('the picture', () => !$('#view video'))
    if (srcObject.active) throw new Error('the camera is still on')
  })
  const dropUnreadable = async () => {
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File(['no image'], 'x.txt'))
    $('#stage').dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true }))
    await until('a message', () => /cannot read/.test($('#status').textContent))
  }
  const { getCapabilities, applyConstraints } = MediaStreamTrack.prototype
  /** Opens the camera as one with this zoom, and collects what it is asked. */
  const cameraWith = async (zoom) => {
    const asked = []
    MediaStreamTrack.prototype.getCapabilities = function () { return { ...getCapabilities.call(this), zoom } }
    MediaStreamTrack.prototype.applyConstraints = async ({ advanced }) => void asked.push(advanced[0].zoom)
    $('[data-source=camera]').click()
    await until('the camera code', () => texts().includes(want))
    return asked
  }
  await check('camera that zooms', async () => {
    const asked = await cameraWith({ min: 1, max: 8, step: 0.1 })
    await until('the zoom control', () => !$('#zoom-panel').hidden && $('#zoom').value === '1')
    if ($('#code').textContent.includes('setZoom')) throw new Error($('#code').textContent)
    set('#zoom', '3.5')
    await until('the new zoom', () => $('#zoom-value').value === '3.5×')
    if (String(asked) !== '1,3.5') throw new Error(`asked for ${asked}`)
    if (!$('#code').textContent.includes('setZoom(camera, 3.5)')) throw new Error($('#code').textContent)
    await dropUnreadable()
    if ($('#zoom-panel').hidden) throw new Error('the camera stayed, but its control is gone')
    $('[data-source=image]').click()
    if (!$('#zoom-panel').hidden) throw new Error('the control is still there')
    await until('the picture', () => !$('#view video'))
  })
  await check('camera that does not zoom', async () => {
    const asked = await cameraWith(undefined)
    if (!$('#zoom-panel').hidden || asked.length) throw new Error(`asked for ${asked}`)
    Object.assign(MediaStreamTrack.prototype, { getCapabilities, applyConstraints })
    $('[data-source=image]').click()
    await until('the picture', () => !$('#view video'))
  })
  await check('sample label', () => until('three codes', () => texts().length === 3))
  for (const name of ['tilted', 'faint']) await check(`sample ${name}`, async () => {
    $(`[data-sample=${name}]`).click()
    await until('one code', () => texts().length === 1 && running())
  })
  await check('dropped file', async () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 })
    const pixels = new ImageData(640, 480)
    new Uint8Array(await (await fetch('/luma')).arrayBuffer()).forEach((v, i) => pixels.data.set([v, v, v, 255], i * 4))
    canvas.getContext('2d').putImageData(pixels, 0, 0)
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File([await new Promise((resolve) => canvas.toBlob(resolve))], 'code.png', { type: 'image/png' }))
    $('#stage').dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true }))
    await until('its code', () => texts().includes(want))
  })
  await check('unreadable file', dropUnreadable)
  await check('options reach the scanner', async () => {
    $('[data-source=scene]').click()
    await until('six formats', () => formats().size === 6)
    for (const box of [...document.querySelectorAll('[name=format]')].filter((box) => box.value !== 'qr_code')) set(`#${box.id}`, false)
    set('[name=single]', true)
    await until('the scanner to stop', () => !$('#again').hidden)
    const code = $('#code').textContent
    if (!code.includes('formats: [BarcodeFormat.QrCode]') || !code.includes('ScanMode.Single')) throw new Error(code)
    $('#again').click()
    await until('a second stop', () => !$('#again').hidden)
  })
  await check('the last format stays on', () => {
    set('#format-QrCode', false)
    if (!$('#format-QrCode').checked) throw new Error('nothing is left to look for')
  })
  for (const [i] of [...$('#torture-symbol').options].entries()) await check(`torture: symbol ${i}`, async () => {
    $('#torture-form').reset()
    set('#torture-symbol', String(i))
    await verdict('READ')
    set('#blur', '12')
    await verdict('NOT READ')
  })
  await check('no errors', () => { if (problems.length) throw new Error(problems.join('; ')) })
  await check('no other hosts', () => {
    const others = performance.getEntriesByType('resource').map(({ name }) => name).filter((name) => /^http/.test(name) && !name.startsWith(location.origin))
    if (others.length) throw new Error(others.join(', '))
  })
  await fetch('/done', { method: 'POST', body: JSON.stringify(results) })
}

const site = serveSite('index.html', `(${visit})(${JSON.stringify(camera.text)})`)
report(await runInChromium((request, response) => (request.url === '/luma' ? response.end(camera.luma) : site(request, response)), BASE))
