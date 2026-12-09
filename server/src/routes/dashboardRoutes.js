import { Router } from 'express'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { enrichMatchWithSignedUrls } from '../services/matchingService.js'

const router = Router()

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { db } = getFirebaseAdmin()

    const [
      lostSnap,
      foundSnap,
      ownerMatchSnap,
      finderMatchSnap,
      ownerRecSnap,
      finderRecSnap,
      notifSnap,
      tasksSnap,
    ] = await Promise.all([
      db.collection('lostItems').where('status', '==', 'active').limit(50).get(),
      db.collection('foundItems').where('status', '==', 'active').limit(50).get(),
      db.collection('potentialMatches').where('lostOwnerUid', '==', req.user.uid).limit(20).get(),
      db.collection('potentialMatches').where('finderUid', '==', req.user.uid).limit(20).get(),
      db.collection('recoveryRecords').where('ownerUid', '==', req.user.uid).limit(20).get(),
      db.collection('recoveryRecords').where('finderUid', '==', req.user.uid).limit(20).get(),
      db.collection('notifications').where('recipientUid', '==', req.user.uid).where('read', '==', false).limit(20).get(),
      db.collection('agentTasks').where('userUid', '==', req.user.uid).limit(10).get(),
    ])

    const matchMap = new Map()
    for (const d of [...ownerMatchSnap.docs, ...finderMatchSnap.docs]) {
      matchMap.set(d.id, { id: d.id, ...d.data() })
    }

    const recoveryMap = new Map()
    for (const d of [...ownerRecSnap.docs, ...finderRecSnap.docs]) {
      recoveryMap.set(d.id, d.data())
    }
    const recoveredCount = Array.from(recoveryMap.values()).filter(
      (r) => r.stage === 'recovered'
    ).length

    const recentMatches = await Promise.all(
      Array.from(matchMap.values())
        .sort((a, b) => (b.score || 0) - (a.score || 0))
        .slice(0, 4)
        .map((m) => enrichMatchWithSignedUrls(m))
    )

    const recentTasks = tasksSnap.docs
      .map((d) => {
        const data = d.data()
        return {
          id: d.id,
          goal: data.goal,
          status: data.status,
          currentAgent: data.currentAgent,
          finalSummary: data.finalSummary,
          createdAt: data.createdAt?.toDate?.()?.toISOString?.() || null,
        }
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .slice(0, 4)

    return res.json({
      ok: true,
      metrics: {
        activeLostCount: lostSnap.size,
        activeFoundCount: foundSnap.size,
        potentialMatchesCount: matchMap.size,
        recoveredCount,
        unreadNotificationsCount: notifSnap.size,
      },
      recentMatches,
      recentTasks,
    })
  } catch (error) {
    return next(error)
  }
})

export default router
