import * as THREE from 'three'
/** Köşe renkli, birleşik low-poly geometri kurucu. fx = (glow, tint):
 *  glow >0 gece yanan yüzey (>=1 hep yanar), tint 1 ise örnek rengiyle çarpılır. */
export interface O { glow?: number; tint?: number; ao?: number; ry?: number; rx?: number; rz?: number }
const C = new Map<number, THREE.Color>()
const color = (c: number) => { let v = C.get(c); if (!v) C.set(c, v = new THREE.Color(c)); return v }
const V = new THREE.Vector3(), NM = new THREE.Matrix3(), E = new THREE.Euler(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(1, 1, 1)

export class Geo {
  p: number[] = []; n: number[] = []; c: number[] = []; f: number[] = []
  private m = new THREE.Matrix4(); private seed = 1
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647 }
  /** alt dönüşüm içinde çiz */
  at(x: number, y: number, z: number, ry: number, fn: () => void, s = 1) { const old = this.m.clone(); this.m.multiply(M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.set(s, s, s))); fn(); this.m.copy(old); S.set(1, 1, 1) }
  add(g: THREE.BufferGeometry, x: number, y: number, z: number, c: number, o: O = {}) {
    const src = g.index ? g.toNonIndexed() : g, P = src.attributes.position, N = src.attributes.normal, k = color(c)
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), new THREE.Vector3(1, 1, 1)).premultiply(this.m)
    NM.getNormalMatrix(m)
    for (let i = 0; i < P.count; i++) {
      V.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(V.x, V.y, V.z)
      const a = o.ao === 0 ? 1 : .74 + .26 * Math.min(1, Math.max(0, V.y - .02) / .28)
      this.c.push(k.r * a, k.g * a, k.b * a)
      V.fromBufferAttribute(N, i).applyMatrix3(NM).normalize(); this.n.push(V.x, V.y, V.z)
      this.f.push(o.glow ?? 0, o.tint ?? 0)
    }
  }
  /** kutu: x,z merkez, y taban; kenarları pahlı */
  b(x: number, y: number, z: number, w: number, h: number, d: number, c: number, o?: O) {
    const r = Math.min(.018, w * .18, h * .18, d * .18); this.add(r < .006 ? new THREE.BoxGeometry(w, h, d) : bevel(w, h, d, r), x, y + h / 2, z, c, o)
  }
  /** silindir: r2 üst yarıçap */
  cy(x: number, y: number, z: number, r: number, h: number, c: number, o: O & { r2?: number; seg?: number } = {}) { this.add(new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg ?? 12), x, y + h / 2, z, c, o) }
  sp(x: number, y: number, z: number, r: number, c: number, o: O & { sy?: number; sx?: number; sz?: number; seg?: number } = {}) { this.add(new THREE.SphereGeometry(r, o.seg ?? 10, Math.max(4, ((o.seg ?? 10) * .7) | 0)).scale(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1), x, y, z, c, o) }
  /** düzensiz yumru: ağaç, kaya, bulut */
  blob(x: number, y: number, z: number, r: number, c: number, o: O & { sy?: number; d?: number } = {}) {
    const g = new THREE.IcosahedronGeometry(r, o.d ?? 1), P = g.attributes.position, k = new Map<string, number>()
    for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i); const id = V.toArray().map(v => v.toFixed(3)).join(); if (!k.has(id)) k.set(id, .88 + this.rnd() * .22); V.multiplyScalar(k.get(id)!); P.setXYZ(i, V.x, V.y * (o.sy ?? 1), V.z) }
    g.computeVertexNormals(); this.add(g, x, y, z, c, o)
  }
  /** beşik çatı: mahya x boyunca */
  roof(x: number, y: number, z: number, w: number, h: number, d: number, c: number, o?: O) {
    const a = w / 2, b = d / 2, t = .022
    const g = new THREE.BufferGeometry(), v: number[] = [], q = (...p: number[][]) => { v.push(...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]) }
    q([-a, 0, b], [a, 0, b], [a, h, 0], [-a, h, 0]); q([a, 0, -b], [-a, 0, -b], [-a, h, 0], [a, h, 0]); q([-a, -t, b], [a, -t, b], [a, 0, b], [-a, 0, b]); q([a, -t, -b], [-a, -t, -b], [-a, 0, -b], [a, 0, -b])
    q([-a, -t, -b], [a, -t, -b], [a, -t, b], [-a, -t, b])
    v.push(a, -t, b, a, -t, -b, a, h, 0, -a, -t, -b, -a, -t, b, -a, h, 0)
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); this.add(g, x, y, z, c, o)
  }
  /** kırma çatı */
  hip(x: number, y: number, z: number, w: number, h: number, d: number, c: number, o?: O) { this.add(flat(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).scale(w, h, d)), x, y + h / 2, z, c, o) }
  cone(x: number, y: number, z: number, r: number, h: number, c: number, o: O & { seg?: number } = {}) { this.add(new THREE.ConeGeometry(r, h, o.seg ?? 10), x, y + h / 2, z, c, o) }
  tor(x: number, y: number, z: number, r: number, t: number, c: number, o: O & { arc?: number; seg?: number } = {}) { this.add(new THREE.TorusGeometry(r, t, 6, o.seg ?? 20, o.arc ?? Math.PI * 2), x, y, z, c, o) }
  /** duvara yapışık dörtgen; ry yüzün baktığı yön (0 = +z) */
  quad(x: number, y: number, z: number, w: number, h: number, ry: number, c: number, o: O = {}) { this.add(new THREE.PlaneGeometry(w, h), x, y, z, c, { ...o, ry, ao: 0 }) }
  /** dört cepheye pencere ızgarası (kutu ölçüleriyle) */
  wins(x: number, y: number, z: number, w: number, h: number, d: number, nx: number, ny: number, o: { sides?: string; ww?: number; wh?: number; c?: number; frame?: number; nz?: number; glow?: number } = {}) {
    const ww = o.ww ?? .08, wh = o.wh ?? .1, c = o.c ?? 0x5d8fa8, e = .004
    for (const s of o.sides ?? 'fblr') {
      const side = s === 'l' || s === 'r', n = side ? o.nz ?? nx : nx, len = side ? d : w, ry = s === 'f' ? 0 : s === 'b' ? Math.PI : s === 'r' ? Math.PI / 2 : -Math.PI / 2
      for (let j = 0; j < ny; j++) for (let i = 0; i < n; i++) {
        const u = (i + .5) / n * len - len / 2, v = y + (j + .5) / ny * h
        const px = s === 'f' ? x + u : s === 'b' ? x - u : s === 'r' ? x + w / 2 : x - w / 2, pz = s === 'f' ? z + d / 2 : s === 'b' ? z - d / 2 : s === 'r' ? z - u : z + u
        const dx = Math.sin(ry), dz = Math.cos(ry)
        if (o.frame !== undefined) this.quad(px + dx * e, v, pz + dz * e, ww + .028, wh + .028, ry, o.frame)
        this.quad(px + dx * e * 2, v, pz + dz * e * 2, ww, wh, ry, c, { glow: o.glow ?? .05 + this.rnd() * .9 })
      }
    }
  }
  get tris() { return this.p.length / 9 }
  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('fx', new THREE.Float32BufferAttribute(this.f, 2)); g.computeBoundingSphere(); g.computeBoundingBox(); return g
  }
}
const flat = (g: THREE.BufferGeometry) => { const f = g.toNonIndexed(); f.computeVertexNormals(); return f }
const bevels = new Map<string, THREE.BufferGeometry>()
function bevel(w: number, h: number, d: number, r: number) {
  const key = [w, h, d].map(v => v.toFixed(3)).join(); let g = bevels.get(key); if (g) return g
  const a = [w / 2, h / 2, d / 2], v: number[] = [], pt = (s: number[], ax: number) => s.map((q, i) => q * (a[i] - (i === ax ? 0 : r)))
  const tri = (A: number[], B: number[], D: number[]) => { const nx = (B[1] - A[1]) * (D[2] - A[2]) - (B[2] - A[2]) * (D[1] - A[1]), ny = (B[2] - A[2]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[2] - A[2]), nz = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]); const m = nx * (A[0] + B[0] + D[0]) + ny * (A[1] + B[1] + D[1]) + nz * (A[2] + B[2] + D[2]); m > 0 ? v.push(...A, ...B, ...D) : v.push(...A, ...D, ...B) }
  const quad = (A: number[], B: number[], C2: number[], D: number[]) => { tri(A, B, C2); tri(A, C2, D) }
  for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, w2 = (ax + 2) % 3
    for (const s of [1, -1]) { const k = (i: number, j: number) => { const o = [0, 0, 0]; o[ax] = s; o[u] = i; o[w2] = j; return pt(o, ax) }; quad(k(1, 1), k(-1, 1), k(-1, -1), k(1, -1)) }
    for (const i of [1, -1]) for (const j of [1, -1]) { const k = (e: number, f: number) => { const o = [0, 0, 0]; o[ax] = e; o[u] = i; o[w2] = j; return pt(o, f) }; quad(k(1, u), k(-1, u), k(-1, w2), k(1, w2)) } }
  for (const i of [1, -1]) for (const j of [1, -1]) for (const k of [1, -1]) tri(pt([i, j, k], 0), pt([i, j, k], 1), pt([i, j, k], 2))
  g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); bevels.set(key, g); return g
}

