import { describe, expect, it } from 'vitest'
import { checkpoints, saveKey } from '../src/client/persistence'
import { rules } from '../src/core/rules'

function shared(initial: string | null = null) {
  let stored = initial
  const history: (string | null)[] = []
  const store = {
    getItem(key: string) { expect(key).toBe(saveKey); return stored },
    setItem(key: string, value: string) { expect(key).toBe(saveKey); history.push(value); stored = value },
    removeItem(key: string) { expect(key).toBe(saveKey); history.push(null); stored = null },
  }
  return {
    store, history, read: () => stored, a: checkpoints(() => store), b: checkpoints(() => store),
  }
}

type Writer = ReturnType<typeof checkpoints>
const persist = (io: Writer, seed: number) => io.saveRun(seed, rules.start(seed), [])

describe('Q09–Q13: storage ownership between observed checkpoints', () => {
  it('stale tab cannot overwrite another run or undo an external clear', () => {
    for (const seed of [0, 1, 42, 17190, 0xffffffff]) {
      const { a, b, read, history } = shared()
      expect(persist(a, seed)).toBe(true)
      expect(persist(b, (seed + 1) >>> 0)).toBe(true)
      const other = read()
      expect(persist(a, seed)).toBe(false)
      expect(read()).toBe(other)
      expect(a.loadRun()).toMatchObject({ kind: 'ready', save: { seed: (seed + 1) >>> 0 } })
      expect(b.clearRun()).toBe(true)
      expect(persist(a, seed)).toBe(false)
      expect(read()).toBeNull()
      expect(history).toHaveLength(3)
    }
  })
  it('rejects stale invalid-save confirmation without deleting a newly repaired run', () => {
    for (const corrupt of ['{', '', 'null', '{"schemaVersion":1}']) {
      const { a, b, read } = shared(corrupt)
      expect(a.loadRun()).toEqual({ kind: 'invalid' })
      expect(b.loadRun()).toEqual({ kind: 'invalid' })
      expect(b.clearRun()).toBe(true)
      expect(persist(b, 17190)).toBe(true)
      const repaired = read()
      expect(a.clearRun()).toBe(false)
      expect(read()).toBe(repaired)
      expect(a.loadRun()).toMatchObject({ kind: 'ready', save: { seed: 17190 } })
    }
  })
  it('treats a silently refused write or erase as a failed operation', () => {
    const write = shared()
    write.store.setItem = () => {}
    expect(persist(write.a, 42)).toBe(false)
    expect(write.read()).toBeNull()
    const wipe = shared('invalid')
    wipe.a.loadRun()
    wipe.store.removeItem = () => {}
    expect(wipe.a.clearRun()).toBe(false)
    expect(wipe.read()).toBe('invalid')
  })
  it('skips identical writes while saving a changed run immediately', () => {
    const { a, history } = shared()
    for (const seed of [0, 42, 17190, 0xffffffff]) {
      for (let retry = 0; retry < 20; retry++) expect(persist(a, seed)).toBe(true)
    }
    expect(history).toHaveLength(4)
  })
})

/*
Counterexamples fixed: 8f4bd40 wrote seed 42 over 17190 in the first scenario,
deleted the repaired state in the second, reported success on silent refusal
in the third, and issued all 80 writes in the last. With ordinary synchronous
Storage, a completed read supplies the exact value to compare before each
change. A changed value stops the operation before mutation; an ignored write
is caught by readback. This narrows the claim to changes already visible at
comparison time. It is not a cross-process lock, and does not guard simultaneous
interleavings between compare and write or a later eviction.
*/
