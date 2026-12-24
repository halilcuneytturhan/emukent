import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import * as audio from './audio'
import type { Game } from './game'
import { progress, saveProgress, totalStars } from './store'

/** `amount` sayısal fiyat, `monthly` yıllık planın aylık karşılığı (mağazanın biçimiyle), `trial` kullanıcının hâlâ hakkı olan ücretsiz deneme. */
export interface Item { id: string; price: string; amount: number; monthly?: string; trial?: number; unit?: 'day' | 'week' | 'month' | 'year' }
/** Satın alma ve reklam. Yerel kısım: plugins/gelir (StoreKit 2 + resmî Google AdMob SDK'sı). */
interface Plugin {
  begin(): Promise<{ owned: string[] }>; owned(): Promise<{ owned: string[] }>; products(o: { ids: string[] }): Promise<{ products: Item[] }>; manage(): Promise<void>
  buy(o: { id: string }): Promise<{ status: 'ok' | 'pending' | 'cancel' | 'error' }>; finish(o: { tx: string }): Promise<void>; restore(): Promise<{ owned: string[] }>
  adsInit(): Promise<{ ok: boolean; privacy: boolean }>; adsPrivacy(): Promise<void>; loadAd(o: { unit: string; rewarded: boolean }): Promise<{ ok: boolean }>; showAd(o: { rewarded: boolean }): Promise<{ shown: boolean; earned: boolean }>
  addListener(e: 'purchase', f: (d: { id: string; tx: string; active: boolean }) => void): Promise<PluginListenerHandle>; addListener(e: 'revoked', f: (d: { id: string }) => void): Promise<PluginListenerHandle>
}
const P = 'com.emukent.app.', NATIVE = Capacitor.isNativePlatform(), DEV = import.meta.env.DEV && !NATIVE
/** Başkan Üyeliği: aynı abonelik grubunda iki plan. Hak, StoreKit'in etkin aboneliklerinden okunur; süre bitince kapanır. */
export const YEAR = P + 'baskan.yillik', MONTH = P + 'baskan.aylik', SUBS = [YEAR, MONTH]
const member = (ids: string[]) => ids.some(id => SUBS.includes(id))
export const PACKS = [{ id: P + 'altin.kese', n: 5000 }, { id: P + 'altin.sandik', n: 25000 }, { id: P + 'altin.hazine', n: 100000 }] as const
const UNIT = { r: (import.meta.env.VITE_ADMOB_REWARDED as string) || '', i: (import.meta.env.VITE_ADMOB_INTERSTITIAL as string) || '' }
const N = registerPlugin<Plugin>('Gelir')
export const items: Record<string, Item> = {}
let game: Game, adsOk = DEV, busy = false, lastFull = Date.now(), notify: (kind: 'gold' | 'vip', n: number) => void = () => {}
export let privacyForm = false
export const onGrant = (f: typeof notify) => { notify = f }
const day = () => new Date().toISOString().slice(0, 10)

