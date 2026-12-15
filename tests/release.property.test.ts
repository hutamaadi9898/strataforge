import { it, expect } from 'vitest'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, linkSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const pack = resolve('tools/package-offline.mjs')
const digest = (text: string) => createHash('sha384').update(text).digest('base64')

it('rejects mixed or incomplete offline releases and preserves the prior artifact', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'strata-release-'))
  const dist = join(cwd, 'dist')
  const out = join(dist, 'Strataforge.html')
  const build = () => spawnSync(process.execPath, [pack], { cwd, encoding: 'utf8', timeout: 5000 })
  try {
    mkdirSync(dist)
    const js = 'document.title="Free 42"'
    const css = 'body{color:navy}'
    const shell = '<!doctype html><html><head><script type="module" src="./app.js" integrity="sha384-' +
      digest(js) + '"></script><link rel="stylesheet" href="./app.css" integrity="sha384-' +
      digest(css) + '"></head><body></body></html>'
    const put = (file: string, value: string) => writeFileSync(join(dist, file), value)
    put('third-party-notices.txt', 'Example license')
    put('index.html', shell)
    put('app.js', js)
    put('app.css', css)
    expect(build().status).toBe(0)
    const html = readFileSync(out, 'utf8')
    for (const part of [js, css, 'Example license', 'Content-Security-Policy']) expect(html).toContain(part)
    const old = join(cwd, 'prior.html')
    linkSync(out, old)
    const reject = (match: string) => {
      const result = build()
      expect(result.status).not.toBe(0)
      expect(result.stderr).toContain(match)
      expect(readFileSync(out, 'utf8')).toBe(html)
    }
    for (const [file, text] of [['app.js', js], ['app.css', css]] as const) {
      put(file, text + ' ')
      reject('Mismatched build asset')
      put(file, text)
    }
    for (const extra of ["<img srcset='unbundled.png'>", '<video poster=unbundled.png></video>', '<script>boot()</script>']) {
      put('index.html', shell.replace('</body>', extra + '</body>'))
      reject(extra.startsWith('<script') ? 'one local JS entry' : 'external dependencies')
    }
    put('index.html', shell)
    put('app.js', js + '\n//# sourceMappingURL=debug.map')
    reject('Source map reference')
    put('app.js', js)
    expect(build().status).toBe(0)
    expect(readFileSync(out, 'utf8')).toBe(html)
    put('third-party-notices.txt', 'Updated license')
    expect(build().status).toBe(0)
    expect(readFileSync(out, 'utf8')).toContain('Updated license')
    expect(readFileSync(old, 'utf8')).toBe(html)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 20_000)
