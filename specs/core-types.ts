export type MaterialId = 'iron' | 'coal' | 'glass' | 'gold' | 'acid' | 'slag'
export type MoldId = 'wedge_3' | 'bar_3' | 'beam_4' | 'ingot_4' | 'anvil_4' | 'bracket_4' | 'step_4' | 'crucible_u5'
export type SocketId = 'L2' | 'R4' | 'L6' | 'R8' | 'L10' | 'R12'
export type Purchasable = 'bellows_vent' | 'slag_crusher' | 'glassblower' | 'gravity_well'
export type ConduitId = 'spark_plug' | Purchasable
export type VialId = 'coal_vial' | 'glass_vial'
export type Depth = 1 | 2 | 3
export type Direction = -1 | 1
export type Pos = readonly [col: number, row: number]
type Row = readonly [Cell, Cell, Cell, Cell, Cell, Cell, Cell, Cell, Cell]
type Cell = MaterialId | null
export type Grid = readonly [Row, Row, Row, Row, Row, Row, Row, Row, Row, Row, Row, Row, Row, Row]
export type ById<K extends string, V> = Readonly<Record<K, V>>

export interface Piece {
  readonly mold: MoldId
  readonly anchor: Pos
  readonly rotation: 0 | 1 | 2 | 3
  readonly fallMs: number
  readonly groundedMs: number
  readonly resetsUsed: number
  readonly holdUsed: boolean
  readonly soft: boolean
}

export type Play =
  | { type: 'move'; dx: Direction }
  | { type: 'rotate'; turn: Direction }
  | { type: 'soft'; on: boolean }
  | { type: 'hard' }
  | { type: 'hold' }
  | { type: 'vent' }

export type Shop = { readonly visit: 1 | 2 } & ShopCommand

type ShopCommand =
  | { type: 'buy'; item: Purchasable; to: SocketId }
  | { type: 'move_socket'; from: SocketId; to: SocketId }
  | { type: 'paint'; item: VialId; mold: MoldId; cells: readonly [number] | readonly [number, number] }
  | { type: 'next_depth' }

export type Phase =
  | { kind: 'crucible'; active: Piece }
  | { kind: 'foundry'; spentVials: readonly VialId[] }
  | { kind: 'victory' }
  | { kind: 'defeat'; reason: 'budget' | 'overflow' | 'spawn' }

export interface RunState {
  readonly rulesVersion?: 'slice-2'
  readonly tick: number
  readonly depth: Depth
  readonly phase: Phase
  readonly bagState: number
  readonly queue: readonly MoldId[]
  readonly rack: ById<MoldId, readonly MaterialId[]>
  readonly held: MoldId | null
  readonly grid: Grid
  readonly sockets: ById<SocketId, ConduitId | null>
  readonly dropsUsed: number
  readonly depthHeat: number
  readonly runHeat: number
  readonly scrap: number
  readonly ventAvailable: boolean
  readonly peakDropHeat: number
  readonly maxFollowUps: 0 | 1
}

export interface ClearStep {
  readonly index: 0 | 1
  readonly rows: readonly number[]
  readonly shattered: readonly Pos[]
  readonly dissolved: readonly Pos[]
  readonly sockets: readonly SocketId[]
  readonly base: number
  readonly reactions: number
  readonly flat: number
  readonly numerator: number
  readonly denominator: number
  readonly heat: number
  readonly goldScrap: number
  readonly settled: Grid
}

export interface DropReport {
  readonly rhythm?: number
  readonly landing: Pos
  readonly steps: readonly [] | readonly [ClearStep] | readonly [ClearStep, ClearStep]
  readonly heat: number
  readonly goldScrap: number
  readonly payout: number
  readonly pressGaps: readonly [number, number] | null
  readonly outcome: { readonly after: 'victory' | 'foundry' | 'crucible'; readonly loss: null }
    | { readonly after: 'defeat'; readonly loss: 'budget' | 'overflow' | 'spawn' }
}

export interface Identity {
  readonly schemaVersion: 2
  readonly rulesVersion: 'slice-1' | 'slice-2'
  readonly contentHash: string
  readonly seed: number
}

export type Timed = Readonly<{ tick: number; seq: number; action: Play | Shop }>

export interface Replay extends Identity {
  readonly actions: readonly Timed[]
  readonly endTick: number
  readonly stateHash: string
}

export interface Save extends Replay {
  readonly state: RunState
}

export type Transition = Readonly<{ state: RunState; report: DropReport | null; accepted: readonly (Play | Shop)[] }>
export interface Rules {
  start(seed: number, version?: Identity['rulesVersion']): RunState
  tick(state: RunState, inputs: readonly Play[]): Transition
  transact(state: RunState, input: Shop): Transition
  forecast(state: RunState): DropReport | null
}
