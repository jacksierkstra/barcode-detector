import type { Size } from './feed.ts'
import { borderOf, FRAME, PAPER, placeOf, type Frame } from './frame-set.ts'
import { FRAGMENT, SAMPLES, VERTEX } from './frame-shader.ts'
import { modules, type Modules, type SymbolData } from './symbol.ts'

function compile(gl: WebGL2RenderingContext): WebGLProgram {
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)
    if (!shader) throw new Error('the graphics chip stopped')
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program
  const logs = gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader))
  throw new Error(`the graphics chip cannot draw the frames: ${[...(logs ?? []), gl.getProgramInfoLog(program)].filter(Boolean).join(' ')}`)
}

/** Draws to a texture from now on, not to the page, so that nothing can change the colours. */
function drawToTexture(gl: WebGL2RenderingContext, { width, height }: Size): void {
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height)
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
  gl.viewport(0, 0, width, height)
}

/** Points spread evenly over a disc. */
function disc(radius: number): Float32Array {
  const turn = Math.PI * (3 - Math.sqrt(5))
  return Float32Array.from({ length: SAMPLES * 2 }, (_, i) => {
    const point = i >> 1
    const r = radius * Math.sqrt((point + 0.5) / SAMPLES)
    return r * (i % 2 ? Math.sin(point * turn) : Math.cos(point * turn))
  })
}

/** Generates the frames of the set on the graphics chip. */
export class FramePainter {
  #gl: WebGL2RenderingContext
  #program: WebGLProgram
  #symbols: SymbolData[]

  constructor(symbols: SymbolData[]) {
    const gl = new OffscreenCanvas(1, 1).getContext('webgl2', { antialias: false })
    if (!gl) throw new Error('this browser has no WebGL 2, which draws the frames')
    this.#gl = gl
    this.#symbols = symbols
    this.#program = compile(gl)
    gl.useProgram(this.#program)
    drawToTexture(gl, FRAME)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  }

  /** The symbol that a frame shows, if it shows one. */
  symbolOf({ code }: Frame): SymbolData | undefined {
    return code && this.#symbols.find(({ format, gs1 }) => format === code.format && !gs1)
  }

  paint(frame: Frame): ImageData {
    const gl = this.#gl
    const symbol = this.symbolOf(frame)
    const { surroundings, seed, look } = frame
    gl.uniform1i(this.#at('hasLabel'), Number(symbol !== undefined))
    if (symbol) this.#label(frame, modules(symbol))
    gl.uniform1i(this.#at('surroundings'), surroundings)
    gl.uniform1ui(this.#at('seed'), seed)
    gl.uniform2fv(this.#at('points'), disc(look.blur))
    gl.uniform1f(this.#at('paper'), PAPER)
    for (const name of ['ink', 'light', 'shadow', 'noise'] as const) gl.uniform1f(this.#at(name), look[name])
    gl.uniform2f(this.#at('middle'), frame.middle.x, frame.middle.y)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    const image = new ImageData(FRAME.width, FRAME.height)
    gl.readPixels(0, 0, FRAME.width, FRAME.height, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(image.data.buffer))
    if (gl.isContextLost()) throw new Error('the graphics chip stopped')
    return image
  }

  close(): void {
    this.#gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  #at(name: string): WebGLUniformLocation | null {
    return this.#gl.getUniformLocation(this.#program, name)
  }

  #label(frame: Frame, symbol: Modules): void {
    const gl = this.#gl
    const { grid, cols, rows, linear } = symbol
    const { unit } = placeOf(frame, symbol)
    const { scale, glare } = frame.look
    const width = cols * scale
    const height = rows * scale
    const cells = Uint8Array.from(grid.flatMap((row) => row.slice(0, cols)))
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, cols, grid.length, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE, cells)
    gl.uniformMatrix3fv(this.#at('toLabel'), true, unit)
    gl.uniform2f(this.#at('grid'), cols, rows)
    gl.uniform1f(this.#at('border'), borderOf(symbol))
    gl.uniform1i(this.#at('linear'), Number(linear))
    gl.uniform3f(this.#at('glare'), frame.middle.x + frame.glareAt.x * width, frame.middle.y + frame.glareAt.y * height, glare * Math.max(width, height))
  }
}
