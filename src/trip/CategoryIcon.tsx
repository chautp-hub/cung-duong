import type { ReactNode } from 'react'

/** Biểu tượng hạng mục chi (nét kiểu Lucide), thay cho chữ cái đầu: nhìn là biết xăng, BOT, chỗ ngủ hay ăn uống. */
const PATHS: Record<string, ReactNode> = {
  fuel: (
    <>
      <path d="M3 22h12M4 9h10" />
      <path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18" />
      <path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5" />
    </>
  ),
  toll: (
    <>
      <path d="M4 21V8" />
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="m9 8-3 4M15 8l-3 4M21 8l-3 4" />
    </>
  ),
  lodging: (
    <>
      <path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9" />
    </>
  ),
  food: (
    <>
      <path d="M3 2v7a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V2M7 2v20" />
      <path d="M21 15V2a5 5 0 0 0-5 5v6a2 2 0 0 0 2 2h3Zm0 0v7" />
    </>
  ),
  tickets: (
    <>
      <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
      <path d="M13 5v2M13 11v2M13 17v2" />
    </>
  ),
}

export function CategoryIcon({ id }: { id: string }) {
  return (
    <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-md bg-road text-line">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        {PATHS[id] ?? PATHS.tickets}
      </svg>
    </span>
  )
}
