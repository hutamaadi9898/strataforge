import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { gzipSync } from 'node:zlib'

// Consume the Vite production output, not a second game build.
const root = resolve('dist')
const used = new Map()
async function read(name) {
  const path = resolve(root, name)
  if (!path.startsWith(root + sep)) throw Error('External dependency: ' + name)
  const value = await readFile(path, 'utf8')
  used.set(name, value)
  return value
}

let html = await read('index.html')
const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>\s*<\/script>/gi)]
if (scripts.length !== 1) throw Error('Expected exactly one local JS entry')
for (const [tag, src] of scripts) {
  const js = await read(src)
  const safe = js.replace(/<\/script/gi, fragment => '<\\/' + fragment.slice(2))
  html = html.replace(tag, () => '<script type="module">' + safe + '</script>')
}
for (const [tag, href] of html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/gi)) {
  const css = await read(href)
  if (/<\/style|@import\s|url\(\s*(?!["']?(?:data:|#))/i.test(css)) {
    throw Error('Offline CSS must be self-contained')
  }
  html = html.replace(tag, () => '<style>' + css + '</style>')
}
const shell = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
if (/(?:src|href)="(?!data:|#)/i.test(shell)) throw Error('Offline HTML has external dependencies')
const notices = await readFile(resolve(root, 'third-party-notices.txt'), 'utf8')
if (notices.includes('-->')) throw Error('Unsafe HTML in dependency notices')
html = html.replace('</head>', () => '<!--\n' + notices + '\n-->\n</head>')
const out = 'Strataforge.html'
await writeFile(resolve(root, out), html)
const gzipBytes = [...used.values()].reduce((n, v) => n + gzipSync(v, { level: 9 }).length, 0)
console.log('Production gzip-9 bytes:', gzipBytes, [...used.keys()].join(', '))
console.log(out, Buffer.byteLength(html), 'bytes', 'sha256:', createHash('sha256').update(html).digest('hex'))
