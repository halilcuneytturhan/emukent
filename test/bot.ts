import { expect, it } from 'vitest'
import { judge } from '../src/sim/jury'
import { rng } from '../src/sim/maps'
import { City } from '../src/sim/city'
import { DEF } from '../src/sim/defs'
/** Makul bir oyuncu gibi kent kuran bot: bölümlerin bitirilebildiğini ve dengeyi sınar. */
export function step(c: City) {
  const s = c.s, n = c.n, spare = c.money
  const cells = [...c.occ.keys()], hall = c.list[0], d0 = (i: number) => Math.hypot(i % n - hall.x, ((i / n) | 0) - hall.y)
  const g = c.activeGoals().map(i => c.map.goals[i])
  const homes = c.list.filter(b => DEF[b.id].cap)
  const line = (x: number, y: number) => (x - hall.x + 39) % 4 === 0 && c.land[c.i(x, y)] !== 1 || (y - hall.y + 37) % 3 === 0
  const free = cells.filter(i => c.land[i] !== 0 && c.land[i] !== 4 && !c.occ[i] && !c.road[i])
  const best = (id: string, score: (x: number, y: number) => number) => {
    let b = -1e9, at = -1
    const z = DEF[id].size
    for (const i of free) { const x = i % n, y = (i / n) | 0; let bad = false; for (let q = 0; q < z * z; q++) if (line(x + q % z, y + ((q / z) | 0))) bad = true
      if (bad || c.check(id, x, y)) continue; const v = score(x, y); if (v > b) { b = v; at = i } }
    return at < 0 ? false : !!c.place(id, at % n, (at / n) | 0)
  }
  /** yer yoksa küçük evleri yıkıp yerine kurar */
  const force = (id: string, score: (x: number, y: number) => number) => {
    if (best(id, score)) return true; const d = DEF[id]; let b = -1e9, at = -1
    for (const i of cells) { const x = i % n, y = (i / n) | 0; let ok = true, lose = 0
      for (let q = 0; q < d.size ** 2; q++) { const a = x + q % d.size, e = y + ((q / d.size) | 0), h = c.at(a, e); if (!c.in(a, e) || line(a, e) && !d.coast || c.road[c.i(a, e)] || c.land[c.i(a, e)] === 0 || c.land[c.i(a, e)] === 4 || h && h.id !== 'ev') { ok = false; break } if (h) lose += h.pop }
      if (!ok || !c.rim(x, y, d.size).some(j => c.road[j]) || d.coast && !c.rim(x, y, d.size).some(j => c.land[j] === 0)) continue
      const v = score(x, y) - lose * 3; if (v > b && (v > 0 || g.some(k => k.k === 'build' && k.id === id))) { b = v; at = i } }
    if (at < 0) return false; const x = at % n, y = (at / n) | 0
    for (let q = 0; q < d.size ** 2; q++) if (c.at(x + q % d.size, y + ((q / d.size) | 0))) c.demolish(x + q % d.size, y + ((q / d.size) | 0))
    return !!c.place(id, x, y)
  }
  const near = (x: number, y: number) => -Math.hypot(x - hall.x, y - hall.y)
  const cover = (f: string, r: number) => (x: number, y: number) => homes.reduce((a, h) => a + (Math.hypot(h.x - x, h.y - y) <= r && !(c.field as any)[f][c.i(h.x, h.y)] ? 1 + h.pop * .2 : 0), 0) * 10 + near(x, y) * .1
  const farHomes = (x: number, y: number) => Math.min(9, ...homes.map(h => Math.hypot(h.x - x, h.y - y))) * 3 + near(x, y) * .4
  const can = (id: string) => c.unlocked(id) && spare >= DEF[id].cost + 20
  for (const k of g) if (k.k === 'build' && c.goalValue(k) < k.n && can(k.id)) { const d = DEF[k.id]; const f = d.cover && Object.keys(d.cover)[0]; if (force(k.id, f ? cover(f, d.cover![f as 'green']!) : farHomes)) return }
  if (c.avenue && c.t % 6 === 0) { const jam = cells.filter(i => c.road[i] === 1 && c.congestion(i) > .7); if (jam.length && spare > 150) { c.drawRoad(jam.slice(0, 5).map(i => [i % n, (i / n) | 0]), 2) } }
  const pick = (ids: string[], f: (x: number, y: number) => number) => { for (const id of ids) if (can(id) && force(id, f)) return true; return false }
  if (s.powerMake < s.powerUse + 4) { if (pick(['gunes', 'ruzgar'], farHomes)) return; if (spare < 150) return }
  if (s.waterMake < s.waterUse + 4) { if (pick(['aritma', 'sukulesi'], farHomes)) return; if (spare < 150) return }
  if (s.jobs < s.workers + 5 && pick(s.pop > 500 ? ['teknopark', 'ofis', 'carsi', 'atolye', 'sera', 'dukkan'] : ['ofis', 'balik', 'dukkan', 'sera'], cover('shop', 5))) return
  const need = (f: 'green' | 'school' | 'health' | 'fire' | 'culture' | 'transit' | 'shop', ids: string[], min: number) => s.pop > min && s.covered[f] < .93 && ids.some(id => can(id) && force(id, cover(f, DEF[id].cover![f]!)))
  if (need('green', ['park'], 12) || need('school', ['okul'], 35) || need('transit', ['vapur', 'durak'], 90) || need('health', ['hastane', 'klinik'], 130) || need('culture', ['kutuphane', 'meydan'], 70) || need('fire', ['itfaiye'], 80) || need('shop', ['dukkan'], 20)) return
  if (s.clean < 85 && pick(['geridonusum', 'koru'], (x, y) => c.dirt[c.i(x, y)])) return
  const dirty = c.list.find(b => ['fabrika', 'termik'].includes(b.id)); if (dirty && (dirty.id === 'fabrika' ? s.jobs - 60 > s.workers : s.powerMake - 90 > s.powerUse)) { c.demolish(dirty.x, dirty.y); return }
  if (s.happy > 60 && s.pop > 100 && pick(['otel', 'donmedolap', 'saat'], cover('culture', 6))) return
  if (s.cap < s.pop * 1.25 + 14 || s.net > 0 && spare > 500) { if (can('ev') && best('ev', (x, y) => near(x, y) - c.dirt[c.i(x, y)] * 4 + (c.field.green[c.i(x, y)] ? 3 : 0) + (c.field.school[c.i(x, y)] ? 2 : 0))) return }
  // yer kalmadıysa yol uzat: 3 aralıklı ızgara
  if (spare > 60 && !free.some(i => !line(i % n, (i / n) | 0) && !c.check('ev', i % n, (i / n) | 0))) {
    let b = 1e9, at = -1
    for (const i of cells) { const x = i % n, y = (i / n) | 0; if (c.road[i] || c.roadCost(x, y, 1) < 0 || !line(x, y) && c.land[i] !== 0) continue; if (!c.near(i).some(j => c.linked[j])) continue; const v = d0(i) + (c.land[i] === 0 ? 9 : 0); if (v < b) { b = v; at = i } }
    if (at >= 0) c.drawRoad([[at % n, (at / n) | 0]], 1)
  }
}
export function play(c: City, max: number, at: number[] = []) { let t = 0; while (t < max && !c.finished) { step(c); if (t % 2) step(c); if (c.card) c.choose(0); for (const b of c.list) if (b.fire) c.douse(b); c.tick(); for (const e of c.events) if (e.k === 'goal') c.map.goals.length && at.push(t); c.events = []; t++ } return t }

export function chapter(id: string) {
  it(id + ' bot ile bitirilebiliyor', () => {
    const at: number[] = [], c = new City(id, rng(42)), t = play(c, 3000, at), j = judge(c), s = c.s
    console.log(id, 'süre', at.join(' '), 'nüfus', s.pop | 0, 'memnun', s.happy | 0, 'para', c.money | 0, 'net', s.net.toFixed(1), 'kule', s.towers, 'yol', s.roads, 'temiz', s.clean | 0, 'akış', s.flow | 0, 'yeşil', s.green | 0, 'turizm', s.tourism | 0, 'destek', c.aid, 'ev', c.list.filter(b => DEF[b.id].cap).length, 'jüri', j.list.map(v => v.score).join('/'), j.stars, 'kalan', c.map.goals.filter((_, i) => !c.done[i]).map(g => JSON.stringify(g)).join())
    expect(c.finished).toBe(true); expect(j.avg).toBeGreaterThan(4)
  }, 60000)
}
