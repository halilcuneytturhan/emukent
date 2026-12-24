import { TAX, type City } from './city'
import { UP_GAIN, UP_KEEP, type Def, type Field } from './defs'
/** Yapı kurulmadan önce "ne kazanırım" sorusunun yanıtı; sayılar `City.measure` ile aynı kurallardan gelir. */

/** Bütün evleri ve işleri dolunca saniyede kasaya kalan altın (gideri düşülmüş) */
export function earns(c: City, d: Def, lvl = 0) {
  const s = c.s, g = d.cap ? 1 : UP_GAIN[lvl], inc = 1 + c.mod('income') + c.bonus
  const tax = d.cap ? d.cap[lvl] * TAX[c.taxLvl] * (d.tax ?? 1) : 0, work = (d.jobs ?? 0) * g * (d.pay ?? 0)
  const tour = (d.tourism ?? 0) * g * .09 * (.3 + s.happy / 100) * Math.max(0, 1 + c.mod('tour')) * (.4 + .6 * s.clean / 100) * Math.min(1, .25 + s.pop / 200)
  return (tax + work + tour) * inc - d.upkeep * (d.cap ? 1 : UP_KEEP[lvl])
}
/** Bu iş yeri açılırsa kaç işe çalışan bulunmaz? */
export const idle = (c: City, d: Def) => d.jobs ? Math.min(d.jobs, Math.max(0, Math.round(c.s.jobs + d.jobs - c.s.workers))) : 0
/** Bir alana ilk kez giren evin memnuniyetine eklenen puan (`City.why` ile aynı). İtfaiye puan vermez, yangını söndürür. */
export const JOY: Record<Field, number> = { green: 5, school: 5, health: 6, culture: 4, transit: 3, shop: 5, fire: 0 }
export const joy = (d: Def) => Object.keys(d.cover ?? {}).reduce((a, f) => a + JOY[f as Field], 0)
