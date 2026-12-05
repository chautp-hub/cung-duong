import {
  GoogleAuthProvider,
  linkWithPopup,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { auth } from '../lib/firebase'

interface AuthState {
  user: User | null
  loading: boolean
  signInWithGoogle: () => Promise<void>
  /** Vào nhanh bằng link mời, không cần tài khoản (khách). */
  signInAsGuest: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(Boolean(auth))

  useEffect(() => {
    if (!auth) return
    return onAuthStateChanged(auth, (u) => {
      setUser(u)
      setLoading(false)
    })
  }, [])

  const value: AuthState = {
    user,
    loading,
    async signInWithGoogle() {
      if (!auth) return
      const provider = new GoogleAuthProvider()
      // Khách đã vào bằng link mời: nâng cấp lên tài khoản Google, giữ nguyên dữ liệu.
      if (auth.currentUser?.isAnonymous) await linkWithPopup(auth.currentUser, provider)
      else await signInWithPopup(auth, provider)
    },
    async signInAsGuest() {
      if (auth && !auth.currentUser) await signInAnonymously(auth)
    },
    async signOut() {
      if (auth) await fbSignOut(auth)
    },
  }

  return <AuthContext value={value}>{children}</AuthContext>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth phải nằm trong AuthProvider')
  return ctx
}
