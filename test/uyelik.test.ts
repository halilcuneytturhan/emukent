import { beforeEach, expect, it, vi } from 'vitest'
/** Telefondaki yol: sahte RevenueCat ile üyeliğin açılması, yenilenmesi ve bitmesi; altın paketlerinin bir kez verilmesi. */
interface Tx { transactionIdentifier: string; productIdentifier: string; purchaseDate: string }
const s = vi.hoisted(() => ({ member: false, tx: [] as unknown[], broken: false, at: '2026-12-24T10:00:00Z', listen: (() => {}) as (c: unknown) => void, configured: 0, buy: (async () => {}) as (id: string) => Promise<void>, status: 2 }))
const info = () => ({ requestDate: s.at, entitlements: { active: s.member ? { baskan: {} } : {} }, nonSubscriptionTransactions: [...s.tx] })
vi.mock('../src/audio', () => ({ suspend() {}, resume() {}, play() {} }))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true }, registerPlugin: () => ({ get: async () => ({ value: null }), set: async () => {}, remove: async () => {} }) }))
vi.mock('@revenuecat/purchases-capacitor', () => {
  const customer = async () => { if (s.broken) throw new Error('mağaza yok'); return { customerInfo: info() } }
  const product = (id: string) => ({ identifier: id, price: id.endsWith('yillik') ? 449.99 : 49.99, priceString: '₺', pricePerMonthString: '₺37,50', introPrice: id.endsWith('yillik') ? { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 3, cycles: 1 } : null })
  return { Purchases: {
    configure: async () => { s.configured++ }, addCustomerInfoUpdateListener: async (f: (c: unknown) => void) => { s.listen = f; return '1' }, getCustomerInfo: customer, restorePurchases: customer,
    getProducts: async (o: { productIdentifiers: string[] }) => ({ products: o.productIdentifiers.map(product) }), checkTrialOrIntroductoryPriceEligibility: async (o: { productIdentifiers: string[] }) => Object.fromEntries(o.productIdentifiers.map(i => [i, { status: s.status }])),
    // Gerçekteki gibi: satın alma yanıtındaki işlem no Apple'ın, müşteri kaydındaki RevenueCat'in; ikisi aynı değildir.
    purchaseStoreProduct: async (o: { product: { identifier: string } }) => { await s.buy(o.product.identifier); return { productIdentifier: o.product.identifier, transaction: { transactionIdentifier: 'apple-1' }, customerInfo: info() } },
  } }
})
vi.stubEnv('VITE_REVENUECAT_IOS_KEY', 'appl_test')
const page = { hidden: false, wake: () => {}, addEventListener(_: string, f: () => void) { page.wake = f } }
vi.stubGlobal('document', page)
import * as gelir from '../src/gelir'
import { progress } from '../src/store'
const game = { playing: true, paused: false, city: { money: 0, s: { net: 1 } }, save: async () => {} }, told: string[] = [], settle = () => new Promise(r => setTimeout(r, 5))
const tx = (id: string, pack = 0, at = '2026-12-24T10:05:00Z'): Tx => ({ transactionIdentifier: id, productIdentifier: gelir.PACKS[pack].id, purchaseDate: at }), init = () => gelir.init(game as never)
gelir.onGrant(k => { told.push(k) })
beforeEach(() => { Object.assign(progress, { vip: false, vault: 0, tx: [], since: '' }); game.playing = true; game.city.money = 0; s.member = false; s.tx = []; s.broken = false; s.status = 2; s.buy = async () => {}; told.length = 0; for (const k in gelir.items) delete gelir.items[k] })

