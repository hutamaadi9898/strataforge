import { describe, expect, it } from 'vitest'
import type { ClearStep, Grid, MaterialId, RunState, SocketId } from '../specs/core-types'
import { resolveGrid, settlement, slagPress } from '../src/core/resolve'

const empty = '.........'
const iron = 'IIIIIIIII'
const alphabet: Readonly<Record<string, MaterialId | null>> = {
  I: 'iron', C: 'coal', G: 'glass', A: 'acid', S: 'slag', $: 'gold', '.': null,
}

function board(...rows: string[]): Grid {
  if (rows.length > 14) throw new RangeError('Too many fixture rows')
  const grid = Array.from({ length: 14 }, (_, i) => {
    const row = rows[i] ?? empty
    if (row.length !== 9) throw new RangeError('Invalid fixture width')
    return Object.freeze([...row].map(c => {
      const cell = alphabet[c]
      if (cell === undefined) throw new Error('Unknown fixture material: ' + c)
      return cell
    }))
  })
  function isGrid(g: readonly (readonly (MaterialId | null)[])[]): g is Grid {
    return g.length === 14 && g.every(r => r.length === 9)
  }
  if (!isGrid(grid)) throw new RangeError('Invalid fixture shape')
  return Object.freeze(grid)
}

const unmounted: RunState['sockets'] = Object.freeze({
  L2: null, R4: null, L6: null, R8: null, L10: null, R12: null,
})
const spark = Object.freeze({ ...unmounted, L2: 'spark_plug' } as const)
const blank = board()
function step(fields: Partial<ClearStep> & Pick<ClearStep, 'rows' | 'base' | 'numerator' | 'heat'>): ClearStep {
  return {
    index: 0, reactions: 0, flat: 0, denominator: 40, goldScrap: 0,
    sockets: [], dissolved: [], shattered: [], settled: blank, ...fields,
  }
}

