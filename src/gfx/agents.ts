import * as THREE from 'three'
import type { City } from '../sim/city'
import { toy, U } from './geo'
import { Batch } from './batch'
import { CARS } from './models'
import { ROAD_Y } from './roads'
import { WATER_Y, type World } from './world'

const D = [[1, 0], [0, 1], [-1, 0], [0, -1]]
interface Walker { i: number; a: number; b: number; p: number; v: number; off: number; life: number; age: number; tint: THREE.Color; wait: number; x: number; z: number; r: number }
interface Boat { x: number; z: number; r: number; tx: number; tz: number; v: number; kind: string; ph: number }
const MAT = toy()
const EMUS = [0x8a6f5a, 0x6e5a4c, 0xa88a6c, 0x4e443e, 0xc7a988, 0x7d8a94].map(c => new THREE.Color(c)), SAILS = [0xffffff, 0xf2715b, 0xf6cf5a, 0x7fd0cc].map(c => new THREE.Color(c))

/** Arabalar, yürüyen emular, tekneler, martılar */
export class Agents {
  group = new THREE.Group(); private cars: Walker[] = []; private emus: Walker[] = []; private boats: Boat[] = []; private b: Record<string, Batch> = {}; private tiles: number[] = []; private weights: number[] = []; private sum = 0; private gulls: { x: number; z: number; r: number; h: number; v: number; ph: number }[] = []; private walks: number[] = []
  constructor(private city: City, private world: World, private many: number) {
    for (const [k, n] of [['araba0', 60], ['araba1', 30], ['taksi', 20], ['otobus', 12], ['emu', 110], ['tekne', 14], ['yelkenli', 6], ['gemi', 3], ['marti', 16]] as const) this.b[k] = new Batch(k, MAT, this.group, n, k !== 'marti')
    for (let i = 0; i < 14; i++) this.gulls.push({ x: 0, z: 0, r: 1 + Math.random() * 1.6, h: 2.2 + Math.random() * 1.4, v: .35 + Math.random() * .25, ph: Math.random() * 7 })
    const sea = [...city.land.keys()].filter(i => city.land[i] === 0 && city.near(i).some(j => city.land[j])); this.gulls.forEach((g, i) => { const c = sea[((i >> 2) * 977 + 13) % sea.length]; g.x = c % city.n + .5; g.z = ((c / city.n) | 0) + .5 })
    this.refresh()
  }
  refresh() {
    const c = this.city; this.tiles = []; this.weights = []; this.sum = 0; for (let i = 0; i < c.road.length; i++) if (c.linked[i]) { this.tiles.push(i); this.sum += 2 + c.load[i]; this.weights.push(this.sum) }
    this.walks = this.tiles.filter(i => c.near(i).some(j => c.occ[j])); if (!this.walks.length) this.walks = this.tiles
    for (const l of [this.cars, this.emus]) for (let k = l.length - 1; k >= 0; k--) if (!c.road[l[k].i]) l.splice(k, 1)
    const want: Record<string, number> = { tekne: Math.min(12, 1 + 2 * c.list.filter(b => b.id === 'balik').length), yelkenli: Math.min(5, 1 + (c.s.tourism / 14 | 0)), gemi: Math.min(3, c.list.filter(b => b.id === 'vapur').length) }
    for (const k in want) { const l = this.boats.filter(b => b.kind === k); for (let i = l.length; i < want[k]; i++) { const p = this.sea(); if (p) this.boats.push({ x: p[0], z: p[1], r: Math.random() * 6, tx: p[0], tz: p[1], v: k === 'gemi' ? .5 : .32 + Math.random() * .15, kind: k, ph: Math.random() * 7 }) } for (let i = want[k]; i < l.length; i++) this.boats.splice(this.boats.indexOf(l[i]), 1) }
  }
  private open(x: number, z: number, r = 1) { for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { if (this.world.isLand(x + a, z + b)) return false; const i = this.city.i(Math.floor(x + a), Math.floor(z + b)); if (this.city.in(Math.floor(x + a), Math.floor(z + b)) && this.city.road[i]) return false } return true }
  private sea(from?: Boat): [number, number] | null {
    const n = this.city.n
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * 7, R = 3 + Math.random() * 8, x = from ? from.x + Math.cos(a) * R : Math.random() * (n + 6) - 3, z = from ? from.z + Math.sin(a) * R : Math.random() * (n + 6) - 3
      if (x < -5 || z < -5 || x > n + 5 || z > n + 5 || !this.open(x, z)) continue; if (!from) return [x, z]
      let ok = true; for (let t = .1; t < 1; t += .08) if (!this.open(from.x + (x - from.x) * t, from.z + (z - from.z) * t, .7)) { ok = false; break } if (ok) return [x, z]
    } return null
  }
  private spawn(car: boolean): Walker | null {
    if (!this.tiles.length) return null; let i: number
    if (car) { const w = Math.random() * this.sum; let a = 0, b = this.weights.length - 1; while (a < b) { const m = (a + b) >> 1; this.weights[m] < w ? a = m + 1 : b = m } i = this.tiles[a] } else i = this.walks[(Math.random() * this.walks.length) | 0]
    const w: Walker = { i, a: 0, b: 0, p: Math.random(), v: car ? .62 + Math.random() * .25 : .13 + Math.random() * .09, off: car ? .15 : .4, life: 25 + Math.random() * 40, age: 0, tint: car ? CARS[(Math.random() * CARS.length) | 0] : EMUS[(Math.random() * EMUS.length) | 0], wait: 0, x: 0, z: 0, r: 0 }
    w.a = this.exit(i, -1); w.b = this.exit(i, w.a); return w
  }
  private exit(i: number, a: number) {
    const c = this.city, x = i % c.n, y = (i / c.n) | 0, o: number[] = []
    for (let d = 0; d < 4; d++) { if (a >= 0 && d === (a + 2) % 4) continue; const u = x + D[d][0], v = y + D[d][1]; if (c.in(u, v) && c.road[c.i(u, v)]) { o.push(d); if (d === a) o.push(d) } }
    return o.length ? o[(Math.random() * o.length) | 0] : a >= 0 ? (a + 2) % 4 : 0
  }
  private walk(w: Walker, dt: number, car: boolean) {
    const c = this.city; w.age += dt; let sp = w.v
    if (car) { const g = c.congestion(w.i); sp *= Math.max(.22, Math.min(1, 1.45 - g * .7)); if (w.wait > 0) { w.wait -= dt; sp = 0 } }
    w.p += sp * dt; const x = w.i % c.n, y = (w.i / c.n) | 0
    if (w.p >= 1) { const u = x + D[w.b][0], v = y + D[w.b][1]; w.p -= 1; if (!c.in(u, v) || !c.road[c.i(u, v)]) { w.b = (w.b + 2) % 4; w.a = w.b; w.b = this.exit(w.i, w.a); return } w.i = c.i(u, v); w.a = w.b; w.b = this.exit(w.i, w.a) }
    const X = w.i % c.n + .5, Z = ((w.i / c.n) | 0) + .5, A = D[w.a], B = D[w.b], av = car && c.road[w.i] === 2 ? .2 : w.off, t = w.p, k = 1 - t
    const p0x = X - A[0] * .5 - A[1] * av, p0z = Z - A[1] * .5 + A[0] * av, p2x = X + B[0] * .5 - B[1] * av, p2z = Z + B[1] * .5 + B[0] * av
    let p1x: number, p1z: number; if (w.a === w.b) { p1x = (p0x + p2x) / 2; p1z = (p0z + p2z) / 2 } else if ((w.a + 2) % 4 === w.b) { p1x = X + A[0] * .55; p1z = Z + A[1] * .55 } else { p1x = X - A[1] * av - B[1] * av; p1z = Z + A[0] * av + B[0] * av }
    w.x = k * k * p0x + 2 * k * t * p1x + t * t * p2x; w.z = k * k * p0z + 2 * k * t * p1z + t * t * p2z
    w.r = Math.atan2(k * (p1x - p0x) + t * (p2x - p1x), k * (p1z - p0z) + t * (p2z - p1z))
  }
  update(dt: number, sdt: number) {
    const c = this.city, pop = c.s.pop, wantC = Math.round(Math.min(95, pop / 7 + 1.5) * this.many), wantE = Math.round(Math.min(105, pop / 4.5 + 3) * this.many)
    for (const [l, n, car] of [[this.cars, wantC, true], [this.emus, wantE, false]] as const) {
      while (l.length < n) { const w = this.spawn(car); if (!w) break; l.push(w) }
      for (let k = l.length - 1; k >= 0; k--) { const w = l[k]; if (w.age > w.life || (l.length > n && k >= n)) { const q = this.spawn(car); if (q && l.length <= n) l[k] = q; else { l.splice(k, 1); continue } } this.walk(l[k], sdt, car) }
    }
    // öndeki arabaya yaklaşınca bekle
    for (let i = 0; i < this.cars.length; i++) { const a = this.cars[i], sx = Math.sin(a.r), sz = Math.cos(a.r); for (let j = 0; j < this.cars.length; j++) if (i !== j) { const b = this.cars[j], dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > .11) continue; const f = dx * sx + dz * sz; if (f > .02 && Math.abs(dx * sz - dz * sx) < .1 && Math.cos(a.r - b.r) > .3) { a.wait = .18; break } } }
    for (const k in this.b) this.b[k].begin()
    this.cars.forEach((w, i) => { const s = Math.min(1, w.age * 2, (w.life - w.age) * 2), k = i % 11 === 5 && pop > 60 ? 'taksi' : i % 13 === 7 && c.s.covered.transit > 0 ? 'otobus' : i % 4 === 3 ? 'araba1' : 'araba0'; this.b[k].push(w.x, ROAD_Y + .002, w.z, w.r, Math.max(.01, s) * 1.08, k === 'taksi' ? TAXI : k === 'otobus' ? BUS : w.tint) })
    const T = U.uTime.value; this.emus.forEach((w, i) => { const s = Math.min(1, w.age * 2, (w.life - w.age) * 2), q = T * 9 + i; this.b.emu.push(w.x, ROAD_Y + Math.abs(Math.sin(q)) * .012, w.z, w.r, Math.max(.01, s) * (.85 + (i % 5) * .08), w.tint, Math.sin(q * 2) * .06, Math.sin(q) * .09) })
    for (const b of this.boats) {
      const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz); if (d < .4) { const p = this.sea(b); if (p) [b.tx, b.tz] = p; else { const q = this.sea(); if (q) { [b.x, b.z] = q; [b.tx, b.tz] = q } } }
      const want = Math.atan2(dx, dz); let e = want - b.r; e = Math.atan2(Math.sin(e), Math.cos(e)); b.r += Math.max(-1, Math.min(1, e * 1.5)) * dt; const v = b.v * Math.max(.1, Math.cos(e)) * dt; if (d > .4) { b.x += Math.sin(b.r) * v; b.z += Math.cos(b.r) * v }
      this.b[b.kind].push(b.x, WATER_Y - .02 + Math.sin(T * 1.4 + b.ph) * .012, b.z, b.r, b.kind === 'gemi' ? 1.1 : 1, SAILS[(b.ph * 10 | 0) % 4], Math.sin(T * 1.1 + b.ph) * .03, Math.sin(T * 1.5 + b.ph) * .05)
    }
    for (const g of this.gulls) { const a = T * g.v + g.ph; this.b.marti.push(g.x + Math.cos(a) * g.r, g.h + Math.sin(a * 1.7) * .25, g.z + Math.sin(a) * g.r, -a, 1.25, CARS[3], 0, -.35 + Math.sin(T * 7 + g.ph) * .12) }
    for (const k in this.b) this.b[k].end()
  }
  /** Teknelerin arkasındaki köpük için */
  wakes() { return this.boats }
  dispose() { for (const k in this.b) this.b[k].dispose() }
}
const TAXI = new THREE.Color(0xffc93c), BUS = new THREE.Color(0xf0a92c)
