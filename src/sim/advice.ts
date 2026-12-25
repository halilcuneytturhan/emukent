import type { T2 } from '../i18n'
import type { City } from './city'
import { DEF, type Field } from './defs'
import { freeLand, widenPlan } from './plan'
/** Danışman: kentin şu an en çok neye ihtiyacı var? `bad` olanlar uyarı, ötekiler öneri. `bulvar` ve `yol` yapı değil, yol işidir; `gelistir` var olan yapıyı (`uid`) yükseltir. */
export interface Tip { id: string; why: T2; bad: boolean; uid?: number }
export const cost = (c: City, id: string) => id === 'gelistir' ? 0 : id === 'bulvar' ? 120 : id === 'yol' ? 40 : c.price(id)
const NEED: [Field, string[], T2][] = [
  ['shop', ['avm', 'pazar', 'dukkan'], ['Alışveriş uzak', 'Shops are far']], ['green', ['park'], ['Yeşil az', 'Little green']], ['school', ['universite', 'okul'], ['Okul uzak', 'School is far']],
  ['fire', ['itfaiye'], ['İtfaiye uzak', 'No fire cover']], ['health', ['hastane', 'klinik'], ['Sağlık uzak', 'Clinic is far']], ['culture', ['sinema', 'kutuphane', 'meydan'], ['Eğlence az', 'Little to do']], ['transit', ['metro', 'durak'], ['Ulaşım zor', 'No transport']],
]
// Parası yeten ilk yapı; hiçbirine yetmiyorsa en ucuzu.
const pick = (c: City, ids: string[]) => ids.find(i => c.price(i) <= c.money) ?? [...ids].sort((a, b) => DEF[a].cost - DEF[b].cost)[0]
const POWER = (c: City) => c.s.pop > 250 ? ['gunes', 'biyogaz', 'ruzgar'] : ['ruzgar'], WATER = (c: City) => c.s.pop > 250 ? ['aritma', 'sukulesi'] : ['sukulesi']
/** Yeni bir eve elektrik ve su kalmadıysa önce kurulması gereken yapı. Açık bütün kente bölünür: boş evler çoğaldıkça dolu evler de boşalır. */
export function starved(c: City, id: string): { k: 'power' | 'water'; id: string } | null {
  const d = DEF[id], s = c.s; if (!d.cap) return null
  const k = s.powerUse - (d.power ?? 0) > s.powerMake ? 'power' : s.waterUse - (d.water ?? 0) > s.waterMake ? 'water' : null
  return k && { k, id: pick(c, (k === 'power' ? POWER(c) : WATER(c)).filter(i => c.unlocked(i))) }
}
/** Parası yeten geliştirmelerden kente en çok yarayanı: önce eksik olanı büyütür, eksik yoksa turist ve gelir getireni. */
export function upgradePick(c: City) {
  const s = c.s, low = (m: number, u: number) => m < u * 1.15 ? 6 : .3, p = low(s.powerMake, s.powerUse), w = low(s.waterMake, s.waterUse), j = s.jobs < s.workers * 1.1 ? 3 : .8
  let best = 0, r: City['list'][0] | null = null
  for (const b of c.list) {
    const n = c.upPrice(b); if (!n || n > c.money || !b.link || b.fire) continue; const d = DEF[b.id]
    const v = (Math.max(0, d.power ?? 0) * p + Math.max(0, d.water ?? 0) * w * .7 + (d.jobs ?? 0) * j * (1 + (d.pay ?? 0) * 4) + (d.tourism ?? 0) * 2 + (d.cover ? 6 : 0) + (d.clean ?? 0) * (s.clean < 85 ? 3 : .5)) / Math.sqrt(n)
    if (v > best) { best = v; r = b }
  } return r
}
/** `skip`: yeri kalmamış yapılar */
export function advise(c: City, max = 6, skip?: Set<string>): Tip[] {
  const s = c.s, out: Tip[] = [], has = (id: string) => !skip?.has(id) && c.unlocked(id) && !(DEF[id].unique && c.list.some(b => b.id === id))
  const add = (ids: string[], why: T2, bad = false) => { const id = pick(c, ids.filter(has)); if (id && !starved(c, id) && !out.some(t => t.id === id)) out.push({ id, why, bad }) }
  const power = POWER(c), water = WATER(c), goals = c.activeGoals().map(i => c.goals[i]), goal = (k: string) => goals.some(g => g.k === k)
  if (s.powerUse > s.powerMake) add(power, ['Elektrik yetmiyor', 'Not enough power'], true)
  if (s.waterUse > s.waterMake) add(water, ['Su yetmiyor', 'Not enough water'], true)
  if (s.pop > 24 && s.jobs < s.workers * .85) add(s.pop > 320 ? ['teknopark', 'ofis', 'avm', 'ciftlik', 'sera', 'atolye', 'dukkan'] : ['ciftlik', 'sera', 'atolye', 'dukkan'], ['İş yeri az', 'Jobs are scarce'], true)
  if (s.cap < 18) add(['ev'], ['Emulara yuva', 'Homes for emus'])
  if (s.cap >= 18 && !c.list.some(b => b.id === 'dukkan')) add(['dukkan'], ['Alışveriş yok', 'No shops yet'])
  for (const g of goals) if (g.k === 'build' && c.goalValue(g) < g.n) add([g.id], ['Hedefin', 'Your goal'])
  // Hedefteki yapıya para biriktirilirken keyfî harcama önerilmez.
  const wish = goals.flatMap(g => g.k === 'build' && c.goalValue(g) < g.n && has(g.id) && c.price(g.id) > c.money ? [g.id] : [])
  const up = goal('upgrade') || !wish.length && c.money > 3000 && s.net > 8 ? upgradePick(c) : null, raise = (why: T2) => { if (up && !out.some(t => t.id === 'gelistir')) out.push({ id: 'gelistir', why, bad: false, uid: up.uid }) }
  if (goal('upgrade') && s.net > 1) raise(['Hedefin', 'Your goal'])
  if (goal('roads')) out.push({ id: 'yol', why: ['Hedefin', 'Your goal'], bad: false })
  if (s.net < s.pop * .015 && s.pop > 12 && s.pop >= s.cap * .8) add(['ev'], ['Kasaya vergi', 'More tax income'])
  if (s.powerUse > s.powerMake * .9) add(power, ['Elektrik azalıyor', 'Power is low'])
  if (s.waterUse > s.waterMake * .9) add(water, ['Su azalıyor', 'Water is low'])
  if (s.pop > 60 && s.flow < 78 && c.avenue && widenPlan(c)) out.push({ id: 'bulvar', why: ['Trafik sıkışık', 'Heavy traffic'], bad: false })
  // Geniş yollar da yetmiyorsa: merkeze giden kalabalığı istasyonlar üstlenir.
  else if (s.pop > 600 && s.flow < 78 && s.net > 8 && c.list.filter(b => DEF[b.id].hub).length < s.pop / 350) add(['metro'], ['Yollar yetmiyor', 'Roads are full'])
  if (s.net > 4 && (goal('tourism') || (!wish.length && c.money > 5000 && s.happy > 55))) add(['uzay', 'kale', 'muze', 'akvaryum', 'amfi', 'donmedolap', 'balon', 'saat', 'heykel', 'fener', 'marina', 'otel', 'plaj'], ['Turist çeker', 'Draws tourists'])
  // Bir hizmet, tek seferde yeterince kişiye ulaşacaksa önerilir; üç beş ev için gider yaratılmaz.
  const homes = c.list.filter(b => DEF[b.id].cap), reach = (f: Field, id: string) => { const r = DEF[id].cover![f]! * .8, far = homes.filter(h => !c.field[f][c.i(h.x, h.y)]); let m = 0; for (const a of far) { let v = 0; for (const b of far) if (Math.hypot(a.x - b.x, a.y - b.y) <= r) v += b.pop; if (v > m) m = v } return m }
  const needs = s.pop > 12 ? NEED.filter(n => s.covered[n[0]] < .85 && reach(n[0], n[1][n[1].length - 1]) >= Math.max(5, s.pop * .04)).sort((a, b) => s.covered[a[0]] - s.covered[b[0]]) : [], need = (min: number) => { for (const [f, ids, why] of needs) if (s.covered[f] < min) add(ids, why) }
  // Arazi daraldıkça hizmet öne geçer: evler yayılmak yerine kata çıksın.
  const tight = freeLand(c) < .5; if (s.pop > 40) need(tight ? .82 : .6)
  if (s.clean < 78 && s.net > 1) add(['geridonusum', 'koru', 'park'], ['Hava kirli', 'Dirty air'])
  if (goal('income') && s.net > 4 && s.jobs < s.workers * 1.25) add(['teknopark', 'avm', 'marina', 'otel', 'carsi', 'ofis'], ['Gelir getirir', 'Brings income'])
  if (up && c.money > c.upPrice(up) * 2) raise(['Kasada altın var', 'You have gold to spend'])
  if (s.pop >= s.cap * .85 && s.happy > 45) add(['ev'], ['Yer kalmadı', 'No room left'])
  need(.85)
  if (s.happy > 58 && s.pop > s.cap * .7) add(['ev'], ['Nüfus artar', 'More residents'])
  // Küçük kentte kasa parka yatırılmaz: birkaç evlik altın kenarda kalsın.
  if (s.pop > 12 && s.happy < 80 && (s.pop > 200 || c.money > c.price('park') + c.price('ev') * 3 && c.list.filter(b => b.id === 'park').length < 1 + s.pop / 20)) add(['park'], ['Halk sever', 'People love it'])
  if (!out.length || max > 3) { add(['ev'], ['Nüfus artar', 'More residents']); add(['park'], ['Halk sever', 'People love it']); add(['dukkan'], ['Gelir ve iş', 'Income and jobs']) }
  // Uyarılar önde; birazdan parası yetecek hedef beklenir, uzak olanlar arkaya geçer.
  const far = (t: Tip) => !t.bad && cost(c, t.id) > c.money + Math.max(0, s.net) * (wish.includes(t.id) && s.pop > 200 ? 240 : 45) || !t.bad && cost(c, t.id) > 400 && s.pop < 40 ? 1 : 0
  return out.sort((a, b) => far(a) - far(b)).slice(0, max)
}
