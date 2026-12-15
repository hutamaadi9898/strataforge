import type { ClearStep, DropReport, Grid, MaterialId, Pos, RunState, SocketId } from '../../specs/core-types'
import { catalog } from './catalog'

type Mounts = RunState['sockets']
type Resolution = Pick<DropReport, 'steps' | 'heat' | 'goldScrap'> & { readonly grid: Grid }
type Cell = MaterialId | null

const { materials, conduits, economy } = catalog
const gold = materials.gold.reaction
const socketsLowFirst = [...catalog.socketIds].sort((a, b) => catalog.sockets[a].row - catalog.sockets[b].row)

function board(rows: readonly (readonly Cell[])[]): Grid {
  function valid(shape: readonly (readonly Cell[])[]): shape is Grid {
    return shape.length === 14 && shape.every(row => row.length === 9)
  }
  if (!valid(rows)) throw new RangeError('Expected 14 rows of 9 columns')
  return rows
}

function scoreStep(grid: Grid, mounts: Mounts, index: 0 | 1, earned: number): ClearStep | null {
  const rows: number[] = []
  for (const [r, row] of grid.entries()) if (!row.includes(null)) rows.push(r + 1)
  if (!rows.length) return null

  let base = 0, reactions = 0, flat = 0, goldScrap = 0, occupied = 0
  const full = new Set(rows)
  const shattered: Pos[] = [], dissolved: Pos[] = []
  const columns = grid[0].map<MaterialId[]>(() => [])
  const byRow = new Map<number, { ignition: number; glass: number; slag: number }>()
  for (const [r, row] of grid.entries()) {
    if (full.has(r + 1)) {
      occupied += row.length
      let ignition = 0, glass = 0, slag = 0
      for (const [c, cell] of row.entries()) {
        if (!cell) throw new Error('A clearing row contains a gap')
        base += materials[cell].baseHeat
        if (cell === 'glass') glass++
        if (cell === 'slag') slag++
        if (cell === 'gold') goldScrap += gold.scrapAmount
        if (cell === 'coal') {
          for (const neighbor of [row[c - 1], row[c + 1]]) {
            if (neighbor && !materials.coal.reaction.blockedBy.includes(neighbor)) {
              ignition += materials.coal.reaction.flatHeatPerNeighbor
            }
          }
        }
      }
      reactions += ignition
      byRow.set(r + 1, { ignition, glass, slag })
      continue
    }
    // Visit each possible target once in report order. Both sources are
    // tested against the unmodified snapshot, Acid before Glass.
    for (const [c, column] of columns.entries()) {
      const cell = row[c]
      if (!cell) continue
      occupied++
      if (full.has(r + 2) && grid[r + 1]?.[c] === 'acid' && !materials[cell].immuneToAcid) {
        dissolved.push([c + 1, r + 1])
      } else if (full.has(r) && grid[r - 1]?.[c] === 'glass') {
        shattered.push([c + 1, r + 1])
      } else {
        column.push(cell)
      }
    }
  }

  reactions += dissolved.length * materials.acid.reaction.bonusHeat
  const sockets: SocketId[] = []
  let blower = false, well = false
  for (const id of socketsLowFirst) {
    const own = byRow.get(catalog.sockets[id].row)
    const conduit = mounts[id]
    if (conduit === 'gravity_well' && index === conduits.gravity_well.cascadeStep) {
      well = true
    } else if (own && conduit === 'spark_plug') {
      flat += conduits.spark_plug.effect.value
    } else if (own && conduit === 'bellows_vent' && own.ignition > 0) {
      reactions += own.ignition * (conduits.bellows_vent.effect.factor - 1)
    } else if (own && conduit === 'slag_crusher' && own.slag > 0) {
      flat += own.slag * conduits.slag_crusher.effect.value
    } else if (own && conduit === 'glassblower' && own.glass >= conduits.glassblower.effect.minCountInRow) {
      blower = true
    } else continue
    sockets.push(id)
  }

  const [blowerNum, blowerDen] = conduits.glassblower.effect.ratio
  const [wellNum, wellDen] = conduits.gravity_well.effect.ratio
  const numerator = (base + reactions + flat) * (rows.length + 1) * (4 + 3 * index)
    * (blower ? blowerNum : blowerDen) * (well ? wellNum : wellDen)
  const denominator = 8 * blowerDen * wellDen
  const settled = board(grid.map((_, r) => columns.map(column => column[r] ?? null)))
  const expected = occupied - 9 * rows.length - dissolved.length - shattered.length
  const count = settled.reduce((n, row) => n + row.filter(cell => cell !== null).length, 0)
  if (count !== expected) throw new Error('Clear did not conserve survivor count')
  return {
    index, rows, shattered, dissolved, sockets, base, reactions, flat, numerator, denominator,
    heat: Math.floor(numerator / denominator),
    goldScrap: Math.min(goldScrap, gold.maxScrapPerDrop - earned), settled,
  }
}

export function resolveGrid(grid: Grid, sockets: Mounts): Resolution {
  const first = scoreStep(grid, sockets, 0, 0)
  if (!first) return { grid, steps: [], heat: 0, goldScrap: 0 }
  const next = scoreStep(first.settled, sockets, 1, first.goldScrap)
  if (!next) return { grid: first.settled, steps: [first], heat: first.heat, goldScrap: first.goldScrap }
  if (next.settled.some(row => !row.includes(null))) throw new Error('Unexpected third scoring step')
  return {
    grid: next.settled, steps: [first, next],
    heat: first.heat + next.heat, goldScrap: first.goldScrap + next.goldScrap,
  }
}

export function slagPress(grid: Grid, gaps: readonly number[]): Grid | null {
  const knownPair = catalog.press.inserts.some(({ gapColumns }) =>
    gapColumns.length === gaps.length && gapColumns.every((gap, i) => gap === gaps[i]))
  if (!knownPair) throw new RangeError('Unknown Press gap pair')
  if (grid[13].some(cell => cell !== null)) return null
  const floor = grid[0].map((_, i) => gaps.includes(i + 1) ? null : catalog.press.fillMaterial)
  return board([floor, ...grid.slice(0, -1)])
}

// The caller supplies the post-Gold, pre-payout wallet and receives the final wallet.
export function settlement(
  depth: 1 | 2, heat: number, locks: number, scrap: number, ventAvailable: boolean,
): number {
  const { baseReward, heatTarget } = catalog.depths[depth]
  if (!Number.isSafeInteger(heat) || heat < heatTarget ||
      !Number.isSafeInteger(locks) || locks < 1 || locks > economy.dropsPerCrucible ||
      !Number.isSafeInteger(scrap) || scrap < 0) throw new RangeError('Invalid winning settlement')
  const efficiency = (economy.dropsPerCrucible - locks) * economy.scrapPerUnusedDrop
  const overburn = Math.min(economy.overburnScrapCap,
    Math.floor((heat - heatTarget) / (heatTarget * economy.overburnStepRatio)))
  const reserve = ventAvailable ? economy.unusedVentBonusScrap : 0
  const interest = Math.min(economy.interestCapScrap, Math.floor(scrap / economy.interestThresholdScrap))
  const wallet = scrap + baseReward + efficiency + overburn + reserve + interest
  if (!Number.isSafeInteger(wallet)) throw new RangeError('Wallet exceeds integer precision')
  return wallet
}
