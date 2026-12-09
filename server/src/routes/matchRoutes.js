import { Router } from 'express'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import {
  enrichMatchWithSignedUrls,
  runMatchingForItem,
} from '../services/matchingService.js'

const router = Router()

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { db } = getFirebaseAdmin()
    const [ownerSnap, finderSnap] = await Promise.all([
      db.collection('potentialMatches').where('lostOwnerUid', '==', req.user.uid).limit(30).get(),
      db.collection('potentialMatches').where('finderUid', '==', req.user.uid).limit(30).get(),
    ])

    const seen = new Map()
    for (const doc of [...ownerSnap.docs, ...finderSnap.docs]) {
      const data = doc.data()
      seen.set(doc.id, {
        ...data,
        id: doc.id,
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || null,
        updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || null,
      })
    }

    const matches = await Promise.all(
      Array.from(seen.values()).map((m) => enrichMatchWithSignedUrls(m))
    )
    matches.sort((a, b) => (b.score || 0) - (a.score || 0))

    return res.json({ ok: true, matches })
  } catch (error) {
    return next(error)
  }
})

router.post('/run', requireAuth, async (req, res, next) => {
  try {
    const itemType = req.body?.itemType === 'found' ? 'found' : 'lost'
    const itemId = String(req.body?.itemId || '')
    const broadenSearch = Boolean(req.body?.broadenSearch)
    if (!itemId) {
      return res.status(400).json({ error: 'itemId is required.' })
    }

    const col = itemType === 'lost' ? 'lostItems' : 'foundItems'
    const ownerField = itemType === 'lost' ? 'ownerUid' : 'finderUid'
    const { db } = getFirebaseAdmin()
    const snap = await db.collection(col).doc(itemId).get()

    if (!snap.exists) {
      return res.status(404).json({ error: 'Item not found.' })
    }
    const item = { id: snap.id, ...snap.data() }
    if (item[ownerField] !== req.user.uid) {
      return res.status(403).json({ error: 'Unauthorized item access.' })
    }

    const result = await runMatchingForItem({
      sourceType: itemType,
      sourceItem: item,
      broadenSearch,
    })

    return res.json({ ok: true, ...result })
  } catch (error) {
    return next(error)
  }
})

export default router
