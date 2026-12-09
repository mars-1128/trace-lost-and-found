import { Router } from 'express'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { runAgentInvestigation } from '../services/agentOrchestrator.js'
import {
  isValidDocId,
  serializeDoc,
  sortDescByDateField,
} from '../utils/firestoreHelpers.js'
import { sanitizeText } from '../utils/security.js'

const router = Router()

router.post('/run', requireAuth, async (req, res, next) => {
  try {
    const goal = sanitizeText(req.body?.goal, 400)
    if (goal.length < 5) {
      return res.status(400).json({
        error: 'Please enter an investigation goal of at least 5 characters.',
      })
    }

    const planSteps = Array.isArray(req.body?.planSteps) ? req.body.planSteps : []
    const contextItem = req.body?.contextItem || null

    const result = await runAgentInvestigation({
      userUid: req.user.uid,
      goal,
      planSteps,
      contextItem,
    })

    return res.status(201).json({ ok: true, ...result })
  } catch (error) {
    return next(error)
  }
})

router.get('/tasks', requireAuth, async (req, res, next) => {
  try {
    const { db } = getFirebaseAdmin()
    const snap = await db
      .collection('agentTasks')
      .where('userUid', '==', req.user.uid)
      .limit(25)
      .get()

    const tasks = sortDescByDateField(
      snap.docs.map((doc) => serializeDoc(doc)),
      'createdAt'
    )

    return res.json({ ok: true, tasks })
  } catch (error) {
    return next(error)
  }
})

router.get('/tasks/:taskId', requireAuth, async (req, res, next) => {
  try {
    if (!isValidDocId(req.params.taskId)) {
      return res.status(400).json({ error: 'Invalid taskId.' })
    }

    const { db } = getFirebaseAdmin()
    const taskSnap = await db.collection('agentTasks').doc(req.params.taskId).get()
    if (!taskSnap.exists) {
      return res.status(404).json({ error: 'Agent task not found.' })
    }
    const task = taskSnap.data()
    if (task.userUid !== req.user.uid) {
      return res.status(403).json({ error: 'Unauthorized task access.' })
    }

    const logsSnap = await db
      .collection('agentActivityLogs')
      .where('taskId', '==', req.params.taskId)
      .limit(50)
      .get()

    const logs = logsSnap.docs
      .map((d) => d.data())
      .sort((a, b) => (a.stepIndex || 0) - (b.stepIndex || 0))

    return res.json({ ok: true, task, logs })
  } catch (error) {
    return next(error)
  }
})

export default router
