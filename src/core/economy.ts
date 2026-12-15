import type { Purchasable, RunState } from '../../specs/core-types'
import { catalog } from './catalog'

export const finalRhythm = 1100

export function fittingStep(state: RunState): number {
  if (state.rulesVersion !== 'slice-2') return 0
  return state.depth === 1 ? 6 : 4
}

export function fittingCharge(state: RunState): number {
  const installed = Object.values(state.sockets).filter(id => id && id !== 'spark_plug').length
  return installed * fittingStep(state)
}

export function conduitPrice(state: RunState, item: Purchasable): number {
  return catalog.conduits[item].cost + fittingCharge(state)
}

export function rhythmFor(state: RunState): number {
  return state.rulesVersion === 'slice-2' && state.depth === 3 && state.depthHeat > 0 ? finalRhythm : 0
}
