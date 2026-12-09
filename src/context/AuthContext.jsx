import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { auth, isFirebaseConfigured } from '../lib/firebase'
import { apiRequest, wakeBackend } from '../lib/apiClient'
import { AuthContext } from './useAuth'

function mapAuthError(error) {
  const code = error?.code || ''
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Try signing in instead.'
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Incorrect email or password. Please check your credentials.'
  }
  if (code === 'auth/weak-password') {
    return 'Password is too weak. Use at least 6 characters.'
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.'
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed attempts. Please wait a moment and try again.'
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while contacting Firebase Authentication.'
  }
  return error?.message || 'Authentication failed. Please try again.'
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(isFirebaseConfigured)
  const [profileWarning, setProfileWarning] = useState('')

  const syncProfile = useCallback(async () => {
    try {
      setProfileWarning('')
      const res = await apiRequest('/api/profile')
      setProfile(res.profile)
      return res.profile
    } catch (error) {
      setProfileWarning(
        error?.message ||
          'Could not reach backend profile service. Make sure the Express server is running.'
      )
      return null
    }
  }, [])

  useEffect(() => {
    wakeBackend()
    if (!isFirebaseConfigured || !auth) {
      return undefined
    }

    setPersistence(auth, browserLocalPersistence).catch(() => {})

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser)
      if (firebaseUser) {
        await syncProfile()
      } else {
        setProfile(null)
        setProfileWarning('')
      }
      setLoading(false)
    })

    return () => unsubscribe()
  }, [syncProfile])

  const register = useCallback(async ({ name, campusId, email, password }) => {
    if (!auth) {
      throw new Error('Firebase is not configured. Check your .env file.')
    }
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
      const cleanName = name.trim()
      await updateProfile(cred.user, { displayName: cleanName })
      const res = await apiRequest('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: cleanName,
          campusId: campusId?.trim() || '',
        }),
      })
      setProfile(res.profile)
      return cred.user
    } catch (error) {
      if (error?.code) {
        throw new Error(mapAuthError(error), { cause: error })
      }
      throw error
    }
  }, [])

  const login = useCallback(
    async ({ email, password }) => {
      if (!auth) {
        throw new Error('Firebase is not configured. Check your .env file.')
      }
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password)
        await syncProfile()
        return cred.user
      } catch (error) {
        if (error?.code) {
          throw new Error(mapAuthError(error), { cause: error })
        }
        throw error
      }
    },
    [syncProfile]
  )

  const logout = useCallback(async () => {
    if (!auth) return
    await signOut(auth)
    setUser(null)
    setProfile(null)
  }, [])

  const updateUserProfile = useCallback(async (updates) => {
    const res = await apiRequest('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(updates),
    })
    setProfile(res.profile)
    if (auth?.currentUser && updates.name) {
      await updateProfile(auth.currentUser, { displayName: updates.name })
    }
    return res.profile
  }, [])

  const contextValue = useMemo(
    () => ({
      user,
      profile,
      loading,
      profileWarning,
      isFirebaseConfigured,
      register,
      login,
      logout,
      refreshProfile: syncProfile,
      updateUserProfile,
    }),
    [user, profile, loading, profileWarning, register, login, logout, syncProfile, updateUserProfile]
  )

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
}
