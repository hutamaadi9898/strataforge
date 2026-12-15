import { expect, test } from 'vitest'
import type { Grid, Piece, RunState } from '../specs/core-types'
import { catalog } from '../src/core/catalog'
import { fits, spawn } from '../src/core/piece'
import { lessonState, rules } from '../src/core/rules'
import { drillMiss, lightsPlug, setupReadout } from '../src/client/landing'
import win from './fixtures/seed-1000100-win.json'
import loss from './fixtures/seed-1000100-loss.json'
import { verifyReplay } from '../src/client/persistence'

const hard = { type: 'hard' } as const

function posed(state: RunState, active: Piece): RunState {
  return { ...state, phase: { kind: 'crucible', active } }
}

test('every aligned and misaligned Short Rod is classified by actual L2 credit, including R1-only 225', () => {
  const lesson = lessonState()
  const totals = new Map<number, number>()
  for (const rotation of [0,1,2,3] as const) {
    for (let col = 1; col <= 9; col++) {
      const active: Piece = { ...spawn('bar_3'), rotation, anchor: [col, 10] }
      if (!fits(lesson.grid, active)) continue
      const state = posed(lesson, active)
      const report = rules.forecast(state)!
      const won = !(rotation % 2) && col === 4
      const firstRow = !!(rotation % 2) && col === 5
      expect(lightsPlug(report)).toBe(won)
      expect(report.heat).toBe(won ? 570 : firstRow ? 225 : 0)
      if (!won) expect(drillMiss(report)).toBe(firstRow ? 'Last: Row 1 · 225 Heat not kept' : 'Last: no clear · 0 Heat · reset')
      expect(rules.tick(state, [hard]).report).toEqual(report)
      totals.set(report.heat, (totals.get(report.heat) ?? 0) + 1)
    }
  }
  expect(Object.fromEntries(totals)).toEqual({ 0:28, 225:2, 570:2 })
})

function hasHole(grid: Grid) {
  return grid.some((row, i) => row.some((m, x) => !!m && grid.slice(0, i).some(below => !below[x])))
}

test('opening guide matches committed floor contact, available turns and Hold; direct starts stay uncoached', () => {
  const root = rules.start(17190)
  const categories = new Set<string>()
  for (const mold of catalog.moldIds) {
    for (const rotation of [0,1,2,3] as const) {
      for (const holdUsed of [false,true]) {
        for (let col = 1; col <= 9; col++) {
          const active: Piece = { ...spawn(mold), holdUsed, rotation, anchor: [col, 10] }
          if (!fits(root.grid, active)) continue
          const state = posed(root, active)
          const report = rules.forecast(state)!
          const guide = setupReadout(state, report, true)!
          expect(setupReadout(state, report, false)).toEqual({ ...guide, hint: null })
          const settled = rules.tick(state, [hard]).state.grid
          const gap = hasHole(settled)
          const wall = settled.some(row => row[0] || row[8])
          const hint = guide.hint!
          expect(/gap/i.test(hint)).toBe(gap)
          if (!gap) expect(hint.startsWith('At wall')).toBe(wall)
          else {
            const canTurn = ([-1, 1] as const).some(turn => {
              const attempt = rules.tick(state, [{type:'rotate', turn}, hard])
              return attempt.accepted.length === 2 && !hasHole(attempt.state.grid)
            })
            expect(hint.includes('turn')).toBe(canTurn)
            expect(hint.includes('Hold')).toBe(!holdUsed && !canTurn)
          }
          categories.add(hint)
        }
      }
    }
  }
  expect(categories.size).toBe(5)
})

test('every setup preview in two recorded routes matches a committed, changed row and never replaces a clear, lift or loss', () => {
  const seen = new Set<string>()
  for (const source of [win, loss]) {
    const replay = verifyReplay(JSON.stringify(source))
    let state = rules.start(replay.seed, replay.rulesVersion)
    for (const {action} of replay.actions) {
      if ('visit' in action) {
        state = rules.transact(state, action).state
        continue
      }
      const before = JSON.stringify(state)
      const report = rules.forecast(state)!
      const readout = setupReadout(state, report, true)
      expect(JSON.stringify(state)).toBe(before)
      if (report.steps.length || report.pressGaps || report.outcome.loss) {
        expect(readout).toBeNull()
        if (report.steps.length) seen.add('clear')
        if (report.pressGaps) seen.add('press')
        if (report.outcome.loss) seen.add('loss')
      } else {
        seen.add('setup')
        const next = rules.tick(state, [hard]).state
        const match = /^Row (\d+) → (\d+)\/9( · \+150 if full)?$/.exec(readout!.forecast)!
        const row = Number(match[1])
        const count = Number(match[2])
        expect(next.grid[row-1]!.filter(Boolean).length).toBe(count)
        expect(state.grid[row-1]!.filter(Boolean).length).toBeLessThan(count)
        const powered = catalog.socketIds.some(id => catalog.sockets[id].row === row && state.sockets[id] === 'spark_plug')
        expect(!!match[3]).toBe(powered)
        expect(!!readout!.hint).toBe(state.depth === 1 && state.dropsUsed === 0)
      }
      state = rules.tick(state, [action]).state
    }
  }
  expect(seen).toEqual(new Set(['setup','clear','press','loss']))
})
