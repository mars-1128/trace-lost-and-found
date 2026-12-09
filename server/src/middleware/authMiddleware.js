import { getFirebaseAdmin } from '../config/firebaseAdmin.js'

export async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || ''
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Authentication required. Missing Bearer token.',
    })
  }

  const idToken = authHeader.slice(7).trim()
  if (!idToken) {
    return res.status(401).json({
      error: 'Authentication required. Empty Bearer token.',
    })
  }

  try {
    const { auth } = getFirebaseAdmin()
    const decoded = await auth.verifyIdToken(idToken)
    req.user = {
      uid: decoded.uid,
      email: decoded.email || null,
      name: decoded.name || null,
    }
    return next()
  } catch (error) {
    return res.status(401).json({
      error: 'Invalid or expired Firebase authentication token.',
      code: error.code || 'auth/invalid-token',
    })
  }
}
