import { beforeEach, expect, it, vi } from 'vitest'
/** Telefondaki yol: sahte StoreKit köprüsüyle üyeliğin açılması, yenilenmesi ve bitmesi. */
type Fn = (d: Record<string, unknown>) => void
const s = vi.hoisted(() => ({ owned: [] as string[], broken: false, on: {} as Record<string, (d: Record<string, unknown>) => void>, finished: [] as string[] }))
vi.mock('../src/audio', () => ({ suspend() {}, resume() {}, play() {} }))
vi.mock('@capacitor/core', () => {
  const own = async () => { if (s.broken) throw new Error('mağaza yok'); return { owned: [...s.owned] } }
  const gelir = { addListener: async (e: string, f: Fn) => { s.on[e] = f }, begin: own, owned: own, restore: own, products: async () => ({ products: [] }), finish: async (o: { tx: string }) => { s.finished.push(o.tx) } }
  return { Capacitor: { isNativePlatform: () => true }, registerPlugin: (n: string) => n === 'Gelir' ? gelir : { get: async () => ({ value: null }), set: async () => {}, remove: async () => {} } }
})
const page = { hidden: false, wake: () => {}, addEventListener(_: string, f: () => void) { page.wake = f } }
vi.stubGlobal('document', page)
import * as gelir from '../src/gelir'
import { progress } from '../src/store'
const game = { playing: true, paused: false, city: { money: 0, s: { net: 1 } }, save: async () => {} }, told: string[] = [], settle = () => new Promise(r => setTimeout(r, 5))
gelir.onGrant(k => { told.push(k) })
beforeEach(() => { Object.assign(progress, { vip: false, vault: 0, tx: [] }); game.city.money = 0; s.owned = []; s.broken = false; s.finished = []; told.length = 0; for (const k in gelir.items) delete gelir.items[k] })

it('etkin abonelik açılışta üyeliği açar, biten abonelik kapatır', async () => {
  s.owned = [gelir.MONTH]; await gelir.init(game as never); expect(progress.vip).toBe(true)
  s.owned = []; await gelir.init(game as never); expect(progress.vip).toBe(false)
})
it('abonelik uygulama arkadayken biterse öne gelince kapanır', async () => {
  s.owned = [gelir.YEAR]; await gelir.init(game as never); s.owned = []; page.wake(); await settle(); expect(progress.vip).toBe(false)
})
it('mağaza yanıt vermezse son bilinen durum kalır', async () => {
  s.owned = [gelir.YEAR]; await gelir.init(game as never); s.broken = true; await gelir.refresh(); await gelir.init(game as never); expect(progress.vip).toBe(true)
})
it('yeni üyelik bir kez duyurulur, yenileme sessizdir', async () => {
  await gelir.init(game as never); s.on.purchase({ id: gelir.MONTH, tx: '1', active: true }); s.on.purchase({ id: gelir.MONTH, tx: '2', active: true }); await settle()
  expect([progress.vip, told, s.finished]).toEqual([true, ['vip'], ['1', '2']])
})
it('süresi dolmuş işlem üyelik açmaz ama bitirilir', async () => {
  await gelir.init(game as never); s.on.purchase({ id: gelir.YEAR, tx: '3', active: false }); await settle(); expect([progress.vip, told, s.finished]).toEqual([false, [], ['3']])
})
it('iade üyeliği kapatır', async () => {
  s.owned = [gelir.YEAR]; await gelir.init(game as never); s.owned = []; s.on.revoked({ id: gelir.YEAR }); await settle(); expect(progress.vip).toBe(false)
})
it('geri yükleme yalnız etkin üyelikte olumlu döner', async () => {
  await gelir.init(game as never); expect(await gelir.restore()).toBe(false); s.owned = [gelir.MONTH]; expect([await gelir.restore(), progress.vip]).toEqual([true, true])
})
it('aynı altın işlemi iki kez gelirse bir kez verilir', async () => {
  await gelir.init(game as never); for (let i = 0; i < 2; i++) s.on.purchase({ id: gelir.PACKS[0].id, tx: '9', active: true }); await settle(); expect(game.city.money).toBe(5000)
})
it('hediye ay gerçek fiyatlardan, abartmadan hesaplanır', () => {
  const free = (y: number, m: number) => { gelir.items[gelir.YEAR] = { id: gelir.YEAR, price: '', amount: y }; gelir.items[gelir.MONTH] = { id: gelir.MONTH, price: '', amount: m }; return gelir.freeMonths() }
  expect([free(449.99, 49.99), free(459.99, 49.99), free(599.88, 49.99), free(700, 49.99)]).toEqual([3, 2, 0, 0]); delete gelir.items[gelir.YEAR]; expect(gelir.freeMonths()).toBe(0)
})
