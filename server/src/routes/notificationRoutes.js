import { Router } from 'express'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'
import { requireAuth } from '../middleware/authMiddleware.js'

const router = Router()

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { db } = getFirebaseAdmin()
    const snap = await db
      .collection('notifications')
      .where('recipientUid', '==', req.user.uid)
      .limit(40)
      .get()

    const notifications = snap.docs
      .map((doc) => {
        const d = doc.data()
        return {
          ...d,
          id: doc.id,
          createdAt: d.createdAt?.toDate?.()?.toISOString?.() || null,
        }
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))

    return res.json({ ok: true, notifications })
  } catch (error) {
    return next(error)
  }
})

router.patch('/:id/read', requireAuth, async (req, res, next) => {
  try {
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

    await Promise.all(snap.docs.map((d) => d.ref.update({ read: true })))
    return res.json({ ok: true, updated: snap.size })
  } catch (error) {
    return next(error)
  }
})

export default router
