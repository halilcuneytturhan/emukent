import { expect, it } from 'vitest'
import { City } from '../src/sim/city'
import { DEF } from '../src/sim/defs'
import { judge } from '../src/sim/jury'
import { rng } from '../src/sim/maps'
import { play } from './bot-core'
export function chapter(id: string) {
  it(id + ' bot ile bitirilebiliyor', () => {
    const at: number[] = [], c = new City(id, rng(42)), t = play(c, 3000, at), j = judge(c), s = c.s
    console.log(id, 'süre', at.join(' '), 'nüfus', s.pop | 0, 'memnun', s.happy | 0, 'para', c.money | 0, 'net', s.net.toFixed(1), 'kule', s.towers, 'yol', s.roads, 'temiz', s.clean | 0, 'akış', s.flow | 0, 'yeşil', s.green | 0, 'turizm', s.tourism | 0, 'destek', c.aid, 'ev', c.list.filter(b => DEF[b.id].cap).length, 'jüri', j.list.map(v => v.score).join('/'), j.stars, 'kalan', c.map.goals.filter((_, i) => !c.done[i]).map(g => JSON.stringify(g)).join())
    expect(c.finished).toBe(true); expect(j.avg).toBeGreaterThan(4)
  }, 60000)
}
