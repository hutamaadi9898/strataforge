import { describe, expect, it } from 'vitest'
import type { Piece, Play, RunState, Shop } from '../specs/core-types'
import { draw, initialWord, mulberry32 } from '../src/core/bag'
import { catalog } from '../src/core/catalog'
import { emptyGrid, fits, landing, place, rotate } from '../src/core/piece'
import { lessonState, peekNext, poseCells, rules, spawn } from '../src/core/rules'

const hard = { type: 'hard' } as const
const hold = { type: 'hold' } as const
const vent = { type: 'vent' } as const
const left = { type: 'move', dx: -1 } as const
const cw = { type: 'rotate', turn: 1 } as const
const next = { type: 'next_depth', visit: 1 } as const
const iron = (col: number, row: number) => ({ col, row, material: 'iron' as const })
const active = (s: RunState) => {
  if (s.phase.kind !== 'crucible') throw new Error('Active piece expected')
  return s.phase.active
}
function asPiece(p: Partial<Piece>, base = rules.start(42)): RunState {
  return { ...base, phase: { kind: 'crucible', active: { ...active(base), ...p } } }
}
function idle(s: RunState, ms: number): RunState {
  for (let i = 0; i < ms; i++) s = rules.tick(s, []).state
  return s
}
function verifiedDrop(s: RunState) {
  const before = structuredClone(s)
  const expected = rules.tick(before, [hard])
  const report = rules.forecast(s)
  expect(report).not.toBeNull()
  expect(report).toEqual(expected.report)
  expect(rules.forecast(s)).toEqual(report)
  expect(s).toEqual(before)
  const committed = rules.tick(s, [hard])
  expect(committed).toEqual(expected)
  expect(peekNext(committed.state)).toBe(peekNext(expected.state))
  return committed
}
function foundry() {
  let s = rules.start(17190)
  for (const char of 'LLL!!RRR!RR!WWLL!') {
    const cmd: Play = char === 'L' ? left : char === 'R' ? { type: 'move', dx: 1 } : char === 'W' ? cw : hard
    s = rules.tick(s, [cmd]).state
  }
  expect(s).toMatchObject({ tick: 17, depthHeat: 1447, scrap: 35, phase: { kind: 'foundry', spentVials: [] } })
  return s
}

describe('D1 · draw identity', () => {
  it('matches both published shuffles and leaves the next RNG word untouched on peek', () => {
    expect(mulberry32(initialWord(42))[1]).toBe(2098589313)
    for (const [seed, word, after, bag] of [
      [42, 752044383, 688103186, [0,1,5,7,2,4,6,3]],
      [17190, 1679605689, 1615664492, [0,1,5,2,4,7,6,3]],
    ] as const) {
      expect(initialWord(seed)).toBe(word)
      const s = rules.start(seed)
      expect([active(s).mold, ...s.queue]).toEqual(bag.map(i => catalog.moldIds[i]))
      expect(s.bagState).toBe(after)
    }
    const empty = { bagState: 688103186, queue: [] }
    expect(peekNext(empty)).toBe('bar_3')
    expect(empty).toEqual({ bagState: 688103186, queue: [] })
    const second = draw(empty)
    expect(second.bagState).toBe(624161989)
    expect([second.mold, ...second.queue]).toEqual([1,4,6,3,0,5,7,2].map(i => catalog.moldIds[i]))
  })

  it('rejects invalid seeds; all 1,024 tested shuffles are permutations', () => {
    for (const n of [NaN, -1, 0.5, 2 ** 32, Infinity]) expect(() => rules.start(n)).toThrow(RangeError)
    for (let n = 0; n < 1024; n++) {
      const s = rules.start(n % 2 ? 0xffffffff - n + 1 : n)
      expect(new Set([active(s).mold, ...s.queue])).toEqual(new Set(catalog.moldIds))
    }
  })
})

