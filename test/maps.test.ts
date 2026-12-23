import { expect, test } from 'vitest'
import { MAPS, SEA, ROCK, buildTerrain } from '../src/sim/maps'
import { DEF } from '../src/sim/defs'

function islands(t: Uint8Array, n: number) {
  const seen = new Uint8Array(n * n); let c = 0
  for (let i = 0; i < n * n; i++) {
    if (seen[i] || t[i] === SEA) continue
    const st = [i]; seen[i] = 1; let size = 0
    while (st.length) { const j = st.pop()!; size++; for (const k of [j - 1, j + 1, j - n, j + n]) if (t[k] !== undefined && t[k] !== SEA && !seen[k]) { seen[k] = 1; st.push(k) } }
    if (size > 12) c++
  }
  return c
}
test('Rüzgârlı Adalar üç ayrı adadır', () => { const m = MAPS.find(m => m.id === 'ada')!; expect(islands(buildTerrain(m), m.n)).toBe(3) })
test.each(MAPS)('$id: belediye ve hazır yapılar karaya oturur, hedefler geçerli', m => {
  const t = buildTerrain(m)
  for (const p of [{ id: 'belediye', x: m.hall[0], y: m.hall[1] }, ...(m.pre ?? [])]) {
    expect(DEF[p.id]).toBeTruthy()
    for (let a = 0; a < DEF[p.id].size; a++) for (let b = 0; b < DEF[p.id].size; b++) expect([SEA, ROCK]).not.toContain(t[(p.y + b) * m.n + p.x + a])
  }
  for (const g of m.goals) if (g.k === 'build') expect(DEF[g.id]).toBeTruthy()
})
