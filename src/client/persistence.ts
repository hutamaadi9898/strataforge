import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import type { RunState, Save, Timed } from '../../specs/core-types'
import { decodeRun, encodeRun } from '../core/replay'

export const saveKey = 'strataforge_save_v2'
export type LoadResult = { kind: 'empty' } | { kind: 'invalid' } | { kind: 'unavailable' } |
  { kind: 'ready'; save: Save }

const hash = (text: string) => bytesToHex(sha256(new TextEncoder().encode(text)))

export function exportRun(seed: number, state: RunState, actions: readonly Timed[]): string {
  return encodeRun(seed, state, actions, hash, false)
}

export function verifyReplay(text: string): Save {
  return decodeRun(text, hash, false)
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function checkpoints(getStore: () => Store) {
  let mode: 'unread' | 'safe' | 'blocked' = 'unread'

  let observed: string | null | undefined

  function loadRun(): LoadResult {
    mode = 'blocked'
    let text: string | null
    try {
      text = getStore().getItem(saveKey)
    } catch {
      return { kind: 'unavailable' }
    }
    observed = text
    if (text === null) {
      mode = 'safe'
      return { kind: 'empty' }
    }
    try {
      const save = decodeRun(text, hash, true)
      mode = 'safe'
      return { kind: 'ready', save }
    } catch {
      return { kind: 'invalid' }
    }
  }

  function saveRun(seed: number, state: RunState, actions: readonly Timed[]): boolean {
    if (mode === 'unread') loadRun()
    if (mode !== 'safe') return false
    try {
      const text = encodeRun(seed, state, actions, hash, true)
      const store = getStore()
      if (store.getItem(saveKey) !== observed) {
        mode = 'blocked'
        return false
      }
      if (text === observed) return true
      store.setItem(saveKey, text)
      if (store.getItem(saveKey) !== text) {
        mode = 'blocked'
        return false
      }
      observed = text
      return true
    } catch {
      mode = 'blocked'
      return false
    }
  }

  function clearRun(): boolean {
    try {
      const store = getStore()
      if (observed === undefined || store.getItem(saveKey) !== observed) {
        mode = 'blocked'
        return false
      }
      store.removeItem(saveKey)
      if (store.getItem(saveKey) !== null) {
        mode = 'blocked'
        return false
      }
      observed = null
      mode = 'safe'
      return true
    } catch {
      mode = 'blocked'
      return false
    }
  }

  return { loadRun, saveRun, clearRun }
}

export const { loadRun, saveRun, clearRun } = checkpoints(() => localStorage)
