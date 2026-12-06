import { useState } from 'react'
import { memberFields, readProfile, shareOptions, type Profile, type ShareKey } from '../lib/profile'
import { useDocData } from './hooks'

/** Hồ sơ cá nhân của mình; `loading` khi chưa đọc xong. */
export function useProfile(uid: string | null | undefined): { profile: Profile; loading: boolean } {
  const doc = useDocData<{ profile?: unknown; emergencyPhone?: unknown }>(uid ? `users/${uid}` : null)
  return { profile: readProfile(doc.data), loading: doc.loading }
}

/** Lựa chọn chép hồ sơ vào chuyến: mặc định theo `shareOptions`, người dùng bật tắt từng phần. */
export function useShareChoice(uid: string | null | undefined) {
  const { profile, loading } = useProfile(uid)
  const options = shareOptions(profile)
  const [picked, setPicked] = useState<Partial<Record<ShareKey, boolean>>>({})
  const chosen = Object.fromEntries(options.map((o) => [o.key, picked[o.key] ?? o.on])) as Partial<Record<ShareKey, boolean>>
  return {
    profile,
    loading,
    options: options.map((o) => ({ ...o, on: chosen[o.key] ?? false })),
    toggle: (k: ShareKey) => setPicked((x) => ({ ...x, [k]: !(chosen[k] ?? false) })),
    fields: () => memberFields(profile, chosen),
  }
}
