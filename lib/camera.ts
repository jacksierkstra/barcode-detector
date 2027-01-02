import type { CameraSize, ZoomRange } from './types.ts'

/** What browsers with control of the lens add. TypeScript does not know it. */
interface LensCapabilities extends MediaTrackCapabilities {
  focusMode?: string[]
  zoom?: ZoomRange
}

function lensOf(camera: MediaStream): LensCapabilities {
  return camera.getVideoTracks()[0]?.getCapabilities?.() ?? {}
}

const open = (video: MediaTrackConstraints) => navigator.mediaDevices.getUserMedia({ video })

function close(camera: MediaStream): void {
  for (const track of camera.getTracks()) track.stop()
}

/** The ids of the rear cameras, as far as the browser tells without opening them. */
async function rearCameras(): Promise<string[]> {
  const devices = await navigator.mediaDevices.enumerateDevices()
  const isRear = (device: MediaDeviceInfo) =>
    device.kind === 'videoinput' && 'getCapabilities' in device && (device as InputDeviceInfo).getCapabilities().facingMode?.includes('environment')
  return devices.filter(isRear).map(({ deviceId }) => deviceId)
}

/**
 * Opens a rear camera, one with autofocus if there is one. Asked for just a rear camera, browsers may pick one that
 * cannot focus up close, and only an open camera tells whether it can. The caller stops its tracks.
 */
export async function openCamera({ width = 1920, height = 1080 }: CameraSize = {}): Promise<MediaStream> {
  // Browsers only offer the camera on https and localhost.
  if (!navigator.mediaDevices) throw new Error('this page is not on a secure connection')
  const size = { width: { ideal: width }, height: { ideal: height } }
  const first = await open({ facingMode: 'environment', ...size })
  const { focusMode } = lensOf(first)
  if (!focusMode?.length || focusMode.includes('continuous')) return first

  const chosen = first.getVideoTracks()[0].getSettings().deviceId
  const others = (await rearCameras().catch(() => [])).filter((id) => id !== chosen)
  if (!chosen || !others.length) return first
  // Phones may allow only one open camera at a time.
  close(first)
  for (const id of others) {
    const camera = await open({ deviceId: { exact: id }, ...size }).catch(() => undefined)
    if (!camera) continue
    if (lensOf(camera).focusMode?.includes('continuous')) return camera
    close(camera)
  }
  return open({ deviceId: { exact: chosen }, ...size })
}

/** How far this camera zooms, or nothing if the browser cannot zoom it. */
export function zoomRange(camera: MediaStream): ZoomRange | undefined {
  const { zoom } = lensOf(camera)
  return zoom && zoom.max > zoom.min ? { min: zoom.min, max: zoom.max, step: zoom.step } : undefined
}

/** Zooms as far as the camera allows, and returns the zoom that it asked for: 1 if the camera cannot zoom. */
export async function setZoom(camera: MediaStream, zoom: number): Promise<number> {
  const range = zoomRange(camera)
  if (!range) return 1
  const allowed = Math.min(Math.max(zoom, range.min), range.max)
  // Chrome does not take zoom together with other constraints, such as the size.
  const constraints: MediaTrackConstraintSet & { zoom: number } = { zoom: allowed }
  await camera.getVideoTracks()[0].applyConstraints({ advanced: [constraints] })
  return allowed
}
