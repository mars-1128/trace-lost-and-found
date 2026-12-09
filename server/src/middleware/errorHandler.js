import multer from 'multer'

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  })
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: 'Image exceeds the 5 MB maximum upload limit.',
      })
    }
    return res.status(400).json({
      error: `Upload error: ${err.message}`,
    })
  }

  const status = err.status || err.statusCode || 500
  const message =
    status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error'

  return res.status(status).json({ error: message })
}
