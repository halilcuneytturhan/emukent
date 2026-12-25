import { expect, it } from 'vitest'
import { City } from '../src/sim/city'
import { DEF, DEFS } from '../src/sim/defs'
import { earns, idle, JOY, joy } from '../src/sim/gain'
import { rng } from '../src/sim/maps'
import { place } from '../src/sim/plan'
const put = (c: City, id: string) => { for (let k = 0; k < 9; k++) { const p = place(c, id, ...c.map.hall); if (p?.k === 'site') return c.place(id, ...p.at)!; if (p?.k === 'road') c.drawRoad(p.cells, 1) } throw new Error('yer yok ' + id) }
it('dükkânın yazan kazancı, bütün işler doluyken kasaya gerçekten girer', () => {
  const c = new City('koy', rng(1)); c.money = 1e5; for (const id of ['ruzgar', 'ruzgar', 'sukulesi', 'ev', 'ev', 'ev', 'ev', 'ev', 'ev', 'ev', 'ev']) put(c, id); c.tick(); for (const b of c.list) if (DEF[b.id].cap) b.pop = 6; c.measure()
  const free = c.s.net, say = earns(c, DEF.dukkan); expect(idle(c, DEF.dukkan)).toBe(0); put(c, 'dukkan'); c.tick(); for (const b of c.list) if (DEF[b.id].cap) b.pop = 6; c.measure(); expect(say).toBeCloseTo(.6, 1); expect(c.s.net - free).toBeCloseTo(say, 0); expect(c.s.net).toBeGreaterThan(free)
})
it('çalışan yoksa boş kalacak işi söyler', () => { const c = new City('koy', rng(1)); expect(idle(c, DEF.dukkan)).toBe(6); expect(idle(c, DEF.ev)).toBe(0) })
it('ev vergi, park ve türbin gider yazar', () => { const c = new City('koy', rng(1)); expect(earns(c, DEF.ev)).toBeCloseTo(.3); expect(earns(c, DEF.park)).toBeLessThan(0); expect(earns(c, DEF.ruzgar)).toBeCloseTo(-.4) })
it('alan yapılarının yazan mutluluğu, evin memnuniyetine gerçekten eklenir', () => {
  const c = new City('koy', rng(1)); c.money = 1e5; const b = put(c, 'ev'); c.tick(); const i = c.i(b.x, b.y)
  for (const f of ['green', 'school', 'health', 'culture', 'transit', 'shop'] as const) { c.field[f][i] = 0; const v = () => c.why(b).find(([k]) => k === f)?.[1] ?? 0, was = v(); c.field[f][i] = 1; expect(v() - was, f).toBe(JOY[f]) }
})
it('her yapı oyuncuya somut bir şey vadeder', () => { for (const d of DEFS) if (d.id !== 'belediye' && !d.vip) expect(!!d.cap || !!d.jobs || d.power! > 0 || d.water! > 0 || joy(d) > 0 || !!d.cover?.fire || !!d.tourism || !!d.clean, d.id).toBe(true) })
