import type { ConduitId, Depth, MaterialId, MoldId, Pos, Purchasable, SocketId, VialId } from '../../specs/core-types'
import conduitData from '../../data/conduits.json' with { type: 'json' }
import kickData from '../../data/crk-kick-table.json' with { type: 'json' }
import depthData from '../../data/depths.json' with { type: 'json' }
import materialData from '../../data/materials.json' with { type: 'json' }
import moldData from '../../data/molds.json' with { type: 'json' }

// Rules slice-1 accepts exactly this reviewed content. Vite recomputes it from the source bytes.
export const contentHash = 'd25f1ac59c14679c3a2dfa80fb45fa7dc308dde008cd834874cb776a56f9b912'

type Frozen<T> = { readonly [K in keyof T]: Frozen<T[K]> }
type Material = typeof materialData.materials[number]
type Conduit = typeof conduitData.conduits[number]
type Mold = Omit<typeof moldData.molds[number], 'id'|'cells'|'defaultMaterials'> &
  { id: MoldId; cells: Pos[]; defaultMaterials: MaterialId[] }
type Vial = Omit<typeof depthData.economy.vials[number], 'id'|'material'> & { id: VialId; material: MaterialId }
type Reaction = {
  iron: { type: 'none' }
  coal: { type: 'ignite_row_neighbors'; flatHeatPerNeighbor: number; blockedBy: MaterialId[] }
  glass: { type: 'shatter_offset'; dCol: number; dRow: number; bonusHeat: number }
  gold: { type: 'grant_scrap'; scrapAmount: number; maxScrapPerDrop: number }
  acid: { type: 'dissolve_offset'; dCol: number; dRow: number; bonusHeat: number; piercesSlag: boolean }
  slag: { type: 'block_ignition' }
}
type Effect = {
  spark_plug: { kind: 'flat_heat'; value: number }
  bellows_vent: { kind: 'multiply_ignition'; scope: 'socket_row'; factor: number }
  slag_crusher: { kind: 'flat_heat_per_cleared_material'; scope: 'socket_row'; material: MaterialId; value: number }
  glassblower: { kind: 'conditional_mult'; scope: 'step'; material: MaterialId; minCountInRow: number; ratio: [number, number] }
  gravity_well: { kind: 'mult_heat'; scope: 'step'; ratio: [number, number] }
}
export type Catalog = Frozen<{
  materialIds: MaterialId[]; moldIds: MoldId[]; socketIds: SocketId[]; conduitIds: ConduitId[]
  materials: { [I in MaterialId]: Omit<Material, 'id'|'reaction'> & { id: I; reaction: Reaction[I] } }
  conduits: { [I in ConduitId]: Omit<Conduit, 'id'|'effect'|'initialSocket'> & { id: I; effect: Effect[I] }
    & (I extends 'spark_plug' ? { initialSocket: SocketId } : I extends 'gravity_well' ? { cascadeStep: 1 } : {}) }
  sockets: Record<SocketId, { id: SocketId; row: number; wall: 'left'|'right'; tier: string }>
  molds: Record<MoldId, Mold>; rack: Record<MoldId, MaterialId[]>
  kicks: Omit<typeof kickData, 'standardOffsets'|'longBeamOffsets'|'longBeamMoldIds'> &
    { standardOffsets: Pos[]; longBeamOffsets: Pos[]; longBeamMoldIds: MoldId[] }
  depths: Record<Depth, typeof depthData.depths[number]>
  press: { id: string; name: string; hook: string; fillMaterial: MaterialId; inserts: { afterDrop: number; gapColumns: Pos }[] }
  vials: Record<VialId, Vial>
  economy: Omit<typeof depthData.economy, 'conduitOrder'|'vials'> & { conduitOrder: Purchasable[]; vials: Vial[] }
}>

function freeze<T>(value: T): Frozen<T> {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}

const files = freeze({
  'conduits.json': conduitData, 'crk-kick-table.json': kickData, 'depths.json': depthData,
  'materials.json': materialData, 'molds.json': moldData,
})

function ensure(condition: unknown, path: string, reason: string): asserts condition {
  if (!condition) throw new Error(path + ': ' + reason)
}

function index<T extends { id: string }>(rows: readonly T[], path: string) {
  const seen = new Set<string>()
  for (const [i, item] of rows.entries()) {
    ensure(item && typeof item.id === 'string' && !seen.has(item.id), path + '[' + i + '].id', 'invalid or duplicate ID')
    seen.add(item.id)
  }
  return Object.fromEntries(rows.map(item => [item.id, item]))
}

