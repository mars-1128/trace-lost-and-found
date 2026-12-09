import { Router } from 'express'
import { FieldValue } from 'firebase-admin/firestore'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { sanitizeText } from '../utils/security.js'

const router = Router()

function formatProfileDoc(data, fallbackUser) {
  const src = data || {}
  return {
    uid: fallbackUser.uid,
    email: src.email || fallbackUser.email || '',
    name: src.name || fallbackUser.name || 'Campus User',
    campusId: src.campusId || '',
    department: src.department || '',
    role: src.role || 'student',
    notificationPrefs: {
      matchAlerts: src.notificationPrefs?.matchAlerts ?? true,
      requireHumanApproval: src.notificationPrefs?.requireHumanApproval ?? true,
    },
    createdAt: src.createdAt?.toDate?.()?.toISOString?.() || src.createdAt || null,
    updatedAt: src.updatedAt?.toDate?.()?.toISOString?.() || src.updatedAt || null,
  }
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { db } = getFirebaseAdmin()
    const userRef = db.collection('users').doc(req.user.uid)
    const snap = await userRef.get()

    if (!snap.exists) {
      const nowIso = new Date().toISOString()
      const initialProfile = {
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
      }
      await userRef.set(initialProfile)
      return res.json({
        ok: true,
        profile: formatProfileDoc(
          { ...initialProfile, createdAt: nowIso, updatedAt: nowIso },
          req.user
        ),
      })
    }

    return res.json({
      ok: true,
      profile: formatProfileDoc(snap.data(), req.user),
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

    const baseData = existing.exists ? existing.data() : {}
    const nowIso = new Date().toISOString()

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

    await Promise.all([
      userRef.set(updates, { merge: true }),
      updates.name
        ? auth.updateUser(req.user.uid, { displayName: updates.name })
        : Promise.resolve(),
    ])

    return res.json({
      ok: true,
      profile: formatProfileDoc(
        {
          ...baseData,
          ...updates,
          createdAt: baseData.createdAt || nowIso,
          updatedAt: nowIso,
        },
        {
          ...req.user,
          name: updates.name || req.user.name,
        }
      ),
    })
  } catch (error) {
    return next(error)
  }
})

export default router
