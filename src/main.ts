import { SplashScreen } from '@capacitor/splash-screen'
import { StatusBar, Style } from '@capacitor/status-bar'
import { Capacitor } from '@capacitor/core'
import './style.css'
import * as audio from './audio'
import demo from './demo.json'
import { Game } from './game'
import { bootFailed, guard } from './kurtar'
import * as gelir from './gelir'
import { modelKey } from './gfx/models'
import { thumbnails } from './gfx/stage'
import { L, num, setLang, t } from './i18n'
import type { Save } from './sim/city'
import { DEFS } from './sim/defs'
import { MAPS } from './sim/maps'
import { dropCity, loadAll, progress, saveProgress, settings } from './store'
import { h, wait } from './ui/dom'
import { Hud, juryScene } from './ui/hud'
import { I } from './ui/icons'
import { chapters, intro, mainMenu } from './ui/menu'
import { modal } from './ui/sheet'
import { splash } from './ui/splash'
import { tutorial } from './ui/tutorial'

async function boot() {
  const sp = splash(); if (Capacitor.isNativePlatform()) { void StatusBar.setStyle({ style: Style.Dark }).catch(() => {}); void SplashScreen.hide({ fadeOutDuration: 250 }) }
  await loadAll(); setLang(settings.lang); sp.progress(.2); await Promise.all(['700 16px "Baloo 2"', '500 16px Figtree', '700 16px Figtree'].map(f => document.fonts.load(f).catch(() => {}))); await wait(1400)
  // resimler parça parça: splash canlandırması takılmasın
  const pics: Record<string, string> = {}, keys = [...DEFS.map(d => modelKey(d.id, 0, 0)), 'ev10', 'ev20', 'yali1', 'yali2', 'juri:beton', 'juri:yesim', 'juri:nuket', 'juri:halk']
  Object.assign(pics, thumbnails(keys.slice(0, 20))); sp.progress(.5); await wait(30); Object.assign(pics, thumbnails(keys.slice(20, 37))); sp.progress(.65); await wait(30); Object.assign(pics, thumbnails(keys.slice(37), 420)); for (const d of DEFS) pics[d.id] = pics[modelKey(d.id, 0, 0)]
  sp.progress(.75); await wait(30); const canvas = document.getElementById('sahne') as HTMLCanvasElement, game = new Game(canvas); guard(canvas, () => game.save()); let menu: HTMLElement | null = null, hud: Hud | null = null, tut: { end(): void } | null = null
  const fade = async (f: () => void) => { const e = h('div.fade'); document.body.append(e); await wait(30); e.classList.add('in'); await wait(330); f(); await wait(120); e.classList.remove('in'); setTimeout(() => e.remove(), 400) }
  const toMenu = (reload = true) => {
    tut?.end(); tut = null; hud?.destroy(); hud = null; game.ui = {}; const st = game.stage
    if (reload) { const s = progress.last ? progress.saves[progress.last] : null, use = s && s.b.reduce((a, b) => a + b[5], 0) > 150 ? s : demo as unknown as Save; game.open(JSON.parse(JSON.stringify({ ...use, card: null })), false) }
    game.playing = false; game.paused = false; st.interactive = false; st.orbit = .035; st.pitchBias = -.1; st.dist = st.maxDist * .42; st.lift = .02; menu?.remove(); menu = mainMenu(game, open, () => toMenu(false)); document.body.append(menu)
  }
  const leave = () => void gelir.between().then(() => fade(() => toMenu()))
  const open = (id: string, fresh: boolean) => void fade(() => {
    menu?.remove(); menu = null; hud?.destroy(); tut?.end(); tut = null; const st = game.stage, m = MAPS.find(k => k.id === id)!, s = fresh ? null : progress.saves[id]; st.orbit = 0; st.pitchBias = 0; st.lift = 0; st.interactive = true; if (fresh) void dropCity(id)
    const c = game.open(s ?? id, true); st.dist = st.maxDist * .75; st.focus(c.map.hall[0] + 1, c.map.hall[1] + 1.6, s ? 24 : 20); hud = new Hud(game, pics, leave, jury); document.body.append(hud.el); const H = hud; game.ui = { event: e => H.event(e), badge: b => H.badge(b) }
    const teach = () => { if (m.tutorial && !progress.tutorial) tut = tutorial(H) }
    if (!s) { game.paused = true; intro(m, () => { game.paused = false; teach() }) } else { teach(); let n = c.offline((Date.now() - s.at) / 1000); if (n && progress.vip) { c.money += n; n *= 2 } if (n) modal({ title: L('Yokluğunda', 'While you were away'), body: h('p', null, L(`Belediye boş durmadı: kasaya ${num(n)} altın girdi.`, `The town hall kept busy: ${num(n)} gold came in.`)), acts: [...(gelir.canReward() && !progress.vip ? [[L('İzle, ikiye katla', 'Watch to double'), 'gold', () => void gelir.reward().then(ok => { if (ok) { c.money += n; audio.play('coin'); void game.save() } })] as [string, string, () => void]] : []), [L('Tamam', 'OK'), gelir.canReward() && !progress.vip ? 'ghost' : 'gold', () => audio.play('coin')]] }) } if (progress.vault) { const v = progress.vault; progress.vault = 0; c.money += v; H.toast(L(`Kasaya ${num(v)} altın eklendi`, `${num(v)} gold added`), I.coin, '', 3200, 'gold') } void game.save()
  })
  const jury = () => { if (!hud) return; const H = hud; H.closePanel(); H.setTool({ k: 'none' }); game.paused = true; juryScene(H, (stars, next) => { const c = game.city, was = progress.stars[c.map.id] ?? 0; c.judged = true; progress.stars[c.map.id] = Math.max(was, stars); void saveProgress(); game.paused = false; game.save(); if (next) void gelir.between().then(() => fade(() => { toMenu(); chapters(open) })) }) }
  addEventListener('dil', () => { if (hud) { const old = hud; const ev = game.ui; old.destroy(); hud = new Hud(game, pics, leave, jury); document.body.append(hud.el); const H = hud; game.ui = { ...ev, event: e => H.event(e), badge: b => H.badge(b) } } })
  for (const e of ['pointerdown', 'touchend', 'keydown']) addEventListener(e, () => audio.unlock(), { passive: true })
  gelir.onGrant((k, n) => { audio.play('rank'); hud?.toast(k === 'vip' ? L('Başkan Üyeliğin başladı', 'Your Mayor Membership is active') : L(`Kasaya ${num(n)} altın girdi`, `${num(n)} gold added`), I.coin, '', 3600, 'gold') })
  toMenu(); game.start(); void gelir.init(game); sp.progress(.95); await wait(250); await sp.done(); if (import.meta.env.VITE_DENETIM) void import('./denetim').then(m => m.selfPlay(game, open)); if (import.meta.env.DEV) Object.assign(window, { G: { game, open, progress, get hud() { return hud }, t } })
}
boot().then(() => console.info('emukent: menü hazır', Math.round(performance.now()), 'ms')).catch(e => { console.error('emukent: açılış hatası', String(e), String(e?.stack ?? '')); bootFailed() })
