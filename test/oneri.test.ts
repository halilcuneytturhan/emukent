import { expect, it } from 'vitest'
import { City } from '../src/sim/city'
import { judge } from '../src/sim/jury'
import { MAPS, rng } from '../src/sim/maps'
import { lazy } from './oneri-core'
for (const m of MAPS.filter(m => !m.sandbox)) it(`${m.id}: yalnız önerilere uyan oyuncu bölümü bitirir ve yıldız alır`, () => {
  for (const seed of [42, 7]) { const c = new City(m.id, rng(seed)), t = lazy(c, 2400); console.log(m.id, seed, t, judge(c).stars, 'destek', c.aid); expect(c.finished, `${m.id}/${seed}`).toBe(true); expect(judge(c).stars).toBeGreaterThan(0) }
}, 60000)
