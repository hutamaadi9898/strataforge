import { createHash } from 'node:crypto'
import { readFile, writeFile, rename, rm } from 'node:fs/promises'
import { realpath } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { gzipSync } from 'node:zlib'

// Consume the Vite production output, not a second game build.
const root = resolve('dist')
const used = new Map()
async function read(name) {
  const path = resolve(root, name)
  if (!path.startsWith(root + sep)) throw Error('External dependency: ' + name)
  const real = await realpath(path)
  if (!real.startsWith((await realpath(root)) + sep)) throw Error('Dependency escapes release directory: ' + name)
  const value = await readFile(real, 'utf8')
  if (/\.(?:css|js)$/.test(name) && /(?:\/\/|\/\*)[#@]\s*sourceMappingURL\s*=/.test(value)) {
    throw Error('Source map reference in release asset: ' + name)
  }
  used.set(name, value)
  return value
}

let html = await read('index.html')
const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>\s*<\/script>/gi)]
if ((html.match(/<script\b/gi) ?? []).length !== 1 || scripts.length !== 1) throw Error('Expected exactly one local JS entry')
async function checked(tag, name) {
  const body = await read(name)
  const expected = createHash('sha384').update(body).digest('base64')
  if (!tag.includes('integrity="sha384-' + expected + '"')) throw Error('Mismatched build asset: ' + name)
  return body
}
for (const [tag, src] of scripts) {
  const js = await checked(tag, src)
  const safe = js.replace(/<\/script/gi, fragment => '<\\/' + fragment.slice(2))
  html = html.replace(tag, () => '<script type="module">' + safe + '</script>')
}
for (const [tag, href] of html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/gi)) {
  const css = await checked(tag, href)
  if (/<\/style|@import\s|url\(\s*(?!["']?(?:data:|#))/i.test(css)) {
    throw Error('Offline CSS must be self-contained')
  }
  html = html.replace(tag, () => '<style>' + css + '</style>')
}
const shell = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
const links = /\b(?:src|href|srcset|poster|action)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi
if ([...shell.matchAll(links)].some(m => !/^(?:data:|#)/i.test(m[1] ?? m[2] ?? m[3]))) throw Error('Offline HTML has external dependencies')
const notices = await read('third-party-notices.txt')
used.delete('third-party-notices.txt')
if (notices.includes('-->')) throw Error('Unsafe HTML in dependency notices')
html = html.replace('</head>', () => '<!--\n' + notices + '\n-->\n</head>')
const policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; base-uri 'none'; form-action 'none'"
html = html.replace('<head>', () => '<head>\n  <meta http-equiv="Content-Security-Policy" content="' + policy + '">')
const out = 'Strataforge.html'
const gzipBytes = [...used.values()].reduce((n, v) => n + gzipSync(v, { level: 9 }).length, 0)
if (gzipBytes >= 1_500_000) throw Error('Required assets exceed gzip-9 transfer budget')
const staged = resolve(root, out + '.' + process.pid + '.tmp')
await writeFile(staged, html, { flag: 'wx' })
try {
  await rename(staged, resolve(root, out))
} finally {
  await rm(staged, { force: true })
}
console.log('Production gzip-9 bytes:', gzipBytes, [...used.keys()].join(', '))
console.log(out, Buffer.byteLength(html), 'bytes', 'sha256:', createHash('sha256').update(html).digest('hex'))
