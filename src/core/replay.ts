import type { Play, Replay, RunState, Save, Shop, Timed } from '../../specs/core-types'
import { catalog, contentHash } from './catalog'
import { rules } from './rules'

export const limits = { bytes: 2 * 1024 * 1024, commands: 20_000, ticks: 3_600_000 } as const
type Digest = (utf8: string) => string
type RecordLike = Record<string, unknown>

function requireValid(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new Error('Invalid run: ' + reason)
}

function record(x: unknown): x is RecordLike {
  return x !== null && typeof x === 'object' && !Array.isArray(x)
}

function exact(x: RecordLike, ...keys: string[]): boolean {
  return Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x, k))
}

function unsigned(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max
}

function bounded(text: string): string {
  requireValid(text.length <= limits.bytes, 'payload length')
  let bytes = 0
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0
    bytes += cp < 128 ? 1 : cp < 2048 ? 2 : cp < 65536 ? 3 : 4
    requireValid(bytes <= limits.bytes, 'UTF-8 length')
  }
  return text
}

export function canonicalState(state: RunState): string {
  return JSON.stringify(state, (_key: string, value: unknown) =>
    record(value) ? Object.fromEntries(Object.keys(value).sort().map(k => [k, value[k]])) : value)
}

// Only descend along the bounded shape of the engine's own reconstruction.
function identical(expected: unknown, received: unknown): boolean {
  if (expected === received) return true
  if (Array.isArray(expected)) {
    return Array.isArray(received) && received.length === expected.length &&
      expected.every((v, i) => identical(v, received[i]))
  }
  if (!record(expected) || !record(received)) return false
  const keys = Object.keys(expected)
  return exact(received, ...keys) && keys.every(k => identical(expected[k], received[k]))
}

function command(x: unknown): x is Play | Shop {
  if (!record(x)) return false
  switch (x.type) {
    case 'move': return exact(x, 'type', 'dx') && (x.dx === -1 || x.dx === 1)
    case 'rotate': return exact(x, 'type', 'turn') && (x.turn === -1 || x.turn === 1)
    case 'soft': return exact(x, 'type', 'on') && typeof x.on === 'boolean'
    case 'hold': case 'hard': case 'vent': return exact(x, 'type')
  }
  if (x.visit !== 1 && x.visit !== 2) return false
  switch (x.type) {
    case 'next_depth': return exact(x, 'visit', 'type')
    case 'buy':
      return exact(x, 'visit', 'type', 'item', 'to') &&
        catalog.economy.conduitOrder.some(id => id === x.item) && catalog.socketIds.some(id => id === x.to)
    case 'move_socket':
      return exact(x, 'visit', 'type', 'from', 'to') &&
        catalog.socketIds.some(id => id === x.from) && catalog.socketIds.some(id => id === x.to)
    case 'paint':
      return exact(x, 'visit', 'type', 'item', 'mold', 'cells') &&
        typeof x.item === 'string' && Object.hasOwn(catalog.vials, x.item) &&
        catalog.moldIds.some(id => id === x.mold) && Array.isArray(x.cells) &&
        (x.cells.length === 1 || x.cells.length === 2) && x.cells.every(i => unsigned(i, Number.MAX_SAFE_INTEGER))
    default: return false
  }
}

function checkLog(entries: readonly unknown[], endTick: number): asserts entries is readonly Timed[] {
  let lastTick = 0
  let lastSeq = 0
  for (const entry of entries) {
    requireValid(record(entry) && exact(entry, 'action', 'seq', 'tick') && command(entry.action), 'command')
    requireValid(unsigned(entry.tick, endTick) && entry.tick >= lastTick && entry.tick > 0, 'command tick')
    requireValid(unsigned(entry.seq, Number.MAX_SAFE_INTEGER) && entry.seq > lastSeq &&
      (lastSeq > 0 || entry.seq === 1), 'sequence')
    lastTick = entry.tick
    lastSeq = entry.seq
  }
}

function reconstruct(seed: number, endTick: number, actions: readonly Timed[], version: Replay['rulesVersion']): RunState {
  let state = rules.start(seed, version)
  let cursor = 0
  while (cursor < actions.length || state.tick < endTick) {
    const next = actions[cursor]
    if (next?.tick === state.tick) {
      requireValid(state.phase.kind === 'foundry' && 'visit' in next.action, 'shop phase')
      const tx = rules.transact(state, next.action)
      requireValid(identical([next.action], tx.accepted), 'rejected transaction')
      state = tx.state
      cursor++
      continue
    }
    requireValid(state.tick < endTick && state.phase.kind === 'crucible', 'unreachable tick')
    const inputs: Play[] = []
    let entry = actions[cursor]
    while (entry?.tick === state.tick + 1 && !('visit' in entry.action)) {
      inputs.push(entry.action)
      entry = actions[++cursor]
    }
    const tx = rules.tick(state, inputs)
    requireValid(identical(inputs, tx.accepted), 'rejected input')
    state = tx.state
  }
  return state
}

function checkBounds(seed: unknown, endTick: unknown, actions: unknown): void {
  requireValid(unsigned(seed, 0xffffffff), 'Free seed')
  requireValid(unsigned(endTick, limits.ticks), 'end tick')
  requireValid(Array.isArray(actions) && actions.length <= limits.commands, 'command budget')
}

export function encodeRun(seed: number, state: RunState, actions: readonly Timed[], hash: Digest, snapshot: boolean): string {
  checkBounds(seed, state.tick, actions)
  checkLog(actions, state.tick)
  const replay: Replay = {
    schemaVersion: 2, rulesVersion: state.rulesVersion ?? 'slice-1', contentHash, seed, endTick: state.tick,
    actions, stateHash: hash(canonicalState(state)),
  }
  return bounded(JSON.stringify(snapshot ? { ...replay, state } : replay))
}

export function decodeRun(text: string, hash: Digest, snapshot: boolean): Save {
  const raw: unknown = JSON.parse(bounded(text))
  const fields = ['schemaVersion', 'rulesVersion', 'contentHash', 'seed', 'endTick', 'actions', 'stateHash']
  if (snapshot) fields.push('state')
  requireValid(record(raw) && exact(raw, ...fields), 'envelope')
  requireValid(raw.schemaVersion === 2 && (raw.rulesVersion === 'slice-1' || raw.rulesVersion === 'slice-2') && raw.contentHash === contentHash,
    'incompatible version or content')
  const { seed, endTick, actions, stateHash } = raw
  requireValid(typeof seed === 'number' && typeof endTick === 'number' && Array.isArray(actions), 'header')
  checkBounds(seed, endTick, actions)
  requireValid(typeof stateHash === 'string' && /^[0-9a-f]{64}$/.test(stateHash), 'state digest')
  checkLog(actions, endTick)
  const state = reconstruct(seed, endTick, actions, raw.rulesVersion)
  requireValid(hash(canonicalState(state)) === stateHash, 'replay divergence')
  if (snapshot) requireValid(identical(state, raw.state), 'snapshot divergence')
  return { schemaVersion: 2, rulesVersion: raw.rulesVersion, contentHash, seed, endTick, stateHash, actions, state }
}
