import type { T2 } from '../i18n'
import { CARDS, type Card, type Effect, type ModK } from './cards'
import { AVENUE_CAP, AVENUE_COST, AVENUE_UNLOCK, BRIDGE_COST, CLEAR_COST, DEF, DEFS, RANKS, ROAD_CAP, ROAD_COST, UP_GAIN, UP_KEEP, upCost, upgradable, type Def, type Field } from './defs'
import { buildTerrain, FOREST, GRASS, MAPS, ROCK, SAND, SEA, type Goal, type MapDef } from './maps'

export interface Building {
  uid: number; id: string; x: number; y: number; lvl: number; max: number; pop: number; happy: number
  link: boolean; fire: number; up: number; v: number
}
export type Why = 'power' | 'water' | 'work' | 'shop' | 'green' | 'school' | 'health' | 'culture' | 'transit' | 'sea' | 'dirt' | 'jam' | 'tax' | 'crowd' | 'mood'
export const WHY: Record<Why, T2> = {
  power: ['Elektrik', 'Power'], water: ['Su', 'Water'], work: ['İş olanağı', 'Jobs'], shop: ['Alışveriş', 'Shopping'], green: ['Yeşil alan', 'Green space'],
  school: ['Okul', 'School'], health: ['Sağlık', 'Health care'], culture: ['Kültür', 'Culture'], transit: ['Toplu taşıma', 'Public transport'], sea: ['Deniz manzarası', 'Sea view'],
  dirt: ['Hava kirliliği', 'Pollution'], jam: ['Trafik', 'Traffic'], tax: ['Vergi', 'Tax'], crowd: ['Artan beklenti', 'Rising expectations'], mood: ['Kentin havası', 'City mood'],
}
export interface Stats {
  pop: number; cap: number; happy: number; jobs: number; workers: number
  powerUse: number; powerMake: number; waterUse: number; waterMake: number
  tax: number; work: number; tourIncome: number; upkeep: number; net: number
  tourism: number; clean: number; flow: number; green: number; towers: number; roads: number
  covered: Record<Field, number>
}
export type Ev =
  | { k: 'build' | 'grow' | 'upgrade' | 'fire' | 'saved' | 'burnt' | 'demolish' | 'move'; x: number; y: number; size: number; id: string }
  | { k: 'goal'; i: number; n: number } | { k: 'goals' } | { k: 'unlock'; id: string } | { k: 'rank'; i: number } | { k: 'card' } | { k: 'aid'; n: number } | { k: 'poor' } | { k: 'road'; n: number }
export interface Save {
  v: 1; map: string; t: number; money: number; taxLvl: number; peak: number; done: boolean[]; b: [string, number, number, number, number, number, number][]
  roads: string; land: string; mods: Mod[]; cardT: number; card: string | null; seen: string[]; at: number; judged: boolean; aid: number; tasks?: { g: Goal[]; t: number[]; n: number }; stage?: number
}
export interface Mod { k: ModK; v: number; t: number }

export const FIELDS: Field[] = ['green', 'school', 'health', 'fire', 'culture', 'transit', 'shop']
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const
export const TAX = [.03, .05, .072]
const GROW_HAPPY = [62, 76]
/** Dolu evin bir kat daha çıkması için beklediği saniye (apartman, kule); üstüne eve göre 0-20 */
const GROW_WAIT = [22, 70]
/** Kaç nüfus artışı fiyatları başlangıç fiyatı kadar artırır */
const LAND = 350, LAND_FREE = 600
/** Çevrimdışı gelirde 2 saatten sonrasının oranı */
const LATE = .02
export const LVL_USE = [1, 2.4, 5]
export const NAMES_LVL: T2[] = [['Ev', 'House'], ['Apartman', 'Apartment'], ['Kule', 'Tower']]
export const REASON = {
  land: ['Buraya yapılamaz', 'Cannot build here'], full: ['Burası dolu', 'This spot is taken'], road: ['Bir yola komşu olmalı', 'Must be next to a road'],
  coast: ['Deniz kıyısında olmalı', 'Must be on the shore'], money: ['Bütçe yetmiyor', 'Not enough money'], unique: ['Kentte bir tane olabilir', 'Only one per city'], lock: ['Henüz açılmadı', 'Not unlocked yet'],
} satisfies Record<string, T2>
export type Reason = keyof typeof REASON
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

export class City {
  readonly map: MapDef; readonly n: number
  land: Uint8Array; road: Uint8Array; occ: Int32Array
  list: Building[] = []; private byUid = new Map<number, Building>(); private uid = 1
  money: number; taxLvl = 1; t = 0; peak = 0; done: boolean[]; judged = false; aid = 0
  /** Bitirilen aşama sayısı (0-3). Üçüncüden sonra kent, Serbest Kent gibi bitmeyen görevlerle sürer. */
  stage = 0
  /** Başkanlık seviyesinden gelen kalıcı gelir payı (0,05 = %5) */
  bonus = 0
  /** Aşamanın hedefleri; Serbest Kent'te ve üç aşaması biten kentte sürekli yenilenen üç görev */
  goals: Goal[]; private taskT = [0, 0, 0]; tasks = 0
  mods: Mod[] = []; cardT = 70; card: Card | null = null; seen: string[] = []
  field: Record<Field, Float32Array>; dirt: Float32Array; load: Float32Array; jam: Float32Array; linked: Uint8Array
  s: Stats; events: Ev[] = []; private dirty = true; private forest0: number; private broke = 0
  /** her görünür değişiklikte artar; sahne bununla yenilenir */
  rev = 1

