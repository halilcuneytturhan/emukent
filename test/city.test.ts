import { describe, expect, it } from 'vitest'
import { City } from '../src/sim/city'
import { CARDS } from '../src/sim/cards'
import { BRIDGE_COST, DEF } from '../src/sim/defs'
import { FOREST, MAPS, rng, SEA } from '../src/sim/maps'
import { play } from './bot-core'

const make = (id = 'koy') => new City(id, rng(7))
const spot = (c: City, id: string) => { for (let i = 0; i < c.occ.length; i++) if (!c.check(id, i % c.n, (i / c.n) | 0)) return [i % c.n, (i / c.n) | 0] as const; throw new Error('yer yok ' + id) }
const run = (c: City, n: number) => { for (let i = 0; i < n; i++) c.tick() }

describe('yerleştirme', () => {
  it('yola komşu olmayan yapıyı reddeder, free olanı kabul eder', () => {
    const c = make(); let far = -1
    for (let i = 0; i < c.occ.length; i++) if (c.land[i] === 2 && !c.occ[i] && !c.road[i] && !c.near(i).some(j => c.road[j])) { far = i; break }
    expect(c.check('ev', far % c.n, (far / c.n) | 0)).toBe('road'); expect(c.check('ruzgar', far % c.n, (far / c.n) | 0)).toBeNull()
  })
  it('para düşer, yıkımda yarısı döner, belediye yıkılamaz', () => {
    const c = make(), m = c.money, [x, y] = spot(c, 'ev'); c.place('ev', x, y); expect(c.money).toBe(m - DEF.ev.cost)
    expect(c.demolish(x, y)).toBe(true); expect(c.money).toBe(m - DEF.ev.cost / 2); expect(c.demolish(...c.map.hall)).toBe(false)
  })
  it('kıyı yapısı deniz ister, kilitli yapı kurulamaz, simge tek olur', () => {
    const c = new City('serbest', rng(3)); expect(c.check('fener', ...[c.map.hall[0] - 1, c.map.hall[1]] as [number, number])).toBe('coast')
    const [x, y] = spot(c, 'fener'); c.place('fener', x, y); expect(c.check('fener', x, y)).toBe('unique'); expect(make().check('okul', 9, 9)).toBe('lock')
  })
  it('denize çizilen yol köprü fiyatına olur', () => {
    const c = make(); let i = 0; for (; i < c.land.length; i++) { const x = i % c.n, y = (i / c.n) | 0; if (c.land[i] === SEA && x > 0 && y > 0 && x < c.n - 1 && y < c.n - 1) break }
    expect(c.roadCost(i % c.n, (i / c.n) | 0, 1)).toBe(BRIDGE_COST)
  })
})
describe('kent', () => {
  it('nüfus gelir, elektrik bitince memnuniyet düşer', () => {
    const c = make(); c.drawRoad([[c.map.hall[0] + 3, c.map.hall[1] + 2], [c.map.hall[0] + 4, c.map.hall[1] + 2]], 1); for (let k = 0; k < 5; k++) c.place('ev', ...spot(c, 'ev')); run(c, 60); expect(c.s.pop).toBeGreaterThan(15)
    const h = c.s.happy; c.money = 1e5; c.drawRoad(Array.from({ length: 3 }, (_, k) => [c.map.hall[0] + 5 + k, c.map.hall[1] + 2]), 1)
    for (let k = 0; k < 9; k++) c.place('ev', ...spot(c, 'ev')); run(c, 40); expect(c.s.powerUse).toBeGreaterThan(c.s.powerMake); expect(c.s.happy).toBeLessThan(h)
  })
  it('yolu kesilen ev boşalır', () => {
    const c = make(), [x, y] = spot(c, 'ev'); c.place('ev', x, y); run(c, 40); for (const i of c.rim(x, y, 1)) if (c.road[i]) c.demolish(i % c.n, (i / c.n) | 0)
    expect(c.at(x, y)!.link).toBe(false); run(c, 80); expect(c.at(x, y)!.pop).toBeLessThan(1)
  })
  it('memnuniyet kırılımı toplamı eve yansır', () => {
    const c = make(), [x, y] = spot(c, 'ev'), b = c.place('ev', x, y)!; run(c, 60)
    expect(b.happy).toBeCloseTo(50 + c.why(b).reduce((a, [, v]) => a + v, 0), 0)
  })
  it('kat izni büyümeyi durdurur', () => {
    const mk = (max: number) => { const c = new City('serbest', rng(5)); const b = c.place('ev', ...spot(c, 'ev'))!; b.max = max; const [x, y] = [b.x, b.y]; for (const id of ['okul', 'park', 'dukkan']) { let best = [0, 0], d = 99; for (let i = 0; i < c.occ.length; i++) { const q = [i % c.n, (i / c.n) | 0]; if (!c.check(id, q[0], q[1]) && Math.hypot(q[0] - x, q[1] - y) < d) { d = Math.hypot(q[0] - x, q[1] - y); best = q } } c.place(id, best[0], best[1]) } run(c, 140); return b.lvl }
    expect(mk(0)).toBe(0); expect(mk(2)).toBeGreaterThan(0)
  })
  it('kirlilik yayılır, geri dönüşüm azaltır; trafik yola yük bindirir', () => {
    const c = new City('liman', rng(2)); const p = c.list.find(b => b.id === 'fabrika')!, i = c.i(p.x, p.y), d = c.dirt[i]; expect(d).toBeGreaterThan(3)
    const w = c.money = 1e4; void w; c.peak = 300; c.place('geridonusum', ...spot(c, 'geridonusum')); expect(c.dirt.reduce((a, b) => a + b)).toBeLessThan(1e4)
    run(c, 40); expect(Math.max(...c.load)).toBeGreaterThan(0)
  })
  it('yangın dokunarak söner, söndürülmezse yapı yanar', () => {
    const c = make(), [x, y] = spot(c, 'ev'), b = c.place('ev', x, y)!; b.fire = 28; c.douse(b); c.douse(b); expect(b.fire).toBe(0)
    b.fire = 5; run(c, 6); expect(c.at(x, y)).toBeUndefined()
  })
  it('kayıt aynı kenti geri getirir', () => {
    const c = make('vadi'); play(c, 200); const d = City.load(JSON.parse(JSON.stringify(c.save())), rng(1))
    expect(d.list.length).toBe(c.list.length); expect(d.s.pop).toBeCloseTo(c.s.pop, -1); expect([...d.road]).toEqual([...c.road]); expect(d.money).toBeCloseTo(c.money, 0); expect(d.s.green).toBeCloseTo(c.s.green, 1)
  })
  it('çevrimdışı gelir 2 saatle sınırlı', () => { const c = make(); c.s.net = 4; expect(c.offline(1e6)).toBe(1440); expect(c.offline(10)).toBe(0) })
  it('iflas eden kente destek gelir', () => { const c = make(); c.money = 0; run(c, 30); expect(c.aid).toBeGreaterThan(0) })
})
describe('içerik', () => {
  it('kartlar en az 20 ve iki dilli', () => { expect(CARDS.length).toBeGreaterThanOrEqual(20); expect(new Set(CARDS.map(c => c.id)).size).toBe(CARDS.length); for (const c of CARDS) for (const t of [c.title, c.text, c.a, c.b]) { expect(t[0]).toBeTruthy(); expect(t[1]).toBeTruthy() } })
  it('hedeflerdeki yapılar tanımlı ve haritada orman var', () => { for (const m of MAPS) { for (const g of m.goals) if (g.k === 'build') expect(DEF[g.id]).toBeTruthy(); expect(new City(m.id).land.some(v => v === FOREST)).toBe(true) } })
})
