import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import * as audio from './audio'
import type { Game } from './game'
import { progress, saveProgress, totalStars } from './store'

/** Satın alma ve reklam. Yerel kısım: plugins/gelir (StoreKit 2 + resmî Google AdMob SDK'sı). */
interface Plugin {
  begin(): Promise<{ owned: string[] }>; products(o: { ids: string[] }): Promise<{ products: { id: string; price: string }[] }>
  buy(o: { id: string }): Promise<{ status: 'ok' | 'pending' | 'cancel' | 'error' }>; finish(o: { tx: string }): Promise<void>; restore(): Promise<{ owned: string[] }>
  adsInit(): Promise<{ ok: boolean; privacy: boolean }>; adsPrivacy(): Promise<void>; loadAd(o: { unit: string; rewarded: boolean }): Promise<{ ok: boolean }>; showAd(o: { rewarded: boolean }): Promise<{ shown: boolean; earned: boolean }>
  addListener(e: 'purchase', f: (d: { id: string; tx: string }) => void): Promise<PluginListenerHandle>; addListener(e: 'revoked', f: (d: { id: string }) => void): Promise<PluginListenerHandle>
}
const P = 'com.emukent.app.', NATIVE = Capacitor.isNativePlatform(), DEV = import.meta.env.DEV && !NATIVE
export const VIP = P + 'baskan'
export const PACKS = [{ id: P + 'altin.kese', n: 5000 }, { id: P + 'altin.sandik', n: 25000 }, { id: P + 'altin.hazine', n: 100000 }] as const
const UNIT = { r: (import.meta.env.VITE_ADMOB_REWARDED as string) || '', i: (import.meta.env.VITE_ADMOB_INTERSTITIAL as string) || '' }
const N = registerPlugin<Plugin>('Gelir')
export const price: Record<string, string> = {}
let game: Game, adsOk = DEV, busy = false, lastFull = Date.now(), notify: (kind: 'gold' | 'vip', n: number) => void = () => {}
export let privacyForm = false
export const onGrant = (f: typeof notify) => { notify = f }
const day = () => new Date().toISOString().slice(0, 10)

// Sırayla: aynı işlem iki kez gelse de ikincisi, birincinin kaydı yazılmadan bitmez.
let queue: Promise<void> = Promise.resolve()
const grant = (id: string, tx: string) => { const p = queue.then(() => give(id, tx)); queue = p.catch(() => {}); return p }
async function give(id: string, tx: string) {
  if (progress.tx.includes(tx)) return
  progress.tx = [...progress.tx, tx].slice(-60); const p = PACKS.find(k => k.id === id)
  if (id === VIP) progress.vip = true; else if (p) { if (game.playing) game.city.money += p.n; else progress.vault += p.n }
  if (game.playing) await game.save(); await saveProgress(); notify(id === VIP ? 'vip' : 'gold', p?.n ?? 0)
}
/** Açılışta bir kez */
export async function init(g: Game) {
  game = g; if (DEV) { for (const [i, k] of [...PACKS.map(p => p.id), VIP].entries()) price[k] = ['₺49,99', '₺149,99', '₺399,99', '₺199,99'][i]; return } if (!NATIVE) return
  try {
    await N.addListener('purchase', d => void grant(d.id, d.tx).then(() => N.finish({ tx: d.tx })).catch(() => {})); await N.addListener('revoked', d => { if (d.id === VIP) { progress.vip = false; void saveProgress() } })
    const { owned } = await N.begin(); if (owned.includes(VIP) && !progress.vip) { progress.vip = true; void saveProgress() }
  } catch { /* mağaza yok; oyun sürer */ }
  void loadPrices(); if (UNIT.r || UNIT.i) void startAds()
}
export async function loadPrices() { if (DEV) return true; if (!NATIVE) return false; try { for (const p of (await N.products({ ids: [...PACKS.map(k => k.id), VIP] })).products) price[p.id] = p.price } catch { /* çevrimdışı */ } return Object.keys(price).length > 0 }
export async function buy(id: string) {
  if (busy) return 'busy'; busy = true
  try { if (DEV) { await grant(id, 'dev' + Math.random()); return 'ok' } return (await N.buy({ id })).status } catch { return 'error' } finally { busy = false }
}
export async function restore() { if (DEV) return progress.vip; try { const { owned } = await N.restore(); if (owned.includes(VIP)) { progress.vip = true; await saveProgress() } return owned.includes(VIP) } catch { return false } }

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
/** Ödüllü destek sunulabilir mi? Başkan Paketi olanlar reklamsız alır. */
export const canReward = () => progress.vip || (adsOk && (DEV || !!UNIT.r))
export const WAIT = 180, PER_DAY = 12
export const supportWait = () => { if (progress.ad.day !== day()) return 0; if (progress.ad.n >= PER_DAY) return Infinity; return Math.max(0, Math.ceil(WAIT - (Date.now() - progress.ad.at) / 1000)) }
export const supportGold = () => { const v = Math.max(250, game.city.s.net * 120); return Math.round(Math.min(v, 6000) / 10) * 10 }
/** İzlenirse (ya da paket varsa) true */
export async function reward() { if (progress.vip) return true; return (await full('r')).earned }
export async function support() {
  if (supportWait()) return 0; const n = supportGold(); if (!await reward()) return 0
  progress.ad = { day: day(), n: progress.ad.day === day() ? progress.ad.n + 1 : 1, at: Date.now() }; game.city.money += n; await game.save(); await saveProgress(); return n
}
/** Bölüm bitince ya da menüye dönünce; ilk yıldızdan önce ve 4 dakikadan sık gösterilmez. */
export async function between() { if (progress.vip || !adsOk || (!DEV && !UNIT.i) || !progress.tutorial || !totalStars() || Date.now() - lastFull < 240e3) return; await full('i') }
