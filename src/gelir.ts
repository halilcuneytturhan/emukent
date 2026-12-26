import { Capacitor, registerPlugin } from '@capacitor/core'
import type { CustomerInfo, PurchasesStoreProduct } from '@revenuecat/purchases-capacitor'
import * as audio from './audio'
import type { Game } from './game'
import { progress, saveProgress, totalStars } from './store'

/** `amount` sayısal fiyat, `monthly` yıllık planın aylık karşılığı (mağazanın biçimiyle), `trial` kullanıcının hâlâ hakkı olan ücretsiz deneme. */
export interface Item { id: string; price: string; amount: number; monthly?: string; trial?: number; unit?: 'day' | 'week' | 'month' | 'year' }
/** Reklam ve abonelik yönetim sayfası. Yerel kısım: plugins/gelir (resmî Google AdMob SDK'sı). Satın alma: RevenueCat. */
interface Plugin {
  manage(): Promise<void>; adsInit(): Promise<{ ok: boolean; privacy: boolean }>; adsPrivacy(): Promise<void>; loadAd(o: { unit: string; rewarded: boolean }): Promise<{ ok: boolean }>; showAd(o: { rewarded: boolean }): Promise<{ shown: boolean; earned: boolean }>
}
const P = 'com.emukent.app.', NATIVE = Capacitor.isNativePlatform(), DEV = import.meta.env.DEV && !NATIVE
/** Başkan Üyeliği: aynı abonelik grubunda iki plan. İkisi de RevenueCat'te `baskan` hakkına (entitlement) bağlıdır; süre bitince hak kapanır. */
export const HAK = 'baskan'
export const YEAR = P + 'baskan.yillik', MONTH = P + 'baskan.aylik', SUBS = [YEAR, MONTH]
export const PACKS = [{ id: P + 'altin.kese', n: 3000 }, { id: P + 'altin.sandik', n: 12000 }, { id: P + 'altin.hazine', n: 40000 }] as const
const UNIT = { r: (import.meta.env.VITE_ADMOB_REWARDED as string) || '', i: (import.meta.env.VITE_ADMOB_INTERSTITIAL as string) || '' }
/** Bu derlemede reklam var mı? AdMob kimliği yoksa oyunun hiçbir yerinde reklam sözü geçmez. Geliştirmede deneme reklamı çıkar; VITE_REKLAMSIZ=1 mağaza görselleri için onu da kapatır. */
export const hasAds = DEV ? !import.meta.env.VITE_REKLAMSIZ : !!(UNIT.r || UNIT.i)
const N = registerPlugin<Plugin>('Gelir')
export const items: Record<string, Item> = {}; const goods: Record<string, PurchasesStoreProduct> = {}
let game: Game, adsOk = DEV && hasAds, busy = false, ready = false, lastFull = Date.now(), notify: (kind: 'gold' | 'vip', n: number) => void = () => {}
export let privacyForm = false
export const onGrant = (f: typeof notify) => { notify = f }
const day = () => new Date().toISOString().slice(0, 10)

// Sırayla: aynı işlem iki kez gelse de ikincisi, birincinin kaydı yazılmadan bitmez.
let queue: Promise<void> = Promise.resolve()
const enqueue = (f: () => Promise<void>) => { const p = queue.then(f); queue = p.catch(() => {}); return p }
const grant = (id: string, tx: string) => enqueue(() => give(id, tx))
const setVip = async (on: boolean) => { if (progress.vip === on) return false; progress.vip = on; if (NATIVE) void loadPrices() /* deneme hakkı değişmiş olabilir */; await saveProgress(); return true }
async function give(id: string, tx: string) {
  if (SUBS.includes(id)) { if (await setVip(true)) notify('vip', 0); return }
  if (progress.tx.includes(tx)) return
  progress.tx = [...progress.tx, tx]; const p = PACKS.find(k => k.id === id)
  if (p) { if (game.playing) game.city.money += p.n; else progress.vault += p.n }
  if (game.playing) await game.save(); await saveProgress(); notify('gold', p?.n ?? 0)
}

