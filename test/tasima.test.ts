import { expect, it } from 'vitest'
import { City } from '../src/sim/city'
import { DEF } from '../src/sim/defs'
import { rng } from '../src/sim/maps'
import { place } from '../src/sim/plan'
const make = () => { const c = new City('serbest', rng(1)); c.money = 1e5; const [x, y] = c.map.hall; c.drawRoad(Array.from({ length: 14 }, (_, k) => [x + 3 + k, y + 2] as [number, number]), 1); return c }
const put = (c: City, id: string) => { const p = place(c, id, ...c.map.hall); if (p?.k !== 'site') throw new Error('yer yok ' + id); return c.place(id, ...p.at)! }
/** Yapının şimdiki yerinden başka, ona uyan bir yer */
const other = (c: City, b: { id: string; x: number; y: number; uid: number }) => { const z = DEF[b.id].size; for (let y = 0; y < c.n; y++) for (let x = 0; x < c.n; x++) if (Math.abs(x - b.x) + Math.abs(y - b.y) > z + 1 && !c.fits(b.id, x, y, b.uid)) return [x, y] as const; throw new Error('yer yok') }
it('taşıma ücretsizdir; oturanlar, seviye ve kat izni korunur, eski yer boşalır', () => {
  const c = make(), b = put(c, 'ev'); Object.assign(b, { lvl: 1, max: 1, pop: 14 }); const m = c.money, n = c.list.length, [ox, oy] = [b.x, b.y], [x, y] = other(c, b); c.events = []
  expect(c.move(b, x, y)).toBe(true); expect(c.money).toBe(m); expect(c.list.length).toBe(n); expect(b).toMatchObject({ x, y, lvl: 1, max: 1, pop: 14 }); expect(c.at(x, y)).toBe(b); expect(c.at(ox, oy)).toBeUndefined()
  expect(c.events.map(e => e.k)).toEqual(['move']); const d = City.load(c.save(), rng(1)); expect(d.at(x, y)).toMatchObject({ id: 'ev', lvl: 1, max: 1 })
})
it('hizmet yeni yerden verilir', () => { const c = make(), b = put(c, 'okul'), i = c.i(b.x, b.y), [x, y] = other(c, b); expect(c.field.school[i]).toBe(1); c.move(b, x, y); expect(c.field.school[c.i(x, y)]).toBe(1); if (Math.hypot(x - b.x, y - b.y) > 9) expect(c.field.school[i]).toBe(0) })
it('büyük yapı kendi yerinin üstüne bir karo kayabilir', () => {
  const c = make(), [hx, hy] = c.map.hall, b = c.place('ciftlik', hx + 6, hy + 3)!, to = [hx + 7, hy + 3] as const; expect(b).toBeTruthy(); expect(c.fits('ciftlik', ...to)).toBe('full'); expect(c.fits('ciftlik', ...to, b.uid)).toBeNull()
  expect(c.move(b, ...to)).toBe(true); expect([...c.occ].filter(u => u === b.uid).length).toBe(4)
})
it('belediye, yanan yapı ve uygunsuz yer taşınmaz', () => {
  const c = make(), a = put(c, 'ev'), b = put(c, 'ev'), [x, y] = other(c, a), hall = c.list[0]; expect(c.move(hall, x, y)).toBe(false); expect(c.move(a, b.x, b.y)).toBe(false); expect(c.move(a, a.x, a.y)).toBe(false); expect(c.move(a, 0, 0)).toBe(false); a.fire = 20; expect(c.move(a, x, y)).toBe(false); expect(c.at(a.x, a.y)).toBe(a)
})
