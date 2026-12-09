import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { isOriginAllowed } from './config/env.js'
import healthRoutes from './routes/healthRoutes.js'
import profileRoutes from './routes/profileRoutes.js'
import itemRoutes from './routes/itemRoutes.js'
import matchRoutes from './routes/matchRoutes.js'
import verificationRoutes from './routes/verificationRoutes.js'
import notificationRoutes from './routes/notificationRoutes.js'
import recoveryRoutes from './routes/recoveryRoutes.js'
import agentRoutes from './routes/agentRoutes.js'
import dashboardRoutes from './routes/dashboardRoutes.js'
import { requireAuth } from './middleware/authMiddleware.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'

export function createApp(options = {}) {
  const app = express()
  const authMiddleware = options.requireAuth || requireAuth

  // Required on Render/reverse proxies so express-rate-limit identifies client IPs safely
  app.set('trust proxy', 1)

  app.use(helmet())
  app.use(
    cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          return callback(null, true)
        }
        const corsErr = new Error(`CORS blocked origin: ${origin}`)
        corsErr.status = 403
        return callback(corsErr)
      },
      credentials: true,
    })
  )
  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: options.rateLimitMax ?? 90,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many requests. Please slow down and try again.' },
    })
  )
  app.use(express.json({ limit: '1mb' }))

  app.use('/api/health', healthRoutes)
  app.use('/api/profile', profileRoutes)
  app.use('/api/items', itemRoutes)
  app.use('/api/matches', matchRoutes)
  app.use('/api/verifications', verificationRoutes)
  app.use('/api/notifications', notificationRoutes)
  app.use('/api/recoveries', recoveryRoutes)
  app.use('/api/agent', agentRoutes)
  app.use('/api/dashboard', dashboardRoutes)

  app.get('/api/auth/me', authMiddleware, (req, res) => {
    res.json({ ok: true, user: req.user })
  })

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
