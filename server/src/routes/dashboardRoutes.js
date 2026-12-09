import { Router } from 'express'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { enrichMatchesWithSignedUrls } from '../services/matchingService.js'
import {
  fetchDualRoleDocs,
  serializeDoc,
  sortDescByDateField,
} from '../utils/firestoreHelpers.js'

const router = Router()

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { db } = getFirebaseAdmin()

    const [
      lostCountSnap,
      foundCountSnap,
      matches,
      recoveries,
      unreadCountSnap,
      tasksSnap,
    ] = await Promise.all([
      db.collection('lostItems').where('status', '==', 'active').count().get(),
      db.collection('foundItems').where('status', '==', 'active').count().get(),
      fetchDualRoleDocs(db, 'potentialMatches', 'lostOwnerUid', 'finderUid', req.user.uid, 20),
      fetchDualRoleDocs(db, 'recoveryRecords', 'ownerUid', 'finderUid', req.user.uid, 20),
      db
        .collection('notifications')
        .where('recipientUid', '==', req.user.uid)
        .where('read', '==', false)
        .count()
        .get(),
      db.collection('agentTasks').where('userUid', '==', req.user.uid).limit(10).get(),
    ])

    const recoveredCount = recoveries.filter((r) => r.stage === 'recovered').length

    const recentMatches = await enrichMatchesWithSignedUrls(
      [...matches].sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 4)
    )

    const recentTasks = sortDescByDateField(
      tasksSnap.docs.map((doc) => {
        const serialized = serializeDoc(doc)
        return {
          id: serialized.id,
          goal: serialized.goal,
          status: serialized.status,
          currentAgent: serialized.currentAgent,
          finalSummary: serialized.finalSummary,
          createdAt: serialized.createdAt,
        }
      }),
      'createdAt'
    ).slice(0, 4)

    return res.json({
      ok: true,
      metrics: {
        activeLostCount: lostCountSnap.data().count,
        activeFoundCount: foundCountSnap.data().count,
        potentialMatchesCount: matches.length,
        recoveredCount,
        unreadNotificationsCount: unreadCountSnap.data().count,
      },
      recentMatches,
      recentTasks,
    })
  } catch (error) {
    return next(error)
  }
})

export default router
