import * as THREE from 'three'
import type { City } from '../sim/city'
import { SEA } from '../sim/maps'
import { toy, U } from './geo'
import { Batches } from './batch'

const PX = 128, GAP = 12, CELL = PX + GAP * 2
/** 16 bağlantı maskesi × 2 yol türü için doku atlası. Bitler: 1 +x, 2 +z, 4 −x, 8 −z */
function atlas() {
  const c = document.createElement('canvas'); c.width = CELL * 8; c.height = CELL * 4; const g = c.getContext('2d')!
  const D = [[1, 0], [0, 1], [-1, 0], [0, -1]]
  for (let kind = 0; kind < 2; kind++) for (let m = 0; m < 16; m++) {
    const w = kind ? .78 : .6, ox = (m % 8) * CELL + GAP, oy = ((m >> 3) + kind * 2) * CELL + GAP
    g.save(); g.beginPath(); g.rect(ox - GAP, oy - GAP, CELL, CELL); g.clip(); g.translate(ox + PX / 2, oy + PX / 2); g.scale(PX, PX)
    g.fillStyle = '#e6dac4'; g.fillRect(-1, -1, 2, 2)
    g.strokeStyle = 'rgba(150,130,100,.28)'; g.lineWidth = .008; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(i / 8 + .0625, -1); g.lineTo(i / 8 + .0625, 1); g.moveTo(-1, i / 8 + .0625); g.lineTo(1, i / 8 + .0625); g.stroke() }
    const arms = [0, 1, 2, 3].filter(b => m >> b & 1)
    const paths = () => {
      g.beginPath()
      if (!arms.length) g.arc(0, 0, .02, 0, 7)
      if (arms.length === 1) { const [x, y] = D[arms[0]]; g.moveTo(x * .7, y * .7); g.lineTo(x * .02, y * .02) }
      for (let a = 0; a < arms.length; a++) for (let b = a + 1; b < arms.length; b++) { const p = D[arms[a]], q = D[arms[b]]; g.moveTo(p[0] * .7, p[1] * .7); g.lineTo(p[0] * .5, p[1] * .5); p[0] + q[0] === 0 && p[1] + q[1] === 0 ? g.lineTo(q[0] * .5, q[1] * .5) : g.quadraticCurveTo(0, 0, q[0] * .5, q[1] * .5); g.lineTo(q[0] * .7, q[1] * .7) }
    }
    g.lineCap = 'round'; g.lineJoin = 'round'
    paths(); g.lineWidth = w + .07; g.strokeStyle = '#c9b999'; g.stroke(); paths(); g.lineWidth = w + .035; g.strokeStyle = '#fbf4e4'; g.stroke()
    paths(); g.lineWidth = w; g.strokeStyle = kind ? '#53616b' : '#5e6b73'; g.stroke()
    g.lineCap = 'butt'
    if (arms.length === 2) {
      if (kind) { paths(); g.lineWidth = .05; g.strokeStyle = '#f0b23c'; g.stroke(); paths(); g.lineWidth = .022; g.strokeStyle = '#53616b'; g.stroke()
        const [p, q] = [D[arms[0]], D[arms[1]]], str = p[0] + q[0] === 0 && p[1] + q[1] === 0
        if (str) for (const s of [-1, 1]) { g.setLineDash([.125, .125]); g.lineDashOffset = .0625; g.beginPath(); const nx = -p[1] * .2 * s, ny = p[0] * .2 * s; g.moveTo(p[0] * .5 + nx, p[1] * .5 + ny); g.lineTo(q[0] * .5 + nx, q[1] * .5 + ny); g.lineWidth = .018; g.strokeStyle = 'rgba(255,255,255,.75)'; g.stroke(); g.setLineDash([]) }
      } else { g.setLineDash([.125, .125]); g.lineDashOffset = .1375; paths(); g.lineWidth = .024; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke(); g.setLineDash([]) }
    } else if (arms.length > 2) for (const a of arms) { const [x, y] = D[a]; g.save(); g.rotate(Math.atan2(y, x)); g.fillStyle = 'rgba(255,255,255,.88)'; const k = kind ? 6 : 5; for (let i = 0; i < k; i++) g.fillRect(.385, -w / 2 + .035 + i * (w - .07) / k + .012, .085, (w - .07) / k * .55); g.restore() }
    g.restore()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t
}
let MAT: THREE.MeshLambertMaterial | null = null
function material() {
  if (MAT) return MAT
  MAT = new THREE.MeshLambertMaterial({ map: atlas() })
  MAT.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDim, uSnow;').replace('#include <color_fragment>', `#include <color_fragment>
    float lum = dot(diffuseColor.rgb, vec3(.33)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .96, 1.), uSnow * smoothstep(.35, .7, lum) * .75);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum * .5 + .4), uDim * .6);`) }
  return MAT
}
export const ROAD_Y = .045
const SOLID = toy()
/** Yol yüzeyi, köprüler ve sokak lambaları */
export class Roads {
  group = new THREE.Group(); lamps: THREE.Vector3[] = []; private parts: THREE.Mesh[] = []; private b = new Batches(SOLID, this.group)
  dispose() { this.b.dispose(); for (const p of this.parts) p.geometry.dispose() }
  build(c: City) {
    for (const p of this.parts) { this.group.remove(p); p.geometry.dispose() } this.parts = []; this.lamps = []
    const v: number[] = [], nn: number[] = [], uv: number[] = [], n = c.n, W = CELL * 8, H = CELL * 4
    const bridges: [number, number, number][] = [], lamps: [number, number, number][] = []
    const quad = (p: number[][], no: number[], t: number[][]) => { for (const k of [0, 1, 2, 0, 2, 3]) { v.push(...p[k]); nn.push(...no); uv.push(...t[k]) } }
    for (let i = 0; i < n * n; i++) {
      const kind = c.road[i]; if (!kind) continue; const x = i % n, y = (i / n) | 0
      const nb = [[x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]].map(([a, b]) => c.in(a, b) && !!c.road[c.i(a, b)])
      const m = +nb[0] | +nb[1] << 1 | +nb[2] << 2 | +nb[3] << 3, ox = (m % 8) * CELL + GAP, oy = ((m >> 3) + (kind - 1) * 2) * CELL + GAP
      const T = (a: number, b: number) => [(ox + a * PX) / W, (oy + b * PX) / H], Y = ROAD_Y
      quad([[x, Y, y], [x, Y, y + 1], [x + 1, Y, y + 1], [x + 1, Y, y]], [0, 1, 0], [T(0, 0), T(0, 1), T(1, 1), T(1, 0)])
      const e = [T(.02, .02), T(.02, .02), T(.02, .02), T(.02, .02)], lo = -.02
      if (!nb[0]) quad([[x + 1, Y, y + 1], [x + 1, lo, y + 1], [x + 1, lo, y], [x + 1, Y, y]], [1, 0, 0], e)
      if (!nb[1]) quad([[x, Y, y + 1], [x, lo, y + 1], [x + 1, lo, y + 1], [x + 1, Y, y + 1]], [0, 0, 1], e)
      if (!nb[2]) quad([[x, Y, y], [x, lo, y], [x, lo, y + 1], [x, Y, y + 1]], [-1, 0, 0], e)
      if (!nb[3]) quad([[x + 1, Y, y], [x + 1, lo, y], [x, lo, y], [x, Y, y]], [0, 0, -1], e)
      const alongX = nb[0] || nb[2], cross = alongX && (nb[1] || nb[3])
      if (c.land[i] === SEA) bridges.push([x + .5, y + .5, cross ? 2 : alongX ? 0 : 1])
      if ((x + y) % 2 === 0 && !cross) { const s = (x + y) % 4 ? 1 : -1; alongX ? lamps.push([x + .5, y + .5 + s * .455, s > 0 ? Math.PI : 0]) : lamps.push([x + .5 + s * .455, y + .5, s > 0 ? -Math.PI / 2 : Math.PI / 2]) }
    }
    if (!v.length) { this.b.begin(); this.b.end(); return }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    const mesh = new THREE.Mesh(g, material()); mesh.receiveShadow = true; this.parts.push(mesh); this.group.add(mesh)
    this.b.begin()
    const inst = (key: string, l: [number, number, number][], y: number, rot: (r: number) => number) => { const b = this.b.get(key); for (const [x, z, r] of l) b.push(x, y, z, rot(r)) }
    inst('kopru', bridges.filter(b => b[2] < 2), 0, r => r ? Math.PI / 2 : 0); inst('lamba', lamps, ROAD_Y, r => r)
    this.b.end()
    for (const [x, z, r] of lamps) this.lamps.push(new THREE.Vector3(x + Math.sin(r) * .09, ROAD_Y + .365, z + Math.cos(r) * .09))
  }
}
