import { defineConfig } from 'vitest/config'
import { dependencyNotices } from './scripts/notices.ts'
import { verifyCatalog } from './scripts/verify-catalog.ts'

export default defineConfig(() => {
  verifyCatalog()
  return {
    base: './',
    plugins: [{
      name: 'strataforge-notices',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'third-party-notices.txt', source: dependencyNotices() })
      },
    }],
    build: {
      target: 'es2022',
      modulePreload: false,
      cssCodeSplit: false,
      assetsInlineLimit: 2_000_000,
      rolldownOptions: { output: { codeSplitting: false } },
    },
    test: { include: ['tests/**/*.test.ts'], exclude: ['tests/browser/**'] },
  }
})
