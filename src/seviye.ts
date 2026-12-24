import type { T2 } from './i18n'
import type { City, Ev } from './sim/city'
import { DEF, type Cat } from './sim/defs'
import { rng } from './sim/maps'
import { progress, totalStars } from './store'
/** Başkanlık seviyesi ve günün işleri: bütün kentlerde ortak, sonu olmayan ilerleme. */

// ---- başkanlık seviyesi
/** `l` seviyesinden sonrakine gereken tecrübe */
export const need = (l: number) => 60 + l * 40
export function level(xp = progress.xp) { let l = 1; while (xp >= need(l)) { xp -= need(l); l++ } return { l, at: xp, of: need(l) } }
/** Her seviye kalıcı %1 gelir, en çok %30 */
export const bonus = (l: number) => Math.min(30, l - 1) / 100
const TITLES: [number, T2][] = [
  [1, ['Çiçeği burnunda başkan', 'Brand-new mayor']], [3, ['Mahalle başkanı', 'Neighbourhood mayor']], [6, ['Kasaba başkanı', 'Town mayor']], [10, ['Şehir başkanı', 'City mayor']], [15, ['Usta başkan', 'Master mayor']],
  [20, ['Büyükşehir başkanı', 'Metropolitan mayor']], [30, ['Efsane başkan', 'Legendary mayor']], [45, ['Emuların başkanı', 'Mayor of all emus']],
]
export const title = (l: number) => TITLES.filter(t => l >= t[0]).at(-1)![1]
export const XP = { goal: [20, 35, 50], jury: [100, 150, 250], task: 30, card: 6, badge: 25, daily: 40, day: 60 }
const tidy = (n: number) => Math.round(n / 10) * 10
/** Seviye atlama armağanı: kentin fiyatlarına göre, bir iki yapılık altın */
export const levelGold = (l: number, c: City) => tidy(Math.min(30000, (250 + l * 50) * c.landValue))

// ---- günün işleri
export type Job = 'build' | 'home' | 'work' | 'green' | 'goal' | 'card' | 'grow' | 'upgrade' | 'road'
export interface Daily { day: string; days: number; jobs: { k: Job; n: number; v: number }[] }
const POOL: [Job, number][] = [['build', 15], ['home', 10], ['work', 5], ['green', 5], ['goal', 2], ['card', 3], ['grow', 8], ['upgrade', 3], ['road', 25]]
/** Kullanıcının kendi saatine göre gün */
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** Günün işleri 2. seviyede açılır: ilk oturum sade kalsın. */
export const dailyOpen = () => level().l >= 2
/** Gün değiştiyse üç yeni iş seçer. Aynı gün herkese aynı işler gelir. */
export function daily(day = today()): Daily {
  if (progress.daily.day === day) return progress.daily
  const r = rng([...day].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)), p = POOL.filter(([k]) => k !== 'upgrade' || totalStars() > 0), jobs: Daily['jobs'] = []
  while (jobs.length < 3) { const [[k, n]] = p.splice((r() * p.length) | 0, 1); jobs.push({ k, n, v: 0 }) }
  return progress.daily = { day, days: progress.daily.days, jobs }
}
export const jobsDone = (d = daily()) => d.jobs.filter(j => j.v >= j.n).length
/** Bir işin ve bütün günün altını; her yedinci günde sandık üç kat dolu */
export const jobGold = (c: City) => tidy(Math.min(12000, (150 + c.peak * .8) * c.landValue))
export const dayGold = (c: City, days: number) => jobGold(c) * (days % 7 ? 2 : 6)
const CAT: Partial<Record<Cat, Job>> = { konut: 'home', is: 'work', yesil: 'green' }
export interface News { k: 'level' | 'job' | 'day'; n: number; gold: number; job?: Job }
/** Tecrübe ekler; atlanan her seviye için armağanı kasaya koyar ve haber verir. */
export function earn(xp: number, c: City): News[] {
  const a = level().l; progress.xp += xp; const b = level().l, out: News[] = []
  for (let l = a + 1; l <= b; l++) { const gold = levelGold(l, c); c.money += gold; out.push({ k: 'level', n: l, gold }) }
  c.bonus = bonus(b); return out
}
/** İşlere sayar; biten iş ödülünü verir. */
export function count(k: Job, n: number, c: City): News[] {
  if (!dailyOpen()) return []; const d = daily(), out: News[] = []
  for (const j of d.jobs) if (j.k === k && j.v < j.n) {
    j.v = Math.min(j.n, j.v + n); if (j.v < j.n) continue
    const gold = jobGold(c); c.money += gold; out.push({ k: 'job', n: j.n, gold, job: k }, ...earn(XP.daily, c))
    if (jobsDone(d) === d.jobs.length) { d.days++; const g = dayGold(c, d.days); c.money += g; out.push({ k: 'day', n: d.days, gold: g }, ...earn(XP.day, c)) }
  } return out
}
/** Kentte olan biteni seviyeye ve günün işlerine işler. */
export function follow(e: Ev, c: City): News[] {
  if (e.k === 'build') { const j = CAT[DEF[e.id].cat]; return [...count('build', 1, c), ...(j ? count(j, 1, c) : [])] }
  if (e.k === 'grow') return count('grow', 1, c)
  if (e.k === 'upgrade') return count('upgrade', 1, c)
  if (e.k === 'road') return count('road', e.n, c)
  if (e.k === 'goal') return [...earn(c.endless ? XP.task : XP.goal[c.stage], c), ...count('goal', 1, c)]
  return []
}
