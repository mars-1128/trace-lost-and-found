import { Router } from 'express'
import { FieldValue } from 'firebase-admin/firestore'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'
import { requireAuth } from '../middleware/authMiddleware.js'

const router = Router()

function sanitizeText(value, maxLen) {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, maxLen)
}

function formatProfileDoc(docSnap, fallbackUser) {
  const data = docSnap.exists ? docSnap.data() : {}
  return {
    uid: fallbackUser.uid,
    email: data.email || fallbackUser.email || '',
    name: data.name || fallbackUser.name || 'Campus User',
    campusId: data.campusId || '',
    department: data.department || '',
    role: data.role || 'student',
    notificationPrefs: {
      matchAlerts: data.notificationPrefs?.matchAlerts ?? true,
      requireHumanApproval: data.notificationPrefs?.requireHumanApproval ?? true,
    },
    createdAt: data.createdAt?.toDate?.()?.toISOString?.() || null,
    updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || null,
  }
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { db } = getFirebaseAdmin()
    const userRef = db.collection('users').doc(req.user.uid)
    let snap = await userRef.get()

    if (!snap.exists) {
      await userRef.set({
        uid: req.user.uid,
        email: req.user.email || '',
        name: req.user.name || 'Campus User',
        campusId: '',
        department: '',
        role: 'student',
        notificationPrefs: {
          matchAlerts: true,
          requireHumanApproval: true,
        },
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      })
      snap = await userRef.get()
    }

    return res.json({
      ok: true,
      profile: formatProfileDoc(snap, req.user),
    })
  } catch (error) {
    return next(error)
  }
})

router.put('/', requireAuth, async (req, res, next) => {
  try {
    const { name, campusId, department, notificationPrefs } = req.body || {}
    const updates = { updatedAt: FieldValue.serverTimestamp() }

    if (name !== undefined) {
      const cleanName = sanitizeText(name, 80)
      if (cleanName.length < 2) {
        return res.status(400).json({
          error: 'Name must be between 2 and 80 characters.',
        })
      }
      updates.name = cleanName
    }

    if (campusId !== undefined) {
      updates.campusId = sanitizeText(campusId, 40)
    }

    if (department !== undefined) {
      updates.department = sanitizeText(department, 80)
    }

    if (notificationPrefs !== undefined) {
      if (typeof notificationPrefs !== 'object' || notificationPrefs === null) {
        return res.status(400).json({ error: 'Invalid notificationPrefs format.' })
      }
      updates.notificationPrefs = {
        matchAlerts: Boolean(notificationPrefs.matchAlerts),
        requireHumanApproval: Boolean(notificationPrefs.requireHumanApproval),
      }
    }

    const { auth, db } = getFirebaseAdmin()
    const userRef = db.collection('users').doc(req.user.uid)
    const existing = await userRef.get()

    if (!existing.exists) {
      updates.uid = req.user.uid
      updates.email = req.user.email || ''
      updates.role = 'student'
      updates.createdAt = FieldValue.serverTimestamp()
      if (!updates.name) updates.name = req.user.name || 'Campus User'
      if (!updates.notificationPrefs) {
        updates.notificationPrefs = {
          matchAlerts: true,
          requireHumanApproval: true,
        }
      }
    }

    await userRef.set(updates, { merge: true })

    if (updates.name) {
      await auth.updateUser(req.user.uid, { displayName: updates.name })
    }

    const updatedSnap = await userRef.get()
    return res.json({
      ok: true,
      profile: formatProfileDoc(updatedSnap, {
        ...req.user,
        name: updates.name || req.user.name,
      }),
    })
  } catch (error) {
    return next(error)
  }
})

export default router
