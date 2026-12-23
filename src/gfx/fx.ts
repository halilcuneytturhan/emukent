import * as THREE from 'three'
import { U } from './geo'
/** Yumuşak yuvarlak parçacıklar: duman, toz, alev, havai fişek, lamba ışığı */
class Cloud {
  max; pos; col; dat; life; vel; grow; geo = new THREE.BufferGeometry(); points: THREE.Points; private head = 0; private alive = 0
  constructor(max: number, additive: boolean) {
    this.max = max; this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.dat = new Float32Array(max * 2); this.life = new Float32Array(max * 3); this.vel = new Float32Array(max * 4); this.grow = new Float32Array(max)
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('aCol', new THREE.BufferAttribute(this.col, 3)); this.geo.setAttribute('aDat', new THREE.BufferAttribute(this.dat, 2))
    this.points = new THREE.Points(this.geo, sprite(additive)); this.points.frustumCulled = false; this.points.renderOrder = 5
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, grow: number, life: number, c: THREE.Color, alpha = 1, gravity = 0) {
    const i = this.head = (this.head + 1) % this.max; this.pos.set([x, y, z], i * 3); this.col.set([c.r, c.g, c.b], i * 3); this.life.set([life, life, alpha], i * 3); this.vel.set([vx, vy, vz, gravity], i * 4); this.dat.set([size, 0], i * 2); this.grow[i] = grow
  }
  update(dt: number) {
    let any = 0
    for (let i = 0; i < this.max; i++) {
      const l = this.life[i * 3]; if (l <= 0) { if (this.dat[i * 2 + 1]) { this.dat[i * 2 + 1] = 0; any++ } continue } any++
      const n = this.life[i * 3] = l - dt, t = 1 - n / this.life[i * 3 + 1]; this.vel[i * 4 + 1] -= this.vel[i * 4 + 3] * dt
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k] += this.vel[i * 4 + k] * dt
      this.dat[i * 2] += this.grow[i] * dt; this.dat[i * 2 + 1] = this.life[i * 3 + 2] * Math.min(1, t * 7) * Math.max(0, 1 - t) ** .8
    }
    if (any || this.alive) for (const k of ['position', 'aCol', 'aDat']) this.geo.attributes[k].needsUpdate = true; this.alive = any
  }
}
export const uPx = { value: 1000 }
function sprite(additive: boolean, night = false) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uPx, uNight: U.uNight },
    vertexShader: `attribute vec3 aCol; attribute vec2 aDat; varying vec4 vC; uniform float uPx, uNight; void main() { vC = vec4(aCol, aDat.y ${night ? '* uNight' : ''}); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = vC.a > .002 ? aDat.x * uPx / -p.z : 0.; }`,
    fragmentShader: `varying vec4 vC; void main() { vec2 q = gl_PointCoord - .5; float r = length(q) * 2.; if (r > 1.) discard; float a = ${additive ? 'pow(1. - r, 2.2)' : 'smoothstep(1., .35, r)'}; vec3 c = vC.rgb ${additive ? '' : '* (1. - (q.y + .15) * .35)'}; gl_FragColor = vec4(c, vC.a * a);
      #include <colorspace_fragment>
    }`,
  })
}
const C = (c: number) => new THREE.Color(c)
const SMOKE = [C(0xf2f1ec), C(0xd8d6cf), C(0x9b9a96)], FIRE = [C(0xffd34a), C(0xff8a2a), C(0xf0452a)], DUST = C(0xe9dcc0), SPARK = [0xffd34a, 0xf2715b, 0x5fe0d0, 0xb58af0, 0xffffff, 0x8fe06a].map(C)
export class Fx {
  group = new THREE.Group(); soft = new Cloud(420, false); glow = new Cloud(700, true); private lampPts: THREE.Points; private lampMat = sprite(true, true); private weather: THREE.LineSegments; private snow: THREE.Points; rain = 0; snowing = 0; private rockets: { x: number; y: number; z: number; t: number; c: THREE.Color }[] = []
  private uW = { uTime: U.uTime, uC: { value: new THREE.Vector3() }, uA: { value: 0 }, uPx }
  constructor() {
    this.lampPts = new THREE.Points(new THREE.BufferGeometry(), this.lampMat); this.lampPts.frustumCulled = false; this.lampPts.renderOrder = 4
    const n = 900, p = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x, y, z, x, y + .03, z], i * 6) }
    const box = 'vec3 q = position; q.y = fract(q.y - uTime * SPD + 0.) ; vec3 w = vec3((fract(q.x - uC.x / 30.) - .5) * 30. + uC.x, q.y * 13., (fract(q.z - uC.z / 30.) - .5) * 30. + uC.z);'
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(p, 3)); rg.setAttribute('aE', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => i % 2), 1))
    this.weather = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.uW, vertexShader: `attribute float aE; uniform float uTime; uniform vec3 uC; void main() { ${box.replace('q.y - uTime * SPD', 'q.y - aE * .03 - uTime * 1.1')} w.y += aE * .45; w.x += aE * .06; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, fragmentShader: 'uniform float uA; void main() { gl_FragColor = vec4(.8, .9, 1., .42 * uA); }' })); this.weather.frustumCulled = false; this.weather.visible = false
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(1100 * 3).map(() => Math.random()), 3))
    this.snow = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.uW, vertexShader: `uniform float uTime, uPx; uniform vec3 uC; void main() { ${box.replace('SPD', '.085')} w.x += sin(uTime + position.z * 40.) * .4; vec4 v = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * v; gl_PointSize = .075 * uPx / -v.z; }`, fragmentShader: 'uniform float uA; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(1., 1., 1., smoothstep(1., .3, r) * uA * .9); }' })); this.snow.frustumCulled = false; this.snow.visible = false
    this.group.add(this.soft.points, this.glow.points, this.lampPts, this.weather, this.snow)
  }
  lamps(p: THREE.Vector3[], extra: THREE.Vector3[]) {
    const all = [...p, ...extra], n = all.length, pos = new Float32Array(n * 6), col = new Float32Array(n * 6), d = new Float32Array(n * 4)
    all.forEach((v, i) => { pos.set([v.x, v.y, v.z, v.x, .12, v.z], i * 6); col.set([1, .78, .42, 1, .66, .3], i * 6); d.set(i < p.length ? [.5, .8, 1.5, .2] : [.9, .8, 0, 0], i * 4) })
    const g = this.lampPts.geometry; g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aDat', new THREE.BufferAttribute(d, 2)); g.setDrawRange(0, n * 2)
  }
  smoke(x: number, y: number, z: number, s: number, dark = 0) { this.soft.emit(x, y, z, .10 + Math.random() * .06, .22 + Math.random() * .08, .03, .13 * s + .04, .13 * s + .03, 3.4, SMOKE[dark], .5) }
  fire(x: number, y: number, z: number, r: number) {
    const k = () => (Math.random() - .5) * r; for (let i = 0; i < 2; i++) this.glow.emit(x + k(), y * Math.random(), z + k(), 0, .5 + Math.random() * .4, 0, .34, -.25, .7, FIRE[(Math.random() * 3) | 0], .9)
    if (Math.random() < .5) this.soft.emit(x + k(), y + .1, z + k(), .12, .5, .02, .25, .3, 2.2, SMOKE[2], .5)
  }
  splash(x: number, y: number, z: number) { for (let i = 0; i < 14; i++) this.soft.emit(x, y + .5, z, (Math.random() - .5) * 1.2, Math.random() * .8, (Math.random() - .5) * 1.2, .1, 0, .7, C(0x9fdcf0), .9, 3) }
  dust(x: number, z: number, s: number) { for (let i = 0; i < 12 * s; i++) { const a = i / (12 * s) * Math.PI * 2, r = s * .48; this.soft.emit(x + Math.sin(a) * r, .06, z + Math.cos(a) * r, Math.sin(a) * .5, .16, Math.cos(a) * .5, .16, .3, .8, DUST, .75) } }
  sparkle(x: number, y: number, z: number, s: number) { for (let i = 0; i < 16; i++) this.glow.emit(x + (Math.random() - .5) * s, y * Math.random(), z + (Math.random() - .5) * s, 0, .4 + Math.random() * .5, 0, .16, -.08, 1.1, SPARK[i % 2 ? 0 : 4], .9) }
  firework(x: number, z: number) { this.rockets.push({ x, y: .5, z, t: .9 + Math.random() * .4, c: SPARK[(Math.random() * SPARK.length) | 0] }) }
  update(dt: number, cam: THREE.Vector3) {
    for (const r of [...this.rockets]) { r.t -= dt; r.y += 4.6 * dt; this.glow.emit(r.x, r.y, r.z, 0, -.4, 0, .16, -.1, .4, SPARK[0], .8); if (r.t <= 0) { this.rockets.splice(this.rockets.indexOf(r), 1); for (let i = 0; i < 60; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 7, q = Math.sqrt(1 - u * u), v = 1.5 + Math.random() * .5; this.glow.emit(r.x, r.y, r.z, q * Math.cos(a) * v, u * v, q * Math.sin(a) * v, .3, -.1, 1.5, i % 5 ? r.c : SPARK[4], 1, .9) } } }
    this.soft.update(dt); this.glow.update(dt); this.uW.uC.value.copy(cam); const a = Math.max(this.rain, this.snowing); this.uW.uA.value = a; this.weather.visible = this.rain > .02; this.snow.visible = this.snowing > .02
  }
}
