import { beforeEach, expect, it } from 'vitest'
import { count, daily, dayGold, earn, follow, jobsDone, level, need } from '../src/seviye'
import { City, type Building, type Save } from '../src/sim/city'
import { DEF, upgradable } from '../src/sim/defs'
import { MAPS, rng } from '../src/sim/maps'
import { inWay, lay, place, roadPlan, site } from '../src/sim/plan'
import { progress } from '../src/store'

const spot = (c: City, id: string) => { for (let i = 0; i < c.occ.length; i++) if (!c.check(id, i % c.n, (i / c.n) | 0)) return [i % c.n, (i / c.n) | 0] as const; throw new Error('yer yok ' + id) }
const copy = (s: Save): Save => JSON.parse(JSON.stringify(s)), pass = (c: City) => { c.done = c.goals.map(() => true); c.advance() }
beforeEach(() => { Object.assign(progress, { xp: 0, stars: {}, daily: { day: '', days: 0, jobs: [] } }) })

it('her bölümün üç aşaması var ve son nüfus hedefi aşama aşama büyür', () => {
  for (const m of MAPS.filter(m => !m.sandbox)) { const top = [m.goals, ...m.more!].map(g => Math.max(...g.map(x => x.k === 'pop' ? x.n : 0))); expect(top[1], m.id).toBeGreaterThan(top[0]); expect(top[2], m.id).toBeGreaterThan(top[1]); for (const g of m.more!.flat()) if (g.k === 'build') expect(DEF[g.id], g.id).toBeTruthy() }
})
it('hiçbir bölüm, öncekilerden toplanabilecekten çok yıldız istemez', () => { MAPS.filter(m => !m.sandbox).forEach((m, i) => expect(m.need, m.id).toBeLessThanOrEqual(i * 3)) })
it('aşama geçince yeni hedefler gelir, üçüncüden sonra görevler bitmez ve kayıtta kalır', () => {
  const c = new City('koy', rng(1)); expect(c.goals).toBe(c.map.goals); pass(c); expect([c.stage, c.finished, c.judged]).toEqual([1, false, false]); expect(c.goals).toBe(c.map.more![0])
  c.done[0] = true; const d = City.load(copy(c.save()), rng(1)); expect([d.stage, d.done[0], d.done[1]]).toEqual([1, true, false])
  pass(c); pass(c); expect([c.stage, c.endless, c.finished, c.goals.length]).toEqual([3, true, false, 3]); c.advance(); expect(c.stage).toBe(3)
  const e = City.load(copy(c.save()), rng(1)); expect(e.endless).toBe(true); expect(e.goals).toEqual(c.goals)
})
it('aşamalardan önceki kayıt birinci aşamadan sürer', () => { const c = new City('vadi', rng(1)); c.done[0] = true; const s = copy(c.save()); delete s.stage; const d = City.load(s, rng(1)); expect([d.stage, d.done[0]]).toEqual([0, true]) })
it('geliştirme aşamayla açılır, etkiyi artırır, yıkımda yarısı döner', () => {
  const c = new City('koy', rng(1)), b = c.place('ruzgar', ...spot(c, 'ruzgar'))!, p = c.s.powerMake; expect(c.upgrade(b)).toBe(false); pass(c); c.money = 1e5
  const n = c.upPrice(b), back = c.refund(b.x, b.y); expect(c.upgrade(b)).toBe(true); expect(c.money).toBe(1e5 - n); expect(c.s.powerMake).toBeCloseTo(p + 7); expect(c.upgrades).toBe(1); expect(c.refund(b.x, b.y)).toBeGreaterThan(back)
  expect(c.upgrade(b)).toBe(false); pass(c); expect(c.upgrade(b)).toBe(true); expect(c.upgrade(b)).toBe(false); expect(City.load(copy(c.save()), rng(1)).upgrades).toBe(2)
})
it('kurup yıkmak ve geliştirip yıkmak para kazandırmaz', () => {
  const c = new City('serbest', rng(1)); c.peak = 3000; c.money = 1e7
  for (const id of ['okul', 'teknopark', 'park', 'fener']) { const m = c.money, b = c.place(id, ...spot(c, id))!; if (upgradable(DEF[id])) { c.upgrade(b); c.upgrade(b) } c.demolish(b.x, b.y); expect(c.money, id).toBeLessThan(m) }
})
it('yangın geliştirilmiş iş yerini bozmaz, bir seviye düşürür', () => { const c = new City('koy', rng(1)), b = c.place('dukkan', ...spot(c, 'dukkan'))! as Building; b.lvl = 1; b.fire = 1; c.tick(); expect([c.get(b.uid)?.lvl, Number.isFinite(c.s.pop)]).toEqual([0, true]) })
it('fiyatlar ilk aşamada en çok %25, sonra kentle birlikte artar; aşama atlarken sıçramaz', () => { const c = new City('koy', rng(1)), top = Math.max(...c.map.goals.map(g => g.k === 'pop' ? g.n : 0)); c.peak = 130; expect(c.price('okul')).toBe(350); c.peak = 1500; expect(c.price('okul')).toBe(440); c.peak = top; const was = c.price('okul'); pass(c); expect(c.price('okul')).toBe(was); c.peak = 1500; expect(c.price('okul')).toBeGreaterThan(700); c.peak = 1e6; expect(c.price('okul')).toBe(2800) })
it('yer seçici kentin boş araziye çıkan son yolunu kapatmaz', () => {
  const c = new City('vaha', rng(7)); c.money = 1e7; let n = 0
  for (let i = 0; i < 200; i++) { const p = site(c, 'park', ...c.map.hall); if (!p) break; c.place('park', ...p); n++ }
  expect(n).toBeGreaterThan(0); let open = 0; for (let k = 0; k < c.n * c.n; k++) if (c.linked[k]) for (const j of c.near(k)) if (!c.road[j] && !c.occ[j] && c.roadCost(j % c.n, (j / c.n) | 0, 1) > 0) open++; expect(open).toBeGreaterThan(0)
})
it('seviye tecrübeyle yükselir, her seviye altın ve kalıcı gelir getirir', () => {
  const c = new City('koy', rng(1)), m = c.money, news = earn(need(1) + need(2), c); expect(level()).toMatchObject({ l: 3, at: 0 }); expect(news.map(n => n.n)).toEqual([2, 3]); expect(c.money).toBe(m + news[0].gold + news[1].gold); expect(c.bonus).toBeCloseTo(.02)
  earn(1e6, c); expect(c.bonus).toBe(.3)
})
it('günün işleri 2. seviyede açılır, bitince ödül verir, ertesi gün yenilenir', () => {
  const c = new City('koy', rng(1)); expect(count('build', 99, c)).toEqual([]); earn(need(1), c); const d = daily(); expect(new Set(d.jobs.map(j => j.k)).size).toBe(3); const m = c.money
  const news = d.jobs.flatMap(j => count(j.k, j.n, c)); expect(news.filter(n => n.k === 'job').length).toBe(3); expect(news.filter(n => n.k === 'day').length).toBe(1); expect([jobsDone(), progress.daily.days]).toEqual([3, 1]); expect(c.money).toBeGreaterThan(m)
  expect(d.jobs.flatMap(j => count(j.k, j.n, c))).toEqual([]); progress.daily.day = '2020-01-01'; expect(jobsDone(daily())).toBe(0); expect(progress.daily.days).toBe(1); expect(dayGold(c, 7)).toBeGreaterThan(dayGold(c, 6))
})
it('ilk yıldızdan önce geliştirme işi verilmez', () => { for (let i = 1; i < 60; i++) { progress.daily.day = ''; expect(daily('gun-' + i).jobs.some(j => j.k === 'upgrade')).toBe(false) } })
it('kentteki olaylar işlere sayılır', () => { const c = new City('koy', rng(1)); progress.xp = need(1); daily().jobs = [{ k: 'home', n: 2, v: 0 }, { k: 'build', n: 5, v: 0 }, { k: 'road', n: 9, v: 0 }]; follow({ k: 'build', id: 'ev', x: 0, y: 0, size: 1 }, c); follow({ k: 'road', n: 4 }, c); expect(daily().jobs.map(j => j.v)).toEqual([1, 1, 4]) })
it('çevresini evlerle kapatan kente öneri geçit açar', () => {
  const c = new City('koy', rng(1)); c.money = 1e7; for (let turn = 0; turn < 40; turn++) { let n = 0; for (let k = 0; k < c.occ.length; k++) if (!c.check('ev', k % c.n, (k / c.n) | 0)) { c.place('ev', k % c.n, (k / c.n) | 0); n++ } if (!n) break }
  const plan = roadPlan(c, 'ev', ...c.map.hall)!; expect(plan).toBeTruthy(); expect(inWay(c, plan)).toBeGreaterThan(0)
  const m = c.money; c.money = 0; expect(lay(c, plan, 1)).toBe(0); expect(inWay(c, plan)).toBeGreaterThan(0); c.money = m; expect(lay(c, plan, 1)).toBe(plan.length); let go = place(c, 'ev', ...plan.at(-1)!); for (let i = 0; i < 4 && go?.k === 'road'; i++) { lay(c, go.cells, 1); go = place(c, 'ev', ...plan.at(-1)!) } expect(go?.k).toBe('site')
})