// ---- RevenueCat
type RC = typeof import('@revenuecat/purchases-capacitor').Purchases
/** Eklenti vekili `then` çağrısını da yakaladığından söz (promise) içinde çıplak taşınmaz. */
let rc: Promise<{ S: RC }> | null = null
function store() {
  const key = (import.meta.env.VITE_REVENUECAT_IOS_KEY as string) || ''; if (!key) return Promise.reject(new Error('mağaza yok'))
  rc ??= (async () => { const { Purchases: S } = await import('@revenuecat/purchases-capacitor'); await S.configure({ apiKey: key }); await S.addCustomerInfoUpdateListener(c => void apply(c, ready)); return { S } })().catch(e => { rc = null; throw e })
  return rc
}
/**
 * Üyelik ve altın yalnız müşteri kaydından okunur. Satın alma yanıtındaki işlem no kullanılmaz: o Apple'ın, kayıttaki RevenueCat'in numarasıdır;
 * ikisi karışırsa aynı ödeme iki kez sayılır. `since` (sunucu saati) öncesi paketler eski kurulumundur, yeniden verilmez.
 */
const apply = (c: CustomerInfo, tell: boolean) => enqueue(async () => {
  if (!progress.since) { progress.since = c.requestDate; await saveProgress() }
  const on = HAK in c.entitlements.active; if (await setVip(on) && on && tell) notify('vip', 0)
  for (const t of c.nonSubscriptionTransactions) if (PACKS.some(p => p.id === t.productIdentifier) && Date.parse(t.purchaseDate) > Date.parse(progress.since)) await give(t.productIdentifier, t.transactionIdentifier)
})
const read = async (tell: boolean) => apply((await (await store()).S.getCustomerInfo()).customerInfo, tell)
/** Açılışta bir kez */
export async function init(g: Game) {
  game = g; if (DEV) { for (const [i, p] of PACKS.entries()) items[p.id] = { id: p.id, price: ['₺49,99', '₺149,99', '₺399,99'][i], amount: [49.99, 149.99, 399.99][i] }; items[YEAR] = { id: YEAR, price: '₺449,99', amount: 449.99, monthly: '₺37,50', trial: 3, unit: 'day' }; items[MONTH] = { id: MONTH, price: '₺49,99', amount: 49.99 }; return } if (!NATIVE) return
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh() })
  if (UNIT.r || UNIT.i) void startAds()
  try { await read(false) } catch { /* mağaza yok; oyun sürer */ } ready = true; void loadPrices()
}
/** Üyelik sürüyor mu? Uygulama öne gelince ve abonelik yönetiminden dönünce bakılır. Mağaza yanıt vermezse son bilinen durum kalır. */
export async function refresh() { if (!NATIVE || busy) return; try { await read(true) } catch { /* durum değişmez */ } }
export async function manage() { if (NATIVE) try { await N.manage(); await refresh(); return } catch { /* aşağıdaki sayfa açılır */ } window.open('https://apps.apple.com/account/subscriptions', '_blank') }
/** Yıllık plan kaç ay bedavaya geliyor: mağazadaki gerçek fiyatlardan, abartmadan (%1 yuvarlama payı). */
export function freeMonths() { const y = items[YEAR]?.amount, m = items[MONTH]?.amount; if (!y || !m) return 0; let paid = Math.round(y / m); if (y > m * paid * 1.01) paid++; return Math.max(0, 12 - paid) }
export async function loadPrices() { if (DEV) return true; if (!NATIVE) return false
  try {
    const { S } = await store(), { products } = await S.getProducts({ productIdentifiers: [...PACKS.map(k => k.id), ...SUBS] }), may = await S.checkTrialOrIntroductoryPriceEligibility({ productIdentifiers: SUBS }).catch(() => ({} as Record<string, { status: number }>))
    for (const p of products) {
      const it: Item = { id: p.identifier, price: p.priceString, amount: p.price }, o = p.introPrice; goods[it.id] = p; if (it.id === YEAR && p.pricePerMonthString) it.monthly = p.pricePerMonthString
      if (o && o.price === 0 && may[it.id]?.status === 2 /* hakkı var */) { it.trial = o.periodNumberOfUnits * o.cycles; it.unit = o.periodUnit.toLowerCase() as Item['unit'] }
      items[it.id] = it
    }
  } catch { /* çevrimdışı */ }
  return Object.keys(items).length > 0 }
