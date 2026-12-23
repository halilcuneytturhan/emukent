import * as THREE from 'three'
import { model } from './models'
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), WHITE = new THREE.Color(1, 1, 1)
/** Büyüyebilen örnekli çizim: model verisi paylaşılır, yalnız örnek verisi çoğalır. */
export class Batch {
  mesh!: THREE.InstancedMesh; private inst!: THREE.InstancedBufferAttribute; n = 0
  constructor(public key: string, private mat: THREE.Material, private parent: THREE.Object3D, public max = 16, private shadow = true) { this.alloc() }
  private alloc() {
    const src = model(this.key), g = new THREE.BufferGeometry(), old = this.mesh, oi = this.inst
    for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.boundingSphere = src.boundingSphere
    this.inst = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); g.setAttribute('aInst', this.inst)
    this.mesh = new THREE.InstancedMesh(g, this.mat, this.max); this.mesh.frustumCulled = false; this.mesh.castShadow = this.shadow; this.mesh.receiveShadow = true
    if (old) { (this.mesh.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array); (this.inst.array as Float32Array).set(oi.array); this.parent.remove(old); old.dispose() } this.parent.add(this.mesh)
  }
  begin() { this.n = 0 }
  push(x: number, y: number, z: number, ry = 0, s = 1, c = WHITE, rx = 0, rz = 0, sy = s, a = .3) {
    if (this.n >= this.max) { this.max *= 2; this.alloc() }
    this.mesh.setMatrixAt(this.n, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(s, sy, s))); this.inst.setXYZW(this.n, c.r, c.g, c.b, a); this.n++
  }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; this.inst.needsUpdate = true }
  dispose() { this.parent.remove(this.mesh); this.mesh.dispose() }
}
/** Anahtarla açılan yığınlar */
export class Batches {
  map = new Map<string, Batch>()
  constructor(private mat: THREE.Material, private parent: THREE.Object3D, private noShadow: string[] = []) {}
  get(k: string) { let b = this.map.get(k); if (!b) this.map.set(k, b = new Batch(k, this.mat, this.parent, 16, !this.noShadow.includes(k))); return b }
  begin() { for (const b of this.map.values()) b.begin() } end() { for (const b of this.map.values()) b.end() }
  dispose() { for (const b of this.map.values()) b.dispose(); this.map.clear() }
}
