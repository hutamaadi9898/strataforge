import type { MoldId, RunState } from '../../specs/core-types'
import { catalog } from './catalog'

type Bag = Pick<RunState, 'bagState' | 'queue'>

export function initialWord(seed: number): number {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('Invalid Free seed')
  // These labels contain only single-byte UTF-8 characters.
  let h = 2166136261
  for (const ch of 'STRATAFORGE-FREE-' + seed + '|bag') {
    h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0
  }
  return h
}

export function mulberry32(word: number): readonly [number, number] {
  const next = (word + 0x6d2b79f5) >>> 0
  let t = Math.imul(next ^ (next >>> 15), next | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return [next, (t ^ (t >>> 14)) >>> 0]
}

function refill(word: number): Bag {
  const queue = [...catalog.moldIds]
  for (let i = queue.length - 1; i > 0; --i) {
    const [next, output] = mulberry32(word)
    word = next
    const j = Math.floor(output * (i + 1) / 4294967296)
    const a = queue[i]
    const b = queue[j]
    if (!a || !b) throw new RangeError('Mold index outside bag')
    queue[i] = b
    queue[j] = a
  }
  return { bagState: word, queue }
}

export function draw(bag: Bag): Bag & { mold: MoldId } {
  const ready = bag.queue.length ? bag : refill(bag.bagState)
  const [mold, ...queue] = ready.queue
  if (!mold) throw new RangeError('No starter molds')
  return { mold, queue, bagState: ready.bagState }
}

export function peekNext(state: Bag): MoldId {
  return state.queue[0] ?? draw(state).mold
}
