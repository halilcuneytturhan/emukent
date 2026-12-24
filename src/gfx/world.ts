import * as THREE from 'three'
import type { City } from '../sim/city'
import { FOREST, GRASS, noise, ROCK, SAND, SEA, type MapDef } from '../sim/maps'
import { toy, U } from './geo'
import { Batches } from './batch'

const PLANT = toy({ sway: .09 })
export const WATER_Y = -.12
type Theme = { grass: number; grass2: number; forest: number; sand: number; rock: number; shallow: number; mid: number; deep: number; trees: string[]; flowers: number[]; snow: number }
export const THEMES: Record<MapDef['theme'], Theme> = {
  yaz: { grass: 0x8ecb5e, grass2: 0x7dbd52, forest: 0x6cab4b, sand: 0xf3dfae, rock: 0xa39f93, shallow: 0x7fe3da, mid: 0x2fb5c4, deep: 0x147a9c, trees: ['agac0', 'agac1', 'agac0'], flowers: [0xffffff, 0xf6cf5a, 0xf2715b], snow: 0 },
  guz: { grass: 0xb9bf5a, grass2: 0xa8ad4e, forest: 0x9b9345, sand: 0xe8d2a2, rock: 0x9c9284, shallow: 0x86d6cc, mid: 0x379fae, deep: 0x1c6a87, trees: ['guz0', 'guz1', 'agac2'], flowers: [0xe79a3c, 0xd2603a, 0xfff0c0], snow: 0 },
  tropik: { grass: 0x86cf62, grass2: 0x6fc056, forest: 0x58a94d, sand: 0xfaeac4, rock: 0xa8a090, shallow: 0x93f0df, mid: 0x26c3cb, deep: 0x0e86ad, trees: ['palmiye', 'agac0', 'palmiye'], flowers: [0xf3759b, 0xffd34a, 0xffffff], snow: 0 },
  bozkir: { grass: 0xc4bd74, grass2: 0xb5ad66, forest: 0x9ea25a, sand: 0xe6cf9f, rock: 0xa8957b, shallow: 0x80cfc4, mid: 0x3a9aa6, deep: 0x1d6580, trees: ['servi', 'zeytin', 'zeytin'], flowers: [0xe9573f, 0xffffff, 0xb58ad0], snow: 0 },
  kis: { grass: 0xe9f1f5, grass2: 0xdde9f0, forest: 0xd3e2e9, sand: 0xe3e1d6, rock: 0x8d97a1, shallow: 0xa8e2e6, mid: 0x4aa3bb, deep: 0x1f6384, trees: ['agac2', 'agac2', 'agac2'], flowers: [0xffffff, 0xcfe6f5, 0xffffff], snow: 1 },
  bahar: { grass: 0x9bd46c, grass2: 0x89c85e, forest: 0x79b856, sand: 0xf5e2b8, rock: 0xa39f97, shallow: 0x8be6dc, mid: 0x3cb4c6, deep: 0x1c79a0, trees: ['kiraz', 'agac0', 'kiraz'], flowers: [0xf4aebf, 0xffffff, 0xf6cf5a], snow: 0 },
}
const PAD = 7, RES = 4, CRATER = 1.7, LAVA_Y = 3.35
const sm = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t) }

