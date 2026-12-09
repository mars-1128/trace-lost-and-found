import { Router } from 'express'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { approveAndAdvanceRecovery } from '../services/notificationService.js'

const router = Router()

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { db } = getFirebaseAdmin()
    const [ownerSnap, finderSnap] = await Promise.all([
      db.collection('recoveryRecords').where('ownerUid', '==', req.user.uid).limit(30).get(),
      db.collection('recoveryRecords').where('finderUid', '==', req.user.uid).limit(30).get(),
    ])

    const seen = new Map()
    for (const doc of [...ownerSnap.docs, ...finderSnap.docs]) {
      const d = doc.data()
      seen.set(doc.id, {
        ...d,
        id: doc.id,
        createdAt: d.createdAt?.toDate?.()?.toISOString?.() || null,
        updatedAt: d.updatedAt?.toDate?.()?.toISOString?.() || null,
      })
    }

    const recoveries = Array.from(seen.values()).sort((a, b) =>
      (b.updatedAt || '').localeCompare(a.updatedAt || '')
    )

    return res.json({ ok: true, recoveries })
  } catch (error) {
    return next(error)
  }
})

router.post('/:id/approve', requireAuth, async (req, res, next) => {
  try {
    const action = req.body?.action || 'approve_handoff'
    const handoffLocation = req.body?.handoffLocation || 'Campus Student Center Helpdesk'

    const recovery = await approveAndAdvanceRecovery({
      recoveryId: req.params.id,
      actorUid: req.user.uid,
      action,
      handoffLocation,
    })

    return res.json({ ok: true, recovery })
  } catch (error) {
    return next(error)
  }
})

export default router
