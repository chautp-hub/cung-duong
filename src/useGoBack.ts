import { useNavigate } from 'react-router'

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