describe('post-placement resolution · B1–B4 and worked examples', () => {
  it('preserves suspended bridges when there is no clear', () => {
    const grid = board('.I.......', empty, 'C..G.A.S$')
    expect(resolveGrid(grid, spark)).toEqual({ grid, steps: [], heat: 0, goldScrap: 0 })
  })

  it('E2 First spark: six Iron + two Coal + Glass, four directed hits, L2', () => {
    const before = board('IIII.IIII', 'ICIIGIICI')
    const after = board('IIII.IIII')
    const clear = step({ rows: [2], sockets: ['L2'], base: 260, reactions: 160, flat: 150,
      numerator: 22800, heat: 570, settled: after })
    expect(resolveGrid(before, spark)).toEqual({ grid: after, steps: [clear], heat: 570, goldScrap: 0 })
  })

  it('B1 and E2: packing refills the floor, Well ignores its physical row on the follow-up', () => {
    const first = step({ rows: [2], sockets: ['L2'], base: 225, flat: 150,
      numerator: 15000, heat: 375, settled: board(iron) })
    const second = step({ index: 1, rows: [1], base: 225, numerator: 15750, heat: 393 })
    const withWell = step({ index: 1, rows: [1], base: 225, sockets: ['R4'], numerator: 31500, heat: 787 })
    for (const before of [board('IIIIIII..', iron, '.......II'), board('IIII.IIII', iron, '....I....')]) {
      expect(resolveGrid(before, spark)).toEqual({
        grid: blank, heat: 768, goldScrap: 0, steps: [first, second],
      })
      expect(resolveGrid(before, { ...spark, R4: 'gravity_well' })).toEqual({
        grid: blank, heat: 1162, goldScrap: 0, steps: [first, withWell],
      })
    }
  })

  it('B1: one shatter cancels the follow-up', () => {
    const after = board('IIIIIIII.')
    const clear = step({ rows: [2], sockets: ['L2'], base: 240, flat: 150,
      numerator: 15600, heat: 390, shattered: [[9, 3]], settled: after })
    expect(resolveGrid(board('IIIIIII..', 'IIIIIIIIG', '.......II'), spark)).toEqual({
      grid: after, steps: [clear], heat: 390, goldScrap: 0,
    })
  })

  it('B2: Acid wins a contest over Slag, not Iron; a collateral Gold pays nothing', () => {
    const dissolved = step({ rows: [1, 3], base: 470, reactions: 50,
      dissolved: [[5, 2]], numerator: 31200, heat: 780 })
    const shattered = step({ rows: [1, 3], base: 470, shattered: [[5, 2]], numerator: 28200, heat: 705 })
    for (const middle of ['....S....', '....$....', '....I....']) {
      const expected = middle === '....I....' ? shattered : dissolved
      expect(resolveGrid(board('IIIIGIIII', middle, 'IIIIAIIII'), unmounted)).toEqual({
        grid: blank, heat: expected.heat, goldScrap: 0, steps: [expected],
      })
    }
  })

  it('B3: count both directions but neither Slag nor a wrap; Bellows doubles only its row', () => {
    const mounts = { ...unmounted, L2: 'bellows_vent' } as const
    const clear = step({ rows: [2], base: 220, reactions: 160, sockets: ['L2'], numerator: 15200, heat: 380 })
    expect(resolveGrid(board(empty, 'CCSIIIIII'), mounts)).toEqual({
      grid: blank, steps: [clear], heat: 380, goldScrap: 0,
    })
    const split = resolveGrid(board('ICICIIIII', 'CCSIIIIII'), mounts)
    expect(split.steps[0]?.reactions).toBe(320)
  })

  it('B3b: Crusher is local; the Glassblower multiplier is not', () => {
    const mounts = { ...unmounted, L2: 'slag_crusher', R4: 'glassblower' } as const
    const clear = step({ rows: [2, 4], sockets: ['L2', 'R4'], base: 430, flat: 90,
      numerator: 49920, heat: 1248 })
    expect(resolveGrid(board(empty, 'SIIIIIIII', empty, 'GGISIIIII'), mounts)).toEqual({
      grid: blank, steps: [clear], heat: 1248, goldScrap: 0,
    })
  })

  it('E2 two sockets: multiply the full simultaneous clear including Spark', () => {
    const clear = step({ rows: [2, 4], sockets: ['L2', 'R4'], base: 480, flat: 150,
      numerator: 60480, heat: 1512 })
    expect(resolveGrid(board(empty, iron, empty, 'GGIIIIIII'), { ...spark, R4: 'glassblower' }))
      .toEqual({ grid: blank, steps: [clear], heat: 1512, goldScrap: 0 })
  })

  it('B4: Gold still adds Heat at cap, allocating Scrap to earlier steps first', () => {
    const nine = step({ rows: [1], base: 180, goldScrap: 6, numerator: 7200, heat: 180 })
    expect(resolveGrid(board('$$$$$$$$$'), unmounted)).toEqual({
      grid: blank, steps: [nine], heat: 180, goldScrap: 6,
    })
    const first = step({ rows: [2], base: 205, goldScrap: 4, numerator: 8200, heat: 205,
      settled: board('$$$IIII$I') })
    const second = step({ index: 1, rows: [1], base: 205, goldScrap: 2, numerator: 14350, heat: 358 })
    expect(resolveGrid(board('$$$IIII..', '$$$$IIIII', '.......$I'), unmounted)).toEqual({
      grid: blank, steps: [first, second], heat: 563, goldScrap: 6,
    })
  })

  it('ignores ineffective mounts and reactions into another full row, including the ceiling and floor', () => {
    const rows = Array.from({ length: 14 }, () => iron)
    rows[0] = 'AIIIIIIII'
    rows[1] = 'SCSIIIIII'
    rows[5] = 'GIIIIIIII'
    rows[6] = 'AIIIIIIII'
    rows[13] = 'GIIIIIIII'
    const result = resolveGrid(board(...rows), {
      ...unmounted, L2: 'bellows_vent', R4: 'slag_crusher', L6: 'glassblower', R12: 'gravity_well',
    })
    expect(result.grid).toEqual(blank)
    expect(result.steps).toHaveLength(1)
    expect(result.steps[0]).toMatchObject({ sockets: [], reactions: 0, flat: 0, shattered: [], dissolved: [] })
  })

  it('allows a second Spark on a refilled mount and orders the global Well by height', () => {
    const result = resolveGrid(board('I.IIIIIII', iron, '.IIIIIIII', 'II.IIIIII', '.II......'),
      { ...spark, R12: 'gravity_well' })
    expect(result.steps.map(s => [s.rows, s.sockets, s.flat])).toEqual([
      [[2], ['L2'], 150], [[1, 2], ['L2', 'R12'], 150],
    ])
  })

  it('combines a re-fired Spark, Glassblower and global Well on the same new rows', () => {
    const before = board('.IIIIIIII', iron, 'I.IIIIIII', 'II.IIIIII', 'III.IGGII', 'IIII.IIII')
    const result = resolveGrid(before, { ...spark, R4: 'glassblower', R12: 'gravity_well' })
    // The four new rows pay (34×25 + 2×40 + 150) × 5/2 × 7/4 × 8/5 × 2.
    expect(result.steps[1]).toEqual(step({
      index: 1, rows: [1, 2, 3, 4], sockets: ['L2', 'R4', 'R12'], shattered: [[6, 5], [7, 5]],
      base: 930, flat: 150, numerator: 604800, heat: 15120, settled: board('.......II'),
    }))
    expect(result.heat).toBe(15495)
  })
})

