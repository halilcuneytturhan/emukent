import { advise, cost } from '../src/sim/advice'
import type { City } from '../src/sim/city'
import { place, roadPlan, swap, widenPlan } from '../src/sim/plan'
/** Yalnız ilk öneriye ve yeşil düğmeye basan oyuncu: üç saniyede bir hamle, kendi aklını hiç kullanmaz. */
export function lazy(c: City, max: number, at: number[] = [], log: Record<string, number> = {}) {
  let t = 0; const skip = new Set<string>(), [hx, hy] = c.map.hall
  for (; t < max && !c.finished; t++) {
    if (t % 120 === 0) skip.clear()
    const tip = t % 3 ? undefined : advise(c, 3, skip)[0]
    if (tip && cost(tip.id) <= c.money) {
      log[tip.id] = (log[tip.id] ?? 0) + 1
      if (tip.id === 'bulvar') { const p = widenPlan(c); if (p) c.drawRoad(p, 2) } else {
        const p = place(c, tip.id === 'yol' ? 'ev' : tip.id, hx, hy)
        if (tip.id === 'yol' || p?.k === 'road') { const r = p?.k === 'road' ? p.cells : roadPlan(c, 'ev', hx, hy); if (r) c.drawRoad(r, 1) } else if (p?.k === 'site') c.place(tip.id, ...p.at); else if (p) swap(c, tip.id, ...p.at); else skip.add(tip.id)
        const how = p?.k ?? 'dolu'; log[how] = (log[how] ?? 0) + 1
      }
    }
    if (c.card) c.choose(0); for (const b of c.list) if (b.fire) c.douse(b); c.tick(); for (const e of c.events) if (e.k === 'goal') at.push(t); c.events = []
  } return t
}