  constructor(mapId: string, public rnd: () => number = Math.random) {
    this.map = MAPS.find(m => m.id === mapId)!; const n = this.n = this.map.n, k = n * n
    this.land = buildTerrain(this.map); this.road = new Uint8Array(k); this.occ = new Int32Array(k)
    this.forest0 = Math.max(1, this.land.reduce((a, v) => a + +(v === FOREST), 0))
    this.money = this.map.money; this.goals = []; this.done = []; this.setGoals()
    this.field = Object.fromEntries(FIELDS.map(f => [f, new Float32Array(k)])) as Record<Field, Float32Array>
    this.dirt = new Float32Array(k); this.load = new Float32Array(k); this.jam = new Float32Array(k); this.linked = new Uint8Array(k)
    this.s = { pop: 0, cap: 0, happy: 60, jobs: 0, workers: 0, powerUse: 0, powerMake: 0, waterUse: 0, waterMake: 0, tax: 0, work: 0, tourIncome: 0, upkeep: 0, net: 0, tourism: 0, clean: 100, flow: 100, green: 100, towers: 0, roads: 0, covered: Object.fromEntries(FIELDS.map(f => [f, 0])) as Record<Field, number> }
    const [hx, hy] = this.map.hall
    this.put('belediye', hx, hy)
    // önce bütün yapılar, sonra yollar: yol bir evin altında kalmasın
    for (const p of this.map.pre ?? []) this.put(p.id, p.x, p.y)
    for (let x = hx - 1; x <= hx + 2; x++) this.layPre(x, hy + 2)
    for (const p of this.map.pre ?? []) this.linkPre(p.x, p.y, DEF[p.id].size)
    for (const b of this.list) if (DEF[b.id].cap) b.pop = 5
    this.refresh(); this.measure()
  }

  // ---- kurulum yardımcıları
  private layPre(x: number, y: number) { const i = this.i(x, y); if (this.in(x, y) && !this.occ[i] && this.land[i] !== ROCK && this.land[i] !== SEA) { this.road[i] = 1; if (this.land[i] === FOREST) this.land[i] = GRASS } }
  /** hazır yapıyı en kısa yoldan mevcut yola bağlar */
  private linkPre(x: number, y: number, size: number) {
    const from = new Map<number, number>(), q: number[] = []
    for (const i of this.rim(x, y, size)) if (this.road[i]) return; else if (!this.occ[i] && this.land[i] !== SEA && this.land[i] !== ROCK) { from.set(i, -1); q.push(i) }
    for (let h = 0; h < q.length; h++) {
      const i = q[h]; if (this.road[i]) { let c = i; while (c !== -1) { this.layPre(c % this.n, (c / this.n) | 0); c = from.get(c)! } return }
      for (const j of this.near(i)) if (!from.has(j) && !this.occ[j] && this.land[j] !== SEA && this.land[j] !== ROCK) { from.set(j, i); q.push(j) }
    }
  }
  i(x: number, y: number) { return y * this.n + x }
  in(x: number, y: number) { return x >= 0 && y >= 0 && x < this.n && y < this.n }
  near(i: number) { const x = i % this.n, y = (i / this.n) | 0, o: number[] = []; for (const [a, b] of DIR) if (this.in(x + a, y + b)) o.push(this.i(x + a, y + b)); return o }
  /** yapının dört kenarına komşu karolar */
  rim(x: number, y: number, size: number) {
    const o: number[] = []
    for (let k = 0; k < size; k++) for (const [a, b] of [[x + k, y - 1], [x + k, y + size], [x - 1, y + k], [x + size, y + k]]) if (this.in(a, b)) o.push(this.i(a, b))
    return o
  }
  at(x: number, y: number) { return this.in(x, y) ? this.byUid.get(this.occ[this.i(x, y)]) : undefined }
  get(uid: number) { return this.byUid.get(uid) }
  private put(id: string, x: number, y: number): Building {
    const s = DEF[id].size, b: Building = { uid: this.uid++, id, x, y, lvl: 0, max: (DEF[id].cap?.length ?? 3) - 1, pop: 0, happy: 60, link: false, fire: 0, up: 0, v: (this.rnd() * 1e6) | 0 }
    for (let j = 0; j < s; j++) for (let k = 0; k < s; k++) { const i = this.i(x + k, y + j); this.occ[i] = b.uid; if (this.land[i] === FOREST) this.land[i] = GRASS }
    this.list.push(b); this.byUid.set(b.uid, b); this.touch(); return b
  }
  private touch() { this.dirty = true; this.rev++ }

  // ---- aşamalar
  /** Hedefler sürekli yenileniyor mu? */
  get endless() { return !!this.map.sandbox || this.stage >= 3 }
  /** Jüri aşamayı geçirdi: sıradaki hedefler gelir. */
  advance() {
    if (this.endless) return; this.stage++; this.judged = false; this.setGoals()
    if (this.endless) for (let i = 0; i < 3; i++) this.goals[i] = this.task(i)
  }
  private setGoals() {
    this.taskT = [0, 0, 0]
    this.goals = this.endless ? [{ k: 'pop', n: 50 }, { k: 'build', id: 'park', n: 2 }, { k: 'build', id: 'okul', n: 1 }] : this.stage ? this.map.more![this.stage - 1] : this.map.goals
    this.done = this.goals.map(() => false)
  }

  // ---- geliştirme
  /** Kentte yapıların çıkabileceği en üst seviye: 2. aşamada bir, 3. aşamada iki kez geliştirilir. */
  get upMax() { return this.map.sandbox ? this.peak >= 400 ? 2 : this.peak >= 120 ? 1 : 0 : Math.min(2, this.stage) }
  /** Geliştirme fiyatı; geliştirilemiyorsa 0 */
  upPrice(b: Building) { const d = DEF[b.id]; return upgradable(d) && b.lvl < this.upMax ? this.worth(upCost(d, b.lvl)) : 0 }
  upgrade(b: Building) {
    const n = this.upPrice(b); if (!n || n > this.money || b.fire || !b.link) return false
    this.money -= n; b.lvl++; this.touch(); this.events.push({ k: 'upgrade', x: b.x, y: b.y, size: DEF[b.id].size, id: b.id }); this.refresh(); this.measure(); return true
  }
  /** Yapılan geliştirmelerin toplamı */
  get upgrades() { return this.list.reduce((a, b) => a + (upgradable(DEF[b.id]) ? b.lvl : 0), 0) }

