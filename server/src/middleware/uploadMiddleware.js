import multer from 'multer'

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
])

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 // 5 MB

export function detectImageMimeFromBytes(buffer) {
  if (!buffer || buffer.length < 12) return null

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg'
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png'
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp'
  }

  return null
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      const err = new Error('Invalid file type. Only JPEG, PNG, and WebP images are allowed.')
      err.status = 400
      return cb(err)
    }
    return cb(null, true)
  },
})

export function uploadSingleImage(fieldName = 'image') {
  const handler = upload.single(fieldName)
  return (req, res, next) => {
    handler(req, res, (err) => {
      if (err) return next(err)

      if (req.file) {
        const detectedMime = detectImageMimeFromBytes(req.file.buffer)
        if (!detectedMime || !ALLOWED_IMAGE_MIME_TYPES.has(detectedMime)) {
          const sigErr = new Error(
            'Uploaded file content is not a valid JPEG, PNG, or WebP image.'
          )
          sigErr.status = 400
          return next(sigErr)
        }
        req.file.verifiedMimeType = detectedMime
      }

      return next()
    })
  }
}
