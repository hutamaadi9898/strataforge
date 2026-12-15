import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import type { Play, RunState, Timed } from '../specs/core-types'
import { canonicalState, decodeRun, encodeRun, limits } from '../src/core/replay'
import { rules } from '../src/core/rules'
import { checkpoints, exportRun, saveKey, verifyReplay } from '../src/client/persistence'
import trace from './fixtures/seed-17190.json'
import archive from './fixtures/seed-17190-locks.json'

const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex')
const winner = verifyReplay(JSON.stringify(trace))
const { seed, actions } = winner

function apply(state: RunState, event: Timed) {
  const { action } = event
  const next = 'visit' in action ? rules.transact(state, action) : rules.tick(state, [action])
  expect(next.accepted, 'accepted sequence ' + event.seq).toEqual([action])
  expect(next.state.tick).toBe(event.tick)
  return next
}

function prefix(count: number) {
  return actions.slice(0, count).reduce((s, e) => apply(s, e).state, rules.start(seed, 'slice-1'))
}

function memory(initial: string | null = null) {
  let text = initial
  const history: string[] = []
  const store = {
    getItem: (key: string) => key === saveKey ? text : null,
    setItem: (key: string, value: string) => {
      if (key !== saveKey) throw Error('Wrong save key')
      history.push(value)
      text = value
    },
    removeItem: (key: string) => { if (key === saveKey) text = null },
  }
  return { store, history, ...checkpoints(() => store) }
}

describe('A1–A3, D1–D3 · Free 17190 in the real resolver', () => {
  it('A1 matches the five draws, landings, seven ignition pairs, Heat and settlement', () => {
    let s = rules.start(seed, 'slice-1')
    expect(s.bagState).toBe(1615664492)
    const locks = []
    for (const event of actions.slice(0, 17)) {
      if (s.phase.kind !== 'crucible') throw Error('Early Foundry')
      const { state, report } = apply(s, event)
      if (report) locks.push([s.phase.active.mold, report.landing, s.phase.active.rotation, report.heat])
      if (event.seq === 17) {
        expect(report?.steps).toMatchObject([{ rows: [1, 2], base: 535, reactions: 280, flat: 150, heat: 1447 }])
        expect(report?.payout).toBe(35)
      }
      s = state
    }
    expect(locks).toEqual([
      ['wedge_3', [1, 1], 0, 0], ['bar_3', [4, 1], 0, 0], ['bracket_4', [7, 1], 0, 0],
      ['beam_4', [5, 2], 0, 0], ['anvil_4', [2, 1], 2, 1447],
    ])
    expect(s).toMatchObject({ tick: 17, depthHeat: 1447, phase: { kind: 'foundry' }, scrap: 35 })
    expect(s.grid.flat().every(cell => cell === null)).toBe(true)
  })

  it('A2 verifies one solved seed, not typical balance; A3 isolates the final Well contribution', () => {
    expect(winner).toMatchObject({
      seed: 17190, endTick: 81, state: { phase: { kind: 'victory' }, runHeat: 12460, depthHeat: 6163, scrap: 49 },
    })
    expect(actions).toHaveLength(86)
    expect(actions.filter(a => 'visit' in a.action).map(e => [e.seq, e.tick]))
      .toEqual([[18, 17], [19, 17], [20, 17], [62, 58], [63, 58]])
    expect(prefix(19)).toMatchObject({ scrap: 21, phase: { kind: 'foundry', spentVials: ['coal_vial'] } })
    expect(prefix(61)).toMatchObject({ depthHeat: 4850, scrap: 52, tick: 58, phase: { kind: 'foundry' } })
    const before = prefix(85)
    expect(before.depthHeat).toBe(0)
    expect(rules.forecast(before)?.steps.map(s => s.heat)).toEqual([625, 5538])
    const edited = { ...before, sockets: { ...before.sockets, R4: null } }
    expect(rules.forecast(edited)?.heat).toBe(3394)
    expect(rules.forecast(edited)?.outcome.after).toBe('crucible')
  })

  it.each([30, 60, 120])('D2–D3 render grouping at %i Hz preserves every lock and transaction', hz => {
    let s = rules.start(seed, 'slice-1'), index = 0
    const commits = []
    for (let frame = 1; index < actions.length; frame++) {
      const until = Math.floor(frame * 1000 / hz)
      while (index < actions.length) {
        const event = actions[index]
        if (!event || event.tick > until) break
        const before = canonicalState(s)
        const forecast = event.action.type === 'hard' ? rules.forecast(s) : null
        if (forecast && hz === 120 && s.depth === 1) {
          for (let i = 0; i < 100; i++) expect(rules.forecast(s)).toStrictEqual(forecast)
        }
        expect(canonicalState(s)).toBe(before)
        const { state, report } = apply(s, event)
        expect(report).toStrictEqual(forecast)
        s = state
        if (report || 'visit' in event.action) {
          commits.push({ seq: event.seq, tick: s.tick, stateHash: sha(canonicalState(s)), report })
        }
        if (report && s.depth === 2) {
          if (s.dropsUsed === 6) expect(report.pressGaps).toEqual([2, 8])
          if (s.dropsUsed === 12) expect(report.pressGaps).toEqual([3, 7])
          if (s.dropsUsed === 13) expect(report).toMatchObject({ goldScrap: 1, payout: 29 })
        }
        index++
        if (event.seq === 19) {
          const io = memory()
          expect(io.saveRun(seed, s, actions.slice(0, index))).toBe(true)
          const restored = io.loadRun()
          if (restored.kind !== 'ready') throw Error('First paint failed to restore')
          s = restored.save.state
        }
      }
    }
    expect(commits).toStrictEqual(archive)
    expect(s).toStrictEqual(winner.state)
    expect(JSON.parse(exportRun(seed, s, actions))).toStrictEqual(trace)
    expect(s).toStrictEqual(prefix(actions.length))
  })
})