  // ---- oyuncu eylemleri
  /** Oyuncu Başkan Üyesi mi: özel süsler yalnız üyede kurulur, kurulmuş olan kalır */
  vip = false
  unlocked(id: string) { return DEF[id].vip ? this.vip : !!this.map.sandbox || this.peak + this.map.head >= DEF[id].unlock }
  get avenue() { return !!this.map.sandbox || this.peak + this.map.head >= AVENUE_UNLOCK }
  /** Arsa değeri: fiyatlar kentle birlikte artar, para büyük kentte de anlamını korur. İlk aşamada en çok %25: orada pahalı hedefe birikemeyen oyuncu tıkanıyordu. */
  get landValue() {
    const b = this.base, p = this.peak; if (this.map.sandbox) return Math.min(8, 1 + Math.max(0, p - b) / LAND_FREE)
    return Math.min(8, 1 + .25 * Math.max(0, Math.min(1, (p / b - .3) / .7)) + (this.stage ? Math.max(0, p - b) / LAND : 0))
  }
  private get base() { return this.map.goals.reduce((a, g) => g.k === 'pop' ? Math.max(a, g.n) : a, 0) || 600 }
  private worth(n: number) { const v = n * this.landValue; return v < 1000 ? Math.round(v / 5) * 5 : Math.round(v / 50) * 50 }
  /** Yapının bugünkü fiyatı */
  price(id: string) { return this.landValue > 1 ? this.worth(DEF[id].cost) : DEF[id].cost }
  costOf(id: string, x: number, y: number) {
    let c = this.price(id); const s = DEF[id].size
    if (id !== 'koru') for (let j = 0; j < s; j++) for (let k = 0; k < s; k++) if (this.in(x + k, y + j) && this.land[this.i(x + k, y + j)] === FOREST) c += CLEAR_COST
    return c
  }
  check(id: string, x: number, y: number): Reason | null {
    const d = DEF[id]
    if (!this.unlocked(id)) return 'lock'
    if (d.unique && this.list.some(b => b.id === id)) return 'unique'
    const why = this.fits(id, x, y); if (why) return why
    return this.money < this.costOf(id, x, y) ? 'money' : null
  }
  /** Yer uygun mu? Taşınan yapının kendi karoları (`own`) boş sayılır. */
  fits(id: string, x: number, y: number, own = 0): Reason | null {
    const d = DEF[id]; let coast = false
    for (let j = 0; j < d.size; j++) for (let k = 0; k < d.size; k++) {
      if (!this.in(x + k, y + j)) return 'land'
      const i = this.i(x + k, y + j), l = this.land[i]
      if (l === SEA || l === ROCK || (id === 'koru' && l === FOREST)) return 'land'
      if ((this.occ[i] && this.occ[i] !== own) || this.road[i]) return 'full'
    }
    const rim = this.rim(x, y, d.size); coast = rim.some(i => this.land[i] === SEA)
    if (d.coast && !coast) return 'coast'
    if (!d.free && !rim.some(i => this.road[i])) return 'road'
    return null
  }
  /** Yapıyı ücretsiz taşır; oturanlar, seviye ve kat izni korunur. Belediye ve yanan yapı taşınmaz. */
  move(b: Building, x: number, y: number) {
    if (b.id === 'belediye' || b.fire || (x === b.x && y === b.y) || !this.byUid.has(b.uid) || this.fits(b.id, x, y, b.uid)) return false
    const s = DEF[b.id].size; for (let i = 0; i < this.occ.length; i++) if (this.occ[i] === b.uid) this.occ[i] = 0
    for (let j = 0; j < s; j++) for (let k = 0; k < s; k++) { const i = this.i(x + k, y + j); this.occ[i] = b.uid; if (this.land[i] === FOREST) this.land[i] = GRASS }
    b.x = x; b.y = y; this.touch(); this.events.push({ k: 'move', x, y, size: s, id: b.id }); this.refresh(); this.measure(); return true
  }
  place(id: string, x: number, y: number): Building | null {
    if (this.check(id, x, y)) return null
    this.money -= this.costOf(id, x, y)
    const b = this.put(id, x, y); this.events.push({ k: 'build', x, y, size: DEF[id].size, id }); this.refresh(); this.measure(); return b
  }
  /** kind 1 yol, 2 bulvar. Yapılamazsa -1, zaten varsa 0. */
  roadCost(x: number, y: number, kind: 1 | 2) {
    if (!this.in(x, y) || x < 1 || y < 1 || x > this.n - 2 || y > this.n - 2) return -1
    const i = this.i(x, y); if (this.occ[i] || this.land[i] === ROCK) return -1
    if (this.road[i] >= kind) return 0
    const base = kind === 2 ? AVENUE_COST - (this.road[i] ? ROAD_COST : 0) : ROAD_COST
    return base + (this.road[i] ? 0 : this.land[i] === SEA ? BRIDGE_COST - ROAD_COST : this.land[i] === FOREST ? CLEAR_COST : 0)
  }
  /** Parası yettiği kadarını çizer; çizilen karo sayısını döndürür. */
  drawRoad(cells: [number, number][], kind: 1 | 2) {
    let c = 0; if (kind === 2 && !this.avenue) return 0
    for (const [x, y] of cells) {
      const cost = this.roadCost(x, y, kind); if (cost < 0) break; if (!cost) continue
      if (cost > this.money) { this.events.push({ k: 'poor' }); break }
      this.money -= cost; const i = this.i(x, y); this.road[i] = kind; if (this.land[i] === FOREST) this.land[i] = GRASS; c++
    }
    if (c) { this.events.push({ k: 'road', n: c }); this.touch(); this.refresh(); this.measure() } return c
  }
  refund(x: number, y: number) {
    const i = this.i(x, y); if (this.road[i]) return Math.floor((this.land[i] === SEA ? BRIDGE_COST : this.road[i] === 2 ? AVENUE_COST : ROAD_COST) / 2)
    const b = this.at(x, y); if (!b) return 0; const d = DEF[b.id]; let n = d.cost; if (upgradable(d)) for (let l = 0; l < b.lvl; l++) n += upCost(d, l); return Math.floor(n / 2)
  }
  demolish(x: number, y: number) { return this.raze([[x, y]]) > 0 }
  /** Seçilen karolarda yıkılabilecekler: yol karoları ve yapılar (her yapı bir kez, belediye hariç) */
  razable(cells: [number, number][]) {
    const roads: [number, number][] = [], builds: Building[] = [], seen = new Set<number>(); let refund = 0
    for (const [x, y] of cells) {
      if (!this.in(x, y)) continue; const i = this.i(x, y), b = this.at(x, y)
      if (b) { if (b.id !== 'belediye' && !seen.has(b.uid)) { seen.add(b.uid); builds.push(b); refund += this.refund(b.x, b.y) } } else if (this.road[i] && !seen.has(-1 - i)) { seen.add(-1 - i); roads.push([x, y]); refund += this.refund(x, y) }
    } return { roads, builds, refund }
  }
  /** Seçilenlerin hepsini birden yıkar, bedelinin yarısını iade eder. Kaç şey yıkıldığını döndürür. */
  raze(cells: [number, number][]) {
    const { roads, builds, refund } = this.razable(cells), n = roads.length + builds.length; if (!n) return 0
    this.money += refund
    for (const b of builds) { this.remove(b); this.events.push({ k: 'demolish', x: b.x, y: b.y, size: DEF[b.id].size, id: b.id }) }
    for (const [x, y] of roads) { this.road[this.i(x, y)] = 0; this.events.push({ k: 'demolish', x, y, size: 1, id: 'yol' }) }
    this.touch(); this.refresh(); this.measure(); return n
  }
  private remove(b: Building) {
    for (let i = 0; i < this.occ.length; i++) if (this.occ[i] === b.uid) this.occ[i] = 0
    this.byUid.delete(b.uid); this.list.splice(this.list.indexOf(b), 1); this.touch()
  }
  /** Yangına dokunma: üç dokunuşta söner. */
  douse(b: Building) {
    if (!b.fire) return false
    b.fire += 14; if (b.fire > 42) { b.fire = 0; this.rev++; this.events.push({ k: 'saved', x: b.x, y: b.y, size: DEF[b.id].size, id: b.id }) } return true
  }
  choose(side: 0 | 1) {
    const c = this.card; if (!c) return; const e = side ? c.eb : c.ea
    this.money += this.cardMoney(e); for (const m of e.mods ?? []) this.mods.push({ ...m }); this.card = null; this.cardT = 80 + this.rnd() * 30
    this.measure()
  }
  /** Karar kasayı borca sokmaz: en çok eldeki kadar ödenir. */
  cardMoney(e: Effect) { return Math.max(-Math.max(0, Math.floor(this.money)), Math.round((e.money ?? 0) * (1 + this.s.pop / 160) / 10) * 10) }
  setTax(l: number) { this.taxLvl = l; this.measure() }

