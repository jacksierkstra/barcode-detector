// The entry of the worker that `WorkerDetector` starts.
import { Detector } from './detector.ts'
import type { Barcode, DetectOptions, ImageSource } from './types.ts'

export interface Job {
  id: number
  source: ImageSource
  options: DetectOptions
}

/** The first message is the module; every later one is a job. */
export type Request = WebAssembly.Module | Job

export type Reply = 'ready' | { id: number; codes: Barcode[] } | { id: number; error: unknown }

let detector: Detector

const reply = (message: Reply) => self.postMessage(message)

self.addEventListener('message', async ({ data }: MessageEvent<Request>) => {
  if (data instanceof WebAssembly.Module) {
    detector = new Detector(data)
    return reply('ready')
  }
  const { id, source, options } = data
  try {
    reply({ id, codes: await detector.detect(source, options) })
  } catch (error) {
    reply({ id, error })
  } finally {
    if ('close' in source) source.close()
  }
})