describe('M5 Press and E4 final wallet', () => {
  it('C1: translate rather than compact; veto the whole Press if even one ceiling cell is occupied', () => {
    const grid = board('A.......C', empty, '....G....')
    expect(slagPress(grid, [2, 8])).toEqual(board('S.SSSSS.S', 'A.......C', empty, '....G....'))
    expect(slagPress(grid, [3, 7])).toEqual(board('SS.SSS.SS', 'A.......C', empty, '....G....'))
    for (let x = 0; x < 9; x++) {
      const one = '.'.repeat(x) + 'I' + '.'.repeat(8 - x)
      const shifted = slagPress(board(...Array<string>(12).fill(empty), one), [2, 8])
      expect(shifted?.[13]).toEqual(board(one)[0])
      if (!shifted) throw new Error('Row 13 was mistaken for the ceiling')
      expect(slagPress(shifted, [3, 7])).toBeNull()
    }
    expect(() => slagPress(grid, [2, 2])).toThrow(RangeError)
    expect(() => slagPress(grid, [8, 2])).toThrow(RangeError)
  })

  it('E4: use post-Gold, pre-payout Scrap and floor exact overburn boundaries', () => {
    expect(settlement(1, 1447, 5, 0, true)).toBe(35)
    expect(settlement(2, 4025, 14, 14, true)).toBe(38)
    expect(settlement(2, 4850, 13, 23, true)).toBe(52)
    expect([1499, 1500, 2400, 3600].map(h => settlement(1, h, 18, 0, false))).toEqual([6, 7, 10, 10])
    expect([4, 5, 24, 25, 30].map(s => settlement(1, 1200, 18, s, false))).toEqual([10, 12, 34, 36, 41])
    expect(() => settlement(1, 1199, 18, 0, true)).toThrow(RangeError)
    expect(() => settlement(2, 2800, 0, 0, true)).toThrow(RangeError)
    expect(() => settlement(2, 2800, 19, 0, true)).toThrow(RangeError)
    expect(() => settlement(1, 1200, 1, -1, true)).toThrow(RangeError)
  })
})

