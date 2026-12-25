import type { City } from './city'
import { DEF, ROAD_COST, type Field } from './defs'
import { FOREST, ROCK, SEA } from './maps'
type P = [number, number]
/** Yapı için en iyi yer: yakın, işe yarayan, evleri kirletmeyen. Uygun yer yoksa null. */
export function site(c: City, id: string, x: number, y: number): P | null {
  const d = DEF[id], z = d.size, homes = c.list.filter(b => DEF[b.id].cap), cover = d.cover ? Object.entries(d.cover) as [Field, number][] : [], dirty = (d.pollution ?? 0) > 0, hubs = d.hub ? c.list.filter(b => b.id === 'belediye' || DEF[b.id].hub) : null
  // yakında ısrar et: ekranın gösterdiği yerden çok uzağa ancak belirgin bir yarar varsa gider
  const wide = open(c), grow = new Set<number>(); for (let k = 0; k < c.n * c.n; k++) if (c.linked[k]) for (const j of c.near(k)) if (!c.road[j] && c.land[j] !== SEA && c.roadCost(j % c.n, (j / c.n) | 0, 1) > 0 && wide.has(j)) grow.add(j)
  let b = -1e9, r: P | null = null
  for (let j = 0; j < c.n; j++) for (let i = 0; i < c.n; i++) {
    const w = c.check(id, i, j); if (w && w !== 'money') continue
    let v = -Math.hypot(i - x, j - y) * .5, shut = false, eat = 0, hit = !cover.length || !homes.length; const k = c.i(i, j)
    for (const h of homes) { const q = Math.hypot(h.x - i, h.y - j); for (const [f, rad] of cover) if (q <= rad) { hit = true; v += c.field[f][c.i(h.x, h.y)] ? .3 : 1 + h.pop * .15 } if (dirty) v -= Math.max(0, 6 - q) * .8 }
    if (!hit) v -= 12
    if (hubs) v += Math.min(14, ...hubs.map(b => Math.hypot(b.x - i, b.y - j))) // istasyonlar kente yayılsın
    if (d.cap) { v -= c.dirt[k] * 5; for (const f of ['green', 'school', 'shop', 'health', 'culture', 'transit'] as Field[]) if (c.field[f][k]) v += .5 }
    for (let q = 0; q < z * z; q++) { const a = i + q % z, e = j + ((q / z) | 0); if (c.land[c.i(a, e)] === FOREST) v -= 1.2; if (plugs(c, a, e)) shut = true; if (grow.has(c.i(a, e))) eat++ }
    if (shut || (eat && grow.size - eat < 3)) continue // yolun büyüyeceği yer açık kalsın
    if (v > b) { b = v; r = [i, j] }
  } return r
}
/** Yolun büyüyebileceği araziler: 12 kareden küçük, dört yanı kapalı cepler sayılmaz (hepsi küçükse hepsi sayılır). */
function open(c: City) {
  const seen = new Uint8Array(c.n * c.n), all: number[][] = [], ok = (k: number) => !seen[k] && !c.road[k] && !c.occ[k] && c.land[k] !== SEA && c.land[k] !== ROCK
  for (let k = 0; k < c.n * c.n; k++) if (ok(k)) { const q = [k]; seen[k] = 1; for (let h = 0; h < q.length; h++) for (const j of c.near(q[h])) if (ok(j)) { seen[j] = 1; q.push(j) } all.push(q) }
  const big = all.filter(q => q.length >= 12); return new Set((big.length ? big : all).flat())
}
/** Bu kareye yapı koymak çıkmaz bir yolun ucunu kapatır mı? */
function plugs(c: City, x: number, y: number) {
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = y + b; if (!c.in(u, v) || !c.road[c.i(u, v)]) continue; const n = c.near(c.i(u, v)).filter(i => c.road[i]); if (n.length === 1 && n[0] === c.i(u + a, v + b)) return true } return false
}
/** Yapıya yer açacak yol uzatması. Önce en çok arsa açan düz parça, olmazsa en kısa yol (gerekirse köprüyle). */
export function roadPlan(c: City, id: string, x: number, y: number): P[] | null {
  const d = DEF[id], z = d.size, n = c.n
  const open = (i: number, j: number, no: Set<number>) => { for (let q = 0; q < z * z; q++) { const a = i + q % z, e = j + ((q / z) | 0); if (!c.in(a, e)) return false; const k = c.i(a, e), l = c.land[k]; if (l === SEA || l === ROCK || c.occ[k] || c.road[k] || no.has(k)) return false } return !d.coast || c.rim(i, j, z).some(k => c.land[k] === SEA) }
  const gain = (cells: P[]) => { const no = new Set(cells.map(([a, b]) => c.i(a, b))), got = new Set<number>(); for (const [a, b] of cells) for (let j = b - z; j <= b + 1; j++) for (let i = a - z; i <= a + 1; i++) { const k = j * 99 + i; if (got.has(k) || !open(i, j, no)) continue; const rim = c.rim(i, j, z); if (rim.some(q => no.has(q)) && !rim.some(q => c.road[q])) got.add(k) } return got.size }
  let best = 0, r: P[] | null = null
  if (!d.coast) for (let k = 0; k < n * n; k++) if (c.linked[k]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const cells: P[] = []; let cost = 0
    for (let q = 1; q <= 5; q++) { const u = k % n + a * q, v = ((k / n) | 0) + b * q, w = c.roadCost(u, v, 1); if (w <= 0 || c.land[c.i(u, v)] === SEA) break; cells.push([u, v]); cost += w; if (q < 3) continue; const g = gain(cells), s = g * 10 / (cost + 20) - Math.hypot(u - x, v - y) * .06; if (g && s > best) { best = s; r = [...cells] } }
  }
  return r ?? path(c, gain, false) ?? path(c, gain, true)
}
/** Yol geçsin diye kaldırılabilecek tek karelik yapı */
const spare = (c: City, k: number) => { const b = c.at(k % c.n, (k / c.n) | 0); return !!b && ['ev', 'park', 'koru'].includes(b.id) }
/** Yeni arsa açan en kısa yol: kara 1, orman 2, köprü 6. Kent kendi çevresini kapattıysa (`breach`) ev ya da parkın içinden geçit açar: 12. */
function path(c: City, gain: (cells: P[]) => number, breach: boolean): P[] | null {
  const n = c.n
  const D = new Float32Array(n * n).fill(1e9), from = new Int32Array(n * n).fill(-1), done = new Uint8Array(n * n), wait: number[][] = [[]]; for (let k = 0; k < n * n; k++) if (c.linked[k]) { D[k] = 0; wait[0].push(k) }
  // bedeller küçük tam sayı: her uzaklığın kendi sırası var, büyük haritada bütün karolar her adımda taranmaz
  for (let d = 0; d < wait.length; d++) for (let h = 0; h < (wait[d]?.length ?? 0); h++) {
    const k = wait[d][h]; if (done[k]) continue; done[k] = 1
    if (!c.road[k]) { const cells: P[] = []; for (let q = k; q >= 0 && !c.linked[q]; q = from[q]) cells.unshift([q % n, (q / n) | 0]); if (gain(cells)) return cells }
    for (const j of c.near(k)) { if (done[j]) continue; const cut = breach && !c.road[j] && spare(c, j), w = c.road[j] || cut ? 0 : c.roadCost(j % n, (j / n) | 0, 1); if (w < 0) continue; const e = D[k] + (c.road[j] ? 0 : cut ? 12 : c.land[j] === SEA ? 6 : c.land[j] === FOREST ? 2 : 1); if (e < D[j]) { D[j] = e; from[j] = k; (wait[e] ??= []).push(j) } }
  } return null
}
/** Çizilen yolun önündeki kaldırılacak yapı sayısı */
export const inWay = (c: City, cells: P[]) => cells.filter(([x, y]) => spare(c, c.i(x, y))).length
/** Hazır çizimdeki bir karenin fiyatı; geçit açılacak kare düz yol sayılır. */
export const planCost = (c: City, x: number, y: number, kind: 1 | 2) => spare(c, c.i(x, y)) ? ROAD_COST : c.roadCost(x, y, kind)
/** Hazır çizimi döşer; önündeki ev ya da parkı kaldırır. Para yetmiyorsa hiçbir şeye dokunmaz. */
export function lay(c: City, cells: P[], kind: 1 | 2) { if (inWay(c, cells) && cells.reduce((a, [x, y]) => a + Math.max(0, planCost(c, x, y, kind)), 0) > c.money) return 0; for (const [x, y] of cells) if (spare(c, c.i(x, y))) c.demolish(x, y); return c.drawRoad(cells, kind) }
/** Bulvara çevrilecek en sıkışık yol parçası (belediyeye doğru bitişik kareler). */
export function widenPlan(c: City, max = 8): P[] | null {
  let top = -1; for (let k = 0; k < c.n * c.n; k++) if (c.road[k] === 1 && !c.occ[k] && c.linked[k] && c.congestion(k) > .55 && (top < 0 || c.congestion(k) > c.congestion(top))) top = k
  if (top < 0) return null
  const got = [top], next = () => { let b = -1; for (const g of got) for (const j of c.near(g)) if (c.road[j] === 1 && !c.occ[j] && !got.includes(j) && c.congestion(j) > .45 && (b < 0 || c.congestion(j) > c.congestion(b))) b = j; return b }
  while (got.length < max) { const b = next(); if (b < 0) break; got.push(b) } return got.map(k => [k % c.n, (k / c.n) | 0])
}
/** Arazi bittiyse: yerine kurulabilecek küçük ev(ler). Yeni yapı, yıkılandan çok kişiye yaramalı. Hedefteki yapı için küçük ev kalmadıysa apartman ve kule de feda edilir. */
export function swapSite(c: City, id: string, x: number, y: number): P | null {
  return swapAt(c, id, x, y, 0) ?? (c.goals.some((g, i) => !c.done[i] && g.k === 'build' && g.id === id && c.goalValue(g) < g.n) ? swapAt(c, id, x, y, 2) : null)
}
function swapAt(c: City, id: string, x: number, y: number, lvl: number): P | null {
  const d = DEF[id], z = d.size; if (d.cap || !c.unlocked(id) || (d.unique && c.list.some(b => b.id === id))) return null
  const homes = c.list.filter(b => DEF[b.id].cap), cover = d.cover ? Object.entries(d.cover) as [Field, number][] : []; let b = -1e9, r: P | null = null
  for (let j = 0; j < c.n; j++) for (let i = 0; i < c.n; i++) {
    let n = 0, lost = 0, ok = true; for (let q = 0; q < z * z && ok; q++) { const a = i + q % z, e = j + ((q / z) | 0); if (!c.in(a, e)) { ok = false; break } const k = c.i(a, e), h = c.at(a, e); if (c.road[k] || c.land[k] === SEA || c.land[k] === ROCK || (h && (h.id !== 'ev' || h.lvl > lvl))) ok = false; else if (h) { n++; lost += h.pop } }
    if (!ok || !n) continue; const rim = c.rim(i, j, z); if ((!d.free && !rim.some(k => c.linked[k])) || (d.coast && !rim.some(k => c.land[k] === SEA))) continue
    let v = -Math.hypot(i - x, j - y) * .1 - lost * 1.2; for (const h of homes) { const q = Math.hypot(h.x - i, h.y - j); for (const [f, rad] of cover) if (q <= rad && !c.field[f][c.i(h.x, h.y)]) v += 1 + h.pop * .3; if (d.pollution) v -= Math.max(0, 6 - q) * .8 }
    if (v > b) { b = v; r = [i, j] }
  } return r
}
/** Küçük evleri kaldırıp yerine kurar. */
export function swap(c: City, id: string, x: number, y: number) {
  const z = DEF[id].size, back = new Set<object>(); let gain = 0; for (let q = 0; q < z * z; q++) { const a = x + q % z, e = y + ((q / z) | 0), h = c.at(a, e); if (h && !back.has(h)) { back.add(h); gain += c.refund(a, e) } }
  if (c.money + gain < c.costOf(id, x, y)) return false
  for (let q = 0; q < z * z; q++) { const a = x + q % z, e = y + ((q / z) | 0); if (c.at(a, e)?.id === 'ev') c.demolish(a, e) } return !!c.place(id, x, y)
}
/** Boş arazi oranı (0-1) */
export function freeLand(c: City) { let free = 0, land = 0; for (let k = 0; k < c.land.length; k++) if (c.land[k] !== SEA && c.land[k] !== ROCK) { land++; if (!c.occ[k] && !c.road[k]) free++ } return land ? free / land : 0 }
/** Hizmeti bekleyen ev var ama bu yer hiçbirine ulaşmıyor mu? */
function idle(c: City, id: string, [x, y]: P) {
  const d = DEF[id]; if (!d.cover) return false; const z = d.size - 1; let wait = false
  for (const h of c.list) if (DEF[h.id].cap) for (const [f, r] of Object.entries(d.cover) as [Field, number][]) if (!c.field[f][c.i(h.x, h.y)]) { wait = true; if (Math.hypot(Math.max(x - h.x, 0, h.x - x - z), Math.max(y - h.y, 0, h.y - y - z)) <= r) return false }
  return wait
}
/** Bir öneriyi hayata geçirmenin en iyi yolu: boş yer, yol uzatma ya da küçük bir evin yeri. */
export function place(c: City, id: string, x: number, y: number): { k: 'site' | 'swap'; at: P } | { k: 'road'; cells: P[] } | null {
  const at = site(c, id, x, y); if (at && !idle(c, id, at)) return { k: 'site', at }
  // boş yer hizmeti bekleyen kimseye ulaşmıyor: küçük bir evin yeri daha çok işe yarar
  if (at) { const sw = swapSite(c, id, x, y); return sw && !idle(c, id, sw) ? { k: 'swap', at: sw } : { k: 'site', at } }
  const tight = freeLand(c) < .4, sw = tight ? swapSite(c, id, x, y) : null; if (sw) return { k: 'swap', at: sw }
  const cells = roadPlan(c, id, x, y); if (cells) return { k: 'road', cells }
  const s2 = tight ? null : swapSite(c, id, x, y); return s2 ? { k: 'swap', at: s2 } : null
}
