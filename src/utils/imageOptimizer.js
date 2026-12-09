/**
 * Client-side image compression and dimension bounding for fast uploads
 * while preserving visual fidelity (<= 1440px) for Gemini Vision attribute extraction.
 */
const MAX_DIMENSION = 1440
const COMPRESSION_THRESHOLD_BYTES = 450 * 1024
const TARGET_QUALITY = 0.84

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(img)
    }
    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl)
      reject(err)
    }
    img.src = objectUrl
  })
}

export async function optimizeImageForUpload(file) {
  if (!file) return { file, optimized: false, originalSize: 0, finalSize: 0 }

  const originalSize = file.size
  let img
  try {
    img = await loadImage(file)
  } catch {
    return { file, optimized: false, originalSize, finalSize: originalSize }
  }

  const needsResize = img.width > MAX_DIMENSION || img.height > MAX_DIMENSION
  if (!needsResize && originalSize <= COMPRESSION_THRESHOLD_BYTES) {
    return { file, optimized: false, originalSize, finalSize: originalSize }
  }

  const scale = needsResize
    ? Math.min(MAX_DIMENSION / img.width, MAX_DIMENSION / img.height)
    : 1
  const targetWidth = Math.max(1, Math.round(img.width * scale))
  const targetHeight = Math.max(1, Math.round(img.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = targetWidth
  canvas.height = targetHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return { file, optimized: false, originalSize, finalSize: originalSize }
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight)

  const outputMime =
    file.type === 'image/png' && originalSize <= 1024 * 1024
      ? 'image/png'
      : file.type === 'image/webp'
        ? 'image/webp'
        : 'image/jpeg'

  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, outputMime, TARGET_QUALITY)
  )

  if (!blob || blob.size >= originalSize) {
    return { file, optimized: false, originalSize, finalSize: originalSize }
  }

  const ext = outputMime === 'image/png' ? 'png' : outputMime === 'image/webp' ? 'webp' : 'jpg'
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'item-image'
  const optimizedFile = new File([blob], `${baseName}.${ext}`, {
    type: outputMime,
    lastModified: Date.now(),
  })

  return {
    file: optimizedFile,
    optimized: true,
    originalSize,
    finalSize: optimizedFile.size,
  }
}
