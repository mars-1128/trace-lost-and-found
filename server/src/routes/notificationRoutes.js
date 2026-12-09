import { Router } from 'express'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import {
  isValidDocId,
  serializeDoc,
  sortDescByDateField,
} from '../utils/firestoreHelpers.js'

const router = Router()

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { db } = getFirebaseAdmin()
    const snap = await db
      .collection('notifications')
      .where('recipientUid', '==', req.user.uid)
      .limit(40)
      .get()

    const notifications = sortDescByDateField(
      snap.docs.map((doc) => serializeDoc(doc)),
      'createdAt'
    )

    return res.json({ ok: true, notifications })
  } catch (error) {
    return next(error)
  }
})

router.patch('/:id/read', requireAuth, async (req, res, next) => {
  try {
    if (!isValidDocId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid notification id.' })
    }

    const { db } = getFirebaseAdmin()
    const ref = db.collection('notifications').doc(req.params.id)
    const snap = await ref.get()
    if (!snap.exists) {
      return res.status(404).json({ error: 'Notification not found.' })
    }
    if (snap.data().recipientUid !== req.user.uid) {
      return res.status(403).json({ error: 'Unauthorized notification update.' })
    }

    await ref.update({ read: true })
    return res.json({ ok: true })
  } catch (error) {
    return next(error)
  }
})

router.post('/read-all', requireAuth, async (req, res, next) => {
  try {
    const { db } = getFirebaseAdmin()
    const snap = await db
      .collection('notifications')
      .where('recipientUid', '==', req.user.uid)
      .where('read', '==', false)
      .limit(40)
      .get()

    if (!snap.empty) {
      const batch = db.batch()
      snap.docs.forEach((d) => batch.update(d.ref, { read: true }))
      await batch.commit()
    }

    return res.json({ ok: true, updated: snap.size })
  } catch (error) {
    return next(error)
  }
})

export default router
