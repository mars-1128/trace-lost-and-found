import crypto from 'node:crypto'
import { FieldValue } from 'firebase-admin/firestore'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'
import { sanitizeText } from '../utils/security.js'

export async function createNotification({
  recipientUid,
  type,
  title,
  message,
  relatedMatchId = null,
}) {
  if (!recipientUid) return null
  const { db } = getFirebaseAdmin()
  const ref = db.collection('notifications').doc()
  const payload = {
    id: ref.id,
    recipientUid,
    type,
    title: sanitizeText(title, 120),
    message: sanitizeText(message, 400),
    relatedMatchId,
    read: false,
    createdAt: FieldValue.serverTimestamp(),
  }
  await ref.set(payload)
  return payload
}

export async function createOrUpdateRecoveryForMatch({
  matchId,
  verificationId = null,
  stage = 'approval_required',
}) {
  const { db } = getFirebaseAdmin()
  const matchSnap = await db.collection('potentialMatches').doc(matchId).get()
  if (!matchSnap.exists) {
    throw Object.assign(new Error('Match not found for recovery.'), { status: 404 })
  }
  const match = matchSnap.data()

  const recoveryRef = db.collection('recoveryRecords').doc(matchId)
  const existing = await recoveryRef.get()
  const handoffCode = existing.exists
    ? existing.data().handoffCode
    : `TRC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`

  const record = {
    id: matchId,
    matchId,
    verificationId,
    lostItemId: match.lostItemId,
    foundItemId: match.foundItemId,
    ownerUid: match.lostOwnerUid,
    finderUid: match.finderUid,
    itemTitle: match.foundSnapshot?.title || match.lostSnapshot?.title || 'Campus Item',
    stage,
    handoffCode,
    handoffLocation: existing.exists ? existing.data().handoffLocation || '' : '',
    approvedByHuman: existing.exists ? Boolean(existing.data().approvedByHuman) : false,
    updatedAt: FieldValue.serverTimestamp(),
  }

  if (!existing.exists) {
    record.createdAt = FieldValue.serverTimestamp()
  }

  await recoveryRef.set(record, { merge: true })
  return {
    ...record,
    createdAt: existing.exists
      ? existing.data().createdAt?.toDate?.()?.toISOString?.() || null
      : new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

export async function approveAndAdvanceRecovery({
  recoveryId,
  actorUid,
  action,
  handoffLocation = 'Campus Student Center Helpdesk',
}) {
  const { db } = getFirebaseAdmin()
  const ref = db.collection('recoveryRecords').doc(recoveryId)
  const snap = await ref.get()
  if (!snap.exists) {
    throw Object.assign(new Error('Recovery record not found.'), { status: 404 })
  }
  const record = snap.data()

  if (record.ownerUid !== actorUid && record.finderUid !== actorUid) {
    throw Object.assign(
      new Error('You are not authorized to update this recovery record.'),
      { status: 403 }
    )
  }

  if (action === 'approve_handoff') {
    const cleanLocation =
      sanitizeText(handoffLocation, 120) || 'Campus Student Center Helpdesk'
    const patch = {
      approvedByHuman: true,
      approvedByUid: actorUid,
      stage: 'handoff_scheduled',
      handoffLocation: cleanLocation,
    }
    const recipientUid = actorUid === record.ownerUid ? record.finderUid : record.ownerUid

    await Promise.all([
      ref.update({
        ...patch,
        updatedAt: FieldValue.serverTimestamp(),
      }),
      createNotification({
        recipientUid,
        type: 'recovery_approved',
        title: 'Handoff Approved',
        message: `Human approval granted for "${record.itemTitle}". Meet at ${cleanLocation} with handoff code ${record.handoffCode}.`,
        relatedMatchId: record.matchId,
      }),
    ])

    return {
      ...record,
      ...patch,
      updatedAt: new Date().toISOString(),
    }
  }

  if (action === 'mark_recovered') {
    if (!record.approvedByHuman) {
      throw Object.assign(
        new Error('Human handoff approval is required before marking an item recovered.'),
        { status: 400 }
      )
    }

    const batch = db.batch()
    batch.update(ref, {
      stage: 'recovered',
      recoveredAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    })
    batch.update(db.collection('lostItems').doc(record.lostItemId), {
      status: 'recovered',
      updatedAt: FieldValue.serverTimestamp(),
    })
    batch.update(db.collection('foundItems').doc(record.foundItemId), {
      status: 'recovered',
      updatedAt: FieldValue.serverTimestamp(),
    })
    batch.update(db.collection('potentialMatches').doc(record.matchId), {
      status: 'recovered',
      updatedAt: FieldValue.serverTimestamp(),
    })
    await batch.commit()

    return {
      ...record,
      stage: 'recovered',
      updatedAt: new Date().toISOString(),
    }
  }

  throw Object.assign(new Error('Invalid recovery action.'), { status: 400 })
}
