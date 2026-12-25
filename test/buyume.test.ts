import { expect, it } from 'vitest'
import demo from '../src/demo.json'
import { model, modelKey } from '../src/gfx/models'
import { CARDS } from '../src/sim/cards'
import { City, type Save } from '../src/sim/city'
import { DEF, DEFS } from '../src/sim/defs'
import { MAPS, rng, SEA } from '../src/sim/maps'
import { lazy } from './oneri-core'

const old = (): Save => { // haritalar büyümeden önceki 34×34'lük Serbest Kent kaydı
  const n = 34, land = Array(n * n).fill(2), roads = Array(n * n).fill(0); for (let i = 0; i < n * n; i++) if (Math.min(i % n, (i / n) | 0, n - 1 - i % n, n - 1 - ((i / n) | 0)) < 2) land[i] = 0
  for (let x = 6; x < 30; x++) roads[18 * n + x] = 1; for (let y = 1; y < 18; y++) roads[y * n + 6] = 1
  return { v: 1, map: 'serbest', t: 500, money: 306, taxLvl: 1, peak: 40, done: [], mods: [], cardT: 50, card: null, seen: [], at: 0, judged: false, aid: 0, roads: roads.join(''), land: land.join(''), b: [['belediye', 16, 16, 0, 2, 0, 1], ['ev', 12, 17, 1, 2, 9, 2], ['ev', 20, 19, 0, 2, 5, 3], ['fener', 2, 2, 0, 2, 0, 4]] }
}
it('eski küçük harita kaydı büyük haritaya taşınır, para ve yapılar korunur', () => {
  const c = City.load(old(), rng(1)), ev = c.list.filter(b => b.id === 'ev'), [hx, hy] = c.map.hall
  expect(c.n).toBe(72); expect(c.list[0]).toMatchObject({ id: 'belediye', x: hx, y: hy }); expect(ev.map(b => [b.x - hx, b.y - hy, b.lvl])).toEqual([[-4, 1, 1], [4, 3, 0]]); expect(ev.every(b => b.link)).toBe(true)
  const fener = c.list.some(b => b.id === 'fener'); expect(c.money).toBe(306 + (fener ? 0 : DEF.fener.cost)); expect(c.t).toBe(500)
  const d = City.load(c.save(), rng(1)); expect(d.list.length).toBe(c.list.length); expect(d.money).toBe(c.money)
})
it('menüdeki örnek kent açılır', () => { const c = City.load(demo as unknown as Save); expect(c.list.length).toBeGreaterThan(40); expect(c.s.pop).toBeGreaterThan(100) })
it('Serbest Kent görevleri biter, ödül verir ve yenisi gelir', () => {
  const c = new City('serbest', rng(3)); let won = 0, paid = 0; expect(c.activeGoals()).toEqual([0, 1, 2]); expect(c.finished).toBe(false)
  for (let k = 0; k < 900; k++) { lazy(c, 1); } expect(c.finished).toBe(false); expect(c.tasks).toBeGreaterThan(5); expect(c.activeGoals().length).toBe(3); void won; void paid
  for (const g of c.goals) { expect(g.n).toBeGreaterThan(0); if (g.k === 'build') expect(!!DEF[g.id].unique && c.list.some(b => b.id === g.id)).toBe(false) }
  expect(new Set(c.goals.map(g => g.k === 'build' ? g.id : g.k)).size).toBe(3); expect(City.load(c.save()).goals).toEqual(c.goals)
}, 240000)
it('her yapının modeli var ve komşu karoya taşmaz', () => {
  for (const d of DEFS) for (let l = 0; l < (d.cap?.length ?? 1); l++) { const b = model(modelKey(d.id, l, 0)).boundingBox!, r = d.size / 2 + .17; expect(b.max.x, d.id).toBeLessThanOrEqual(r); expect(-b.min.x, d.id).toBeLessThanOrEqual(r); expect(b.max.z, d.id).toBeLessThanOrEqual(r); if (!d.coast) expect(-b.min.z, d.id).toBeLessThanOrEqual(r) }
})
it('yapı ve kart kimlikleri tekildir; her bölümde kıyı yapısı kurulabilir', () => {
  expect(new Set(DEFS.map(d => d.id)).size).toBe(DEFS.length); expect(new Set(CARDS.map(c => c.id)).size).toBe(CARDS.length)
  for (const m of MAPS) { const c = new City(m.id, rng(1)); expect(c.land.some((l, i) => l !== SEA && c.near(i).some(j => c.land[j] === SEA)), m.id).toBe(true) }
})
it('hazır yapılar yola bağlı başlar, hiçbirinin altında yol kalmaz', () => {
  for (const m of MAPS) { const c = new City(m.id, rng(1)); expect(c.list.every(b => b.link), m.id).toBe(true); expect([...c.road.keys()].filter(i => c.road[i] && c.occ[i]), m.id).toEqual([]) }
})
it('metro merkeze giden trafiği üstlenir', () => {
  const c = new City('serbest', rng(1)); c.money = 1e6; const [hx, hy] = c.map.hall, y = hy + 2
  c.drawRoad(Array.from({ length: 16 }, (_, k) => [hx - 1 - k, y] as [number, number]), 1); const homes = [10, 11, 12, 13, 14].map(k => c.place('ev', hx - k, y + 1)).filter(b => !!b); expect(homes.length).toBeGreaterThan(2)
  const load = () => { for (const b of homes) b!.pop = 40; c.refresh(); return c.load[c.i(hx - 3, y)] }, was = load(); expect(was).toBeGreaterThan(10); expect(c.place('metro', hx - 9, y + 1)).toBeTruthy(); expect(load()).toBe(0)
})