export async function buy(id: string) {
  if (busy) return 'busy'; busy = true
  try { if (DEV) { await grant(id, 'dev' + Math.random()); return 'ok' } 
    const { S } = await store(); if (!progress.since) await read(false); if (!goods[id]) await loadPrices(); if (!goods[id]) return 'error'
    const n = progress.tx.length; await apply((await S.purchaseStoreProduct({ product: goods[id] })).customerInfo, true); return (SUBS.includes(id) ? progress.vip : progress.tx.length > n) ? 'ok' : 'pending'
  } catch (e) { const code = String((e as { code?: string | number }).code); return code === '1' ? 'cancel' : code === '20' ? 'pending' : 'error' } finally { busy = false }
}
export async function restore() { if (DEV) return progress.vip; try { await apply((await (await store()).S.restorePurchases()).customerInfo, false); return progress.vip } catch { return false } }

// ---- reklam
async function startAds() { try { const r = await N.adsInit(); adsOk = r.ok; privacyForm = r.privacy; if (adsOk) { void load('r'); if (!progress.vip) void load('i') } } catch { adsOk = false } }
const load = (k: 'r' | 'i') => UNIT[k] ? N.loadAd({ unit: UNIT[k], rewarded: k === 'r' }).then(r => r.ok).catch(() => false) : Promise.resolve(false)
export const adsPrivacy = () => N.adsPrivacy().catch(() => {})
async function full(k: 'r' | 'i') {
  if (busy) return { shown: false, earned: false }; busy = true; const was = game.paused; game.paused = true; audio.suspend()
  try {
    if (DEV) { const e = document.createElement('div'); e.className = 'fakead'; e.textContent = 'Deneme reklamı'; document.body.append(e); await new Promise(r => setTimeout(r, 900)); e.remove(); return { shown: true, earned: true } }
    if (!await Promise.race([load(k), new Promise<boolean>(r => setTimeout(() => r(false), k === 'r' ? 8000 : 1500))])) return { shown: false, earned: false }
    return await N.showAd({ rewarded: k === 'r' })
  } catch { return { shown: false, earned: false } } finally { busy = false; game.paused = was; audio.resume(); lastFull = Date.now(); if (!DEV && adsOk) void load(k) }
}
/** Ödüllü destek sunulabilir mi? Üyeler de izler: destek altını reklamsız gelmez. */
export const canReward = () => adsOk && (DEV || !!UNIT.r)
export const WAIT = 180, PER_DAY = 12
export const supportWait = () => { if (progress.ad.day !== day()) return 0; if (progress.ad.n >= PER_DAY) return Infinity; return Math.max(0, Math.ceil(WAIT - (Date.now() - progress.ad.at) / 1000)) }
export const supportGold = () => { const v = Math.max(120, game.city.s.net * 60); return Math.round(Math.min(v, 3000) / 10) * 10 }
export async function support() {
  if (supportWait()) return 0; const n = supportGold(); if (!(await full('r')).earned) return 0
  progress.ad = { day: day(), n: progress.ad.day === day() ? progress.ad.n + 1 : 1, at: Date.now() }; game.city.money += n; await game.save(); await saveProgress(); return n
}
/** Bu derlemede bölüm arası reklam var mı? Yoksa mağaza "reklam çıkmaz" diye hak yazmaz. */
export const hasBreaks = hasAds && (DEV || !!UNIT.i)
/** Bölüm bitince ya da menüye dönünce; ilk yıldızdan önce ve 4 dakikadan sık gösterilmez. */
export async function between() { if (progress.vip || !adsOk || (!DEV && !UNIT.i) || !progress.tutorial || !totalStars() || Date.now() - lastFull < 240e3) return; await full('i') }
