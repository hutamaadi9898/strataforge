# Resolver · P1.1 · slice-1

**Baseline and claim.** At a1292b8 the repository has the [B fixtures](../../specs/verification-fixtures.md) but no resolver or resolver tests. For canonical post-placement grids, the proposed pure kernel must produce exactly the specified step sequences and payouts. In particular, B2 with Slag must yield 780 with one dissolution, while substituting Iron must yield 705 with one shatter. A deliberate one-point scoring mutation must fail a hand-computed worked fixture.

## Scope

Inputs: dense 14×9 bottom-first grids of catalog material IDs or null, six physical sockets with unique ownership, and the frozen slice-1 catalogs. Settlement is called only on a D1/D2 win with the post-Gold wallet and 1–18 locks taken. Press is called only with the scheduled pair of gaps. The caller owns placement, phase and priority checks, report assembly, payout attribution and spawning. This argument does not establish their correctness, seed reachability, or game balance.

## Invariants

1. **Snapshot and isolation.** Full-row membership is fixed before any effects. With no full rows the function returns the read-only input with zero reward and no compaction. Otherwise, all writes target fresh counters, lists, maps and arrays. Frozen catalogs and caller inputs are only read. The first settled grid is an input to the second step, never its destination. A Press shares unchanged rows under the same read-only contract.
2. **Partition.** Let F be the full rows. Each occupied cell in F contributes base exactly once and is not considered for collateral. A non-F occupied cell has at most one Acid source directly above and one Glass source directly below. Both must belong to F to act; the Acid branch also requires susceptibility. Testing Acid first and Glass second in a mutually exclusive branch assigns each eligible target to exactly one list. Otherwise the cell is appended to its own column. Iteration order is bottom up then left to right, so both reports are already ordered. No removed collateral is ever a source. The partition implies the checked count: occupied − 9|F| − dissolved − shattered.
3. **Packing and termination.** The j-th survivor of a column is emitted at height j, in original order. If the minimum survivor height is m, exactly rows 1 through m are full. When m is positive the second step removes all of these rows, emptying at least one column. Collateral can only reduce occupancy, so a third clear is impossible. The kernel rejects a third full set if this invariant breaks.
4. **Effective effects.** A Coal source tests each horizontal neighbor in its own row independently, so two directed edges can share a target. The row summary already includes base ignition. Bellows adds only the extra ignition from its own row. Crusher reads its own Slag count, Spark requires its own row, and Glassblower tests its own Glass threshold. Gravity Well requires a follow-up, not its own clear. Iterating distinct physical IDs by ascending row, with one successful branch per ID, produces the ordered effective list. The multipliers are booleans, not a per-row product.
5. **Integer arithmetic.** For these catalogs, any cell contributes at most 200 raw Heat including its own reaction or local adjustment (even Bellows Coal is at most 35 + 160). One Spark adds at most 150. Therefore the largest numerator is bounded by (126×200 + 150)×15×7×8×2 = 42,588,000. Products are exact integers in JavaScript. The final quotient has denominator 40 and is below 1,065,000, so a non-integral value is at least 1/40 from the nearest integer, far above binary64 rounding error. Integral quotients are exactly representable. Flooring once per step is safe. Assigning each step the lesser of its Gold and remaining capacity yields the lesser of six and total full-row Gold by induction.
6. **Press and wallet.** Occupied row 14 returns null without a shift. Otherwise dropping that empty row loses nothing, prepending the new row maps every previous survivor to the same column one row higher, and exactly seven positions are filled because the catalog pair contains two distinct in-range columns. Settlement accepts a winning Depth only. For T = 1,200 or 2,800, T×0.25 is exactly 300 or 700, so counting full units of this amount in the excess gives the E4 overburn steps. Interest uses the unchanged pre-payout wallet, including earned Gold. Applying the cap before addition prevents further increases after five interest units. The caller takes the final wallet, not an amount to add a second time.

## Reproduction and observed result

Node 24.24.0, Vitest 5.1.2. Run `npm test -- tests/resolve.property.test.ts`. **15/15 passed** using the repository catalogs. Strict project and non-DOM core type checks passed. The [tests](../../tests/resolve.property.test.ts) retain the injected grids, mounts, explicit expected score events and output grids. B2 returned 780 and 705 as specified. B1 returned 768 without Well; one shatter instead produced 390. The worked single clear yielded 570; the worked Well follow-up totaled 1,162. E4's 4,025-Heat example returned 38 Scrap.

The generated test runs independent seeds 0 through 255, each initialized as a 32-bit LCG word. It samples frozen grids and unique socket placements, sees all three step counts and checks reflected outcomes, exact survivor ordering and idempotence. Its independent oracle collects collateral from sources rather than visiting potential targets. This is finite counterexample search, not a proof of all scores.

The following process-local mutation changed only the step Heat after flooring. It failed the hand-calculated E2 example with **571 received vs 570 expected** in both step 0 and total. The unmodified run immediately afterwards passed. No mutation is written to source.

```sh
node --input-type=module <<'JS'
import { startVitest } from 'vitest/node'
const perturb = {
  name:'p11-one-point', enforce:'pre',
  transform(code,id) {
    if (!id.endsWith('/src/core/resolve.ts')) return
    const field='heat: Math.floor(numerator / denominator)'
    if (!code.includes(field)) throw new Error('Resolver heat expression changed')
    return code.replace(field, field + ' + 1')
  }
}
const ctx = await startVitest(['tests/resolve.property.test.ts'], {run:true, watch:false, cache:false, testNamePattern:'E2 First spark'}, {plugins:[perturb]})
await ctx.close()
JS
```
