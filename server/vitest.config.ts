import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'server-test-secret-not-for-production',
      JWT_EXPIRES_IN: '1h',
    },
  },
})
