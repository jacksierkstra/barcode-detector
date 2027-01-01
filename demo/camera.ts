import type { Feed } from './feed.ts'

const MESSAGES: Record<string, string> = {
  NotAllowedError: 'The browser did not allow the camera. Allow it in the site settings and try again.',
  NotFoundError: 'This device has no camera. Choose an image instead.',
  NotReadableError: 'The camera is in use by another app. Close that app and try again.',
}

/** What to tell the visitor when the camera does not open. */
export function cameraMessage(error: unknown): string {
  const { name, message } = error instanceof Error ? error : new Error(String(error))
  return MESSAGES[name] ?? `The camera did not start: ${message}`
}

/** Enough pixels to read a product's barcode from where a phone can still focus. */
export const CAMERA = { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }

export async function openCamera(): Promise<Feed> {
  // Browsers only offer the camera on https and localhost.
  if (!navigator.mediaDevices) throw new Error('this page is not on a secure connection')
  const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true })
  const camera = await navigator.mediaDevices.getUserMedia({ video: CAMERA })
  const close = () => {
    for (const track of camera.getTracks()) track.stop()
    video.srcObject = null
  }
  try {
    video.srcObject = camera
    await video.play()
  } catch (error) {
    close()
    throw error
  }
  return {
    element: video,
    size: () => ({ width: video.videoWidth, height: video.videoHeight }),
    source: () => {
      // It fails only when the camera closes meanwhile, and then the scanner reports the end.
      if (video.paused) video.play().catch(() => {})
      return video
    },
    hold: () => video.pause(),
    close,
  }
}
