import * as THREE from 'three'
import type { Building, City } from '../sim/city'
import { DEF, type Field } from '../sim/defs'
import { SEA } from '../sim/maps'
import { Agents } from './agents'
import { Batch, Batches } from './batch'
import { Fx, uPx } from './fx'
import { toy, U } from './geo'
import { juror, model, modelKey, SMOKE, TINTS } from './models'
import { Roads, ROAD_Y } from './roads'
import { World } from './world'
import { shadowKind } from './shadow'

export type Quality = 0 | 1 | 2
export type Overlay = null | 'traffic' | 'dirt' | 'happy' | Field
export type Mode = 'view' | 'ghost' | 'paint'
const BODY = toy(), CLOUD = toy({ transparent: true, opacity: .9 })
const c = (h: number) => new THREE.Color(h), lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp
/** Günün ışık anahtarları; t: 0 gece yarısı, .5 öğle */
const SKY: { t: number; sun: THREE.Color; si: number; hs: THREE.Color; hg: THREE.Color; hi: number; fog: THREE.Color; top: THREE.Color; night: number; sea: THREE.Color }[] = [
  [0, 0x9dbcf0, .75, 0x5c7fc0, 0x2c3c5c, 1.15, 0x1a3352, 0x0c1a33, 1, 0x5a7cb0], [.2, 0x9dbcf0, .75, 0x5c7fc0, 0x2c3c5c, 1.15, 0x1a3352, 0x0c1a33, 1, 0x5a7cb0],
  [.27, 0xffb37a, 1.7, 0xc9bfe0, 0x94786a, 1.4, 0xf3c3a4, 0x7b95c9, .35, 0xe0b8b0], [.35, 0xffedd0, 2.7, 0xdcefff, 0xb59f7e, 1.65, 0xbfe6ec, 0x5db4e0, 0, 0xffffff],
  [.65, 0xfff2da, 2.75, 0xdcefff, 0xb59f7e, 1.65, 0xbfe6ec, 0x5db4e0, 0, 0xffffff], [.74, 0xffc27a, 2.4, 0xffd9c0, 0xa5805f, 1.45, 0xffd2a0, 0x8f9fd0, .12, 0xffd8b4],
  [.81, 0xff8d66, 1.4, 0xb79ad0, 0x6d5870, 1.3, 0xd98a90, 0x47508f, .8, 0xb48ab0], [.88, 0x9dbcf0, .75, 0x5c7fc0, 0x2c3c5c, 1.15, 0x1a3352, 0x0c1a33, 1, 0x5a7cb0], [1, 0x9dbcf0, .75, 0x5c7fc0, 0x2c3c5c, 1.15, 0x1a3352, 0x0c1a33, 1, 0x5a7cb0],
].map(([t, a, si, hs, hg, hi, f, tp, n, s]) => ({ t, sun: c(a), si, hs: c(hs), hg: c(hg), hi, fog: c(f), top: c(tp), night: n, sea: c(s) }))

