import { describe, expect, it } from 'vitest'
import type { Purchasable, RunState } from '../specs/core-types'
import { catalog } from '../src/core/catalog'
import { conduitPrice, fittingCharge, rhythmFor } from '../src/core/economy'
import { emptyGrid, place } from '../src/core/piece'
import { lessonState, rules } from '../src/core/rules'
import { exportRun, verifyReplay } from '../src/client/persistence'
import legacy from './fixtures/seed-17190.json'
import win from './fixtures/seed-1000100-win.json'
import loss from './fixtures/seed-1000100-loss.json'

function orders(items: readonly Purchasable[]): Purchasable[][] {
  if (!items.length) return [[]]
  return items.flatMap(id => orders(items.filter(i => i !== id)).map(tail => [id, ...tail]))
}

describe('slice-2 · economic choice, not a silent save migration', () => {
  it('prices all 24 orderings; a free swap cannot erase fitting history', () => {
    for (const version of ['slice-1', 'slice-2'] as const) {
      for (const visit of [1, 2] as const) {
        for (const order of orders(catalog.economy.conduitOrder)) {
          let state: RunState = { ...rules.start(0, version), depth: visit, scrap: 100,
            phase: { kind: 'foundry', spentVials: [] } }
          const rate = version === 'slice-1' ? 0 : visit === 1 ? 6 : 4
          for (const [index, item] of order.entries()) {
            const to = catalog.socketIds[index + 1]!
            const action = { type: 'buy', visit, item, to } as const
            const cost = catalog.conduits[item].cost + rate * index
            expect(conduitPrice(state, item)).toBe(cost)
            const short = { ...state, scrap: cost - 1 }
            expect(rules.transact(short, action).state).toBe(short)
            expect(rules.transact({ ...state, scrap: cost }, action).state.scrap).toBe(0)
            const next = rules.transact(state, action)
            expect(next.state.scrap).toBe(state.scrap - cost)
            expect(rules.transact(next.state, action).state).toBe(next.state)
            state = rules.transact(next.state, { type: 'move_socket', visit, from: to, to: 'L2' }).state
            expect(fittingCharge(state)).toBe((index + 1) * rate)
          }
          expect(state.scrap).toBe(100 - 32 - 6 * rate)
          expect(rules.transact(state, { type: 'paint', item: 'coal_vial', visit,
            mold: 'wedge_3', cells: [0, 2] }).state.scrap).toBe(state.scrap - 4)
        }
      }
    }
  })

  it('retains the 17190 witness but forces a choice before the second Depth', () => {
    const archive = verifyReplay(JSON.stringify(legacy))
    for (const version of ['slice-1', 'slice-2'] as const) {
      let s = rules.start(archive.seed, version)
      for (const { action, seq } of archive.actions) {
        s = ('visit' in action ? rules.transact(s, action) : rules.tick(s, [action])).state
        if (seq === 18) {
          expect(s.scrap).toBe(25)
          const second = rules.transact(s, { type: 'buy', item: 'bellows_vent', visit: 1, to: 'L6' }).state
          expect(second.scrap).toBe(version === 'slice-1' ? 18 : 12)
          const third = rules.transact(second, { type: 'buy', item: 'slag_crusher', visit: 1, to: 'R8' })
          expect(third.accepted.length).toBe(version === 'slice-1' ? 1 : 0)
        }
        if (seq === 61) expect(conduitPrice(s, 'bellows_vent')).toBe(version === 'slice-1' ? 7 : 11)
      }
      expect(s).toMatchObject({ runHeat: 12460, scrap: 49, phase: { kind: 'victory' } })
      const replay = exportRun(archive.seed, s, archive.actions)
      expect(verifyReplay(replay).state).toStrictEqual(s)
      expect(() => verifyReplay(JSON.stringify({ ...JSON.parse(replay),
        rulesVersion: version === 'slice-1' ? 'slice-2' : 'slice-1' }))).toThrow('replay divergence')
      if (version === 'slice-1') expect(JSON.parse(replay)).toStrictEqual(legacy)
    }
  })

  it('pays once outside multipliers, never for a zero or first scoring placement', () => {
    const hard = [{ type: 'hard' }] as const
    for (const version of ['slice-1', 'slice-2'] as const) {
      for (const depth of [1, 2, 3] as const) {
        for (const prior of [0, 1, 657, 2300]) {
          const s: RunState = { ...lessonState(), depth, depthHeat: prior, runHeat: prior,
            ...(version === 'slice-2' ? { rulesVersion: version } : {}) }
          const expected = version === 'slice-2' && depth === 3 && prior > 0 ? 1100 : 0
          expect(rhythmFor(s)).toBe(expected)
          const zero = rules.forecast({ ...s, grid: emptyGrid() })
          expect(zero?.heat).toBe(0)
          expect(zero?.rhythm).toBeUndefined()
          const result = rules.tick(s, hard)
          expect(result.report).toEqual(rules.forecast(s))
          expect(result.report?.heat).toBe(570 + expected)
          expect(result.state.depthHeat).toBe(prior + 570 + expected)
          const row = (y: number, cols: number[]) => cols.map(col => ({ col, row: y, material: 'iron' as const }))
          const cascade: RunState = { ...s, rack: { ...s.rack, bar_3: ['iron', 'iron', 'iron'] },
            sockets: { ...s.sockets, R4: 'gravity_well' },
            grid: place(emptyGrid(), [...row(1, [2,3,4,5,6,7,8,9]), ...row(2, [1,2,3,7,8,9]), ...row(3, [1])]) }
          const report = rules.forecast(cascade)
          expect(report?.steps.map(t => t.heat)).toEqual([375, 787])
          expect(report?.heat).toBe(1162 + expected)
          expect(rules.tick(cascade, hard).report).toStrictEqual(report)
        }
      }
    }
  })

  it('at lock 18 an armed 225 Heat placement wins at 4175, not 4174', () => {
    for (const prior of [4174, 4175, 4176]) {
      const s = lessonState()
      const state: RunState = { ...s, rulesVersion: 'slice-2', dropsUsed: 17, depth: 3,
        depthHeat: prior, runHeat: prior, rack: { ...s.rack, bar_3: ['iron', 'iron', 'iron'] },
        grid: place(emptyGrid(), [1,2,3,7,8,9].map(col => ({ col, row: 1, material: 'iron' as const }))) }
      const drop = rules.tick(state, [{ type: 'hard' }])
      expect(drop.report).toMatchObject({ heat: 1325, rhythm: 1100, payout: 0 })
      expect(drop.state.phase).toEqual(prior === 4174 ? { kind: 'defeat', reason: 'budget' } : { kind: 'victory' })
    }
  })

  it('replays both outcomes for the same held-out seed; all forecasts reconcile on real locks', () => {
    let cascades = 0, paidDrops = 0
    for (const fixture of [win, loss]) {
      const saved = verifyReplay(JSON.stringify(fixture))
      expect(saved.state.phase.kind).toBe(fixture === win ? 'victory' : 'defeat')
      let s = rules.start(saved.seed)
      for (const { action } of saved.actions) {
        const t = 'visit' in action ? rules.transact(s, action) : rules.tick(s, [action])
        if (t.report) {
          expect(t.report).toStrictEqual(rules.forecast(s))
          const basic = t.report.steps.reduce((sum, step) => sum + step.heat, 0)
          const award = basic && s.depth === 3 && s.depthHeat > 0 ? 1100 : 0
          expect(t.report.heat).toBe(basic + award)
          if (t.report.steps.length === 2) cascades++
          if (award) paidDrops++
        }
        s = t.state
      }
      expect(s).toStrictEqual(saved.state)
    }
    expect(cascades).toBeGreaterThan(0)
    expect(paidDrops).toBeGreaterThan(0)
  })
})
