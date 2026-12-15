import { createHash } from 'node:crypto'
import { defineConfig } from 'vitest/config'
import { resolve } from 'node:path'
import { dependencyNotices } from './scripts/notices.ts'
import { verifyCatalog } from './scripts/verify-catalog.ts'

export default defineConfig(() => {
  verifyCatalog()
  return {
    base: './',
    appType: 'mpa',
    plugins: [{
      name: 'strataforge-preview-cache',
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          if (/^\/assets\/[\w.-]+-[\w-]{8}\.(js|css)$/.test(req.url?.split('?')[0] ?? '')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
          }
          next()
        })
      },
    }, {
      name: 'strataforge-integrity',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler(html, context) {
          return html.replace(/<(?:script|link)\b[^>]*(?:src|href)="\.\/(assets\/[^"]+\.(?:js|css))"[^>]*>/g, (tag, name: string) => {
            const item = context.bundle?.[name]
            if (!item) throw new Error('Missing asset ' + name)
            const digest = createHash('sha384').update(item.type === 'asset' ? item.source : item.code).digest('base64')
            return tag.slice(0, -1) + ' integrity="sha384-' + digest + '">'
          })
        },
      },
    }, {
      name: 'strataforge-notices',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'third-party-notices.txt', source: dependencyNotices() })
      },
    }],
    resolve: { alias: [{ find: /^phaser$/, replacement: resolve('node_modules/phaser/dist/phaser.esm.min.js') }] },
    build: {
      target: 'es2022',
      modulePreload: false,
      cssCodeSplit: false,
      assetsInlineLimit: 2_000_000,
      rolldownOptions: { output: { codeSplitting: false } },
    },
    test: { allowOnly: false, include: ['tests/**/*.test.ts'], exclude: ['tests/browser/**'] },
  }
})
