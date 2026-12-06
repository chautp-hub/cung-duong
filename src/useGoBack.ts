import { useLocation, useNavigate } from 'react-router'

/**
 * Quay lại màn trước như nút Back của máy: mở Quỹ chung từ mục Thêm thì về Thêm, mở từ Tổng quan thì về Tổng quan.
 * Chỉ khi không có màn trước trong app (mở thẳng bằng link, tải lại trang) mới đi tới `fallback`.
 * React Router ghi số thứ tự mục lịch sử vào `history.state.idx`; thay thế (replace) giữ nguyên số này.
 */
export function useGoBack() {
  const navigate = useNavigate()
  return (fallback: string) => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate(fallback, { relative: 'path', replace: true })
  }
}

/** Đánh dấu link mở một tab của chuyến từ màn khác (Tổng quan): tab đó hiện nút quay lại. */
export const FROM_LINK = { state: { back: true } } as const

/**
 * Tab của chuyến (Lịch trình, Đoàn xe, Chi phí) bình thường không có nút quay lại vì đã có thanh tab;
 * mở từ một ô ở Tổng quan (`FROM_LINK`) thì có, để về đúng màn vừa bấm như Quỹ chung.
 */
export function useTabBack(): string | undefined {
  const state = useLocation().state as { back?: boolean } | null
  return state?.back ? '..' : undefined
}