it('etkin abonelik açılışta üyeliği sessizce açar, biten abonelik kapatır', async () => {
  s.member = true; await init(); expect([progress.vip, told]).toEqual([true, []]); s.member = false; await init(); expect(progress.vip).toBe(false)
})
it('abonelik uygulama arkadayken biterse öne gelince kapanır', async () => {
  s.member = true; await init(); s.member = false; page.wake(); await settle(); expect(progress.vip).toBe(false)
})
it('mağaza yanıt vermezse son bilinen durum kalır', async () => {
  s.member = true; await init(); s.broken = true; await gelir.refresh(); await init(); expect(progress.vip).toBe(true)
})
it('üyelik satın alınınca bir kez duyurulur, yenileme sessizdir', async () => {
  await init(); s.buy = async () => { s.member = true; s.listen(info()) }; expect(await gelir.buy(gelir.MONTH)).toBe('ok'); s.listen(info()); await settle(); expect([progress.vip, told]).toEqual([true, ['vip']])
})
it('iade üyeliği kapatır', async () => { s.member = true; await init(); s.member = false; s.listen(info()); await settle(); expect(progress.vip).toBe(false) })
it('geri yükleme yalnız etkin üyelikte olumlu döner', async () => {
  await init(); expect(await gelir.restore()).toBe(false); s.member = true; expect([await gelir.restore(), progress.vip]).toEqual([true, true])
})
it('altın paketi bir kez verilir: yanıt, dinleyici ve sonraki açılış aynı işlemi getirse de', async () => {
  await init(); s.buy = async () => { s.tx = [tx('rc-1')]; s.listen(info()) }; expect(await gelir.buy(gelir.PACKS[0].id)).toBe('ok'); s.listen(info()); await init(); await settle(); expect([game.city.money, told]).toEqual([5000, ['gold']])
})
it('aynı paket ikinci kez alınınca yeniden verilir', async () => {
  await init(); for (const n of [1, 2]) { s.buy = async () => { s.tx = [...s.tx, tx('rc-' + n)] }; await gelir.buy(gelir.PACKS[0].id) } expect(game.city.money).toBe(10000)
})
it('altmıştan çok alışverişten sonra eski paketler yeniden verilmez', async () => {
  await init(); s.tx = Array.from({ length: 70 }, (_, i) => tx('rc-' + i)); s.listen(info()); await settle(); s.listen(info()); await settle(); expect(game.city.money).toBe(350000)
})
it('ödeme alınıp uygulama kapanırsa altın sonraki açılışta gelir', async () => { await init(); game.playing = false; s.tx = [tx('rc-9', 1)]; await init(); expect(progress.vault).toBe(25000) })
it('onay bekleyen paket onaylanınca gelir', async () => {
  await init(); s.buy = async () => { throw Object.assign(new Error('bekliyor'), { code: '20' }) }; expect(await gelir.buy(gelir.PACKS[0].id)).toBe('pending'); expect(game.city.money).toBe(0); s.tx = [tx('rc-3')]; s.listen(info()); await settle(); expect(game.city.money).toBe(5000)
})
it('oyun silinip yeniden kurulunca eski paketler verilmez, yenisi verilir', async () => {
  s.tx = [tx('eski', 2, '2026-11-01T09:00:00Z')]; await init(); await gelir.restore(); expect(game.city.money).toBe(0); s.buy = async () => { s.tx = [tx('eski-2', 2, '2026-11-02T09:00:00Z'), ...s.tx, tx('yeni')] }; await gelir.buy(gelir.PACKS[0].id); expect(game.city.money).toBe(5000)
})
it('vazgeçme hata sayılmaz, hata altın vermez', async () => {
  await init(); s.buy = async () => { throw Object.assign(new Error(''), { code: '1' }) }; expect(await gelir.buy(gelir.PACKS[0].id)).toBe('cancel'); s.buy = async () => { throw new Error('ağ') }; expect(await gelir.buy(gelir.PACKS[0].id)).toBe('error'); expect(game.city.money).toBe(0)
})
it('deneme yalnız hakkı olana gösterilir', async () => {
  await init(); await gelir.loadPrices(); expect([gelir.items[gelir.YEAR].trial, gelir.items[gelir.YEAR].unit, gelir.items[gelir.YEAR].monthly, gelir.items[gelir.MONTH].trial]).toEqual([3, 'day', '₺37,50', undefined]); s.status = 1; await gelir.loadPrices(); expect(gelir.items[gelir.YEAR].trial).toBeUndefined()
})
it('RevenueCat bir kez kurulur', () => { expect(s.configured).toBe(1) })
it('hediye ay gerçek fiyatlardan, abartmadan hesaplanır', () => {
  const free = (y: number, m: number) => { gelir.items[gelir.YEAR] = { id: gelir.YEAR, price: '', amount: y }; gelir.items[gelir.MONTH] = { id: gelir.MONTH, price: '', amount: m }; return gelir.freeMonths() }
  expect([free(449.99, 49.99), free(459.99, 49.99), free(599.88, 49.99), free(700, 49.99)]).toEqual([3, 2, 0, 0]); delete gelir.items[gelir.YEAR]; expect(gelir.freeMonths()).toBe(0)
})
