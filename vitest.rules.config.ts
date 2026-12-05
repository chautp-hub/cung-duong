import { defineConfig } from 'vitest/config'

// Test luật Firestore, chạy trong emulator: npm run test:rules
export default defineConfig({
  test: { include: ['tests/**/*.test.ts'], environment: 'node', fileParallelism: false },
})