describe('M2 · legal poses', () => {
  it('keeps cell index through 4 turns, reverses a turn, and lands on the first obstruction', () => {
    const s = rules.start(42)
    const grid = place(s.grid, [iron(4, 3), iron(6, 1)])
    for (const id of catalog.moldIds) {
      const initial: Piece = { ...spawn(id), anchor: [4, 8] }
      let p = initial
      for (let n = 0; n < 4; n++) {
        const cells = poseCells(p, s.rack)
        expect(cells.map(c => c.material)).toEqual(s.rack[id])
        const xmax = Math.max(...cells.map(c => c.col))
        const turned = rotate(grid, p, 1)
        if (!turned) throw new Error('Unexpected blocked turn')
        expect(poseCells(turned, s.rack)).toEqual(cells.map(({ col, row, material }) =>
          ({ col: 4 + row - 8, row: 8 + xmax - col, material })))
        expect(rotate(grid, turned, -1)).toEqual(p)
        for (let x = -2; x <= 11; x++) {
          const candidate: Piece = { ...p, anchor: [x, 8] }
          const inside = poseCells(candidate, s.rack).every(c => c.col >= 1 && c.col <= 9)
          expect(fits(grid, candidate)).toBe(inside)
          if (!inside) continue
          const end = landing(grid, candidate)
          expect(fits(grid, end, 0, -1)).toBe(false)
          for (let y = 8; y >= end.anchor[1]; y--) expect(fits(grid, candidate, 0, y - 8)).toBe(true)
        }
        p = turned
      }
      expect(p).toEqual(initial)
    }
  })

  it('rejects premature turns at the ceiling; lower before turning, with no queued intent', () => {
    for (const [id, ms] of [['beam_4', 150], ['bar_3', 50]] as const) {
      const s = asPiece(spawn(id))
      const blocked = rules.tick(s, [cw])
      expect(blocked.accepted).toEqual([])
      expect(blocked.state).toEqual(idle(s, 1))
      const down = rules.tick(s, [{ type: 'soft', on: true }]).state
      const ready = idle(down, ms - 1)
      expect(active(ready).rotation).toBe(0)
      expect(rules.tick(ready, [cw]).accepted).toEqual([cw])
    }
  })

  it('requires contact and a reset for an upward kick', () => {
    // A horizontal Rod just above a ledge at x=5, with blocks either side of its left edge.
    const p: Piece = { ...spawn('bar_3'), anchor: [4, 3] }
    const grid = place(emptyGrid(), [iron(5, 2), iron(3, 3), iron(4, 5), iron(5, 5), iron(2, 3), iron(6, 5)])
    expect(rotate(grid, p, 1)).toMatchObject({ anchor: [3, 4], resetsUsed: 1 })
    const spent = { ...p, resetsUsed: 12 }
    expect(rotate(grid, spent, 1)).toMatchObject({ anchor: [4, 2], resetsUsed: 12 })
    expect(rotate(place(grid, [iron(4, 2)]), spent, 1)).toBeNull()
    const airborne = place(emptyGrid(), [iron(3, 3), iron(4, 5), iron(5, 5), iron(2, 3), iron(6, 5)])
    const turned = rotate(airborne, p, 1)
    expect(turned?.anchor).toEqual([4, 2])
  })
})

