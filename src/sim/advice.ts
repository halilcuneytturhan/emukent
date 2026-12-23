import type { T2 } from '../i18n'
import type { City } from './city'
import { DEF, type Field } from './defs'
/** Danışman: kentin şu an en çok neye ihtiyacı var? `bad` olanlar uyarı, ötekiler öneri. */
export interface Tip { id: string; why: T2; bad: boolean }
const NEED: [Field, string[], T2][] = [
  ['shop', ['dukkan'], ['Alışveriş uzak', 'Shops are far']], ['green', ['park'], ['Yeşil az', 'Little green']], ['school', ['okul'], ['Okul uzak', 'School is far']],
  ['fire', ['itfaiye'], ['İtfaiye uzak', 'No fire cover']], ['health', ['klinik'], ['Sağlık uzak', 'Clinic is far']], ['culture', ['kutuphane', 'meydan'], ['Eğlence az', 'Little to do']], ['transit', ['durak'], ['Ulaşım zor', 'No transport']],
]
export function advise(c: City, max = 6): Tip[] {
  const s = c.s, out: Tip[] = [], has = (id: string) => c.unlocked(id) && !(DEF[id].unique && c.list.some(b => b.id === id))
  const add = (ids: string[], why: T2, bad = false) => { const open = ids.filter(has), id = open.find(i => DEF[i].cost <= c.money) ?? open.at(-1); if (id && !out.some(t => t.id === id)) out.push({ id, why, bad }) }
  const big = s.pop > 250
  if (s.powerUse > s.powerMake) add(big ? ['gunes', 'ruzgar'] : ['ruzgar'], ['Elektrik yetmiyor', 'Not enough power'], true)
  if (s.waterUse > s.waterMake) add(big ? ['aritma', 'sukulesi'] : ['sukulesi'], ['Su yetmiyor', 'Not enough water'], true)
  if (s.pop > 24 && s.jobs < s.workers * .85) add(s.pop > 320 ? ['ofis', 'atolye', 'sera', 'dukkan'] : ['atolye', 'sera', 'dukkan'], ['İş yeri az', 'Jobs are scarce'], true)
  if (s.cap < 18) add(['ev'], ['Emulara yuva', 'Homes for emus'])
  if (s.cap >= 18 && !c.list.some(b => b.id === 'dukkan')) add(['dukkan'], ['Alışveriş yok', 'No shops yet'])
  for (const i of c.activeGoals()) { const g = c.map.goals[i]; if (g.k === 'build') add([g.id], ['Hedefin', 'Your goal']) }
  if (s.pop >= s.cap * .85 && s.happy > 45) add(['ev'], ['Yer kalmadı', 'No room left'])
  if (s.pop > 12) for (const [, ids, why] of NEED.filter(n => s.covered[n[0]] < .7).sort((a, b) => s.covered[a[0]] - s.covered[b[0]])) add(ids, why)
  if (s.powerUse > s.powerMake * .85) add(['ruzgar'], ['Elektrik azalıyor', 'Power is low'])
  if (s.waterUse > s.waterMake * .85) add(['sukulesi'], ['Su azalıyor', 'Water is low'])
  if (s.clean < 75) add(['geridonusum', 'koru', 'park'], ['Hava kirli', 'Dirty air'])
  for (const i of c.activeGoals()) if (c.map.goals[i].k === 'tourism') add(['donmedolap', 'saat', 'fener', 'kentparki', 'meydan'], ['Turist çeker', 'Draws tourists'])
  add(['ev'], ['Nüfus artar', 'More residents']); add(['park'], ['Halk sever', 'People love it']); add(['dukkan'], ['Gelir ve iş', 'Income and jobs'])
  return out.slice(0, max)
}