/** Bütün sahnenin paylaştığı uniform'lar */
export const U = { uTime: { value: 0 }, uNight: { value: 0 }, uSnow: { value: 0 }, uDim: { value: 0 }, uGrid: { value: 0 } }
/** glow, tint, kar ve hafif rüzgâr desteği olan malzeme */
export function toy(o: { sway?: number; transparent?: boolean; opacity?: number; ghost?: boolean } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: !!o.transparent, opacity: o.opacity ?? 1, depthWrite: !o.transparent })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 fx; varying vec2 vFx; varying vec4 vInst; varying float vUp; uniform float uTime;
      #ifdef USE_INSTANCING
      attribute vec4 aInst;
      #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vFx = fx; vUp = normal.y;
      #ifdef USE_INSTANCING
      vInst = aInst; ${o.sway ? `{ vec3 wp = instanceMatrix[3].xyz; float k = position.y * position.y * ${o.sway.toFixed(3)}; transformed.x += sin(uTime * 1.3 + wp.x * .9 + wp.z * .6) * k; transformed.z += cos(uTime * 1.1 + wp.x * .5) * k * .6; }` : ''}
      #else
      vInst = vec4(1., .96, .88, .4);
      #endif`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vFx; varying vec4 vInst; varying float vUp; uniform float uNight, uSnow, uDim;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vInst.rgb, max(vFx.y, 0.));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .96, 1.), uSnow * smoothstep(.55, .85, vUp) * (vFx.x > 0. || vFx.y < 0. ? 0. : .7));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .5, .2)) * .5 + .45), uDim * .85);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (vFx.x > 0.) { float on = vFx.x >= 1. ? 1. : step(fract(vInst.a * 17.3 + vFx.x * 7.7), .58) * step(0., vInst.a);
        vec3 warm = vFx.x >= 1. ? diffuseColor.rgb * 1.25 : mix(vec3(1., .72, .33), vec3(1., .86, .6), fract(vFx.x * 31.7));
        totalEmissiveRadiance += warm * on * uNight * (1. - uDim) * 1.05; diffuseColor.rgb *= 1. - on * uNight * .6; }`)
  }
  m.customProgramCacheKey = () => 'toy' + (o.sway ?? 0); return m
}