/** Arazi, deniz, orman ve kır bitkileri */
export class World {
  group = new THREE.Group(); private n: number; private land: Float32Array; private rock: Float32Array; private sand: Float32Array; private deep: Float32Array
  private ground!: THREE.Mesh; private plants = new Batches(PLANT, this.group, ['ot', 'cicek', 'kabuk']); private noise; water!: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; theme: Theme; private landKey = ''
  constructor(public city: City) {
    const n = this.n = city.n, k = n * n; this.theme = THEMES[city.map.theme]; this.noise = noise(city.map.seed + 5)
    this.land = new Float32Array(k); this.rock = new Float32Array(k); this.sand = new Float32Array(k); this.deep = new Float32Array(k)
    const q: number[] = [], dist = new Int16Array(k).fill(-1)
    for (let i = 0; i < k; i++) { const l = city.land[i]; if (l !== SEA) { this.land[i] = 1; dist[i] = 0; q.push(i) } this.rock[i] = +(l === ROCK); this.sand[i] = +(l === SAND) }
    for (let h = 0; h < q.length; h++) for (const j of city.near(q[h])) if (dist[j] < 0) { dist[j] = dist[q[h]] + 1; q.push(j) }
    for (let i = 0; i < k; i++) this.deep[i] = Math.min(1.6, Math.max(0, dist[i] - 1) * .4)
    this.buildGround(); this.buildWater(); this.refresh()
    const v = city.map.crater; if (v) { const l = new THREE.Mesh(new THREE.CircleGeometry(CRATER, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff7a2a })); l.position.set(v[0], LAVA_Y, v[1]); this.group.add(l) }
  }
  private bi(a: Float32Array, x: number, z: number, out: number) {
    const n = this.n, u = x - .5, v = z - .5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j
    const at = (p: number, q: number) => p < 0 || q < 0 || p >= n || q >= n ? out : a[q * n + p]
    return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g
  }
  height(x: number, z: number) {
    const m = this.bi(this.land, x, z, 0)
    if (m < .5) return -1.1 * (1 - sm(m / .5)) - this.bi(this.deep, x, z, 1.6)
    const r = (this.bi(this.rock, x, z, 0) - .5) / .5, v = this.city.map.crater
    if (v && r > 0) { const cone = (d: number) => 5.6 * Math.pow(Math.max(0, 1 - d / 9.4), 1.3), d = Math.hypot(x - v[0], z - v[1]); return sm(r * 1.3) * (d < CRATER ? LAVA_Y - .5 + (cone(CRATER) - LAVA_Y + .5) * sm(Math.pow(d / CRATER, 2.2)) : cone(d) + this.noise(x * 1.6, z * 1.6, 2.4) * .55 * Math.min(1, (d - CRATER) / 1.5)) }
    return r > 0 ? Math.pow(r, 1.35) * (.3 + this.noise(x * 1.9, z * 1.9, 2.4) * 1.9) : 0
  }
  isLand(x: number, z: number) { return this.bi(this.land, x, z, 0) > .15 }
  private buildGround() {
    const N = this.n + PAD * 2, s = N * RES, v: number[] = [], idx: number[] = []
    for (let j = 0; j <= s; j++) for (let i = 0; i <= s; i++) { const x = i / RES - PAD, z = j / RES - PAD; v.push(x, this.height(x, z), z) }
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const a = j * (s + 1) + i, b = a + 1, c = a + s + 1, d = c + 1; if (v[a * 3 + 1] < -2.5 && v[d * 3 + 1] < -2.5) continue; (i + j) % 2 ? idx.push(a, c, b, b, c, d) : idx.push(a, c, d, a, d, b) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(v.length), 3))
    const m = new THREE.MeshLambertMaterial({ vertexColors: true })
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;')
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; uniform float uDim, uGrid, uTime;
        float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float land = smoothstep(-.03, .0, vW.y);
        float n1 = ns(vW.xz * 1.7), n2 = ns(vW.xz * 9.), n3 = ns(vW.xz * 34.);
        diffuseColor.rgb *= 1. + (n1 - .5) * .16 + (n2 - .5) * .08 + (n3 - .5) * .09;
        diffuseColor.rgb *= mix(.8, 1., smoothstep(-.14, -.04, vW.y)); // ıslak kum
        float cl = smoothstep(.52, .8, ns(vW.xz * .14 + vec2(uTime * .02, uTime * .012))); diffuseColor.rgb *= 1. - cl * .16; // bulut gölgesi
        if (uGrid > 0.) { vec2 q = abs(fract(vW.xz) - .5); float l = smoothstep(.465, .49, max(q.x, q.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), l * .38 * uGrid * land * step(vW.y, .05)); }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .5, .2)) * .5 + .4), uDim * .7);`)
    }
    this.ground = new THREE.Mesh(g, m); this.ground.receiveShadow = true; this.group.add(this.ground)
  }
  private paint() {
    const P = this.ground.geometry.attributes.position, N = this.ground.geometry.attributes.normal, C = this.ground.geometry.attributes.color as THREE.BufferAttribute, t = this.theme
    const k = (c: number) => new THREE.Color(c), g1 = k(t.grass), g2 = k(t.grass2), fo = k(t.forest), sa = k(t.sand), ro = k(t.rock), ro2 = k(t.rock).multiplyScalar(.72), sn = k(0xf6fafc), un = k(t.sand).lerp(k(t.mid), .35), c = new THREE.Color()
    const v = this.city.map.crater, ash = k(0x7d6a5f), ash2 = k(0x4a3d39), hot = k(0xb5452a)
    const forest = new Float32Array(this.n * this.n); this.city.land.forEach((l, i) => { forest[i] = +(l === FOREST) })
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), m = this.bi(this.land, x, z, 0)
      if (m < .5) c.copy(sa).lerp(un, sm(-y / .5))
      else {
        c.copy(g1).lerp(g2, this.noise(x + 30, z, 4)); c.lerp(fo, sm(this.bi(forest, x, z, 0) * 1.3)); c.lerp(sa, sm((this.bi(this.sand, x, z, 1) * 1.15 + (1 - m) * .9 - .25) * 1.5))
        if (y > .04 && v) { const d = Math.hypot(x - v[0], z - v[1]), s = N.getY(i); c.lerp(ash.clone().lerp(ash2, sm((.85 - s) * 2 + this.noise(x * 2, z * 2, 1.5) * .5)), sm(y * 2.2)); if (d < CRATER + .5) c.lerp(hot, sm((CRATER + .5 - d) * .9)) }
        else if (y > .04) { const s = N.getY(i); c.lerp(c.clone().copy(ro).lerp(ro2, sm((.8 - s) * 2.4)), sm(y * 5)); c.lerp(sn, sm((y - (t.snow ? .3 : 1.05)) * 3) * sm((s - .35) * 3)) }
      }
      C.setXYZ(i, c.r, c.g, c.b)
    }
    C.needsUpdate = true
  }
  private buildWater() {
    const N = this.n + PAD * 2, s = N * 6, d = new Uint16Array(s * s)
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) d[j * s + i] = THREE.DataUtils.toHalfFloat(this.height((i + .5) / 6 - PAD, (j + .5) / 6 - PAD))
    const tex = new THREE.DataTexture(d, s, s, THREE.RedFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true
    const t = this.theme, col = (c: number) => ({ value: new THREE.Color(c) })
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { ...U, tH: { value: tex }, uSize: { value: N }, uPad: { value: PAD }, cS: col(t.shallow), cM: col(t.mid), cD: col(t.deep), uLight: col(0xffffff), uSun: { value: new THREE.Vector3(1, 1, 1) }, uSunC: col(0xffffff), uFog: col(0xffffff), uFogR: { value: new THREE.Vector2(50, 100) } },
      vertexShader: `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform sampler2D tH; uniform float uSize, uPad, uTime, uDim, uNight; uniform vec3 cS, cM, cD, uLight, uSun, uSunC, uFog; uniform vec2 uFogR; varying vec3 vW;
        vec2 hs(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return -1. + 2. * fract(sin(p) * 43758.5453); }
        float ns(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f); return mix(mix(dot(hs(i), f), dot(hs(i + vec2(1, 0)), f - vec2(1, 0)), u.x), mix(dot(hs(i + vec2(0, 1)), f - vec2(0, 1)), dot(hs(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y); }
        void main() {
          vec2 p = vW.xz, uv = (p + uPad) / uSize; float t = uTime;
          float e = max(max(-uv.x, uv.x - 1.), max(-uv.y, uv.y - 1.));
          float h = mix(texture2D(tH, clamp(uv, .002, .998)).r, -2.7, smoothstep(0., .02, e));
          float d = -.12 - h;
          float w1 = ns(p * 1.1 + vec2(t * .22, t * .1)), w2 = ns(p * 2.7 - vec2(t * .28, -t * .2)), w3 = ns(p * 6.5 + vec2(-t * .4, t * .5));
          vec3 c = mix(cS, cM, smoothstep(.0, .75, d)); c = mix(c, cD, smoothstep(.7, 2.5, d));
          c *= 1. + w1 * .16 + w2 * .1; c += smoothstep(.05, .55, w1 + w2 * .7) * .035;
          float wob = ns(p * 2.3 + t * .12) * .10;
          float wash = .045 + .035 * sin(t * .9 + p.x * .5 + p.y * .4);
          float foam = 1. - smoothstep(wash * .7, wash, d + wob * .35);
          float b = d * 5.2 + wob * 3. - t * .16; float line = smoothstep(.86, .97, fract(b)) * (1. - smoothstep(.12, .85, d)) * smoothstep(-.12, .14, ns(p * 3.1 + 9.));
          foam = max(foam, line * .75);
          c = mix(c * uLight, vec3(1.) * (uLight * .8 + .25), clamp(foam, 0., 1.) * .92);
          vec3 N = normalize(vec3(w1 * .22 + w3 * .32, 1., w2 * .25 + w3 * .28)), V = normalize(cameraPosition - vW), H = normalize(V + uSun);
          c += uSunC * pow(max(dot(N, H), 0.), 180.) * .9; float fr = pow(1. - max(V.y, 0.), 4.); c = mix(c, uFog, fr * .5);
          c = mix(c, vec3(dot(c, vec3(.33))) * .5 + .4, uDim * .6);
          float dist = length(cameraPosition - vW); float f = smoothstep(uFogR.x, uFogR.y, dist);
          gl_FragColor = vec4(mix(c, uFog, f), max(f, mix(.62, .985, smoothstep(0., .8, d) + foam)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), m); this.water.position.set(this.n / 2, WATER_Y, this.n / 2); this.water.renderOrder = 1; this.group.add(this.water)
  }
  /** Boş karolara ağaç, çiçek ve kaya serper; yapı ve yollar değişince çağrılır. */
  refresh() {
    const c = this.city, n = this.n, key = c.land.join(''); if (key !== this.landKey) { this.landKey = key; this.paint() }
    const put = new Map<string, number[]>(), add = (k: string, x: number, z: number, y: number, s: number, r: number, t = 0xffffff) => { let a = put.get(k); if (!a) put.set(k, a = []); a.push(x, y, z, s, r, t) }
    const few = n > 36 ? 3 : 4 // büyük haritada orman karosu başına bir ağaç eksik, biraz daha iri
    for (let i = 0; i < n * n; i++) {
      const x = i % n, y = (i / n) | 0, l = c.land[i]; if (c.occ[i] || c.road[i] || l === SEA) continue
      let sd = (i * 2654435761 + c.map.seed * 97) >>> 0; const r = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296 }; r()
      if (l === FOREST) for (let k = 0; k < few; k++) { const px = x + .25 + (k % 2) * .5 + (r() - .5) * .3, pz = y + .25 + (k >> 1) * .5 + (r() - .5) * .3; add(this.theme.trees[(r() * 3) | 0], px, pz, 0, (few < 4 ? 1 : .85) + r() * .55, r() * 6) }
      else if (l === GRASS) { if (r() < .3) add('ot', x + r(), y + r(), 0, .9 + r() * .7, r() * 6); if (r() < .16) add('cicek', x + .2 + r() * .6, y + .2 + r() * .6, 0, .9 + r() * .5, r() * 6, this.theme.flowers[(r() * 3) | 0]); if (r() < .045) add(this.theme.trees[(r() * 3) | 0], x + .3 + r() * .4, y + .3 + r() * .4, 0, .8 + r() * .5, r() * 6); if (r() < .03) add('kaya', x + .5, y + .5, 0, .6 + r() * .6, r() * 6) }
      else if (l === SAND) { if (r() < .22) add('kabuk', x + .2 + r() * .6, y + .2 + r() * .6, 0, 1 + r() * .5, r() * 6); if (c.map.theme === 'tropik' && r() < .16) add('palmiye', x + .5, y + .5, 0, .9 + r() * .4, r() * 6); if (r() < .06) add('kaya', x + r(), y + r(), -.02, .6 + r() * .8, r() * 6) }
      else if (l === ROCK && r() < .4) { const px = x + r(), pz = y + r(); if (this.height(px, pz) < (c.map.crater ? 1 : 1.4)) add(c.map.theme === 'kis' || r() < .5 ? 'agac2' : 'kaya', px, pz, this.height(px, pz) - .05, .7 + r() * .4, r() * 6) }
    }
    this.plants.begin(); const C = new THREE.Color()
    for (const [k, a] of put) { const b = this.plants.get(k); for (let i = 0; i < a.length; i += 6) b.push(a[i], a[i + 1], a[i + 2], a[i + 4], a[i + 3], C.set(a[i + 5])) }
    this.plants.end()
  }
  dispose() { this.plants.dispose(); this.ground.geometry.dispose(); (this.ground.material as THREE.Material).dispose(); this.water.geometry.dispose(); this.water.material.uniforms.tH.value.dispose(); this.water.material.dispose() }
}
