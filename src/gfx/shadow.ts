import * as THREE from 'three'
/** Bazı WebKit/Metal ortamlarında donanımlı gölge karşılaştırması her yeri gölgede sayıyor (iOS simülatöründe görüldü).
 *  Oyun açılırken küçük bir sahnede denenir: güneşteki yer aydınlık, kutunun altı koyu çıkan ilk yöntem kullanılır; hiçbiri çalışmazsa gölge kapanır. */
export type ShadowKind = typeof THREE.PCFShadowMap | typeof THREE.BasicShadowMap | null
let found: ShadowKind | undefined
export function shadowKind(r: THREE.WebGLRenderer): ShadowKind {
  if (found !== undefined) return found
  const on = r.shadowMap.enabled, auto = r.shadowMap.autoUpdate, was = r.shadowMap.type, s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-4, 4, 4, -4, .1, 30), rt = new THREE.WebGLRenderTarget(16, 16)
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff }), floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), mat), box = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 8), mat), sun = new THREE.DirectionalLight(0xffffff, 2)
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; box.position.set(-2, 3, 0); box.castShadow = true
  // kutu kameranın yukarısında kaldığı için görüntüye girmez, yalnız gölgesi düşer
  cam.position.set(0, 1.5, 0); cam.lookAt(0, 0, 0); sun.position.set(0, 10, 0); sun.castShadow = true; sun.shadow.mapSize.setScalar(256); sun.shadow.bias = -.002; Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 }); s.add(floor, box, sun, sun.target)
  found = null; r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false
  for (const k of [THREE.PCFShadowMap, THREE.BasicShadowMap] as const) {
    r.shadowMap.type = k; r.shadowMap.needsUpdate = true; r.setRenderTarget(rt); r.clear(); r.render(s, cam); const px = new Uint8Array(1024); r.readRenderTargetPixels(rt, 0, 0, 16, 16, px)
    const at = (x: number) => px[(8 * 16 + x) * 4]; if (at(12) > 60 && at(3) < at(12) * .5) { found = k; break }
  }
  r.setRenderTarget(null); sun.shadow.map?.dispose(); rt.dispose(); mat.dispose(); floor.geometry.dispose(); box.geometry.dispose()
  r.shadowMap.enabled = on; r.shadowMap.autoUpdate = auto; r.shadowMap.type = found ?? was; if (found !== THREE.PCFShadowMap) console.info('emukent: gölge yöntemi', found === null ? 'kapalı' : 'yedek'); return found
}