  // ---- hesap
  mod(k: ModK) { return this.mods.reduce((a, m) => a + (m.k === k ? m.v : 0), 0) }
  private dist(b: Building, x: number, y: number) { const s = DEF[b.id].size - 1; return Math.hypot(Math.max(b.x - x, 0, x - b.x - s), Math.max(b.y - y, 0, y - b.y - s)) }
  private spread(b: Building, r: number, f: (i: number, d: number) => void) {
    const s = DEF[b.id].size, R = Math.ceil(r)
    for (let y = Math.max(0, b.y - R); y < Math.min(this.n, b.y + s + R); y++) for (let x = Math.max(0, b.x - R); x < Math.min(this.n, b.x + s + R); x++) { const d = this.dist(b, x, y); if (d <= r + .3) f(this.i(x, y), d) }
  }
  /** Bağlantı, hizmet, kirlilik ve trafik haritaları */
  refresh() {
    const { n } = this, hall = this.list[0]
    this.linked.fill(0); const q: number[] = []
    for (const i of this.rim(hall.x, hall.y, 2)) if (this.road[i] && !this.linked[i]) { this.linked[i] = 1; q.push(i) }
    for (let h = 0; h < q.length; h++) for (const j of this.near(q[h])) if (this.road[j] && !this.linked[j]) { this.linked[j] = 1; q.push(j) }
    for (const f of FIELDS) this.field[f].fill(0); this.dirt.fill(0)
    const clean = new Float32Array(n * n)
    for (const b of this.list) {
      const d = DEF[b.id]; b.link = b === hall || !!d.free || this.rim(b.x, b.y, d.size).some(i => this.linked[i])
      if (!b.link) continue
      for (const f in d.cover) { const a = this.field[f as Field]; this.spread(b, d.cover[f as Field]! + (d.cap ? 0 : b.lvl), i => { a[i]++ }) }
      if (d.pollution) { const r = d.pollution + 1.5; this.spread(b, r, (i, k) => { this.dirt[i] += d.pollution! * (1 - k / (r + 1)) }) }
      if (d.clean) { const v = d.clean * UP_GAIN[d.cap ? 0 : b.lvl], r = Math.min(6, 2 + v * .6); this.spread(b, r, (i, k) => { clean[i] += v * .8 * (1 - k / (r + 1.5)) }) }
    }
    for (let i = 0; i < clean.length; i++) if (this.land[i] === FOREST) { clean[i] += .25; for (const j of this.near(i)) clean[j] += .15 }
    const m = this.mod('clean')
    for (let i = 0; i < clean.length; i++) this.dirt[i] = Math.max(0, this.dirt[i] - clean[i] - (this.dirt[i] > 0 || m < 0 ? m : 0))
    this.traffic(); this.dirty = false
  }
  /** Her konut en yakın iş yerine ve daha az ölçüde merkeze sefer yapar. Metro ve vapur (`hub`) merkeze taşır: yolcu belediyeye değil en yakın istasyona gider. */
  private traffic() {
    const k = this.n * this.n; this.load.fill(0); this.jam.fill(0)
    const mul = Math.max(.3, 1 + this.mod('traffic')), hall = this.list[0]
    const run = (src: (b: Building) => boolean, share: number) => {
      const from = new Int32Array(k).fill(-2), q: number[] = []
      for (const b of this.list) if (b.link && src(b)) for (const i of this.rim(b.x, b.y, DEF[b.id].size)) if (this.linked[i] && from[i] === -2) { from[i] = -1; q.push(i) }
      for (let h = 0; h < q.length; h++) for (const j of this.near(q[h])) if (this.linked[j] && from[j] === -2) { from[j] = q[h]; q.push(j) }
      const order = new Int32Array(k); q.forEach((i, o) => { order[i] = o })
      const add = new Float32Array(k)
      for (const b of this.list) if (b.link && b.pop >= 1) {
        let best = -1; for (const i of this.rim(b.x, b.y, DEF[b.id].size)) if (from[i] > -2 && (best < 0 || order[i] < order[best])) best = i
        if (best < 0) continue
        const bus = this.field.transit[this.i(b.x, b.y)]; add[best] += b.pop * share * mul * (bus > 1 ? .4 : bus ? .55 : 1)
      }
      for (let h = q.length - 1; h >= 0; h--) { const i = q[h]; this.load[i] += add[i]; if (from[i] >= 0) add[from[i]] += add[i] }
      return { from, q }
    }
    const jobs = run(b => !!DEF[b.id].jobs, .5), centre = run(b => b === hall || !!DEF[b.id].hub, .3)
    const cong = (i: number) => this.load[i] / (this.road[i] === 2 ? AVENUE_CAP : ROAD_CAP)
    // jam: o karodan yola çıkan birinin karşılaşacağı en kötü sıkışıklık
    for (const { from, q } of [jobs, centre]) { const w = new Float32Array(k); for (const i of q) { w[i] = Math.max(cong(i), from[i] >= 0 ? w[from[i]] : 0); this.jam[i] = Math.max(this.jam[i], w[i]) } }
  }
  congestion(i: number) { return this.load[i] / (this.road[i] === 2 ? AVENUE_CAP : ROAD_CAP) }
  jamOf(b: Building) { let m = 9; for (const i of this.rim(b.x, b.y, DEF[b.id].size)) if (this.linked[i]) m = Math.min(m, this.jam[i]); return m === 9 ? 0 : m }
  seaView(b: Building) { for (let y = b.y - 2; y <= b.y + 2; y++) for (let x = b.x - 2; x <= b.x + 2; x++) if (this.in(x, y) && this.land[this.i(x, y)] === SEA) return true; return false }
  private worst(b: Building, a: Float32Array) { return a[this.i(b.x, b.y)] }
  /** Memnuniyet kırılımı: taban 50 + kalemler */
  why(b: Building): [Why, number][] {
    const s = this.s, i = this.i(b.x, b.y), f = this.field, pr = s.powerUse ? s.powerMake / s.powerUse : 1, wr = s.waterUse ? s.waterMake / s.waterUse : 1
    const jr = s.workers > 8 ? s.jobs / s.workers : 1, g = f.green[i], need = s.pop > 40
    const j = clamp((this.jamOf(b) - .75) * 14, 0, 16)
    const o: [Why, number][] = [
      ['power', pr >= 1 ? 2 : -30 * (1 - pr) - 2], ['water', wr >= 1 ? 2 : -30 * (1 - wr) - 2],
      ['work', jr >= 1 ? 6 : 6 - 22 * (1 - jr)], ['shop', f.shop[i] ? 5 : need ? -4 : 0], ['green', g >= 3 ? 10 : g >= 2 ? 8 : g >= 1 ? 5 : 0],
      ['school', f.school[i] ? 5 : need ? -2 : 0], ['health', f.health[i] ? 6 : s.pop > 200 ? -3 : 0], ['culture', f.culture[i] >= 2 ? 6 : f.culture[i] ? 4 : 0],
      ['transit', f.transit[i] ? 3 : 0], ['sea', this.seaView(b) ? 4 : 0], ['dirt', -Math.min(32, this.worst(b, this.dirt) * 4.5)], ['jam', -j],
      ['tax', this.taxLvl === 0 ? 5 : this.taxLvl === 2 ? -10 : 0], ['crowd', -Math.min(8, s.pop / 140)], ['mood', this.mod('happy')],
    ]
    return o.map(([k, v]) => [k, Math.round(v * 10) / 10] as [Why, number]).filter(([, v]) => v !== 0)
  }
  /** Büyümek için eksikler; boşsa büyüyebilir. */
  growNeeds(b: Building): Why[] | null {
    const d = DEF[b.id]; if (!d.cap || b.lvl >= d.cap.length - 1 || b.lvl >= b.max) return null
    const i = this.i(b.x, b.y), f = this.field, o: Why[] = []
    if (b.lvl === 0) { if (!f.school[i]) o.push('school'); if (!f.green[i]) o.push('green') }
    else { if (!f.health[i]) o.push('health'); if (!f.culture[i]) o.push('culture'); if (!f.transit[i]) o.push('transit') }
    if (b.happy < GROW_HAPPY[b.lvl]) o.push('mood')
    return o
  }
  growHappy(b: Building) { return GROW_HAPPY[Math.min(1, b.lvl)] }
  /** Kent genelindeki sayılar */
  measure() {
    const s = this.s, k = Object.fromEntries(FIELDS.map(f => [f, 0])) as Record<Field, number>
    let pop = 0, cap = 0, jobs = 0, pu = 0, pm = 0, wu = 0, wm = 0, up = 0, tax = 0, pay = 0, tour = 0, hap = 0, towers = 0, jam = 0
    // boş duran iş yerinin gideri azalır
    const run = .3 + .7 * (s.jobs ? Math.min(1, s.workers / s.jobs) : 0)
    for (const b of this.list) {
      const d = DEF[b.id], use = d.cap ? LVL_USE[b.lvl] : 1, g = d.cap ? 1 : UP_GAIN[b.lvl], keep = d.upkeep * (d.cap ? 1 : UP_KEEP[b.lvl]); if (!b.link) { up += keep; pop += b.pop; continue }
      if (d.power) d.power > 0 ? pm += d.power * g : pu -= d.power * use
      if (d.water) d.water > 0 ? wm += d.water * g : wu -= d.water * use
      up += keep * (d.jobs ? run : 1); if (!b.fire) { jobs += (d.jobs ?? 0) * g; pay += (d.jobs ?? 0) * g * (d.pay ?? 0); tour += (d.tourism ?? 0) * g }
      if (d.cap) {
        cap += d.cap[b.lvl]; pop += b.pop; hap += b.happy * b.pop; tax += b.pop * TAX[this.taxLvl] * (d.tax ?? 1); if (b.id === 'ev' && b.lvl === 2) towers++
        const i = this.i(b.x, b.y); for (const f of FIELDS) if (this.field[f][i]) k[f] += b.pop
        jam += b.pop * clamp((this.jamOf(b) - .6) / 1.2, 0, 1)
      }
    }
    s.pop = pop; s.cap = cap; s.happy = pop > .5 ? hap / pop : 60; s.jobs = jobs; s.workers = pop * .5
    s.powerUse = pu; s.powerMake = pm; s.waterUse = wu; s.waterMake = wm; s.towers = towers
    const eff = this.efficiency, fill = jobs ? Math.min(1, s.workers / jobs) : 0, inc = 1 + this.mod('income') + this.bonus
    s.tourism = tour * (.3 + s.happy / 100) * Math.max(0, 1 + this.mod('tour')) * (.4 + .6 * s.clean / 100)
    s.tax = tax * inc * (.5 + .5 * eff); s.work = pay * fill * eff * inc; s.tourIncome = s.tourism * .09 * inc * Math.min(1, .25 + pop / 200); s.upkeep = up + this.roadUpkeep()
    s.net = s.tax + s.work + s.tourIncome - s.upkeep
    s.flow = pop > .5 ? 100 * (1 - jam / pop) : 100
    let dirt = 0, cells = 0, forest = 0, roads = 0
    for (let i = 0; i < this.occ.length; i++) { if (this.road[i]) roads++; if (this.occ[i] || this.road[i]) { cells++; dirt += clamp(this.dirt[i] / 4, 0, 1) } if (this.land[i] === FOREST) forest++ }
    s.roads = roads; s.clean = 100 - 100 * dirt / Math.max(1, cells)
    s.green = Math.min(100, 100 * (forest + this.list.reduce((a, b) => a + (b.id === 'koru' ? 1.5 : b.id === 'park' ? .5 : b.id === 'kentparki' ? 3 : 0), 0)) / this.forest0)
    for (const f of FIELDS) s.covered[f] = pop > .5 ? k[f] / pop : 0
  }
  private roadUpkeep() { let u = 0; for (let i = 0; i < this.road.length; i++) if (this.road[i]) u += this.road[i] === 2 ? .035 : this.land[i] === SEA ? .04 : .01; return u }
  get efficiency() { const s = this.s, r = (m: number, u: number) => u ? Math.min(1, m / u) : 1; return r(s.powerMake, s.powerUse) * (.4 + .6 * r(s.waterMake, s.waterUse)) }
  get rank() { let r = 0; RANKS.forEach((k, i) => { if (this.peak >= k.pop) r = i }); return r }

