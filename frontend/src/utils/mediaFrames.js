const MAX_WIDTH = 512
const MAX_BYTES = 150 * 1024

function estimateBase64Bytes(dataUrl) {
  const b64 = String(dataUrl || '').split(',')[1] || ''
  return Math.round((b64.length * 3) / 4)
}

function canvasToCompressedJpeg(canvas, initialQuality = 0.75) {
  let quality = initialQuality
  let dataUrl = canvas.toDataURL('image/jpeg', quality)
  while (estimateBase64Bytes(dataUrl) > MAX_BYTES && quality > 0.35) {
    quality = Math.max(0.35, quality - 0.1)
    dataUrl = canvas.toDataURL('image/jpeg', quality)
  }
  return dataUrl
}

function drawResized(source, srcWidth, srcHeight) {
  const scale = srcWidth > MAX_WIDTH ? MAX_WIDTH / srcWidth : 1
  const targetW = Math.max(1, Math.round(srcWidth * scale))
  const targetH = Math.max(1, Math.round(srcHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = targetW
  canvas.height = targetH
  const ctx = canvas.getContext('2d')
  ctx.drawImage(source, 0, 0, targetW, targetH)
  return canvasToCompressedJpeg(canvas, 0.75)
}

export function isAcceptedMediaFile(file) {
  if (!file) return false
  const name = String(file.name || '').toLowerCase()
  const type = String(file.type || '').toLowerCase()
  if (type.startsWith('image/') || type.startsWith('video/')) return true
  return /\.(mp4|mov|jpg|jpeg|png|webp)$/i.test(name)
}

export function isVideoFile(file) {
  const name = String(file?.name || '').toLowerCase()
  const type = String(file?.type || '').toLowerCase()
  return type.startsWith('video/') || /\.(mp4|mov|webm)$/i.test(name)
}

function extractImageFrame(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const frame = drawResized(img, img.naturalWidth || 512, img.naturalHeight || 512)
        resolve({
          kind: 'image',
          fileName: file.name,
          frames: [frame],
          labels: ['Uploaded Photo'],
          approxKb: Math.max(1, Math.round(estimateBase64Bytes(frame) / 1024)),
        })
      } catch (err) {
        reject(err)
      } finally {
        URL.revokeObjectURL(objectUrl)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Could not read that image. Please try a JPG, PNG, or WebP file.'))
    }
    img.src = objectUrl
  })
}

function seekVideo(video, targetTime) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup()
      reject(new Error('Timed out while capturing video frame.'))
    }, 8000)

    const onSeeked = () => {
      cleanup()
      resolve()
    }
    const onError = () => {
      cleanup()
      reject(new Error('Could not decode video frame.'))
    }
    const cleanup = () => {
      clearTimeout(timer)
      video.removeEventListener('seeked', onSeeked)
      video.removeEventListener('error', onError)
    }

    video.addEventListener('seeked', onSeeked, { once: true })
    video.addEventListener('error', onError, { once: true })
    video.currentTime = Math.max(0, targetTime)
  })
}

function extractVideoFrames(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.preload = 'metadata'
    video.crossOrigin = 'anonymous'

    const cleanup = () => {
      video.removeAttribute('src')
      try {
        video.load()
      } catch {}
      URL.revokeObjectURL(objectUrl)
    }

    video.onloadedmetadata = async () => {
      try {
        const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 2
        const vw = video.videoWidth || 512
        const vh = video.videoHeight || 512

        const hookTime = dur > 1.25 ? 1.0 : Math.min(dur * 0.25, Math.max(0.05, dur - 0.1))
        const midTime = Math.max(hookTime + 0.05, Math.min(dur - 0.05, dur * 0.5))

        await seekVideo(video, hookTime)
        const hookFrame = drawResized(video, vw, vh)

        let midFrame = hookFrame
        if (dur > 0.4) {
          await seekVideo(video, midTime)
          midFrame = drawResized(video, vw, vh)
        }

        const frames = [hookFrame, midFrame]
        const totalBytes = frames.reduce((sum, f) => sum + estimateBase64Bytes(f), 0)
        resolve({
          kind: 'video',
          fileName: file.name,
          frames,
          labels: ['Hook Frame (1.0s)', 'Core Frame (50%)'],
          durationSec: Number(dur.toFixed(1)),
          approxKb: Math.max(1, Math.round(totalBytes / 1024)),
        })
      } catch (err) {
        reject(
          new Error(
            err?.message || 'Could not extract frames from this video. Try an MP4/MOV clip.'
          )
        )
      } finally {
        cleanup()
      }
    }

    video.onerror = () => {
      cleanup()
      reject(new Error('Could not load that video. Please try a standard MP4 or MOV file.'))
    }

    video.src = objectUrl
  })
}

/**
 * Compress an uploaded image (1 frame) or video (2 keyframes: 1.0s + 50%)
 * entirely in the browser into lightweight JPEG base64 strings (< 150 KB each).
 */
export async function extractMediaKeyframes(file) {
  if (!isAcceptedMediaFile(file)) {
    throw new Error('Please upload an .mp4, .mov, .jpg, .png, or .webp file.')
  }
  if (isVideoFile(file)) {
    return extractVideoFrames(file)
  }
  return extractImageFrame(file)
}
