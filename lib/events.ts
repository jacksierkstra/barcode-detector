import type { Barcode } from './types.ts'

export const EventType = {
  /** Barcodes to act on. Continuous: those that just came into view. Single: all in the first frame that has any. */
  Detect: 'detect',
  /** Every examined frame, also without barcodes. */
  Frame: 'frame',
  /** The source or the detector failed. `Stop` follows. */
  Error: 'error',
  /** The run is over. Fires exactly once per run. */
  Stop: 'stop',
} as const
export type EventType = (typeof EventType)[keyof typeof EventType]

export const StopReason = {
  /** Single mode found a barcode. */
  Found: 'found',
  /** The source has no more frames. */
  Ended: 'ended',
  Timeout: 'timeout',
  /** `stop` was called. */
  Stopped: 'stopped',
  Error: 'error',
} as const
export type StopReason = (typeof StopReason)[keyof typeof StopReason]

export class DetectEvent extends Event {
  declare readonly type: typeof EventType.Detect
  readonly barcodes: Barcode[]

  constructor(barcodes: Barcode[]) {
    super(EventType.Detect)
    this.barcodes = barcodes
  }
}

export class FrameEvent extends Event {
  declare readonly type: typeof EventType.Frame
  readonly barcodes: Barcode[]
  /** Milliseconds from handing the frame to the detector to its answer. */
  readonly duration: number

  constructor(barcodes: Barcode[], duration: number) {
    super(EventType.Frame)
    this.barcodes = barcodes
    this.duration = duration
  }
}

export class ScanErrorEvent extends Event {
  declare readonly type: typeof EventType.Error
  readonly error: unknown

  constructor(error: unknown) {
    super(EventType.Error)
    this.error = error
  }
}

export class StopEvent extends Event {
  declare readonly type: typeof EventType.Stop
  readonly reason: StopReason

  constructor(reason: StopReason) {
    super(EventType.Stop)
    this.reason = reason
  }
}

export interface ScannerEventMap {
  [EventType.Detect]: DetectEvent
  [EventType.Frame]: FrameEvent
  [EventType.Error]: ScanErrorEvent
  [EventType.Stop]: StopEvent
}

export type ScannerListener<T extends EventType> =
  | ((event: ScannerEventMap[T]) => void)
  | { handleEvent(event: ScannerEventMap[T]): void }
