import { Router } from 'express'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import {
  enrichMatchesWithSignedUrls,
  runMatchingForItem,
} from '../services/matchingService.js'
import { fetchDualRoleDocs, isValidDocId } from '../utils/firestoreHelpers.js'

const router = Router()

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { db } = getFirebaseAdmin()
    const rawMatches = await fetchDualRoleDocs(
      db,
      'potentialMatches',
      'lostOwnerUid',
      'finderUid',
      req.user.uid,
      30
    )

    const matches = await enrichMatchesWithSignedUrls(rawMatches)
    matches.sort((a, b) => (b.score || 0) - (a.score || 0))

    return res.json({ ok: true, matches })
  } catch (error) {
    return next(error)
  }
})

router.post('/run', requireAuth, async (req, res, next) => {
  try {
    const itemType = req.body?.itemType === 'found' ? 'found' : 'lost'
    const itemId = String(req.body?.itemId || '').trim()
    const broadenSearch = Boolean(req.body?.broadenSearch)
    if (!isValidDocId(itemId)) {
      return res.status(400).json({ error: 'Valid itemId is required.' })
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