describe('D3 · replay properties', () => {
  it('round-trips all 87 distinct cuts including spawn, play, mid-Foundry and victory', () => {
    let state = rules.start(seed, 'slice-1')
    for (let n = 0; n <= actions.length; n++) {
      const text = encodeRun(seed, state, actions.slice(0, n), sha, true)
      const decoded = decodeRun(text, sha, true)
      expect(decoded.state, 'prefix ' + n).toStrictEqual(state)
      const event = actions[n]
      if (event) state = apply(state, event).state
    }
  })

  it('retains idle ticks, sequence within ticks, soft descent, Hold and Vent across Free seeds', () => {
    for (const freeSeed of [0, 1, 42, 17190, 0x7fffffff, 0x80000000, 0xffffffff]) {
      let state = rules.start(freeSeed)
      const log: Timed[] = []
      for (let tick = 1; tick <= 1500; tick++) {
        const input: Play[] = tick === 1 ? [{ type: 'move', dx: -1 }, { type: 'rotate', turn: 1 }, { type: 'hold' }]
          : tick === 2 ? [{ type: 'soft', on: true }] : tick === 1201 ? [{ type: 'vent' }] : []
        const tx = rules.tick(state, input)
        for (const action of tx.accepted) log.push({ tick, seq: log.length + 1, action })
        state = tx.state
      }
      expect(state.dropsUsed).toBe(1)
      expect(state.ventAvailable).toBe(false)
      expect(verifyReplay(exportRun(freeSeed, state, log)).state).toStrictEqual(state)
    }
  })

  it('accepts a legal single tick of 20,000 ordered inputs; rejects the next event before simulation', () => {
    const moves: Play[] = Array.from({ length: limits.commands }, (_, n) => ({ type: 'move', dx: n % 2 ? 1 : -1 }))
    const state = rules.tick(rules.start(42), moves).state
    const log = moves.map((action, n) => ({ tick: 1, seq: n + 1, action }))
    const text = exportRun(42, state, log)
    expect(verifyReplay(text).state).toStrictEqual(state)
    const extra = [...log, { tick: 1, seq: limits.commands + 1, action: { type: 'hard' } as const }]
    expect(() => verifyReplay(JSON.stringify({ ...trace, actions: extra }))).toThrow('command budget')
    expect(() => exportRun(42, state, extra)).toThrow('command budget')
  })

  it('checks the UTF-8 budget before parsing, accepts exactly 2 MiB and rejects non-ASCII overflow', () => {
    const padded = JSON.stringify(trace).padEnd(limits.bytes)
    expect(verifyReplay(padded).state).toStrictEqual(winner.state)
    expect(() => verifyReplay(padded + ' ')).toThrow('payload length')
    expect(() => verifyReplay('é'.repeat(limits.bytes / 2 + 1))).toThrow('UTF-8 length')
    expect(() => verifyReplay('🧩'.repeat(limits.bytes / 4 + 1))).toThrow('UTF-8 length')
  })

  it('rejects out-of-bounds metadata, unknown commands, illegal barriers and impossible simulation tails', () => {
    const incompatible = [
      { seed: -1 }, { seed: 2 ** 32 }, { seed: 0.5 }, { endTick: -1 }, { endTick: 1.1 },
      { endTick: limits.ticks + 1 }, { endTick: 82 }, { endTick: 80 }, { seed: null },
      { schemaVersion: 1 }, { rulesVersion: 'slice-2' }, { contentHash: '0'.repeat(64) },
      { stateHash: trace.stateHash.toUpperCase() }, { stateHash: 'f'.repeat(64) }, { unsupported: 1 },
    ]
    for (const patch of incompatible) expect(() => verifyReplay(JSON.stringify({ ...trace, ...patch }))).toThrow()
    const patches: [number, unknown][] = [
      [0, { seq: 0 }], [0, { seq: 2 }], [0, { tick: 0 }], [1, { seq: 1 }], [1, { seq: 1.1 }],
      [1, { seq: Number.MAX_SAFE_INTEGER + 1 }], [3, { tick: 1 }], [4, { tick: 4 }],
      [0, { action: { type: 'move', dx: 2 } }], [0, { action: { type: 'hard', dx: 1 } }],
      [0, { action: { type: 'constructor' } }], [0, { action: { type: 'soft', on: 1 } }],
      [0, { action: { type: 'next_depth', visit: 1 } }], [0, { action: { type: 'vent' } }],
      [17, { tick: 18 }], [17, { action: { type: 'buy', visit: 2, item: 'gravity_well', to: 'R4' } }],
      [18, { action: { type: 'paint', visit: 1, item: 'coal_vial', mold: '__proto__', cells: [0, 2] } }],
      [18, { action: { type: 'paint', visit: 1, item: 'coal_vial', mold: 'wedge_3', cells: [0, 0] } }],
    ]
    for (const [at, patch] of patches) {
      const edited = trace.actions.map((e, i) => i === at ? Object.assign({}, e, patch) : e)
      expect(() => verifyReplay(JSON.stringify({ ...trace, actions: edited }))).toThrow()
    }
  })
})