/** Elle eğimin sınırları (radyan): sokak hizasına yakın ↔ neredeyse tam tepeden */
const LOW = .36, HIGH = 1.45
export class Stage {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(38, 1, .5, 420)
  city: City | null = null; private world!: World; private roads!: Roads; private agents!: Agents; fx = new Fx()
  private sun = new THREE.DirectionalLight(0xffffff, 2.6); private hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.6); private dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  private bodies = new Batches(BODY, this.scene); private clouds = new Batch('bulut', CLOUD, this.scene, 24, false); private rotor = new Batch('pervane', BODY, this.scene, 16); private wheel = new Batch('dolap', BODY, this.scene, 2); private cabin = new Batch('kabin', BODY, this.scene, 24); private balloon = new Batch('sicakbalon', BODY, this.scene, 6); private beam: THREE.Mesh
  private born = new Map<number, number>(); private rev = -1; private roadRev = ''; private anim = 0; private clock = 0; private frame = 0; private cityGroup = new THREE.Group()
  day = .4; dayLock = false; weather: 'clear' | 'rain' | 'snow' = 'clear'; private weatherT = 70
  tx = 11; tz = 11; dist = 30; yaw = -.5; private vx = 0; private vz = 0; private goal: { x: number; z: number; d: number; yaw?: number } | null = null; orbit = 0; pitchBias = 0; lift = 0; private tilt = 0
  /** Başkan Üyesi: belediye altın kubbeli çizilir */
  regal = false; mode: Mode = 'view'; onTap: (x: number, y: number, b?: Building) => void = () => {}; onPaint: (p: 'start' | 'move' | 'end', x: number, y: number, b?: Building) => void = () => {}; onGhost: (x: number, y: number) => void = () => {}; onMove: () => void = () => {}; onHold: () => void = () => {}
  private ghost: THREE.Mesh | null = null; private ghostAt = { x: 0, y: 0, s: 1, id: '' }; private ghostMat = toy({ transparent: true, opacity: .82 }); private ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; private tiles: THREE.InstancedMesh; private tileMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: .6, depthWrite: false })
  private over: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null; overlay: Overlay = null; private marks = new Map<number, THREE.Sprite>(); private markTex: Record<string, THREE.Texture> = {}; interactive = true

  constructor(public canvas: HTMLCanvasElement, public quality: Quality) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: quality > 0, powerPreference: 'high-performance' }); this.r.toneMapping = THREE.NeutralToneMapping; this.r.toneMappingExposure = 1.04
    const kind = shadowKind(this.r); this.r.shadowMap.enabled = quality > 0 && kind !== null; this.r.shadowMap.type = kind ?? THREE.PCFShadowMap; this.r.shadowMap.autoUpdate = false
    this.sun.castShadow = this.r.shadowMap.enabled; this.sun.shadow.mapSize.setScalar(quality === 2 ? 2048 : 1024); this.sun.shadow.normalBias = .03; this.sun.shadow.bias = -.0004
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: c(0xffffff) }, b: { value: c(0xffffff) }, uNight: U.uNight }, vertexShader: 'varying vec3 v; void main() { v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform vec3 a, b; uniform float uNight; varying vec3 v; void main() { vec3 q = floor(v * 90.); float s = fract(sin(dot(q, vec3(12.98, 78.23, 37.7))) * 43758.5); vec3 k = mix(a, b, smoothstep(.0, .5, v.y)); k += step(.994, s) * uNight * smoothstep(.05, .3, v.y); gl_FragColor = vec4(k, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); this.dome.renderOrder = -1; this.dome.frustumCulled = false
    this.scene.fog = new THREE.Fog(0xffffff, 40, 110)
    const bg = new THREE.ConeGeometry(.7, 5.5, 18, 1, true); bg.translate(0, -2.75, 0); bg.rotateX(-Math.PI / 2 + .05); const bc = new Float32Array(bg.attributes.position.count * 3); for (let i = 0; i < bc.length / 3; i++) { const f = 1 - bg.attributes.position.getZ(i) / 5.6; bc.set([f, f * .85, f * .5], i * 3) } bg.setAttribute('color', new THREE.BufferAttribute(bc, 3))
    this.beam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.beam.visible = false; this.beam.renderOrder = 6
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.97, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .95, depthWrite: false, depthTest: false })); this.ring.visible = false; this.ring.renderOrder = 8
    this.tiles = new THREE.InstancedMesh(new THREE.PlaneGeometry(.9, .9).rotateX(-Math.PI / 2), this.tileMat, 512); this.tiles.count = 0; this.tiles.frustumCulled = false; this.tiles.renderOrder = 3; this.tiles.setColorAt(0, c(0xffffff))
    this.scene.add(this.sun, this.sun.target, this.hemi, this.dome, this.fx.group, this.beam, this.ring, this.tiles, this.cityGroup)
    this.input(); this.resize(); addEventListener('resize', () => this.resize())
  }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, pr = Math.min(devicePixelRatio, [1.25, 1.75, 2][this.quality]); this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w > h ? 34 : 38; this.cam.updateProjectionMatrix(); uPx.value = h * pr / (2 * Math.tan(this.cam.fov * Math.PI / 360)) }

  setQuality(q: Quality) { this.quality = q; this.r.shadowMap.enabled = this.sun.castShadow = q > 0 && shadowKind(this.r) !== null; this.sun.shadow.mapSize.setScalar(q === 2 ? 2048 : 1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.frame = 0; this.scene.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m)) m.needsUpdate = true }); this.resize() }
  setCity(city: City) {
    if (this.city) { this.world.dispose(); this.agents.dispose(); this.roads.dispose(); this.cityGroup.clear() }
    this.city = city; this.world = new World(city); this.roads = new Roads(); this.agents = new Agents(city, this.world, [.55, .85, 1][this.quality])
    this.cityGroup.add(this.world.group, this.roads.group, this.agents.group); U.uSnow.value = this.world.theme.snow
    this.tx = city.map.hall[0] + 1; this.tz = city.map.hall[1] + 1.5; this.dist = Math.min(44, this.maxDist * .5); this.yaw = -.5; this.tilt = 0; this.goal = null; this.rev = -1; this.roadRev = ''; this.born.clear(); this.day = .4; this.weather = 'clear'; this.weatherT = 60 + Math.random() * 60
    for (const s of this.marks.values()) this.scene.remove(s); this.marks.clear(); this.setOverlay(null); this.setGhost(null); this.path(null)
    this.sync(true)
  }
  get maxDist() { return Math.min(150, (this.city?.n ?? 24) * (this.cam.aspect < .8 ? 2.5 : 1.7)) }
  /** yapının bakış yönü: yola, kıyı yapıları denize sırtını döner */
  facing(id: string, x: number, y: number) {
    const C = this.city!, s = DEF[id].size, side = (f: (i: number) => boolean) => { const o = [0, 0, 0, 0]; for (let k = 0; k < s; k++) [[x + k, y + s], [x + s, y + k], [x + k, y - 1], [x - 1, y + k]].forEach(([a, b], d) => { if (C.in(a, b) && f(C.i(a, b))) o[d]++ }); return o }
    if (DEF[id].coast) { const o = side(i => C.land[i] === SEA && !C.road[i]), m = Math.max(...o); if (m) return (o.indexOf(m) + 2) % 4 * Math.PI / 2 }
    const o = side(i => !!C.road[i]), m = Math.max(...o); return m ? o.indexOf(m) * Math.PI / 2 : 0
  }
  heightOf(b: Building) { return model(modelKey(b.id, b.lvl, b.v)).boundingBox!.max.y }
  /** sim → sahne */
  sync(force = false) {
    const C = this.city!; if (C.rev === this.rev && !force) return; this.rev = C.rev
    const rk = C.road.join('') + C.land.join(''); const occ = rk + C.list.length + ':' + C.list.at(-1)?.uid
    if (rk !== this.roadRev || force) { this.roadRev = rk; this.roads.build(C) } if (this.lastOcc !== occ || force) { this.lastOcc = occ; this.world.refresh() }
    this.agents.refresh(); this.pushBodies(); this.lamps(); this.paintOverlay()
  }
  private lastOcc = ''
  private lamps() { const l: THREE.Vector3[] = []; for (const b of this.city!.list) if (['donmedolap', 'stadyum', 'belediye', 'carsi', 'meydan', 'saat', 'muze', 'otel', 'avm', 'sinema', 'kale', 'uzay', 'akvaryum', 'marina', 'universite', 'amfi', 'heykel', 'emuaile', 'kameriye', 'kemer', 'isikhavuz'].includes(b.id)) { const s = DEF[b.id].size / 2; l.push(new THREE.Vector3(b.x + s, .5, b.y + s), new THREE.Vector3(b.x + s * .4, .3, b.y + s * 1.8), new THREE.Vector3(b.x + s * 1.6, .3, b.y + s * 1.8)) } this.fx.lamps(this.roads.lamps, l) }
  private pushBodies() {
    const C = this.city!; this.anim = 0; this.bodies.begin()
    for (const b of C.list) {
      const s = DEF[b.id].size / 2, t = (this.clock - (this.born.get(b.uid) ?? -9)) / .65; const up = DEF[b.id].cap ? 0 : b.lvl; let sx = 1, sy = 1
      if (t < 1) { this.anim++; const e = 1 - Math.pow(2, -9 * t) * Math.cos(t * 11); sy = Math.max(.02, e); sx = 1 + (1 - e) * .22 * (t < .5 ? -1 : .5) }
      this.bodies.get(this.regal && b.id === 'belediye' ? 'belediyealtin' : modelKey(b.id, b.lvl, b.v)).push(b.x + s, 0, b.y + s, this.facing(b.id, b.x, b.y), sx, TINTS[b.v % TINTS.length], 0, 0, sy * (1 + up * .07), b.link ? (b.v % 997) / 997 : -1)
      if (up) this.bodies.get(`rutbe${DEF[b.id].size}${up}`).push(b.x + s, 0, b.y + s, 0, sx, undefined, 0, 0, sy)
    }
    this.bodies.end()
  }
  /** kuruldu / büyüdü canlandırması */
  pop(x: number, y: number, size: number, grow = false) { const b = this.city!.at(x, y); if (b) this.born.set(b.uid, this.clock); this.fx.dust(x + size / 2, y + size / 2, size); if (grow) this.fx.sparkle(x + size / 2, this.heightOf(b!), y + size / 2, size); this.pushBodies(); this.anim = 1 }
  fireworks(n = 9) { for (let i = 0; i < n; i++) setTimeout(() => { if (this.city) this.fx.firework(this.tx + (Math.random() - .5) * this.dist * .28, this.tz + (Math.random() - .5) * this.dist * .28) }, i * 330) }

  // ---- hayalet, yol önizlemesi, katman
  setGhost(id: string | null, x = 0, y = 0, ok = true, b?: Building) {
    U.uGrid.value = id || this.mode === 'paint' ? 1 : 0
    if (!id) { if (this.ghost) this.scene.remove(this.ghost); this.ghost = null; this.ghostAt.id = ''; this.ring.visible = false; this.tiles.count = 0; return }
    const d = DEF[id], s = d.size; if (this.ghostAt.id !== id) { if (this.ghost) this.scene.remove(this.ghost); this.ghost = new THREE.Mesh(model(b ? modelKey(id, b.lvl, b.v) : modelKey(id, 0, 0)), this.ghostMat); this.ghost.renderOrder = 7; this.scene.add(this.ghost) }
    this.ghostAt = { x, y, s, id }; this.ghostMat.color.set(ok ? 0xffffff : 0xff9a8a); this.ghostMat.emissive.set(ok ? 0x0a3a1a : 0x5a1008); this.ghost!.rotation.y = this.facing(id, x, y)
    const C = this.city!, r = d.cover ? Math.max(...Object.values(d.cover)) : d.pollution ? d.pollution + 1.5 : 0, cells: [number, number, number][] = []
    for (let j = 0; j < s; j++) for (let k = 0; k < s; k++) cells.push([x + k, y + j, ok ? 0x5df08a : 0xff5a44])
    if (b) for (let j = 0; j < s; j++) for (let k = 0; k < s; k++) cells.push([b.x + k, b.y + j, 0xffd257])
    const helped = this.reach(id, x, y, b && !d.cap ? b.lvl : 0); for (const b of helped) cells.push([b.x, b.y, d.pollution ? 0xff8a5a : 0xffd257])
    this.setTiles(cells); this.ring.visible = r > 0; this.ring.position.set(x + s / 2, .08, y + s / 2); this.ring.scale.setScalar(r + s / 2); this.ring.material.color.set(d.pollution ? 0xff7a55 : 0xfff4dc); void C
  }
  /** yarıçaptaki konutlar */
  reach(id: string, x: number, y: number, lvl = 0) { const d = DEF[id], r = d.cover ? Math.max(...Object.values(d.cover)) + lvl : d.pollution ? d.pollution + 1.5 : 0, s = d.size - 1; return r ? this.city!.list.filter(b => DEF[b.id].cap && Math.hypot(Math.max(x - b.x, 0, b.x - x - s), Math.max(y - b.y, 0, b.y - y - s)) <= r + .3) : [] }
  private setTiles(cells: [number, number, number][]) { const M = new THREE.Matrix4(), k = c(0); this.tiles.count = Math.min(512, cells.length); cells.slice(0, 512).forEach(([x, y, col], i) => { this.tiles.setMatrixAt(i, M.makeTranslation(x + .5, ROAD_Y + .022, y + .5)); this.tiles.setColorAt(i, k.set(col)) }); this.tiles.instanceMatrix.needsUpdate = true; if (this.tiles.instanceColor) this.tiles.instanceColor.needsUpdate = true }
  path(cells: [number, number, boolean][] | null) { this.tileMat.depthTest = true; U.uGrid.value = cells || this.mode !== 'view' ? 1 : 0; this.setTiles((cells ?? []).map(([x, y, ok]) => [x, y, ok ? 0xffc64a : 0xff5a44])) }
  /** Yıkılacak karolar: yapıların üstünden de görünen kırmızı örtü */
  doom(cells: [number, number][]) { this.path([]); this.tileMat.depthTest = false; this.setTiles(cells.map(([x, y]) => [x, y, 0xff3b26])) }
  select(b: Building | null) { if (!b) { this.ring.visible = false; this.tiles.count = 0; return } const d = DEF[b.id], s = d.size, r = d.cover ? Math.max(...Object.values(d.cover)) : 0; const cells: [number, number, number][] = []; for (let j = 0; j < s; j++) for (let k = 0; k < s; k++) cells.push([b.x + k, b.y + j, 0xffd257]); this.setTiles(cells); this.ring.visible = r > 0; this.ring.position.set(b.x + s / 2, .08, b.y + s / 2); this.ring.scale.setScalar(r + s / 2); this.ring.material.color.set(0xfff4dc) }
  setOverlay(o: Overlay) { this.overlay = o; U.uDim.value = o ? 1 : 0; this.paintOverlay() }
  paintOverlay() {
    const C = this.city!; if (!this.overlay) { if (this.over) this.over.visible = false; return }
    const n = C.n; if (!this.over || this.over.userData.n !== n) {
      if (this.over) this.scene.remove(this.over); const t = new THREE.DataTexture(new Uint8Array(n * n * 4), n, n); t.magFilter = t.minFilter = THREE.NearestFilter
      this.over = new THREE.Mesh(new THREE.PlaneGeometry(n, n).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: t }, n: { value: n } }, vertexShader: 'varying vec2 v; void main() { v = vec2(position.x, position.z) / ' + n.toFixed(1) + ' + .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D t; uniform float n; varying vec2 v; void main() { vec4 k = texture2D(t, v); vec2 q = abs(fract(v * n) - .5); gl_FragColor = vec4(k.rgb, k.a * (1. - smoothstep(.45, .5, max(q.x, q.y)) * .6)); }' })); this.over.position.set(n / 2, ROAD_Y + .02, n / 2); this.over.userData.n = n; this.over.renderOrder = 2; this.scene.add(this.over)
    }
    const T = this.over.material.uniforms.t.value as THREE.DataTexture, d = T.image.data as Uint8Array, good = [74, 190, 110], mid = [246, 196, 70], bad = [232, 74, 58], mix = (v: number) => { const a = v < .5 ? bad : mid, b = v < .5 ? mid : good, f = v < .5 ? v * 2 : v * 2 - 1; return a.map((p, i) => p + (b[i] - p) * f) }
    for (let i = 0; i < n * n; i++) {
      let k = [0, 0, 0], a = 0; const o = this.overlay
      if (o === 'traffic') { if (C.road[i]) { k = mix(clamp(1.15 - C.congestion(i) * .85, 0, 1)); a = 225 } }
      else if (o === 'dirt') { if (C.land[i] !== SEA) { const v = C.dirt[i]; k = mix(clamp(1 - v / 6, 0, 1)); a = v > .05 ? 200 : 70 } }
      else if (o === 'happy') { const b = C.get(C.occ[i]); if (b && DEF[b.id].cap) { k = mix(clamp((b.happy - 30) / 45, 0, 1)); a = 235 } }
      else { const v = C.field[o][i]; if (v > 0 && C.land[i] !== SEA) { k = [62, 178, 200]; a = 110 + Math.min(3, v) * 35 } const b = C.get(C.occ[i]); if (b && DEF[b.id].cap) { k = v > 0 ? good : bad; a = 235 } }
      d.set([k[0], k[1], k[2], a], i * 4)
    }
    T.needsUpdate = true; this.over.visible = true
  }

  // ---- kamera
  focus(x: number, z: number, d = this.dist, yaw?: number) { this.goal = { x, z, d, yaw } }
  private place(dt: number) {
    if (this.goal) { const g = this.goal, k = 1 - Math.exp(-dt * 4.5); this.tx += (g.x - this.tx) * k; this.tz += (g.z - this.tz) * k; this.dist += (g.d - this.dist) * k; if (g.yaw !== undefined) this.yaw += (g.yaw - this.yaw) * k; if (Math.abs(g.x - this.tx) + Math.abs(g.z - this.tz) + Math.abs(g.d - this.dist) * .2 < .04) this.goal = null }
    else if (!this.ptr.size) { this.tx += this.vx * dt; this.tz += this.vz * dt; const f = Math.exp(-dt * 5); this.vx *= f; this.vz *= f }
    this.yaw += this.orbit * dt; const n = this.city?.n ?? 24; this.tx = clamp(this.tx, -1, n + 1); this.tz = clamp(this.tz, -1, n + 1); this.dist = clamp(this.dist, 7, this.maxDist)
    const pitch = clamp(this.basePitch() + this.tilt, LOW, HIGH), y = Math.sin(pitch) * this.dist, h = Math.cos(pitch) * this.dist
    this.cam.position.set(this.tx + Math.sin(this.yaw) * h, y, this.tz + Math.cos(this.yaw) * h); this.cam.lookAt(this.tx, 0, this.tz); this.dome.position.copy(this.cam.position)
    if (this.lift) { const W = this.canvas.clientWidth, H = this.canvas.clientHeight; this.cam.setViewOffset(W, H, 0, H * this.lift, W, H) } else if (this.cam.view) this.cam.clearViewOffset()
    const fog = this.scene.fog as THREE.Fog; fog.near = this.dist + 28; fog.far = this.dist + 105; this.cam.updateMatrixWorld()
  }
  /** Uzaklaştıkça kendiliğinden tepeden bakar; oyuncunun verdiği eğim (`tilt`) buna eklenir. */
  private basePitch() { return lerp(.6, .98, Math.sqrt((this.dist - 7) / (this.maxDist - 7))) + this.pitchBias }
  /** Elle çevirme (piksel): sağa-sola döndürür, yukarı-aşağı eğer. */
  private turn(dx: number, dy: number) { this.yaw -= dx * .008; const b = this.basePitch(); this.tilt = clamp(b + this.tilt + dy * .006, LOW, HIGH) - b; this.vx = this.vz = 0; this.place(0) }
  private ray = new THREE.Raycaster(); private pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  ground(sx: number, sy: number) { const b = this.canvas.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((sx - b.left) / b.width * 2 - 1, 1 - (sy - b.top) / b.height * 2), this.cam); return this.ray.ray.intersectPlane(this.pl, new THREE.Vector3()) }
  screen(x: number, y: number, z: number) { const v = new THREE.Vector3(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * this.canvas.clientWidth, y: (1 - v.y) / 2 * this.canvas.clientHeight, on: v.z < 1 } }
  private pickB(sx: number, sy: number) { this.ground(sx, sy); const R = this.ray.ray, bx = new THREE.Box3(), h = new THREE.Vector3(); let best: Building | undefined, bd = 1e9; for (const b of this.city!.list) { const s = DEF[b.id].size, m = s === 1 ? .12 : .1; bx.min.set(b.x + m, 0, b.y + m); bx.max.set(b.x + s - m, Math.max(.3, this.heightOf(b) * .95), b.y + s - m); if (R.intersectBox(bx, h)) { const d = h.distanceTo(R.origin); if (d < bd) { bd = d; best = b } } } return best }
  private ptr = new Map<number, { x: number; y: number }>()
  private input() {
    const el = this.canvas; let moved = 0, start = { x: 0, y: 0 }, last = 0, act: 'pan' | 'turn' | 'ghost' | 'paint' | 'none' = 'none', hold = 0, pin = { d: 0, a: 0 }, off = { x: 0, z: 0 }
    const two = () => { const [a, b] = [...this.ptr.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
    const pan = (x0: number, y0: number, x1: number, y1: number) => {
      const p = this.ground(x0, y0), q = this.ground(x1, y1); let dx: number, dz: number
      if (p && q && Math.hypot(p.x - this.tx, p.z - this.tz) < this.dist * 1.5) { dx = p.x - q.x; dz = p.z - q.z }
      else { /* alçak açıda ufka yakın yer tutulursa: ekran ölçüsüyle kaydır */ const u = 2 * Math.tan(this.cam.fov * Math.PI / 360) * this.dist / el.clientHeight, a = (x0 - x1) * u, b = (y0 - y1) * u, S = Math.sin(this.yaw), C = Math.cos(this.yaw); dx = a * C + b * S; dz = b * C - a * S }
      if (Math.hypot(dx, dz) > this.dist * .5) return; this.tx += dx; this.tz += dz; const t = performance.now(), dt = Math.max(.008, (t - last) / 1000); last = t; this.vx = lerp(this.vx, dx / dt, .35); this.vz = lerp(this.vz, dz / dt, .35); this.place(0) }
    el.addEventListener('contextmenu', e => e.preventDefault())
    el.addEventListener('pointerdown', e => {
      if (!this.interactive || !this.city) return; el.setPointerCapture?.(e.pointerId); this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.goal = null; this.vx = this.vz = 0; last = performance.now()
      if (this.ptr.size === 1) {
        moved = 0; start = { x: e.clientX, y: e.clientY }; const g = this.ground(e.clientX, e.clientY); act = 'pan'
        if (this.mode === 'paint' && g && e.button === 0) { act = 'paint'; this.onPaint('start', Math.floor(g.x), Math.floor(g.z), this.pickB(e.clientX, e.clientY)) }
        else if (this.mode === 'ghost' && g && this.ghostAt.id) { const cx = this.ghostAt.x + this.ghostAt.s / 2, cz = this.ghostAt.y + this.ghostAt.s / 2; if (Math.hypot(g.x - cx, g.z - cz) < this.ghostAt.s / 2 + .9 + this.dist * .012) { act = 'ghost'; off = { x: cx - g.x, z: cz - g.z } } }
        clearTimeout(hold); if (act === 'pan') { if (e.button === 2) act = 'turn'; else hold = window.setTimeout(() => { if (act === 'pan' && moved <= 7 && this.ptr.size === 1) { act = 'turn'; this.onHold() } }, 320) }
      } else if (this.ptr.size === 2) { clearTimeout(hold); if (act === 'paint') this.onPaint('end', -1, -1); act = 'none'; pin = two(); moved = 99 }
    })
    el.addEventListener('pointermove', e => {
      const p = this.ptr.get(e.pointerId); if (!p) return; const x0 = p.x, y0 = p.y
      if (this.ptr.size === 2) { const b = two(); p.x = e.clientX; p.y = e.clientY; const a = two(); /* yol çizerken tek parmak meşgul: iki parmak gezdirir */ if (this.mode === 'paint') pan(b.x, b.y, a.x, a.y); else this.turn(a.x - b.x, a.y - b.y); this.dist = clamp(this.dist * pin.d / a.d, 7, this.maxDist); let da = a.a - pin.a; da = Math.atan2(Math.sin(da), Math.cos(da)); this.yaw += da; pin = a; this.vx = this.vz = 0; this.onMove(); return }
      p.x = e.clientX; p.y = e.clientY; moved = Math.max(moved, Math.hypot(e.clientX - start.x, e.clientY - start.y))
      if (act === 'paint') { const g = this.ground(e.clientX, e.clientY); if (g) this.onPaint('move', Math.floor(g.x), Math.floor(g.z)) }
      else if (act === 'ghost' && moved > 5) { const g = this.ground(e.clientX, e.clientY), s = this.ghostAt.s; if (g) this.onGhost(Math.round(g.x + off.x - s / 2), Math.round(g.z + off.z - s / 2)) }
      else if (act === 'turn') { this.turn(e.clientX - x0, e.clientY - y0); this.onMove() }
      else if (act === 'pan' && moved > 7) { pan(x0, y0, e.clientX, e.clientY); this.onMove() }
    })
    const up = (e: PointerEvent) => {
      if (!this.ptr.delete(e.pointerId)) return; clearTimeout(hold)
      if (this.ptr.size === 0) { if (act === 'paint') this.onPaint('end', 0, 0); else if (moved <= 7 && e.type === 'pointerup' && e.button !== 2 && act !== 'none') { const g = this.ground(e.clientX, e.clientY); if (g) this.onTap(Math.floor(g.x), Math.floor(g.z), this.mode === 'view' ? this.pickB(e.clientX, e.clientY) : undefined) } if (performance.now() - last > 80) this.vx = this.vz = 0; act = 'none' } else { act = 'none'; last = performance.now() }
    }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
    el.addEventListener('wheel', e => { e.preventDefault(); if (!this.interactive) return; this.goal = null; e.shiftKey ? this.yaw += e.deltaY * .002 : this.dist = clamp(this.dist * Math.exp(e.deltaY * .0012), 7, this.maxDist); this.onMove() }, { passive: false })
  }

  // ---- her kare
  private light() {
    let i = 0; while (i < SKY.length - 2 && SKY[i + 1].t < this.day) i++; const a = SKY[i], b = SKY[i + 1], f = clamp((this.day - a.t) / (b.t - a.t), 0, 1), wet = Math.max(this.fx.rain, this.fx.snowing * .5)
    this.sun.color.lerpColors(a.sun, b.sun, f); this.sun.intensity = lerp(a.si, b.si, f) * (1 - wet * .55); this.hemi.color.lerpColors(a.hs, b.hs, f); this.hemi.groundColor.lerpColors(a.hg, b.hg, f); this.hemi.intensity = lerp(a.hi, b.hi, f) * (1 - wet * .1)
    U.uNight.value = lerp(a.night, b.night, f); const fog = (this.scene.fog as THREE.Fog).color.lerpColors(a.fog, b.fog, f); if (wet) fog.lerp(c(0x9fb0b8).multiplyScalar(1 - U.uNight.value * .8), wet * .6)
    this.dome.material.uniforms.a.value.copy(fog); this.dome.material.uniforms.b.value.lerpColors(a.top, b.top, f).lerp(fog, wet * .7)
    // güneş doğudan batıya; gece ay ışığı
    const nt = this.day < .235 || this.day > .845, p = nt ? .5 + (((this.day + .5) % 1) - .5) * .6 : (this.day - .235) / .61, az = lerp(-1.1, 1.25, p), el = nt ? .95 : lerp(.42, 1.02, Math.sin(p * Math.PI)); const w = this.world.water.material.uniforms
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el) * .75 + .1).normalize(), E = clamp(this.dist * (this.cam.aspect < .8 ? .52 : .8), 8, 30), S = this.sun.shadow.camera
    const tx = Math.round(this.tx * 4) / 4, tz = Math.round(this.tz * 4) / 4; this.sun.target.position.set(tx, 0, tz); this.sun.position.set(tx, 0, tz).addScaledVector(dir, 45); if (Math.abs(S.right - E) > .5) { S.left = S.bottom = -E; S.right = S.top = E; S.near = 5; S.far = 90; S.updateProjectionMatrix() }
    w.uLight.value.lerpColors(a.sea, b.sea, f).multiplyScalar(1 - wet * .25); w.uSun.value.copy(dir); w.uSunC.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * .35); w.uFog.value.copy(fog); w.uFogR.value.set((this.scene.fog as THREE.Fog).near, (this.scene.fog as THREE.Fog).far)
  }
  private climate(dt: number) {
    if ((this.weatherT -= dt) < 0) { if (this.weather === 'clear' && Math.random() < .6) { this.weather = this.world.theme.snow ? 'snow' : 'rain'; this.weatherT = 28 + Math.random() * 22 } else { this.weather = 'clear'; this.weatherT = 90 + Math.random() * 110 } }
    const k = 1 - Math.exp(-dt * .8); this.fx.rain += ((this.weather === 'rain' ? 1 : 0) - this.fx.rain) * k; this.fx.snowing += ((this.weather === 'snow' ? 1 : 0) - this.fx.snowing) * k
  }
  private spin(dt: number) {
    const C = this.city!, T = this.clock, tint = TINTS; this.rotor.begin(); this.wheel.begin(); this.cabin.begin(); this.balloon.begin(); this.beam.visible = false
    for (const b of C.list) {
      const s = DEF[b.id].size / 2, x = b.x + s, z = b.y + s, r = this.facing(b.id, b.x, b.y)
      if (b.id === 'ruzgar') this.rotor.push(x + Math.sin(r) * .12, 1.625, z + Math.cos(r) * .12, r, 1, tint[7], 0, T * 1.7 + b.v)
      else if (b.id === 'donmedolap') { const a = T * .22; this.wheel.push(x, 1.03, z, r, 1, tint[7], 0, -a); for (let i = 0; i < 12; i++) { const q = a + i / 12 * Math.PI * 2, u = Math.sin(q) * .8; this.cabin.push(x + Math.cos(r) * u, 1.03 + Math.cos(q) * .8, z - Math.sin(r) * u, r, 1, WHEEL[i % 4]) } }
      // balonlar pistten kalkar, kentin üstünde geniş bir tur atıp geri iner
      else if (b.id === 'balon') for (let i = 0; i < 4; i++) { const f = (T * .012 + i / 4) % 1, up = Math.sin(f * Math.PI) ** .7, a = f * Math.PI * 2 + i * 1.7, R = up * (2.2 + i * .9); this.balloon.push(x + Math.sin(a) * R + (i % 2 ? .45 : -.45), .05 + up * (2.6 + i * .35), z + Math.cos(a) * R + (i % 2 ? .3 : -.35), T * .1 + i, 1.15, WHEEL[i]) }
      else if (b.id === 'fener' && U.uNight.value > .15) { this.beam.visible = true; this.beam.position.set(x, 1.31, z); this.beam.rotation.y = T * .7; (this.beam.material as THREE.MeshBasicMaterial).opacity = U.uNight.value * .2 }
      const sm = SMOKE[modelKey(b.id, b.lvl, b.v)]; if (sm && b.link) for (const [sx, sy, sz, k] of sm) if (Math.random() < dt * (k < .3 ? .7 : 3.2)) this.fx.smoke(x + Math.cos(r) * sx + Math.sin(r) * sz, sy, z - Math.sin(r) * sx + Math.cos(r) * sz, k, k < .3 || b.id === 'termik' && k === 2 ? 0 : 1)
      if (b.fire && Math.random() < dt * 26) this.fx.fire(x, this.heightOf(b) * .75, z, s * 1.1)
    }
    const v = C.map.crater; if (v && Math.random() < dt * 5) this.fx.smoke(v[0] + (Math.random() - .5) * 1.4, 4.3, v[1] + (Math.random() - .5) * 1.4, 2, 1)
    this.rotor.end(); this.wheel.end(); this.cabin.end(); this.balloon.end()
    this.clouds.begin(); const n = C.n; for (let i = 0; i < 9; i++) { const a = i * 2.4 + T * .004, R = n * (.66 + (i % 3) * .16); this.clouds.push(n / 2 + Math.cos(a) * R, 5.2 + (i % 4) * .9, n / 2 + Math.sin(a) * R, i, .8 + (i % 3) * .35) } this.clouds.end(); CLOUD.color.copy(this.sun.color).lerp(c(0xffffff), .6).multiplyScalar(1 - U.uNight.value * .2)
    for (const w of this.agents.wakes()) if (Math.random() < dt * 5) this.fx.soft.emit(w.x - Math.sin(w.r) * (w.kind === 'gemi' ? .5 : .2), -.1, w.z - Math.cos(w.r) * (w.kind === 'gemi' ? .5 : .2), 0, 0, 0, .1, .13, 1.6, WAKE, .4)
  }
  private mark(kind: string) { if (!this.markTex[kind]) { const k = document.createElement('canvas'); k.width = k.height = 128; const g = k.getContext('2d')!; g.fillStyle = kind === 'fire' ? '#F2715B' : '#F0A92C'; g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(64, 54, 44, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(50, 98); g.lineTo(64, 120); g.lineTo(78, 98); g.fillStyle = '#fff'; g.fill(); if (kind === 'fire') { g.beginPath(); g.moveTo(66, 22); g.bezierCurveTo(72, 40, 92, 44, 88, 66); g.bezierCurveTo(85, 84, 43, 84, 41, 62); g.bezierCurveTo(40, 52, 48, 48, 50, 40); g.bezierCurveTo(56, 48, 64, 40, 66, 22); g.fill() } else { g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(64, 30); g.lineTo(64, 58); g.stroke(); g.beginPath(); g.arc(64, 78, 7, 0, 7); g.fill() } const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; this.markTex[kind] = t } return this.markTex[kind] }
  private markers() {
    const seen = new Set<number>()
    for (const b of this.city!.list) { const k = b.fire ? 'fire' : b.link ? '' : 'road'; if (!k) continue; seen.add(b.uid); let s = this.marks.get(b.uid); if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, fog: false })); s.renderOrder = 9; s.center.set(.5, 0); this.marks.set(b.uid, s); this.scene.add(s) } s.material.map = this.mark(k); const z = this.dist * .032 + .25; s.scale.set(z, z, 1); const q = DEF[b.id].size / 2; s.position.set(b.x + q, this.heightOf(b) + .12 + Math.abs(Math.sin(this.clock * 3 + b.uid)) * .15, b.y + q) }
    for (const [u, s] of this.marks) if (!seen.has(u)) { this.scene.remove(s); s.material.dispose(); this.marks.delete(u) }
  }
  update(dt: number, simDt: number) {
    if (!this.city) return; this.clock += dt; this.frame++; U.uTime.value = this.clock; if (!this.dayLock) this.day = (this.day + dt / 320) % 1
    this.climate(dt); this.sync(); if (this.anim) this.pushBodies(); if (this.overlay && this.frame % 45 === 0) this.paintOverlay()
    this.place(dt); this.light(); this.agents.update(dt, Math.max(simDt, simDt ? dt : 0)); this.spin(dt); this.markers(); this.fx.update(dt, new THREE.Vector3(this.tx, 0, this.tz))
    if (this.ghost) { const g = this.ghostAt; this.ghost.position.x += (g.x + g.s / 2 - this.ghost.position.x) * Math.min(1, dt * 22); this.ghost.position.z += (g.y + g.s / 2 - this.ghost.position.z) * Math.min(1, dt * 22); this.ghost.position.y = .06 + Math.abs(Math.sin(this.clock * 3)) * .05 }
    if (this.frame % 2 === 1) this.r.shadowMap.needsUpdate = true; this.r.render(this.scene, this.cam)
  }
  /** Görüntünün ne kadarı gölgede (0-1): aynı kare gölgeli ve gölgesiz çizilip karşılaştırılır. Yalnız simülatör denetimi kullanır. */
  shaded() {
    const N = 96, rt = new THREE.WebGLRenderTarget(N, N), shot = (k: number) => { this.sun.shadow.intensity = k; this.r.shadowMap.needsUpdate = true; this.r.setRenderTarget(rt); this.r.render(this.scene, this.cam); const p = new Uint8Array(N * N * 4); this.r.readRenderTargetPixels(rt, 0, 0, N, N, p); return p }
    const off = shot(0), on = shot(1); this.r.setRenderTarget(null); rt.dispose(); let n = 0; for (let i = 0; i < off.length; i += 4) if (on[i] + on[i + 1] + on[i + 2] < (off[i] + off[i + 1] + off[i + 2]) * .88 - 2) n++; return n / (N * N)
  }
  snapGhost() { if (this.ghost) this.ghost.position.set(this.ghostAt.x + this.ghostAt.s / 2, .06, this.ghostAt.y + this.ghostAt.s / 2) }
}
const WHEEL = [0xf2715b, 0xf0a92c, 0x4fb3bf, 0x8a6bb0].map(c), WAKE = c(0xffffff)