function checkMold(m: typeof moldData.molds[number], i: number, materialIds: Set<string>) {
  const path = 'molds.json.molds[' + i + ']'
  const points = new Set<string>()
  ensure(m.cells.length >= 3 && m.cells.length <= 5 && m.cells.length === m.defaultMaterials.length, path, 'cell count')
  for (const [j, cell] of m.cells.entries()) {
    ensure(cell.length === 2 && cell.every(n => Number.isInteger(n) && n >= 0 && n < 5)
      && !points.has(cell.join()), path + '.cells[' + j + ']', 'invalid or duplicate offset')
    points.add(cell.join())
    const id = m.defaultMaterials[j]
    ensure(id && id !== 'slag' && materialIds.has(id), path + '.defaultMaterials[' + j + ']', 'unknown starter material')
  }
  ensure(m.cells.some(p => p[0] === 0) && m.cells.some(p => p[1] === 0) &&
    Math.max(...m.cells.map(p => Number(p[0]))) + 1 === m.boundingWidth, path, 'bounds')
  const pending = m.cells.slice(0, 1)
  while (pending.length) {
    const [x, y] = pending.pop() ?? []
    if (x === undefined || y === undefined || !points.delete([x, y].join())) continue
    pending.push([x+1,y], [x-1,y], [x,y+1], [x,y-1])
  }
  ensure(!points.size, path + '.cells', 'disconnected mold')
}

function assemble() {
  for (const [name, doc] of Object.entries(files)) ensure(doc.schemaVersion === 2, name, 'schemaVersion')
  const materials = index(materialData.materials, 'materials.json.materials')
  const molds = index(moldData.molds, 'molds.json.molds')
  const conduits = index(conduitData.conduits, 'conduits.json.conduits')
  const sockets = index(conduitData.wallSockets, 'conduits.json.wallSockets')
  const vials = index(depthData.economy.vials, 'depths.json.economy.vials')
  const materialIds = new Set(Object.keys(materials))
  moldData.molds.forEach((m, i) => checkMold(m, i, materialIds))
  for (const [i, id] of depthData.economy.conduitOrder.entries()) {
    ensure(Object.hasOwn(conduits, id) && !conduits[id]?.starter, 'depths.json.economy.conduitOrder[' + i + ']', 'unknown offer')
  }
  for (const [i, s] of conduitData.wallSockets.entries()) {
    const row = 2 * (i + 1)
    ensure(s.row === row && s.id === (i % 2 ? 'R' : 'L') + row && s.wall === (i % 2 ? 'right' : 'left'),
      'conduits.json.wallSockets[' + i + ']', 'invalid socket location')
  }
  const depths = Object.fromEntries(depthData.depths.map(d => [d.depth, d]))
  const rack = Object.fromEntries(moldData.molds.map(m => [m.id, m.defaultMaterials]))
  return freeze({
    materials, molds, sockets, conduits, vials, rack, depths,
    economy: depthData.economy, press: depthData.bosses[0], kicks: kickData,
    materialIds: [...materialIds], moldIds: moldData.molds.map(m => m.id),
    socketIds: conduitData.wallSockets.map(s => s.id), conduitIds: conduitData.conduits.map(c => c.id),
  }) as Catalog
}

export const catalog = assemble()

// Only the approved JSON value tree is legal, including ordering of all arrays.
// Descend to the first offending path rather than returning a generic digest mismatch.
export function validateCatalog(candidate: unknown): Catalog {
  function compare(input: unknown, approved: unknown, path: string) {
    if (input === approved) return
    ensure(approved && input && typeof approved === 'object' && typeof input === 'object'
      && Array.isArray(approved) === Array.isArray(input), path, 'not in slice-1')
    for (const [key, value] of Object.entries(approved)) {
      const field = path ? (Array.isArray(approved) ? path + '[' + key + ']' : path + '.' + key) : key
      ensure(Object.hasOwn(input, key), field, 'missing')
      compare(Reflect.get(input, key), value, field)
    }
    for (const key of Object.keys(input)) ensure(Object.hasOwn(approved, key), path + '.' + key, 'not in slice-1')
  }
  compare(candidate, files, '')
  return catalog
}
