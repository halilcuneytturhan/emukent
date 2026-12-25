import { expect, it } from 'vitest'
import { City } from '../src/sim/city'
import { rng } from '../src/sim/maps'
const make = () => { const c = new City('serbest', rng(1)); c.money = 1e5; const [x, y] = c.map.hall; c.drawRoad(Array.from({ length: 12 }, (_, k) => [x + 3 + k, y + 2] as [number, number]), 1); c.events = []; return { c, x: x + 5, y: y + 2 } }
it('sürüklenen yollar ve yapılar birlikte yıkılır, iade tek tek yıkmakla aynıdır', () => {
  const { c, x, y } = make(), e = c.place('ev', x, y + 1)!, f = c.place('ciftlik', x + 1, y + 1)!; expect(e && f).toBeTruthy(); c.events = []
  const cells: [number, number][] = [[x, y + 1], [x + 1, y + 1], [x + 2, y + 1], [x + 2, y], [x + 1, y], [x + 1, y]], one = c.refund(x, y + 1) + c.refund(x + 1, y + 1) + 2 * c.refund(x + 1, y), m = c.money
  const r = c.razable(cells); expect([r.roads.length, r.builds.length, r.refund]).toEqual([2, 2, one]); expect(c.raze(cells)).toBe(4)
  expect(c.money).toBe(m + one); expect(c.at(x, y + 1) ?? c.at(x + 2, y + 2)).toBeUndefined(); expect(c.road[c.i(x + 1, y)]).toBe(0); expect(c.road[c.i(x, y)]).toBe(1); expect(c.events.filter(q => q.k === 'demolish').length).toBe(4)
})
it('belediye, boş yer ve harita dışı yıkılmaz', () => { const { c } = make(), m = c.money, h = c.list[0]; expect(c.raze([[h.x, h.y], [-1, 5], [c.n, c.n], [h.x - 4, h.y - 4]])).toBe(0); expect(c.demolish(h.x, h.y)).toBe(false); expect(c.list[0]).toBe(h); expect(c.money).toBe(m) })