// Independent source-first oracle: enumerate collateral from clearing cells,
// then delete coordinates before filtering each column. No settling code is shared.
function checkStep(before: Grid, clear: ClearStep, earned: number) {
  const rows = before.flatMap((row, i) => row.includes(null) ? [] : [i + 1])
  expect(clear.rows).toEqual(rows)
  const glass = new Set<number>(), acid = new Set<number>()
  let gold = 0
  for (const row of rows) {
    const cells = before[row - 1]
    if (!cells) throw new Error('Missing full row')
    cells.forEach((m, x) => {
      if (m === 'gold') gold++
      if (m !== 'glass' && m !== 'acid') return
      const y = row + (m === 'glass' ? 1 : -1)
      const target = before[y - 1]?.[x]
      if (!target || rows.includes(y)) return
      const key = (y - 1) * 9 + x
      if (m === 'glass') glass.add(key)
      else if (target !== 'iron') acid.add(key)
    })
  }
  for (const key of acid) glass.delete(key)
  const coords = (keys: Set<number>) => [...keys].sort((a, b) => a - b).map(k => [k % 9 + 1, Math.floor(k / 9) + 1])
  expect(clear.shattered).toEqual(coords(glass))
  expect(clear.dissolved).toEqual(coords(acid))
  expect(clear.goldScrap).toBe(Math.min(gold, 6 - earned))
  const survivors = before[0].map((_, x) => before
    .filter((_, r) => !rows.includes(r + 1) && !glass.has(9 * r + x) && !acid.has(9 * r + x))
    .map(row => row[x]).filter(Boolean))
  expect(clear.settled).toEqual(before.map((_, y) => survivors.map(col => col[y] ?? null)))
  expect(clear.settled.flat().filter(Boolean)).toHaveLength(
    before.flat().filter(Boolean).length - 9 * rows.length - glass.size - acid.size)
  expect(clear.numerator).toBeLessThanOrEqual(42_588_000)
  expect(clear.denominator).toBe(40)
  expect(clear.heat).toBe(Math.floor(clear.numerator / 40))
  expect(clear.sockets.map(id => Number(id.slice(1)))).toEqual(
    [...new Set(clear.sockets)].map(id => Number(id.slice(1))).sort((a, b) => a - b))
}

function generatedCase(seed: number) {
  let word = seed
  function sample(n: number) {
    word = (Math.imul(word, 1664525) + 1013904223) >>> 0
    return Math.floor(word * n / 4294967296)
  }
  const rows = Array.from({ length: 14 }, () => {
    const shapes = sample(4) ? 'ICGA$S..' : 'ICGA$S'
    return Array.from({ length: 9 }, () => shapes.charAt(sample(shapes.length))).join('')
  })
  const ids: SocketId[] = ['L2', 'R4', 'L6', 'R8', 'L10', 'R12']
  const mounts = { ...unmounted }
  for (const effect of ['spark_plug', 'bellows_vent', 'gravity_well', 'glassblower', 'slag_crusher'] as const) {
    const id = ids.splice(sample(ids.length), 1)[0]
    if (!id) throw new Error('No free mount in test case')
    mounts[id] = effect
  }
  return { rows, mounts: Object.freeze(mounts) }
}

it('256 seeded boards: frozen inputs, ordered collateral, exact conservation, stability and left/right symmetry', () => {
  const lengths = new Set<number>()
  for (let seed = 0; seed < 256; seed++) {
    const { rows, mounts } = generatedCase(seed)
    const original = board(...rows)
    try {
      const result = resolveGrid(original, mounts)
      lengths.add(result.steps.length)
      let current = original, heat = 0, scrap = 0
      for (const [index, clear] of result.steps.entries()) {
        expect(clear.index).toBe(index)
        checkStep(current, clear, scrap)
        current = clear.settled
        heat += clear.heat
        scrap += clear.goldScrap
      }
      expect(result.grid).toEqual(current)
      expect(result.heat).toBe(heat)
      expect(result.goldScrap).toBe(scrap)
      expect(current.every(r => r.includes(null))).toBe(true)
      expect(resolveGrid(current, mounts)).toEqual({ grid: current, heat: 0, goldScrap: 0, steps: [] })
      const reflected = resolveGrid(board(...rows.map(r => [...r].reverse().join(''))), mounts)
      expect(reflected.grid).toEqual(current.map(r => [...r].reverse()))
      expect(reflected.heat).toBe(heat)
      expect(reflected.goldScrap).toBe(scrap)
      expect(reflected.steps.map(s => s.sockets)).toEqual(result.steps.map(s => s.sockets))
    } catch (cause) {
      throw new Error('Resolver case seed ' + seed + ', rows bottom-first: ' + rows.join('/'), { cause })
    }
  }
  expect([...lengths].sort()).toEqual([0, 1, 2])
})
