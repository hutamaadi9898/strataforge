import type { DropReport, Piece, RunState } from '../../specs/core-types'
import { catalog } from '../core/catalog'
import { landing, poseCells, rotate } from '../core/piece'

export const lightsPlug = (report: DropReport | null) =>
  !!report?.steps.some(step => step.sockets.includes('L2'))

export function drillMiss(report: DropReport | null) {
  const row = report?.steps[0]?.rows[0]
  return report && row ? 'Last: Row '+row+' · '+report.heat+' Heat not kept' : 'Last: no clear · 0 Heat · reset'
}

type Cells = ReturnType<typeof poseCells>

function overhang(cells: Cells) {
  return cells.some(c => c.row > 1 && !cells.some(b => b.col === c.col && b.row === c.row-1))
}

function firstLockCue(state: RunState, active: Piece, cells: Cells) {
  if (overhang(cells)) {
    const canFix = ([-1, 1] as const).some(turn => {
      const other = rotate(state.grid, active, turn)
      return other && !overhang(poseCells(landing(state.grid, other), state.rack))
    })
    if (canFix) return 'Check the gap below · try a turn'
    return active.holdUsed ? 'Gap below · check the outline' : 'Gap below · compare Hold'
  }
  return cells.some(c => c.col === 1 || c.col === 9)
    ? 'At wall · Drop when ready' : 'Try a wall · leave one open lane'
}

export function setupReadout(state: RunState, report: DropReport, fromLesson: boolean) {
  if (state.phase.kind !== 'crucible' || report.steps.length || report.pressGaps || report.outcome.loss) return null
  const active = state.phase.active
  const cells = poseCells({...active, anchor: report.landing}, state.rack)
  const socket = catalog.socketIds.find(id => state.sockets[id] === 'spark_plug')
  const powered = socket && catalog.sockets[socket].row
  const row = powered && cells.some(c => c.row === powered) ? powered : Math.min(...cells.map(c => c.row))
  const count = state.grid[row-1]!.filter(Boolean).length + cells.filter(c => c.row === row).length
  const bonus = row === powered ? ' · +'+catalog.conduits.spark_plug.effect.value+' if full' : ''
  const opening = fromLesson && state.depth === 1 && state.dropsUsed === 0
  return {
    showsBonus: row === powered,
    forecast: 'Row '+row+' → '+count+'/9'+bonus,
    hint: opening ? firstLockCue(state, active, cells) : null,
  }
}
