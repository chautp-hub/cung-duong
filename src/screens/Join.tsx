import { useParams } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { Logo, Screen } from './Home'

/** Mở từ link mời: /j/MC28KD */
export function Join() {
  const { code = '' } = useParams()
  const { user, signInAsGuest, signInWithGoogle } = useAuth()

  return (
    <Screen>
      <div className="flex flex-1 flex-col justify-end gap-3 pb-6">
        <Logo />
        <p className="m-0 text-[15px] text-muted">Bạn được mời tham gia một chuyến đi</p>
        <p className="m-0 text-[28px] font-bold tracking-[0.12em]">{code.toUpperCase()}</p>
      </div>
      {user ? (
        <p className="m-0 rounded-xl bg-pine-soft p-4 text-[14px] text-pine">Đã đăng nhập. Phần vào chuyến đang được làm.</p>
      ) : (
        <>
          <button onClick={() => void signInAsGuest()} className="btn-primary">
            Vào chuyến, không cần tài khoản
          </button>
          <button onClick={() => void signInWithGoogle()} className="btn-secondary">
            Đăng nhập bằng Google
          </button>
        </>
      )}
    </Screen>
  )
}
