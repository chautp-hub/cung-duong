import {
  GoogleAuthProvider,
  linkWithPopup,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { auth } from '../lib/firebase'

interface AuthState {
  user: User | null
  loading: boolean
  /** Đăng nhập Google. Tài khoản khách cũ thì liên kết để giữ dữ liệu; Google đó đã dùng app thì ném lỗi `auth/credential-already-in-use`. */
  signInWithGoogle: () => Promise<void>
  /** Sau lỗi `credential-already-in-use`: bỏ tài khoản khách, đăng nhập tài khoản Google đã có. */
  switchToGoogle: (err: unknown) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(Boolean(auth))
  // Liên kết giữ nguyên đối tượng User (chỉ đổi isAnonymous), nên tự vẽ lại.
  const [, bump] = useState(0)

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
      // Khách cũ (trước khi bắt buộc đăng nhập): liên kết vào tài khoản khách, giữ nguyên chuyến, tiền, vai trò.
      if (auth.currentUser?.isAnonymous) {
        await linkWithPopup(auth.currentUser, provider)
        bump((n) => n + 1)
      } else await signInWithPopup(auth, provider)
    },
    async switchToGoogle(err) {
      const cred = GoogleAuthProvider.credentialFromError(err as Parameters<typeof GoogleAuthProvider.credentialFromError>[0])
      if (auth && cred) await signInWithCredential(auth, cred)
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
