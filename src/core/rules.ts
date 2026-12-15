import type {
  Depth, DropReport, MoldId, Phase, Piece, Play, Rules, RunState, Shop, Transition,
} from '../../specs/core-types'
import { draw, initialWord } from './bag'
import { catalog } from './catalog'
import {
  elapse, emptyGrid, fits, landing, place, poseCells, rotate, sidestep, spawn, vent,
} from './piece'
import { resolveGrid, settlement, slagPress } from './resolve'
import { rhythmFor } from './economy'
import { purchase } from './shop'

export { peekNext } from './bag'
export { poseCells, spawn } from './piece'

function initialState(): RunState {
  return {
    tick: 0, depth: 1, phase: { kind: 'crucible', active: spawn('bar_3') },
    bagState: 0, queue: [], rack: catalog.rack, held: null, grid: emptyGrid(),
    sockets: { L2: 'spark_plug', R4: null, L6: null, R8: null, L10: null, R12: null },
    dropsUsed: 0, depthHeat: 0, runHeat: 0, scrap: 0,
    ventAvailable: true, peakDropHeat: 0, maxFollowUps: 0,
  }
}

// Practice has a disposable queue, so projecting or committing its only lock uses no RNG.
export function lessonState(): RunState {
  const state = initialState()
  const grid = place(state.grid, [
    ...[1, 2, 3, 4, 6, 7, 8, 9].map(col => ({ col, row: 1, material: 'iron' as const })),
    ...[1, 3, 7, 9].map(col => ({ col, row: 2, material: 'iron' as const })),
    ...[2, 8].map(col => ({ col, row: 2, material: 'coal' as const })),
  ])
  return { ...state, grid, queue: ['anvil_4'] }
}

function enter(state: RunState, mold: MoldId, holdUsed: boolean): RunState {
  const active = spawn(mold, holdUsed)
  const phase: Phase = fits(state.grid, active)
    ? { kind: 'crucible', active } : { kind: 'defeat', reason: 'spawn' }
  return { ...state, phase }
}

function nextDraw(state: RunState, holdUsed = false): RunState {
  const { bagState, queue, mold } = draw(state)
  return enter({ ...state, bagState, queue }, mold, holdUsed)
}

function start(seed: number, version: 'slice-1' | 'slice-2' = 'slice-2'): RunState {
  const profile = version === 'slice-2' ? { rulesVersion: version } : {}
  return nextDraw({ ...initialState(), ...profile, bagState: initialWord(seed) })
}

function advance(state: RunState, depth: Depth): RunState {
  return nextDraw({
    ...state, depth, held: null, grid: emptyGrid(), queue: [],
    depthHeat: 0, dropsUsed: 0, ventAvailable: true,
  })
}

function ignored(state: RunState): Transition {
  return { state, accepted: [], report: null }
}

function transact(state: RunState, cmd: Shop): Transition {
  if (state.phase.kind !== 'foundry' || state.depth === 3 || state.depth !== cmd.visit) return ignored(state)
  const result = cmd.type === 'next_depth'
    ? advance(state, state.depth === 1 ? 2 : 3) : purchase(state, cmd)
  return result ? { state: result, report: null, accepted: [cmd] } : ignored(state)
}

function lock(state: RunState, p: Piece, accepted: readonly Play[]): Transition {
  const board = place(state.grid, poseCells(p, state.rack))
  const { grid, steps, heat: base, goldScrap } = resolveGrid(board, state.sockets)
  const rhythm = base > 0 ? rhythmFor(state) : 0
  const heat = base + rhythm
  const { depth, ventAvailable } = state
  const dropsUsed = state.dropsUsed + 1
  const depthHeat = state.depthHeat + heat
  const scrap = state.scrap + goldScrap
  let next: RunState = {
    ...state, grid, dropsUsed, depthHeat, scrap, runHeat: state.runHeat + heat,
    peakDropHeat: Math.max(state.peakDropHeat, heat),
    maxFollowUps: steps.length === 2 ? 1 : state.maxFollowUps,
  }
  let pressGaps: DropReport['pressGaps'] = null
  if (depthHeat >= catalog.depths[depth].heatTarget) {
    if (depth === 3) {
      next = { ...next, phase: { kind: 'victory' } }
    } else {
      next = {
        ...next, phase: { kind: 'foundry', spentVials: [] },
        scrap: settlement(depth, depthHeat, dropsUsed, scrap, ventAvailable),
      }
    }
  } else if (dropsUsed === catalog.economy.dropsPerCrucible) {
    next = { ...next, phase: { kind: 'defeat', reason: 'budget' } }
  } else {
    const press = depth === 2 && catalog.press.inserts.find(entry => entry.afterDrop === dropsUsed)
    if (press) {
      const [a, b] = press.gapColumns
      if (a === undefined || b === undefined) throw new RangeError('Invalid Press gaps')
      const pushed = slagPress(grid, press.gapColumns)
      if (!pushed) {
        next = { ...next, phase: { kind: 'defeat', reason: 'overflow' } }
      } else {
        pressGaps = [a, b]
        next = nextDraw({ ...next, grid: pushed })
      }
    } else {
      next = nextDraw(next)
    }
  }
  const { phase } = next
  const outcome: DropReport['outcome'] = phase.kind === 'defeat'
    ? { after: 'defeat', loss: phase.reason } : { after: phase.kind, loss: null }
  return {
    state: next, accepted,
    report: { landing: p.anchor, steps, heat, ...(rhythm ? { rhythm } : {}), goldScrap, payout: next.scrap - scrap, pressGaps, outcome },
  }
}

function tick(state: RunState, inputs: readonly Play[]): Transition {
  if (state.phase.kind !== 'crucible') return ignored(state)
  let current = { ...state, tick: state.tick + 1 }
  let p = state.phase.active
  const accepted: Play[] = []
  for (const cmd of inputs) {
    switch (cmd.type) {
      case 'move':
      case 'rotate': {
        const moved = cmd.type === 'move'
          ? sidestep(current.grid, p, cmd.dx) : rotate(current.grid, p, cmd.turn)
        if (!moved) continue
        p = moved
        break
      }
      case 'soft':
        if (typeof cmd.on !== 'boolean' || p.soft === cmd.on) continue
        p = { ...p, soft: cmd.on }
        break
      case 'vent': {
        if (!current.ventAvailable) continue
        const grid = vent(current.grid)
        if (!grid) continue
        current = { ...current, grid, ventAvailable: false }
        break
      }
      case 'hold': {
        if (p.holdUsed) continue
        const stored = { ...current, held: p.mold }
        const replacement = current.held ? enter(stored, current.held, true) : nextDraw(stored, true)
        return { state: replacement, accepted: [...accepted, cmd], report: null }
      }
      case 'hard':
        return lock(current, landing(current.grid, p), [...accepted, cmd])
      default:
        continue
    }
    accepted.push(cmd)
  }
  p = elapse(current.grid, p, catalog.depths[current.depth].gravityMs)
  if (p.groundedMs >= 500) return lock(current, p, accepted)
  return { state: { ...current, phase: { kind: 'crucible', active: p } }, accepted, report: null }
}

export const rules: Rules = { start, tick, transact, forecast: state => tick(state, [{ type: 'hard' }]).report }