/** Yapı kartı resimleri ve jüri portreleri: oyunun kendi modellerinden */
export function thumbnails(keys: string[], size = 200): Record<string, string> {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(size, size, false); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.type = shadowKind(r) ?? THREE.PCFShadowMap; r.shadowMap.enabled = shadowKind(r) !== null
  const s = new THREE.Scene(), sun = new THREE.DirectionalLight(0xfff2da, 2.7), cam = new THREE.PerspectiveCamera(22, 1, .1, 60), mat = toy(), out: Record<string, string> = {}, night = U.uNight.value, snow = U.uSnow.value, dim = U.uDim.value; U.uNight.value = 0; U.uSnow.value = 0; U.uDim.value = 0
  sun.position.set(3, 5, 3.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = .02; Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.6, bottom: -2 }); s.add(sun, new THREE.HemisphereLight(0xe6f4ff, 0xc2a888, 1.8))
  for (const k of keys) {
    const j = k.startsWith('juri:'), m = new THREE.Mesh(j ? juror(k.slice(5)) : model(k), mat); m.castShadow = m.receiveShadow = true; s.add(m); const add: THREE.Object3D[] = [m]
    if (k === 'ruzgar') { const p = new THREE.Mesh(model('pervane'), mat); p.position.set(0, 1.625, .12); p.rotation.z = .4; s.add(p); add.push(p) }
    if (k === 'donmedolap') { const p = new THREE.Mesh(model('dolap'), mat); p.position.y = 1.03; s.add(p); add.push(p); for (let i = 0; i < 12; i++) { const q = new THREE.Mesh(model('kabin'), mat); q.position.set(Math.sin(i / 6 * Math.PI) * .8, 1.03 + Math.cos(i / 6 * Math.PI) * .8, 0); s.add(q); add.push(q) } }
    if (k === 'balon') [[-.45, .06, -.35, 0], [.45, .5, .3, 1]].forEach(([x, y, z, i]) => { const p = new THREE.Mesh(model('sicakbalon').clone(), mat), a = p.geometry.attributes.color, fx = p.geometry.attributes.fx; for (let q = 0; q < a.count; q++) if (fx.getY(q)) a.setXYZ(q, WHEEL[i].r, WHEEL[i].g, WHEEL[i].b); p.position.set(x, y, z); s.add(p); add.push(p) })
    const bb = new THREE.Box3(); add.forEach(o => bb.expandByObject(o)); const ct = bb.getCenter(new THREE.Vector3()), R = bb.getSize(new THREE.Vector3()).length() / 2
    if (j) { cam.position.set(.45, 1.15, 4.6); cam.lookAt(0, .82, 0); cam.fov = 21 } else { cam.fov = 22; const d = R / Math.sin(11 * Math.PI / 180) * .9; cam.position.set(ct.x + d * .5, ct.y + d * .48, ct.z + d * .72); cam.lookAt(ct) }
    cam.updateProjectionMatrix(); r.render(s, cam); out[k] = r.domElement.toDataURL('image/png'); add.forEach(o => s.remove(o))
  }
  const lost = r.getContext().isContextLost(); U.uNight.value = night; U.uSnow.value = snow; U.uDim.value = dim; r.dispose(); r.forceContextLoss(); if (lost) throw new Error('WebGL bağlamı gitti'); return out
}
