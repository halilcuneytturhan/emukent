import { expect, it } from 'vitest'
import { advise, starved } from '../src/sim/advice'
import { place } from '../src/sim/plan'
import { City } from '../src/sim/city'
import { DEF } from '../src/sim/defs'
import { MAPS, rng } from '../src/sim/maps'
import { step } from './bot-core'
it('boş kentte önce ev önerir', () => { expect(advise(new City('koy', rng(1)))[0].id).toBe('ev') })
it('elektrik bitince ilk öneri enerji ve uyarı', () => { const c = new City('koy', rng(1)); c.s.powerUse = 50; const t = advise(c)[0]; expect([t.id, t.bad]).toEqual(['ruzgar', true]) })
it('yalnız ev kuran oyuncu durdurulur, kentte yaşayan kalır', () => {
  const c = new City('serbest', rng(1)), [hx, hy] = c.map.hall; let n = 0
  for (let i = 0; i < 400 && !starved(c, 'ev'); i++) { const p = place(c, 'ev', hx, hy); if (p?.k === 'road') c.drawRoad(p.cells, 1); else if (p?.k === 'site' && c.place('ev', ...p.at)) n++ }
  expect(n).toBeGreaterThanOrEqual(8); expect(n).toBeLessThan(20); expect(starved(c, 'ev')).toEqual({ k: 'power', id: 'ruzgar' }); expect(advise(c).some(t => t.id === 'ev')).toBe(false)
  for (let i = 0; i < 240; i++) c.tick(); expect(c.s.pop).toBeGreaterThan(20); expect(c.s.net).toBeGreaterThan(0); expect(c.money).toBeGreaterThan(c.map.money * .8)
  expect(starved(c, 'ruzgar')).toBeNull(); const p = place(c, 'ruzgar', hx, hy); if (p?.k === 'site') c.place('ruzgar', ...p.at); expect(starved(c, 'ev')?.k).not.toBe('power')
})
it('öneriler hep açık, yinelenmeyen yapılardır', () => {
  for (const m of MAPS) { const c = new City(m.id, rng(3)); for (let i = 0; i < 400; i++) { if (!m.sandbox) step(c); if (c.card) c.choose(0); c.tick(); if (i % 40) continue; const t = advise(c); expect(t.length).toBeGreaterThan(1); expect(new Set(t.map(x => x.id)).size).toBe(t.length); for (const x of t.filter(x => DEF[x.id])) { expect(c.unlocked(x.id)).toBe(true); expect(DEF[x.id].unique && c.list.some(b => b.id === x.id)).toBeFalsy() } } }
})
