import { expect, it } from 'vitest'
import { advise } from '../src/sim/advice'
import { City } from '../src/sim/city'
import { DEF } from '../src/sim/defs'
import { MAPS, rng } from '../src/sim/maps'
import { step } from './bot-core'
it('boş kentte önce ev önerir', () => { expect(advise(new City('koy', rng(1)))[0].id).toBe('ev') })
it('elektrik bitince ilk öneri enerji ve uyarı', () => { const c = new City('koy', rng(1)); c.s.powerUse = 50; const t = advise(c)[0]; expect([t.id, t.bad]).toEqual(['ruzgar', true]) })
it('öneriler hep açık, yinelenmeyen yapılardır', () => {
  for (const m of MAPS) { const c = new City(m.id, rng(3)); for (let i = 0; i < 400; i++) { if (!m.sandbox) step(c); if (c.card) c.choose(0); c.tick(); if (i % 40) continue; const t = advise(c); expect(t.length).toBeGreaterThan(1); expect(new Set(t.map(x => x.id)).size).toBe(t.length); for (const x of t.filter(x => DEF[x.id])) { expect(c.unlocked(x.id)).toBe(true); expect(DEF[x.id].unique && c.list.some(b => b.id === x.id)).toBeFalsy() } } }
})