  goalValue(g: Goal): number {
    const s = this.s
    switch (g.k) {
      case 'build': return this.list.filter(b => b.id === g.id && b.link).length
      case 'happy': return s.pop < 20 ? 0 : s.happy; case 'clean': case 'flow': return s.pop < 20 ? 0 : s[g.k]
      case 'income': return s.net; case 'upgrade': return this.upgrades; default: return s[g.k]
    }
  }
  /** Aynı anda en çok üç hedef izlenir. */
  activeGoals() { const o: number[] = []; this.done.forEach((d, i) => { if (!d && o.length < 3) o.push(i) }); return o }
  reward(i: number) {
    if (!this.endless) return Math.round((40 + i * 25 + this.map.money * .03) / 10) * 10 * [1, 3, 7][this.stage]
    const g = this.goals[i]; return Math.min(4000, Math.round((90 + this.peak * .4 + (g.k === 'build' ? DEF[g.id].cost * .2 : 0)) / 10) * 10)
  }
  /** Serbest Kent görevi: kentin şimdiki hâlinden biraz ötesi. Aynı türden iki görev yan yana gelmez. */
  private task(slot: number): Goal {
    const s = this.s, pop = Math.max(s.pop, 40), up = (v: number, k: number) => Math.ceil(v / k) * k, o: Goal[] = [{ k: 'pop', n: up(pop * (pop > 1500 ? 1.08 : 1.25) + 30, 10) }], rich = Math.max(400, this.money * .8, s.net * 240)
    if (s.pop > 60 && s.happy < 84) o.push({ k: 'happy', n: Math.min(88, Math.ceil(s.happy) + 4) })
    if (s.pop > 100) { o.push({ k: 'income', n: up(Math.max(4, s.net) * 1.3, 5) }, { k: 'tourism', n: up(s.tourism + 14, 10) }); if (s.clean < 92) o.push({ k: 'clean', n: Math.ceil(s.clean) + 4 }); if (s.flow < 90) o.push({ k: 'flow', n: Math.ceil(s.flow) + 5 }) }
    if (s.pop > 250) o.push({ k: 'towers', n: s.towers + 3 })
    if (this.list.some(b => this.upPrice(b))) o.push({ k: 'upgrade', n: this.upgrades + 3 })
    const have = (id: string) => this.list.filter(b => b.id === id).length, b = DEFS.filter(d => !d.vip && d.unlock < 1e8 && this.price(d.id) <= rich && !(d.unique && have(d.id)) && have(d.id) < 6 && (d.unlock <= s.pop * 2 + 60))
    for (let k = 0; k < 4 && b.length; k++) { const d = b[(this.rnd() * b.length) | 0]; o.push({ k: 'build', id: d.id, n: have(d.id) + (d.unique || d.size > 1 || d.cost > 400 ? 1 : 2) }) }
    const rest = this.goals.filter((_, i) => i !== slot), last = this.goals[slot], same = (a: Goal, b: Goal) => a.k === b.k && (a.k !== 'build' || a.id === (b as { id: string }).id)
    const ok = o.filter(g => !rest.some(r => same(r, g)) && !same(last, g)); return ok.length ? ok[(this.rnd() * ok.length) | 0] : o[0]
  }
  get finished() { return !this.endless && this.done.every(Boolean) }