describe('D5 · local storage failure paths', () => {
  it('preserves an invalid checkpoint until explicit discard, including a rehashed fake wallet', () => {
    const state = prefix(17), log = actions.slice(0, 17)
    const good = decodeRun(encodeRun(seed, state, log, sha, true), sha, true)
    const richer = { ...state, scrap: state.scrap + 1 }
    const edits = [
      { contentHash: 'a'.repeat(64) }, { rulesVersion: 'slice-0' }, { schemaVersion: 1 },
      { state: richer }, { state: richer, stateHash: sha(canonicalState(richer)) },
      { actions: log.map(e => e.seq === 3 ? { ...e, seq: 2 } : e) },
      { state: { ...state, queue: ['beam_4', 'beam_4'] } }, { state: { ...state, grid: state.grid.slice(1) } },
      { state: { ...state, phase: { kind: 'victory' } } }, { state: { ...state, unexpected: null } },
    ]
    for (const invalid of ['{', '', 'null', ...edits.map(patch => JSON.stringify({ ...good, ...patch }))]) {
      const io = memory(invalid)
      expect(io.loadRun()).toEqual({ kind: 'invalid' })
      expect(io.saveRun(seed, state, log)).toBe(false)
      expect(io.store.getItem(saveKey)).toBe(invalid)
      expect(io.clearRun()).toBe(true)
      expect(io.saveRun(seed, state, log)).toBe(true)
      expect(io.loadRun()).toStrictEqual({ kind: 'ready', save: good })
    }
  })

  it('synchronous settlement, purchase and paint checkpoints preserve write order and survive quota failure', () => {
    const io = memory()
    expect(io.loadRun()).toEqual({ kind: 'empty' })
    for (const n of [17, 18, 19]) expect(io.saveRun(seed, prefix(n), actions.slice(0, n))).toBe(true)
    expect(io.history.map(text => decodeRun(text, sha, true).state.scrap)).toEqual([35, 25, 21])
    io.store.setItem = () => { throw Error('Storage full') }
    expect(io.saveRun(seed, prefix(20), actions.slice(0, 20))).toBe(false)
    expect(io.loadRun()).toMatchObject({ kind: 'ready', save: { state: { scrap: 21, sockets: { R4: 'gravity_well' } } } })
  })

  it('handles denied reads, blocked wipes and over-limit live progress without touching gameplay', () => {
    const denied = checkpoints(() => { throw Error('Storage blocked') })
    const state = rules.start(seed)
    expect(denied.loadRun()).toEqual({ kind: 'unavailable' })
    expect(denied.clearRun()).toBe(false)
    expect(denied.saveRun(seed, state, [])).toBe(false)
    const io = memory()
    expect(io.saveRun(seed, { ...state, tick: limits.ticks + 1 }, [])).toBe(false)
    expect(io.history).toEqual([])
    expect(rules.tick(state, [{ type: 'hard' }]).state.dropsUsed).toBe(1)
    expect(rules.start(seed)).toStrictEqual(state)
  })
})
