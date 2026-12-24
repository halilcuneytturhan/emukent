import { expect, it } from 'vitest'
import { judge } from '../src/sim/jury'
import { MAPS, rng } from '../src/sim/maps'
import { advise, cost, upgradePick } from '../src/sim/advice'
import { City } from '../src/sim/city'
import { lay, place, roadPlan, swap, widenPlan } from '../src/sim/plan'
/** Yalnız ilk öneriye ve yeşil düğmeye basan oyuncu: üç saniyede bir hamle, kendi aklını hiç kullanmaz. */
export function lazy(c: City, max: number, at: number[] = [], log: Record<string, number> = {}) {
  let t = 0; const skip = new Set<string>(), [hx, hy] = c.map.hall
  for (; t < max && !c.finished; t++) {
    if (t % 120 === 0) skip.clear()
    const tip = t % 3 ? undefined : advise(c, 3, skip)[0]
    if (tip && cost(c, tip.id) <= c.money) {
      log[tip.id] = (log[tip.id] ?? 0) + 1
      if (tip.id === 'gelistir') { const b = upgradePick(c); if (b) c.upgrade(b) } else if (tip.id === 'bulvar') { const p = widenPlan(c); if (p) c.drawRoad(p, 2) } else {
        const p = place(c, tip.id === 'yol' ? 'ev' : tip.id, hx, hy)
        if (tip.id === 'yol' || p?.k === 'road') { const r = p?.k === 'road' ? p.cells : roadPlan(c, 'ev', hx, hy); if (r) lay(c, r, 1) } else if (p?.k === 'site') c.place(tip.id, ...p.at); else if (p) swap(c, tip.id, ...p.at); else skip.add(tip.id)
        const how = p?.k ?? 'dolu'; log[how] = (log[how] ?? 0) + 1
      }
    }
    if (c.card) c.choose(0); for (const b of c.list) if (b.fire) c.douse(b); c.tick(); for (const e of c.events) if (e.k === 'goal') at.push(t); c.events = []
  } return t
}
/** Bir bölümü üç aşamasıyla bitirir; aşamaların bittiği saniyeleri döndürür. Jüri geçirmezse öneriye uymayı sürdürüp 30 saniyede bir yeniden çağırır. */
export function whole(c: City, max: number) {
  const ends: number[] = []; let t = 0, calls = 0
  while (t < max && c.stage < 3) {
    if (!c.finished) { t += lazy(c, max - t); if (!c.finished) break }
    calls++; if (judge(c).pass) { ends.push(t); c.advance(); continue }
    const g = c.goals; c.goals = [...g, { k: 'pop', n: 1e9 }]; c.done = c.goals.map((_, i) => i < g.length); t += lazy(c, 30); c.goals = g; c.done = g.map(() => true)
  } return { ends, calls }
}
/** Bölümler üç dosyaya dağılır ki aynı anda koşsun. */
export function tipsOnly(part: number) {
  for (const m of MAPS.filter(m => !m.sandbox).filter((_, i) => i % 3 === part)) it(`${m.id}: yalnız önerilere uyan oyuncu üç aşamayı da bitirir`, () => {
    for (const seed of [42, 7]) { const c = new City(m.id, rng(seed)), { ends, calls } = whole(c, 9000); console.log('ASAMA', m.id, seed, ends.join(' '), 'jüri', calls, 'destek', c.aid, 'geliştirme', c.upgrades, 'nüfus', c.s.pop | 0, 'para', c.money | 0, 'net', c.s.net | 0, 'kalan', c.stage < 3 ? c.goals.filter((_, i) => !c.done[i]).map(g => JSON.stringify(g) + '=' + (c.goalValue(g) | 0)).join() : '-'); expect(c.stage, `${m.id}/${seed}`).toBe(3) }
  }, 180000)
}