describe('C4 · Hold and command barriers', () => {
  it('draws for an empty tray, rejects repeats, swaps without drawing after a lock', () => {
    const s = rules.start(42)
    const stored = rules.tick(s, [left, hold, hard, vent])
    expect(stored.accepted).toEqual([left, hold])
    expect(stored.report).toBeNull()
    expect(stored.state.held).toBe('wedge_3')
    expect(active(stored.state)).toEqual(spawn('bar_3', true))
    expect(stored.state.queue).toEqual(s.queue.slice(1))
    expect(rules.tick(stored.state, [hold])).toEqual(rules.tick(stored.state, []))
    const locked = rules.tick(stored.state, [hard, left, hard, hold])
    expect(locked.accepted).toEqual([hard])
    expect(active(locked.state)).toEqual(spawn('bracket_4'))
    const swapped = rules.tick(locked.state, [hold]).state
    expect(active(swapped)).toEqual(spawn('wedge_3', true))
    expect(swapped.held).toBe('bracket_4')
    expect(swapped.dropsUsed).toBe(1)
    expect(peekNext(swapped)).toBe('crucible_u5')
    expect(swapped.queue).toEqual(locked.state.queue)
    expect(swapped.bagState).toBe(locked.state.bagState)
  })

  it('ends on blocked Hold immediately without a lock or a free Vent', () => {
    const s = { ...rules.start(42), grid: place(emptyGrid(), [iron(6, 14)]) }
    const held = rules.tick(s, [hold, vent])
    expect(held.accepted).toEqual([hold])
    expect(held.report).toBeNull()
    expect(held.state).toMatchObject({
      phase: { kind: 'defeat', reason: 'spawn' }, dropsUsed: 0, ventAvailable: true, grid: s.grid,
    })
  })
})

describe('C2b / C5 · millisecond boundary cases', () => {
  it('locks at 500; counts only successful grounded resets, stopping at 12', () => {
    const floor = asPiece({ anchor: [4, 1] })
    const almost = idle(floor, 499)
    expect(active(almost).groundedMs).toBe(499)
    expect(rules.tick(almost, []).report?.landing).toEqual([4, 1])
    for (let n = 0; n <= 12; ++n) {
      const s = asPiece({ resetsUsed: n }, almost)
      const moved = rules.tick(s, [left])
      if (n < 12) expect(active(moved.state)).toMatchObject({ anchor: [3, 1], resetsUsed: n + 1, groundedMs: 1 })
      else expect(moved.report?.landing).toEqual([3, 1])
      expect(rules.tick(asPiece({ anchor: [1, 1] }, s), [left]).report?.landing).toEqual([1, 1])
    }
  })

  it('retains elapsed time on soft toggle, tries at most one row and counts contact immediately', () => {
    const s = asPiece({ anchor: [4, 2], fallMs: 1198 })
    const first = rules.tick(s, [{ type: 'soft', on: true }]).state
    expect(active(first)).toMatchObject({ anchor: [4, 1], groundedMs: 1, fallMs: 0 })
    expect(active(idle(first, 50))).toMatchObject({ anchor: [4, 1], groundedMs: 51, fallMs: 0 })
    for (const depth of [1, 2, 3] as const) {
      const interval = catalog.depths[depth].gravityMs
      const ready = idle({ ...rules.start(42), depth }, interval - 1)
      expect(active(ready).anchor[1]).toBe(13)
      expect(active(idle(ready, 1)).anchor[1]).toBe(12)
    }
  })

  it('vents exactly two occupied levels without packing, suspending lock time when support disappears', () => {
    const s = rules.start(42)
    expect(rules.tick(s, [vent])).toEqual(rules.tick(s, []))
    const grid = place(emptyGrid(), [iron(1, 1), iron(2, 3), iron(4, 5), iron(5, 5)])
    const before = asPiece({ anchor: [4, 6], groundedMs: 499 }, { ...s, grid })
    const result = rules.tick(before, [vent, vent])
    expect(result.accepted).toEqual([vent])
    expect(result.state).toMatchObject({
      grid: place(emptyGrid(), [iron(1, 1)]), ventAvailable: false, depthHeat: 0, dropsUsed: 0, scrap: 0,
    })
    expect(active(result.state)).toMatchObject({ groundedMs: 499, resetsUsed: 0, anchor: [4, 6] })
    expect(rules.tick(result.state, [vent])).toEqual(rules.tick(result.state, []))
    expect(verifiedDrop(result.state).report?.landing).toEqual([4, 1])
  })
})

