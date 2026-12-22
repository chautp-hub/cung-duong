/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // src/pwa.ts tự đăng ký để kiểm tra bản mới và tải lại trang.
      injectRegister: false,
      // Bản mới chiếm quyền ngay, không chờ đóng hết tab (iPhone gần như không bao giờ đóng hết).
      // /__/ là trang của Firebase (đăng nhập Google mở /__/auth/handler): không trả index.html thay nó.
      workbox: { skipWaiting: true, clientsClaim: true, cleanupOutdatedCaches: true, navigateFallbackDenylist: [/^\/__\//] },
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Cung đường',
        short_name: 'Cung đường',
        description: 'Cuộc đời là những chuyến đi. Lên kế hoạch và chia tiền cho chuyến đi ô tô cùng nhóm.',
        lang: 'vi',
        start_url: '/',
        display: 'standalone',
        background_color: '#ECEEEF',
        theme_color: '#2B3036',
        // Android (app đã cài): nút Chia sẻ của trình duyệt, Facebook… có "Cung đường" để lưu thẳng vào Muốn đi.
        share_target: { action: '/muon-di/moi', method: 'GET', params: { title: 'title', text: 'text', url: 'url' } },
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
