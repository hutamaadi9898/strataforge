import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { contentHash, validateCatalog } from '../src/core/catalog.ts'

export function verifyCatalog(directory = 'data') {
  const names = readdirSync(directory).filter(name => name.endsWith('.json')).sort()
  const hash = createHash('sha256')
  const documents: Record<string, unknown> = {}
  for (const name of names) {
    const bytes = readFileSync(join(directory, name))
    if (bytes.subarray(0, 3).equals(Buffer.from([239, 187, 191])) || bytes.includes(13) || bytes.at(-1) !== 10) {
      throw new Error(name + ': expected no BOM, LF only, including final newline')
    }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    const doc: unknown = JSON.parse(text)
    if (text !== JSON.stringify(doc, null, 2) + '\n') throw new Error(name + ': noncanonical JSON encoding')
    documents[name] = doc
    hash.update(bytes)
  }
  validateCatalog(documents)
  const actual = hash.digest('hex')
  if (actual !== contentHash) throw new Error('data/*.json: slice-1 content hash mismatch: ' + actual)
  return actual
}
