import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import multer from 'multer'
import { createApp } from '../src/app.js'
import { errorHandler, notFoundHandler } from '../src/middleware/errorHandler.js'
import { requireAuth } from '../src/middleware/authMiddleware.js'
import { uploadSingleImage } from '../src/middleware/uploadMiddleware.js'

let server
let baseUrl = ''

before(async () => {
  const app = createApp({ rateLimitMax: 200 })
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      baseUrl = `http://127.0.0.1:${addr.port}`
      resolve()
    })
  })
})

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('GET /api/health returns service status and Helmet security headers', async () => {
  const res = await fetch(`${baseUrl}/api/health`)
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
  assert.ok(res.headers.get('ratelimit-limit'))

  const body = await res.json()
  assert.equal(body.ok, true)
  assert.equal(body.service, 'trace-backend')
  assert.ok(body.config)
})

test('CORS middleware allows configured origin and blocks untrusted origins with 403', async () => {
  const allowedRes = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'http://localhost:5173' },
  })
  assert.equal(allowedRes.status, 200)
  assert.equal(allowedRes.headers.get('access-control-allow-origin'), 'http://localhost:5173')

  const blockedRes = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'https://malicious-attacker.example.com' },
  })
  assert.equal(blockedRes.status, 403)
  const body = await blockedRes.json()
  assert.match(body.error, /CORS blocked origin/)
})

test('All protected API endpoints reject missing Bearer tokens with 401', async () => {
  const protectedEndpoints = [
    ['GET', '/api/auth/me'],
    ['GET', '/api/health/connections'],
    ['GET', '/api/profile'],
    ['GET', '/api/items'],
    ['POST', '/api/items'],
    ['GET', '/api/matches'],
    ['POST', '/api/matches/run'],
    ['GET', '/api/verifications'],
    ['POST', '/api/verifications'],
    ['GET', '/api/notifications'],
    ['GET', '/api/recoveries'],
    ['GET', '/api/agent/tasks'],
    ['POST', '/api/agent/run'],
    ['GET', '/api/dashboard'],
  ]

  for (const [method, endpoint] of protectedEndpoints) {
    const res = await fetch(`${baseUrl}${endpoint}`, { method })
    assert.equal(res.status, 401, `Expected 401 for ${method} ${endpoint}`)
    const data = await res.json()
    assert.match(data.error, /Authentication required/)
  }
})

test('requireAuth middleware handles malformed empty Bearer header without hitting Firebase', async () => {
  let statusCode = null
  let payload = null
  const req = { headers: { authorization: 'Bearer   ' } }
  const res = {
    status(code) {
      statusCode = code
      return this
    },
    json(data) {
      payload = data
      return this
    },
  }

  let nextCalled = false
  await requireAuth(req, res, () => {
    nextCalled = true
  })

  assert.equal(nextCalled, false)
  assert.equal(statusCode, 401)
  assert.match(payload.error, /Empty Bearer token/)
})

test('Unknown API route returns 404 JSON payload', async () => {
  const res = await fetch(`${baseUrl}/api/non-existent-route-xyz`)
  assert.equal(res.status, 404)
  const data = await res.json()
  assert.match(data.error, /Route not found/)
})

test('Rate limiter enforces 429 when request quota is exceeded', async () => {
  const strictApp = createApp({ rateLimitMax: 2 })
  let strictServer
  await new Promise((resolve) => {
    strictServer = strictApp.listen(0, '127.0.0.1', resolve)
  })

  try {
    const strictUrl = `http://127.0.0.1:${strictServer.address().port}`
    const r1 = await fetch(`${strictUrl}/api/health`)
    const r2 = await fetch(`${strictUrl}/api/health`)
    const r3 = await fetch(`${strictUrl}/api/health`)
    assert.equal(r1.status, 200)
    assert.equal(r2.status, 200)
    assert.equal(r3.status, 429)
    const body = await r3.json()
    assert.match(body.error, /Too many requests/)
  } finally {
    await new Promise((resolve) => strictServer.close(resolve))
  }
})

test('errorHandler & notFoundHandler format Multer limits and mask production 500 errors', () => {
  const makeMockRes = () => {
    const out = { statusCode: 200, body: null }
    return {
      out,
      status(code) {
        out.statusCode = code
        return this
      },
      json(payload) {
        out.body = payload
        return this
      },
    }
  }

  const nfRes = makeMockRes()
  notFoundHandler({ method: 'GET', originalUrl: '/api/missing' }, nfRes)
  assert.equal(nfRes.out.statusCode, 404)
  assert.match(nfRes.out.body.error, /GET \/api\/missing/)

  const multerRes = makeMockRes()
  errorHandler(new multer.MulterError('LIMIT_FILE_SIZE'), {}, multerRes, () => {})
  assert.equal(multerRes.out.statusCode, 400)
  assert.match(multerRes.out.body.error, /5 MB/)

  const prevEnv = process.env.NODE_ENV
  try {
    process.env.NODE_ENV = 'production'
    const prodRes = makeMockRes()
    errorHandler(new Error('sensitive db connection string'), {}, prodRes, () => {})
    assert.equal(prodRes.out.statusCode, 500)
    assert.equal(prodRes.out.body.error, 'Internal server error')
  } finally {
    process.env.NODE_ENV = prevEnv
  }
})

test('uploadSingleImage rejects spoofed Content-Type images using magic-byte inspection', async () => {
  const middleware = uploadSingleImage('image')
  const boundary = '----TraceTestBoundary123'
  const spoofedPayload = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="image"; filename="fake.jpg"\r\n` +
      `Content-Type: image/jpeg\r\n\r\n` +
      `<script>alert(1)</script>\r\n` +
      `--${boundary}--\r\n`,
    'utf8'
  )

  const { Readable } = await import('node:stream')
  const req = Readable.from(spoofedPayload)
  req.headers = {
    'content-type': `multipart/form-data; boundary=${boundary}`,
    'content-length': String(spoofedPayload.length),
  }

  const errResult = await new Promise((resolve) => {
    middleware(req, {}, (err) => resolve(err || null))
  })

  assert.ok(errResult)
  assert.equal(errResult.status, 400)
  assert.match(errResult.message, /not a valid JPEG, PNG, or WebP/i)
})