  /** Bir saniyelik ilerleme */
  tick() {
    this.t++
    let modGone = false; for (const m of this.mods) if (--m.t <= 0) modGone = true
    if (modGone) this.mods = this.mods.filter(m => m.t > 0)
    if (this.dirty || modGone || this.t % 4 === 0) this.refresh()
    for (const b of this.list) {
      const d = DEF[b.id]; if (!d.cap) continue
      let h = 50; for (const [, v] of this.why(b)) h += v
      h = b.link ? clamp(h, 0, 100) : 10; if (b.fire) h = Math.min(h, 25)
      b.happy += clamp(h - b.happy, -3, 3)
      const target = d.cap[b.lvl] * (b.link ? clamp((b.happy - 22) / 38, 0, 1) : 0), dp = target - b.pop
      b.pop = Math.abs(dp) < .15 ? target : b.pop + dp * .035 + Math.sign(dp) * .05
      const needs = this.growNeeds(b)
      if (needs && !needs.length && b.pop >= d.cap[b.lvl] * .92 && !b.fire) { if (++b.up >= GROW_WAIT[Math.min(1, b.lvl)] + (b.v % 20)) { b.up = 0; b.lvl++; this.rev++; this.dirty = true; this.events.push({ k: 'grow', x: b.x, y: b.y, size: d.size, id: b.id }) } } else b.up = Math.max(0, b.up - 1)
    }
    this.fires(); this.measure(); this.money += this.s.net
    this.progress(); this.council(); this.rescue()
  }
  private fires() {
    for (const b of [...this.list]) if (b.fire) {
      const safe = this.field.fire[this.i(b.x, b.y)] > 0
      if (safe) { b.fire += 6; if (b.fire > 42) { b.fire = 0; this.rev++; this.events.push({ k: 'saved', x: b.x, y: b.y, size: DEF[b.id].size, id: b.id }) } }
      else if (--b.fire <= 0) {
        this.events.push({ k: 'burnt', x: b.x, y: b.y, size: DEF[b.id].size, id: b.id })
        if (b.lvl > 0) { b.lvl--; b.fire = 0; const cap = DEF[b.id].cap; if (cap) b.pop = Math.min(b.pop, cap[b.lvl]); this.touch() } else this.remove(b)
      }
    }
    if (this.peak > 70 && this.t > 150 && this.rnd() < .0022 + Math.min(.006, this.list.length * .00004)) {
      const c = this.list.filter(b => b.id !== 'belediye' && !b.fire && !DEF[b.id].unique && !DEF[b.id].free && DEF[b.id].cat !== 'yesil' && DEF[b.id].cover?.fire === undefined)
      if (c.length > 8) { const b = c[(this.rnd() * c.length) | 0]; b.fire = b.id === 'fabrika' ? 26 : 28; this.rev++; this.events.push({ k: 'fire', x: b.x, y: b.y, size: DEF[b.id].size, id: b.id }) }
    }
  }
  private progress() {
    const r0 = this.rank, p0 = this.peak; this.peak = Math.max(this.peak, this.s.pop)
    if (!this.map.sandbox) for (const d of DEFS) if (!d.vip && d.unlock > p0 + this.map.head && d.unlock <= this.peak + this.map.head) this.events.push({ k: 'unlock', id: d.id })
    if (this.rank > r0) this.events.push({ k: 'rank', i: this.rank })
    const was = this.finished
    for (const i of this.activeGoals()) {
      const ok = this.goalValue(this.goals[i]) >= this.goals[i].n - .001, n = ok ? this.reward(i) : 0; if (ok) { this.money += n; this.events.push({ k: 'goal', i, n }) }
      if (!this.endless) { if (ok) this.done[i] = true; continue }
      // çok uzun süren görev yenisiyle değişir: dolmuş bir kentte liste takılıp kalmasın
      if (ok) this.tasks++; if (ok || ++this.taskT[i] > 900) { this.goals[i] = this.task(i); this.taskT[i] = 0 }
    }
    if (!was && this.finished) this.events.push({ k: 'goals' })
  }
  private council() {
    if (this.card || this.s.pop < 40) return
    if (--this.cardT > 0) return
    let c = CARDS.filter(k => !this.seen.includes(k.id) && (k.min ?? 0) <= this.s.pop); if (!c.length) { this.seen = this.seen.slice(-6); c = CARDS.filter(k => !this.seen.includes(k.id) && (k.min ?? 0) <= this.s.pop) }
    this.card = c[(this.rnd() * c.length) | 0]; this.seen.push(this.card.id); this.events.push({ k: 'card' })
  }
  /** Oyuncu iflasla kilitlenmesin: azalan sıklıkta destek. */
  private rescue() {
    this.broke = this.money + this.s.net * 60 < 90 ? this.broke + 1 : 0
    if (this.broke >= 25) { this.broke = 0; this.aid++; const n = 300; this.money = Math.max(this.money, 0) + n; this.mods.push({ k: 'happy', v: -3, t: 60 }); this.events.push({ k: 'aid', n }) }
  }