// Sırayla: aynı işlem iki kez gelse de ikincisi, birincinin kaydı yazılmadan bitmez.
let queue: Promise<void> = Promise.resolve()
const enqueue = (f: () => Promise<void>) => { const p = queue.then(f); queue = p.catch(() => {}); return p }
const grant = (id: string, tx: string, active = true) => enqueue(() => give(id, tx, active))
const setVip = async (on: boolean) => { if (progress.vip === on) return false; progress.vip = on; if (NATIVE) void loadPrices() /* deneme hakkı değişmiş olabilir */; await saveProgress(); return true }
async function give(id: string, tx: string, active: boolean) {
  // Yenilemeler de buradan geçer: süresi dolmuş işlem üyelik açmaz, süren üyelik yeniden duyurulmaz.
  if (SUBS.includes(id)) { if (active && await setVip(true)) notify('vip', 0); return }
  if (progress.tx.includes(tx)) return
  progress.tx = [...progress.tx, tx].slice(-60); const p = PACKS.find(k => k.id === id)
  if (p) { if (game.playing) game.city.money += p.n; else progress.vault += p.n }
  if (game.playing) await game.save(); await saveProgress(); notify('gold', p?.n ?? 0)
}
/** Açılışta bir kez */
export async function init(g: Game) {
  game = g; if (DEV) { for (const [i, p] of PACKS.entries()) items[p.id] = { id: p.id, price: ['₺49,99', '₺149,99', '₺399,99'][i], amount: [49.99, 149.99, 399.99][i] }; items[YEAR] = { id: YEAR, price: '₺449,99', amount: 449.99, monthly: '₺37,50', trial: 3, unit: 'day' }; items[MONTH] = { id: MONTH, price: '₺49,99', amount: 49.99 }; return } if (!NATIVE) return
  try {
    await N.addListener('purchase', d => void grant(d.id, d.tx, d.active).then(() => N.finish({ tx: d.tx })).catch(() => {})); await N.addListener('revoked', () => void refresh())
    const { owned } = await N.begin(); await enqueue(async () => { await setVip(member(owned)) })
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh() })
  } catch { /* mağaza yok; oyun sürer */ }
  void loadPrices(); if (UNIT.r || UNIT.i) void startAds()
}
/** Üyelik sürüyor mu? Uygulama öne gelince ve abonelik yönetiminden dönünce bakılır. Mağaza yanıt vermezse son bilinen durum kalır. */
export async function refresh() { if (!NATIVE || busy) return; try { const { owned } = await N.owned(); await enqueue(async () => { await setVip(member(owned)) }) } catch { /* durum değişmez */ } }
export async function manage() { if (NATIVE) try { await N.manage(); await refresh(); return } catch { /* aşağıdaki sayfa açılır */ } window.open('https://apps.apple.com/account/subscriptions', '_blank') }
/** Yıllık plan kaç ay bedavaya geliyor: mağazadaki gerçek fiyatlardan, abartmadan (%1 yuvarlama payı). */
export function freeMonths() { const y = items[YEAR]?.amount, m = items[MONTH]?.amount; if (!y || !m) return 0; let paid = Math.round(y / m); if (y > m * paid * 1.01) paid++; return Math.max(0, 12 - paid) }
export async function loadPrices() { if (DEV) return true; if (!NATIVE) return false; try { for (const p of (await N.products({ ids: [...PACKS.map(k => k.id), ...SUBS] })).products) items[p.id] = p } catch { /* çevrimdışı */ } return Object.keys(items).length > 0 }
export async function buy(id: string) {
  if (busy) return 'busy'; busy = true
  try { if (DEV) { await grant(id, 'dev' + Math.random()); return 'ok' } return (await N.buy({ id })).status } catch { return 'error' } finally { busy = false }
}
export async function restore() { if (DEV) return progress.vip; try { const { owned } = await N.restore(), on = member(owned); await enqueue(async () => { await setVip(on) }); return on } catch { return false } }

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
/** Ödüllü destek sunulabilir mi? Başkan Üyeleri reklamsız alır. */
export const canReward = () => progress.vip || (adsOk && (DEV || !!UNIT.r))
export const WAIT = 180, PER_DAY = 12
export const supportWait = () => { if (progress.ad.day !== day()) return 0; if (progress.ad.n >= PER_DAY) return Infinity; return Math.max(0, Math.ceil(WAIT - (Date.now() - progress.ad.at) / 1000)) }
export const supportGold = () => { const v = Math.max(250, game.city.s.net * 120); return Math.round(Math.min(v, 6000) / 10) * 10 }
/** İzlenirse (ya da üyelik varsa) true */
export async function reward() { if (progress.vip) return true; return (await full('r')).earned }
export async function support() {
  if (supportWait()) return 0; const n = supportGold(); if (!await reward()) return 0
  progress.ad = { day: day(), n: progress.ad.day === day() ? progress.ad.n + 1 : 1, at: Date.now() }; game.city.money += n; await game.save(); await saveProgress(); return n
}
/** Bölüm bitince ya da menüye dönünce; ilk yıldızdan önce ve 4 dakikadan sık gösterilmez. */
export async function between() { if (progress.vip || !adsOk || (!DEV && !UNIT.i) || !progress.tutorial || !totalStars() || Date.now() - lastFull < 240e3) return; await full('i') }
