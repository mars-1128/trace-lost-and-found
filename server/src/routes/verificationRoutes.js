import { Router } from 'express'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import {
  confirmVerificationDecision,
  createVerificationChallenge,
  submitVerificationAnswers,
} from '../services/verificationService.js'
import {
  createNotification,
  createOrUpdateRecoveryForMatch,
} from '../services/notificationService.js'

const router = Router()

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { db } = getFirebaseAdmin()
    const [claimSnap, verSnap] = await Promise.all([
      db.collection('verificationRequests').where('claimantUid', '==', req.user.uid).limit(30).get(),
      db.collection('verificationRequests').where('verifierUid', '==', req.user.uid).limit(30).get(),
    ])

    const seen = new Map()
    for (const doc of [...claimSnap.docs, ...verSnap.docs]) {
      const data = doc.data()
      seen.set(doc.id, {
        ...data,
        id: doc.id,
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || null,
        updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || null,
      })
    }

    const verifications = Array.from(seen.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    )

    return res.json({ ok: true, verifications })
  } catch (error) {
    return next(error)
  }
})

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const matchId = String(req.body?.matchId || '')
    if (!matchId) {
      return res.status(400).json({ error: 'matchId is required.' })
    }

    const challenge = await createVerificationChallenge({
      matchId,
      requesterUid: req.user.uid,
    })

    const notifyTarget =
      challenge.claimantUid === req.user.uid ? challenge.verifierUid : challenge.claimantUid
    await createNotification({
      recipientUid: notifyTarget,
      type: 'verification_requested',
      title: 'Ownership Verification Requested',
      message: `Agent 3 generated ownership questions for "${challenge.itemTitle}".`,
      relatedMatchId: matchId,
    })

    return res.status(201).json({ ok: true, verification: challenge })
  } catch (error) {
    return next(error)
  }
})

router.post('/:id/submit', requireAuth, async (req, res, next) => {
  try {
    const answers = req.body?.answers
    if (!Array.isArray(answers) || answers.length === 0) {
      return res.status(400).json({ error: 'Verification answers are required.' })
    }

    const updated = await submitVerificationAnswers({
      verificationId: req.params.id,
      claimantUid: req.user.uid,
      answers,
    })

    await createNotification({
      recipientUid: updated.verifierUid,
      type: 'verification_submitted',
      title: `Verification Submitted (${updated.evaluationScore}%)`,
      message: `Claimant answered questions for "${updated.itemTitle}" (Verdict: ${updated.verdict}). Please review and confirm.`,
      relatedMatchId: updated.matchId,
    })

    return res.json({ ok: true, verification: updated })
  } catch (error) {
    return next(error)
  }
})

router.post('/:id/confirm', requireAuth, async (req, res, next) => {
  try {
    const approved = Boolean(req.body?.approved)
    const updated = await confirmVerificationDecision({
      verificationId: req.params.id,
      actorUid: req.user.uid,
      approved,
    })

    let recovery = null
    if (approved) {
      recovery = await createOrUpdateRecoveryForMatch({
        matchId: updated.matchId,
        verificationId: updated.id,
        stage: 'approval_required',
      })
      await createNotification({
        recipientUid: updated.claimantUid,
        type: 'verification_confirmed',
        title: 'Ownership Confirmed — Approval Required for Handoff',
        message: `Ownership verified for "${updated.itemTitle}". Approve campus handoff in Recovery Tracking.`,
        relatedMatchId: updated.matchId,
      })
    }

    return res.json({ ok: true, verification: updated, recovery })
  } catch (error) {
    return next(error)
  }
})

export default router
