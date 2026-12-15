import type { RunState, Shop } from '../../specs/core-types'
import { conduitPrice } from './economy'
import { catalog } from './catalog'

export function purchase(state: RunState, cmd: Shop): RunState | null {
  const { phase, sockets, scrap, rack } = state
  if (phase.kind !== 'foundry' || cmd.visit !== state.depth) return null
  switch (cmd.type) {
    case 'buy': {
      if (sockets[cmd.to] !== null || !catalog.economy.conduitOrder.some(id => id === cmd.item)
        || Object.values(sockets).includes(cmd.item)) return null
      const cost = conduitPrice(state, cmd.item)
      if (cost > scrap) return null
      return { ...state, scrap: scrap - cost, sockets: { ...sockets, [cmd.to]: cmd.item } }
    }
    case 'move_socket': {
      const { from, to } = cmd
      if (from === to || !Object.hasOwn(sockets, from) || !Object.hasOwn(sockets, to)
        || !sockets[from]) return null
      return { ...state, sockets: { ...sockets, [from]: sockets[to], [to]: sockets[from] } }
    }
    case 'paint': {
      const { item, cells, mold } = cmd
      if (!Object.hasOwn(rack, mold) || !Object.hasOwn(catalog.vials, item)
        || phase.spentVials.includes(item) || !Array.isArray(cells)) return null
      const vial = catalog.vials[item]
      if (vial.cost > scrap || cells.length < vial.minChangedCells
        || cells.length > vial.maxChangedCells || new Set(cells).size !== cells.length) return null
      const painted = [...rack[mold]]
      for (const index of cells) {
        if (!Number.isInteger(index) || index < 0 || index >= painted.length
          || painted[index] === vial.material) return null
        painted[index] = vial.material
      }
      return {
        ...state, phase: { kind: 'foundry', spentVials: [...phase.spentVials, item] },
        scrap: scrap - vial.cost, rack: { ...rack, [mold]: painted },
      }
    }
    default:
      return null
  }
}