describe('C1 / C2 · forecast, Press and terminal order', () => {
  it('practices the Spark lesson with no shuffle or change to an actual run', () => {
    const before = rules.start(42)
    const s = lessonState()
    const result = verifiedDrop(s)
    expect(result.report).toMatchObject({
      landing: [4, 2], heat: 570, goldScrap: 0, payout: 0,
      steps: [{ rows: [2], base: 260, reactions: 160, flat: 150, sockets: ['L2'] }],
    })
    expect(result.state.grid.flat().filter(Boolean)).toHaveLength(8)
    expect(result.state.bagState).toBe(s.bagState)
    expect(rules.start(42)).toEqual(before)
  })

  it('inserts a scheduled row only after a non-winning lock with room overhead', () => {
    for (const [dropsUsed, gaps] of [[5, [2, 8]], [11, [3, 7]]] as const) {
      const s: RunState = { ...rules.start(42), depth: 2, dropsUsed }
      const result = verifiedDrop(s)
      expect(result.report).toMatchObject({ heat: 0, pressGaps: gaps, steps: [] })
      expect(result.state.grid[0]).toEqual(Array.from({ length: 9 }, (_, i) =>
        gaps.some(gap => gap === i + 1) ? null : 'slag'))
      expect(result.state.grid.slice(1)).toEqual(verifiedDrop({ ...s, depth: 1 }).state.grid.slice(0, 13))
      const win = verifiedDrop({ ...lessonState(), depth: 2, dropsUsed, depthHeat: 2230 })
      expect(win.report).toMatchObject({ pressGaps: null, outcome: { after: 'foundry', loss: null } })
      expect(win.state.queue).toEqual(['anvil_4'])
      const full = { ...s, grid: place(emptyGrid(), [iron(9, 14)]) }
      const loss = verifiedDrop(full)
      expect(loss.report).toMatchObject({ pressGaps: null, outcome: { after: 'defeat', loss: 'overflow' } })
      expect(loss.state.grid).toEqual(place(full.grid, poseCells({ ...active(full), anchor: [4, 1] }, s.rack)))
      expect(loss.state.queue).toEqual(s.queue)
      const blocked = verifiedDrop({ ...s, grid: place(emptyGrid(), [iron(6, 13)]) })
      expect(blocked.report).toMatchObject({ pressGaps: gaps, outcome: { after: 'defeat', loss: 'spawn' } })
      expect(blocked.state.queue).toEqual(s.queue.slice(1))
    }
  })

  it('awards a win before budget on threshold, no draw or payout either way at D3 lock 18', () => {
    for (const depthHeat of [5274, 5275, 5276]) {
      const s = lessonState()
      const end = verifiedDrop({
        ...s, depth: 3, dropsUsed: 17, depthHeat, runHeat: depthHeat,
        rack: { ...s.rack, bar_3: ['iron', 'iron', 'iron'] },
        grid: place(emptyGrid(), [1,2,3,7,8,9].map(x => iron(x, 1))),
      })
      expect(end.report).toMatchObject({
        heat: 225, payout: 0, pressGaps: null,
        outcome: depthHeat >= 5275 ? { after: 'victory', loss: null } : { after: 'defeat', loss: 'budget' },
      })
      expect(end.state.queue).toEqual(s.queue)
      expect(rules.tick(end.state, [hard, hold])).toEqual({ state: end.state, accepted: [], report: null })
      expect(rules.transact(end.state, next).state).toBe(end.state)
      expect(rules.forecast(end.state)).toBeNull()
    }
  })

  it('keeps a repeatedly queried state intact even on the refill boundary; rejects no-op input', () => {
    for (let seed = 0; seed < 64; seed++) {
      const s = asPiece({ anchor: [1, 6] }, { ...rules.start(seed), queue: [] })
      const control = rules.tick(s, [])
      expect(rules.tick(s, [left, vent])).toEqual(control)
      const result = verifiedDrop(control.state)
      expect(active(result.state).mold).toBe(peekNext(s))
      expect(result.state.queue).toHaveLength(7)
    }
  })
})