  // ---- kayıt
  save(): Save {
    return {
      v: 1, map: this.map.id, t: this.t, money: Math.round(this.money * 100) / 100, taxLvl: this.taxLvl, peak: this.peak, done: [...this.done], mods: this.mods.map(m => ({ ...m })),
      b: this.list.map(b => [b.id, b.x, b.y, b.lvl, b.max, Math.round(b.pop * 10) / 10, b.v]), roads: this.road.join(''), land: this.land.join(''),
      cardT: this.cardT, card: this.card?.id ?? null, seen: [...this.seen], at: Date.now(), judged: this.judged, aid: this.aid, stage: this.stage, ...(this.endless ? { tasks: { g: this.goals.map(g => ({ ...g })), t: [...this.taskT], n: this.tasks } } : {}),
    }
  }
  static load(s: Save, rnd?: () => number): City {
    const c = new City(s.map, rnd); if (s.land.length !== c.land.length || s.roads.length !== c.road.length) { const m = c.moved(s); if (!m) return c; s = m }
    c.list = []; c.byUid.clear(); c.occ.fill(0); c.land = Uint8Array.from(s.land, Number); c.road = Uint8Array.from(s.roads, Number)
    for (const [id, x, y, lvl, max, pop, v] of s.b) if (DEF[id]) { const b = c.put(id, x, y); Object.assign(b, { lvl, max: Math.min(max, b.max), pop, v, happy: 62 }) }
    c.money = s.money; c.taxLvl = s.taxLvl; c.t = s.t; c.peak = s.peak; c.stage = clamp(s.stage ?? 0, 0, 3); c.setGoals(); c.done = c.goals.map((_, i) => !c.endless && s.done.length === c.goals.length && !!s.done[i]); if (c.endless && s.tasks) { c.goals = s.tasks.g; c.taskT = s.tasks.t; c.tasks = s.tasks.n } c.mods = s.mods; c.cardT = s.cardT; c.card = CARDS.find(k => k.id === s.card) ?? null
    c.seen = s.seen; c.judged = s.judged; c.aid = s.aid
    c.refresh(); c.measure(); for (let k = 0; k < 12; k++) { for (const b of c.list) if (DEF[b.id].cap) { let h = 50; for (const [, x] of c.why(b)) h += x; b.happy = b.link ? clamp(h, 0, 100) : 10 } c.measure() }
    return c
  }
  /** Haritalar büyümeden önceki kayıt: kent, belediyesi yeni yerine gelecek biçimde kaydırılır. Kıyıdan kopan kıyı yapıları parasıyla geri verilir. */
  private moved(s: Save): Save | null {
    const o = Math.sqrt(s.land.length), n = this.n, hall = s.b.find(b => b[0] === 'belediye'); if (o % 1 || o > n || !hall || s.roads.length !== s.land.length) return null
    const dx = this.map.hall[0] - hall[1], dy = this.map.hall[1] - hall[2], land = buildTerrain(this.map), road = new Uint8Array(n * n); let money = s.money
    const inside = (x: number, y: number, z = 1) => x > 0 && y > 0 && x + z < n && y + z < n
    for (let i = 0; i < o * o; i++) if (+s.roads[i]) { const x = i % o + dx, y = ((i / o) | 0) + dy; if (!inside(x, y)) continue; road[y * n + x] = +s.roads[i]; if (+s.land[i] !== SEA || land[y * n + x] !== SEA) land[y * n + x] = GRASS }
    const b = s.b.map(([id, x, y, ...r]) => [id, x + dx, y + dy, ...r] as Save['b'][0]).filter(([id, x, y]) => DEF[id] && inside(x, y, DEF[id].size))
    const cells = (id: string, x: number, y: number) => { const z = DEF[id].size, q: number[] = []; for (let k = 0; k < z * z; k++) q.push((y + ((k / z) | 0)) * n + x + k % z); return q }
    for (const [id, x, y] of b) if (!DEF[id].coast) for (const i of cells(id, x, y)) land[i] = GRASS
    const keep = b.filter(([id, x, y]) => { if (!DEF[id].coast) return true; if (this.rim(x, y, DEF[id].size).some(i => land[i] === SEA) && cells(id, x, y).every(i => land[i] !== SEA && land[i] !== ROCK)) return true; money += DEF[id].cost; return false })
    return { ...s, money, b: keep, roads: road.join(''), land: land.join('') }
  }
  /** Çevrimdışı gelir: en çok 2 saat, %5; üyede 8 saate kadar sürer, 2 saatten sonrası daha yavaş birikir */
  offline(seconds: number, hours = 2) { const n = Math.floor(Math.max(0, this.s.net) * (.05 * clamp(seconds, 0, 7200) + LATE * clamp(seconds - 7200, 0, (hours - 2) * 3600))); if (seconds < 60 || n < 10) return 0; this.money += n; return n }
}
export { SEA, SAND, GRASS, FOREST, ROCK }
export type { Def }
