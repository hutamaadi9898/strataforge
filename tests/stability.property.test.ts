import { deepStrictEqual, ok, strictEqual } from 'node:assert/strict'
import { it } from 'vitest'
import type { DropReport, Grid, Play, RunState, Shop } from '../specs/core-types'
import { mulberry32 } from '../src/core/bag'
import { catalog, contentHash } from '../src/core/catalog'
import { poseCells, rules } from '../src/core/rules'

const validMaterials = new Set(catalog.materialIds)

function occupied(grid: Grid): number {
  let total = 0
  strictEqual(grid.length, 14)
  for (const row of grid) {
    strictEqual(row.length, 9)
    for (const material of row) {
      if (material === null) continue
      ok(validMaterials.has(material), 'Unknown settled material')
      total++
    }
  }
  return total
}

function validState(state: RunState) {
  const ownership = Object.values(state.sockets).filter(Boolean)
  strictEqual(new Set(ownership).size, ownership.length, 'Duplicate ownership')
  ok(Number.isSafeInteger(state.scrap) && state.scrap >= 0, 'Invalid wallet')
  ok(state.grid.every(row => row.includes(null)), 'Unresolved complete row')
  if (state.phase.kind !== 'crucible') return
  const cells = poseCells(state.phase.active, state.rack)
  const seen = new Set<number>()
  for (const { col, row } of cells) {
    strictEqual(state.grid[row - 1]?.[col - 1], null, 'Active cell out of bounds or occupied')
    seen.add(9 * (row - 1) + col)
  }
  strictEqual(seen.size, cells.length, 'Duplicate active cell')
}

function verifyLock(before: RunState, after: RunState, report: DropReport) {
  ok(before.phase.kind === 'crucible')
  strictEqual(after.dropsUsed, before.dropsUsed + 1)
  strictEqual(after.runHeat, before.runHeat + report.heat)
  strictEqual(after.depthHeat, before.depthHeat + report.heat)
  strictEqual(after.scrap, before.scrap + report.goldScrap + report.payout)
  strictEqual(after.phase.kind, report.outcome.after)
  strictEqual(after.phase.kind === 'defeat' ? after.phase.reason : null, report.outcome.loss)
  ok(report.steps.length <= 2, 'Cascade limit exceeded')
  let cells = occupied(before.grid) + poseCells(before.phase.active, before.rack).length
  let heat = 0, scrap = 0
  for (const [index, step] of report.steps.entries()) {
    strictEqual(step.index, index)
    cells -= 9 * step.rows.length + step.dissolved.length + step.shattered.length
    strictEqual(occupied(step.settled), cells)
    heat += step.heat
    scrap += step.goldScrap
  }
  strictEqual(heat + (report.rhythm ?? 0), report.heat)
  strictEqual(scrap, report.goldScrap)
  ok(scrap >= 0 && scrap <= 6)
  strictEqual(occupied(after.grid), cells + (report.pressGaps ? 7 : 0))
}

it('§06 stability: 10,000 committed locks on consecutive Free seeds (not a balance study)', { timeout: 15_000 }, () => {
  const startTime = performance.now()
  const counters = {
    locks: 0, attempts: 0, rejected: 0, forecasts: 0, foundries: 0, presses: 0,
    turns: 0, shifts: 0, vents: 0, holds: 0, victories: 0, budget: 0, spawn: 0, overflow: 0,
    zeroSteps: 0, oneStep: 0, twoSteps: 0,
  }
  let seed = 0, word = 1
  let state = rules.start(seed)
  const prefix: (Play | Shop)[] = []
  function command(input: Play | Shop) {
    ok(counters.attempts < 100_000, 'Attempt cap exhausted')
    prefix.push(input)
    counters.attempts++
    const previous = state
    const result = 'visit' in input ? rules.transact(state, input) : rules.tick(state, [input])
    state = result.state
    strictEqual(state.tick, previous.tick + ('visit' in input ? 0 : 1))
    if (!result.accepted.length) counters.rejected++
    if (input.type !== 'hard') strictEqual(result.report, null, 'Unexpected lock before the requested drop')
    validState(state)
    return result
  }

  while (counters.locks < 10_000) {
    const wordBefore = word
    let preLock = JSON.stringify(state)
    try {
      if (state.phase.kind === 'victory' || state.phase.kind === 'defeat') {
        if (state.phase.kind === 'victory') counters.victories++
        else counters[state.phase.reason]++
        seed++
        prefix.length = 0
        state = rules.start(seed)
        preLock = JSON.stringify(state)
      }
      if (state.phase.kind === 'foundry') {
        const visit = state.depth
        ok(visit === 1 || visit === 2)
        const next = command({ type: 'next_depth', visit })
        strictEqual(next.accepted.length, 1)
        strictEqual(next.state.phase.kind, 'crucible')
        strictEqual(next.state.depth, visit + 1)
        preLock = JSON.stringify(state)
      }
      ok(state.phase.kind === 'crucible')
      validState(state)
      const [w1, a] = mulberry32(word)
      const [w2, b] = mulberry32(w1)
      const [w3, c] = mulberry32(w2)
      word = w3
      for (let n = a % 4; n > 0; n--) {
        counters.turns++
        command({ type: 'rotate', turn: 1 })
      }
      const shift = b % 9 - 4
      for (let n = Math.abs(shift); n > 0; n--) {
        counters.shifts++
        command({ type: 'move', dx: shift < 0 ? -1 : 1 })
      }
      if (c % 8 === 0) {
        counters.vents++
        command({ type: 'vent' })
      } else if (c % 8 === 1) {
        counters.holds++
        if (command({ type: 'hold' }).state.phase.kind === 'defeat') continue
      }
      const before = state
      preLock = JSON.stringify(before)
      const predicted = rules.forecast(before)
      counters.forecasts++
      strictEqual(JSON.stringify(before), preLock, 'Prediction mutated the live state')
      ok(predicted, 'No forecast for a playable lock')
      const predictedJSON = JSON.stringify(predicted)
      const committed = command({ type: 'hard' })
      ok(committed.report, 'Hard drop returned no report')
      deepStrictEqual(committed.report, JSON.parse(predictedJSON), 'Prediction/commit divergence')
      verifyLock(before, committed.state, committed.report)
      if (committed.report.pressGaps) counters.presses++
      if (committed.state.phase.kind === 'foundry') counters.foundries++
      const count = committed.report.steps.length
      counters[count === 0 ? 'zeroSteps' : count === 1 ? 'oneStep' : 'twoSteps']++
      counters.locks++
    } catch (cause) {
      const record = {
        rules: state.rulesVersion ?? 'slice-1', contentHash, seed, wordBefore, counters, prefix,
        preLock: JSON.parse(preLock),
      }
      throw new Error('Stability divergence: ' + JSON.stringify(record), { cause })
    }
  }
  strictEqual(counters.locks, 10_000)
  strictEqual(counters.forecasts, counters.locks)
  strictEqual(counters.attempts, counters.turns + counters.shifts + counters.vents +
    counters.holds + counters.locks + counters.foundries)
  // Observed trace fingerprint, not an oracle for correctness or a target win rate.
  deepStrictEqual(
    [seed, word, counters.attempts, counters.rejected, counters.foundries, counters.presses,
      counters.zeroSteps, counters.oneStep, counters.twoSteps],
    [701, 3473585377, 49540, 7210, 7, 12, 9963, 23, 14],
  )
  console.info('Stability only', {
    firstSeed: 0, lastSeed: seed, lastWord: word, finalPhase: state.phase.kind, ...counters,
    ms: Math.round(performance.now() - startTime),
  })
})
