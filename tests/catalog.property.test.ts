import { describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { catalog, contentHash, validateCatalog } from '../src/core/catalog'
import { verifyCatalog } from '../scripts/verify-catalog'

const names = readdirSync('data').filter(name => name.endsWith('.json')).sort()
const files = () => Object.fromEntries(names.map(name => [name, JSON.parse(readFileSync('data/' + name, 'utf8'))]))

describe('P0.2: fixed slice-1 content boundary', () => {
  it('binds two reads of the five approved files to one immutable projection', () => {
    const a = files(), b = files()
    expect(names).toHaveLength(5)
    expect(verifyCatalog()).toBe(contentHash)
    expect(createHash('sha256').update(Buffer.concat(names.map(n => readFileSync('data/' + n)))).digest('hex')).toBe(contentHash)
    expect(validateCatalog(a)).toBe(catalog)
    expect(validateCatalog(b)).toBe(catalog)
    const visit = (node: unknown) => {
      if (!node || typeof node !== 'object') return
      expect(Object.isFrozen(node)).toBe(true)
      Object.values(node).forEach(visit)
    }
    visit(catalog)
    expect(catalog.moldIds.map(id => catalog.molds[id])).toEqual(a['molds.json'].molds)
    expect(catalog.socketIds.map(id => catalog.sockets[id])).toEqual(a['conduits.json'].wallSockets)
    expect(catalog.conduitIds.map(id => catalog.conduits[id])).toEqual(a['conduits.json'].conduits)
    expect(catalog.materialIds.map(id => catalog.materials[id])).toEqual(a['materials.json'].materials)
    expect(catalog.moldIds.map(id => catalog.rack[id])).toEqual(a['molds.json'].molds.map((m: {defaultMaterials: string[]}) => m.defaultMaterials))
    const bag = Object.values(catalog.rack).flat()
    expect(bag).toHaveLength(31)
    expect(bag.reduce<Record<string, number>>((o, id) => ({...o, [id]: (o[id] || 0) + 1}), {}))
      .toEqual({ iron: 16, coal: 7, glass: 6, gold: 1, acid: 1 })
  })

  it('reports the offending file and entry for duplicate IDs, occupied cells and dangling offers', () => {
    const a = files()
    a['conduits.json'].wallSockets[1].id = 'L2'
    expect(() => validateCatalog(a)).toThrow('conduits.json.wallSockets[1].id')
    const b = files()
    b['molds.json'].molds[0].cells[1] = [0, 0]
    expect(() => validateCatalog(b)).toThrow('molds.json.molds[0].cells[1]')
    const c = files()
    c['depths.json'].economy.conduitOrder[0] = 'prism_refract'
    expect(() => validateCatalog(c)).toThrow('depths.json.economy.conduitOrder[0]')
    const d = files()
    d['depths.json'].depths.push({ depth: 4 })
    expect(() => validateCatalog(d)).toThrow('depths.json.depths')
  })

  it('rejects changes at every primitive path, each missing field, and every extended collection', () => {
    const docs = files()
    let mutations = 0
    function reject(file: string) {
      expect(() => validateCatalog(docs)).toThrow(file)
      ++mutations
    }
    function mutate(obj: object, file: string) {
      for (const [key, old] of Object.entries(obj)) {
        if (typeof old === 'object' && old !== null) mutate(old, file)
        else {
          Reflect.set(obj, key, typeof old === 'number' ? old + 1 : typeof old === 'boolean' ? !old : old + '_future')
          reject(file)
        }
        Reflect.deleteProperty(obj, key)
        reject(file)
        Reflect.set(obj, key, old)
      }
      if (Array.isArray(obj)) { obj.push(null); reject(file); obj.pop() }
      else { Reflect.set(obj, 'deferred', true); reject(file); Reflect.deleteProperty(obj, 'deferred') }
    }
    for (const file of names) mutate(docs[file], file)
    expect(validateCatalog(docs)).toBe(catalog)
    expect(mutations).toBe(1041)
  })

  it('rejects noncanonical bytes before admitting the same JSON values', () => {
    const temp = mkdtempSync(join(tmpdir(), 'strata-catalog-'))
    try {
      for (const file of names) writeFileSync(join(temp, file), readFileSync('data/' + file))
      for (const file of names) {
        const path = join(temp, file)
        const source = readFileSync(path, 'utf8')
        for (const bad of ['\uFEFF' + source, source.replaceAll('\n', '\r\n'), source.trimEnd(), source + '\n']) {
          writeFileSync(path, bad)
          expect(() => verifyCatalog(temp)).toThrow(file)
        }
        writeFileSync(path, source)
      }
      expect(verifyCatalog(temp)).toBe(contentHash)
    } finally {
      rmSync(temp, { recursive: true, force: true })
    }
  })
})

/*
Scope: ordinary, finite JSON values from the approved five files, not arbitrary
objects with getters, aliases, array holes, or prototype changes. For a leaf,
compare accepts only the same primitive. For an array or object, it requires the
corresponding container kind and exactly the same own keys. By induction on
remaining depth, every child is equal; dense JSON array indices also determine
length and order. Accepted objects therefore describe exactly the source tree.
A build recomputes SHA-256 over canonical bytes and compares the reviewed pin,
assuming collision resistance. Indexing starts only with distinct IDs, so no
entry can replace another; ordered views derive from source arrays. Every path
to a child is frozen from the leaves up before that projection is exported.
This argument does not validate future rule sets or authenticate a malicious
replacement of both source and digest. The finite mutation suite challenges
the comparison and documents the exact scope of generated regression inputs.
*/