describe('C3 · atomic Foundry', () => {
  const buy = { type: 'buy', item: 'bellows_vent', to: 'R4', visit: 1 } as const
  const swap = { type: 'move_socket', from: 'R4', to: 'L2', visit: 1 } as const
  const paint = { type: 'paint', item: 'coal_vial', mold: 'wedge_3', cells: [0,2], visit: 1 } as const
  function rejected(s: RunState, cmd: Shop) {
    const before = structuredClone(s)
    expect(rules.transact(s, cmd)).toEqual({ state: before, accepted: [], report: null })
    expect(s).toEqual(before)
  }

  it('bolts and swaps for exactly one charge, carries paid changes, advances once', () => {
    const s = foundry()
    expect(rules.forecast(s)).toBeNull()
    expect(rules.tick(s, [hard]).state).toBe(s)
    rejected(s, { ...buy, to: 'L2' })
    rejected(s, { ...buy, visit: 2 })
    rejected(s, swap)
    for (let funds = 0; funds < 7; ++funds) rejected({ ...s, scrap: funds }, buy)
    const bought = rules.transact(s, buy).state
    expect(bought.scrap).toBe(28)
    const moved = rules.transact(bought, swap).state
    expect(moved).toMatchObject({ scrap: 28, sockets: { L2: 'bellows_vent', R4: 'spark_plug' } })
    rejected(moved, { ...buy, to: 'R8' })
    rejected(moved, { ...swap, to: 'R4' })
    rejected(moved, { ...paint, cells: [0, 1] })
    const painted = rules.transact(moved, paint).state
    expect(painted.scrap).toBe(24)
    expect(painted.rack.wedge_3).toEqual(['coal','coal','coal'])
    expect(moved.rack.wedge_3).toEqual(['iron','coal','iron'])
    rejected(painted, { ...paint, mold: 'bar_3' })
    const d2 = rules.transact(painted, next).state
    expect(d2).toMatchObject({
      tick: 17, depth: 2, scrap: 24, sockets: painted.sockets, rack: painted.rack, dropsUsed: 0,
      runHeat: 1447, peakDropHeat: 1447, depthHeat: 0, held: null, ventAvailable: true,
      grid: emptyGrid(), queue: draw({ bagState: painted.bagState, queue: [] }).queue,
    })
    rejected(d2, next)
    rejected(d2, buy)
    expect(rules.start(17190).rack.wedge_3).toEqual(['iron','coal','iron'])
  })

  it('rejects every invalid mixed paint atomically, allows repaint, restock and empty-wallet advance', () => {
    const s = { ...foundry(), scrap: 8 }
    for (const bad of [1, 0, -1, 0.1, 3, 19, Infinity, NaN]) rejected(s, { ...paint, cells: [0, bad] })
    const coal = rules.transact(s, paint).state
    const glass = rules.transact(coal, { ...paint, item: 'glass_vial', cells: [2] }).state
    expect(glass).toMatchObject({
      phase: { spentVials: ['coal_vial', 'glass_vial'] }, scrap: 0, rack: { wedge_3: ['coal', 'coal', 'glass'] },
    })
    const d2 = rules.transact(glass, next).state
    expect(d2.depth).toBe(2)
    const ready: RunState = {
      ...lessonState(), depth: 2, rack: d2.rack, depthHeat: 2799, runHeat: 4246,
    }
    const again = verifiedDrop(ready).state
    expect(again.phase).toEqual({ kind: 'foundry', spentVials: [] })
    rejected(again, next)
    expect(rules.transact(again, { ...paint, visit: 2, cells: [2] }).state.rack.wedge_3)
      .toEqual(['coal','coal','coal'])
    const reverse = rules.transact(s, { ...paint, item: 'glass_vial', cells: [2] }).state
    expect(rules.transact(reverse, paint).state.phase).toMatchObject({ spentVials: ['glass_vial','coal_vial'] })
  })
})
