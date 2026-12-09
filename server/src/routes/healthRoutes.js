import { Router } from 'express'
import { getEnvStatus } from '../config/env.js'
import { checkFirebaseConnection } from '../config/firebaseAdmin.js'
import { checkSupabaseConnection } from '../config/supabase.js'
import { checkGeminiConnection } from '../config/gemini.js'
import { requireAuth } from '../middleware/authMiddleware.js'

const router = Router()

router.get('/', (_req, res) => {
  res.json({
    ok: true,
    service: 'trace-backend',
    timestamp: new Date().toISOString(),
    config: getEnvStatus(),
  })
})

router.get('/connections', requireAuth, async (_req, res) => {
  const [firebase, supabase, gemini] = await Promise.all([
    checkFirebaseConnection(),
    checkSupabaseConnection({ testWrite: false }),
    checkGeminiConnection(),
  ])

  const allOk = firebase.ok && supabase.ok && gemini.ok
  res.status(allOk ? 200 : 503).json({
    ok: allOk,
    services: { firebase, supabase, gemini },
  })
})

export default router
