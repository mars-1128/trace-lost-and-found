import { Router } from 'express'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { approveAndAdvanceRecovery } from '../services/notificationService.js'
import {
  fetchDualRoleDocs,
  isValidDocId,
  sortDescByDateField,
} from '../utils/firestoreHelpers.js'

const router = Router()

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { db } = getFirebaseAdmin()
    const recoveries = sortDescByDateField(
      await fetchDualRoleDocs(
        db,
        'recoveryRecords',
        'ownerUid',
        'finderUid',
        req.user.uid,
        30
      ),
      'updatedAt'
    )

    return res.json({ ok: true, recoveries })
  } catch (error) {
    return next(error)
  }
})

router.post('/:id/approve', requireAuth, async (req, res, next) => {
  try {
    if (!isValidDocId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid recovery id.' })
    }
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
