import type { Direction, Grid, MaterialId, MoldId, Piece, Pos, RunState } from '../../specs/core-types'
import { catalog } from './catalog'

type Pose = Pick<Piece, 'mold' | 'anchor' | 'rotation'>
type BoardCell = Readonly<{ col: number; row: number; material: MaterialId }>
type Rotation = Piece['rotation']
type Offsets = readonly Pos[]

function rotateCW(cells: Offsets): Offsets {
  const xmax = Math.max(...cells.map(([x]) => x))
  return cells.map(([x, y]) => [y, xmax - x])
}

const shapes = new Map<MoldId, readonly [Offsets, Offsets, Offsets, Offsets]>()
for (const id of catalog.moldIds) {
  const base = catalog.molds[id].cells
  const right = rotateCW(base)
  const down = rotateCW(right)
  shapes.set(id, [base, right, down, rotateCW(down)])
}

function offsets(piece: Pick<Pose, 'mold' | 'rotation'>): Offsets {
  const shape = shapes.get(piece.mold)
  if (!shape) throw new RangeError('Unknown mold')
  return shape[piece.rotation]
}

export function spawn(mold: MoldId, holdUsed = false): Piece {
  const { boundingWidth, cells } = catalog.molds[mold]
  const height = 1 + Math.max(...cells.map(([, y]) => y))
  return {
    mold, anchor: [1 + Math.floor((9 - boundingWidth) / 2), 15 - height], rotation: 0,
    fallMs: 0, groundedMs: 0, resetsUsed: 0, holdUsed, soft: false,
  }
}

export function poseCells(piece: Pose, rack: RunState['rack']): readonly BoardCell[] {
  const [left, bottom] = piece.anchor
  return offsets(piece).map(([x, y], i) => {
    const material = rack[piece.mold][i]
    if (!material) throw new RangeError('Paint missing from mold')
    return { col: left + x, row: bottom + y, material }
  })
}

export function fits(grid: Grid, piece: Pose, dx = 0, dy = 0): boolean {
  const [left, bottom] = piece.anchor
  for (const [x, y] of offsets(piece)) {
    if (grid[bottom + y + dy - 1]?.[left + x + dx - 1] !== null) return false
  }
  return true
}

const clockwise = [1, 2, 3, 0] as const
const counter = [3, 0, 1, 2] as const

function shifted(p: Piece, dx: number, dy: number, rotation: Rotation, reset: boolean): Piece {
  return {
    ...p, anchor: [p.anchor[0] + dx, p.anchor[1] + dy], rotation,
    resetsUsed: p.resetsUsed + Number(reset),
    groundedMs: reset ? 0 : p.groundedMs,
  }
}

function canReset(grid: Grid, p: Piece) {
  return p.resetsUsed < 12 && !fits(grid, p, 0, -1)
}

export function sidestep(grid: Grid, p: Piece, dx: Direction): Piece | null {
  if ((dx !== -1 && dx !== 1) || !fits(grid, p, dx)) return null
  return shifted(p, dx, 0, p.rotation, canReset(grid, p))
}

export function rotate(grid: Grid, p: Piece, turn: Direction): Piece | null {
  if (turn !== 1 && turn !== -1) return null
  const rotation = (turn === 1 ? clockwise : counter)[p.rotation]
  const rotated = { ...p, rotation }
  const reset = canReset(grid, p)
  const { kicks } = catalog
  const table = kicks.longBeamMoldIds.some(id => id === p.mold)
    ? kicks.longBeamOffsets : kicks.standardOffsets
  for (const [dx, dy] of table) {
    if (dy > 0 && !reset) continue
    if (fits(grid, rotated, dx, dy)) return shifted(p, dx, dy, rotation, reset)
  }
  return null
}

export function landing(grid: Grid, p: Piece): Piece {
  let dy = 0
  while (fits(grid, p, 0, dy - 1)) dy--
  return shifted(p, 0, dy, p.rotation, false)
}

export function elapse(grid: Grid, p: Piece, gravityMs: number): Piece {
  const fall = p.fallMs + 1 >= (p.soft ? 50 : gravityMs)
  const contact = !fits(grid, p, 0, -1)
  const down = fall && !contact
  const grounded = contact || (down && !fits(grid, p, 0, -2))
  return {
    ...p,
    anchor: down ? [p.anchor[0], p.anchor[1] - 1] : p.anchor,
    fallMs: fall ? 0 : p.fallMs + 1,
    groundedMs: p.groundedMs + Number(grounded),
  }
}

type Row = Grid[number]
type Cell = Row[number]

function asGrid(rows: readonly (readonly Cell[])[]): asserts rows is Grid {
  if (rows.length !== 14 || rows.some(row => row.length !== 9)) throw new RangeError('Board size')
}

export function emptyGrid(): Grid {
  const rows = Array.from({ length: 14 }, () => Array<Cell>(9).fill(null))
  asGrid(rows)
  return rows
}

export function place(grid: Grid, cells: readonly BoardCell[]): Grid {
  const rows = grid.map(row => [...row])
  for (const { col, row, material } of cells) {
    const target = rows[row - 1]
    if (!target || target[col - 1] !== null) throw new RangeError('Invalid placement')
    target[col - 1] = material
  }
  asGrid(rows)
  return rows
}

export function vent(grid: Grid): Grid | null {
  const rows: Row[] = [...grid]
  let remaining = 2
  for (let i = rows.length - 1; i >= 0 && remaining; --i) {
    if (!rows[i]?.some(cell => cell !== null)) continue
    rows[i] = [null, null, null, null, null, null, null, null, null]
    remaining--
  }
  if (remaining === 2) return null
  asGrid(rows)
  return rows
}
