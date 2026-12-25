import * as audio from '../audio'
import { BADGES } from '../badges'
import { buzz, type Game } from '../game'
import type { Overlay } from '../gfx/stage'
import { L, num, t, type T2 } from '../i18n'
import { advise, cost as costOfTip, starved, upgradePick, type Tip } from '../sim/advice'
import { inWay, lay, place, planCost, roadPlan, swap, widenPlan } from '../sim/plan'
import { type City, FIELDS, NAMES_LVL, REASON, WHY, type Building, type Ev, type Why } from '../sim/city'
import { AVENUE_COST, AVENUE_UNLOCK, BRIDGE_COST, CATS, DEF, DEFS, RANKS, ROAD_COST, UP_GAIN, UP_KEEP, upgradable, type Cat, type Def, type Field } from '../sim/defs'
import type { Goal } from '../sim/maps'
import { judge, JURORS, PASS } from '../sim/jury'
import type { ModK, Effect } from '../sim/cards'
import { progress, saveProgress, settings } from '../store'
import { btn, h, icon, set } from './dom'
import { I, type Icon } from './icons'
import { jobText, journey, settingsSheet } from './menu'
import { earns, idle, JOY, joy } from '../sim/gain'
import { bonus, title, type News } from '../seviye'
import { poor, shop } from './shop'
import { modal, sheet } from './sheet'

export const FIELD_NAME: Record<Field, [T2, Icon]> = { green: [['Yeşil alan', 'Green space'], 'leaf'], school: [['Okul', 'School'], 'school'], health: [['Sağlık', 'Health'], 'cross'], fire: [['İtfaiye', 'Fire safety'], 'fire'], culture: [['Kültür', 'Culture'], 'culture'], transit: [['Toplu taşıma', 'Transport'], 'bus'], shop: [['Alışveriş', 'Shopping'], 'bag'] }
const CAT_ICON: Record<Cat, Icon> = { yol: 'road', konut: 'house', is: 'work', altyapi: 'power', hizmet: 'service', yesil: 'leaf', simge: 'landmark' }
const WHY_ICON: Record<Why, Icon> = { power: 'power', water: 'water', work: 'work', shop: 'bag', green: 'leaf', school: 'school', health: 'cross', culture: 'culture', transit: 'bus', sea: 'water', dirt: 'smoke', jam: 'car', tax: 'coin', crowd: 'people', mood: 'happy' }
const face = (v: number) => v >= 62 ? I.happy : v >= 42 ? I.meh : I.sad
const tone = (v: number) => v >= 62 ? 'good' : v >= 42 ? 'mid' : 'bad'
export function goalText(g: Goal): string {
  switch (g.k) {
    case 'pop': return L(`${num(g.n)} nüfusa ulaş`, `Reach a population of ${num(g.n)}`); case 'happy': return L(`Memnuniyeti ${g.n} yap`, `Raise happiness to ${g.n}`)
    case 'income': return L(`Saniyede ${g.n} net gelir`, `Earn ${g.n} net per second`); case 'clean': return L(`Temiz hava ${g.n}`, `Clean air ${g.n}`); case 'flow': return L(`Trafik akışı ${g.n}`, `Traffic flow ${g.n}`)
    case 'green': return L(`Ormanı koru: ${g.n}`, `Keep the forest: ${g.n}`); case 'towers': return L(`${g.n} kule yükselt`, `Raise ${g.n} towers`); case 'roads': return L(`${g.n} karo yol çiz`, `Draw ${g.n} road tiles`)
    case 'tourism': return L(`Turizmi ${g.n} yap`, `Raise tourism to ${g.n}`); case 'upgrade': return L(`Yapıları ${g.n} kez geliştir`, `Upgrade buildings ${g.n} times`); case 'build': return `${t(DEF[g.id].name)} × ${g.n}`
  }
}
export const goalIcon = (g: Goal): Icon => ({ pop: 'people', happy: 'happy', income: 'coin', clean: 'leaf', flow: 'car', green: 'leaf', towers: 'landmark', roads: 'road', tourism: 'camera', upgrade: 'up', build: 'work' } as const)[g.k]
const MOD: Record<ModK, [T2, Icon]> = { happy: [['memnuniyet', 'happiness'], 'happy'], income: [['gelir', 'income'], 'coin'], tour: [['turizm', 'tourism'], 'camera'], clean: [['temiz hava', 'clean air'], 'leaf'], traffic: [['trafik', 'traffic'], 'car'] }

const fmt1 = (n: number) => n.toFixed(1).replace('.', settings.lang ? '.' : ',')
/** saniyede altın: "+0,6/sn" */
const perSec = (n: number) => `${n < 0 ? '−' : '+'}${fmt1(Math.abs(n))}${L('/sn', '/s')}`
type Tab = Cat | 'oner'
type Tool = { k: 'none' } | { k: 'place'; id: string; x: number; y: number; swap?: boolean } | { k: 'move'; b: Building; x: number; y: number } | { k: 'road'; kind: 1 | 2; plan?: [number, number][]; then?: string } | { k: 'bin'; sel: [number, number][] }
export class Hud {
  el = h('div.hud'); tool: Tool = { k: 'none' }; private cat: Tab | null = null; private lastCat: Tab = 'oner'; want: string | null = null; teaching = false; private full = new Set<string>(); private fullAt = 0; private shown = ''; private dear = true; private held?: Building; private $: Record<string, HTMLElement> = {}; private paint: [number, number][] = []; private painting = false; private timer = 0; private sel: Building | null = null; private panel: { el: HTMLElement; close: () => void; update?: () => void } | null = null; photo = false; seenNew = new Set<string>(); private sideFor = ''
  constructor(public game: Game, public pics: Record<string, string>, private exit: () => void, private onJury: () => void) {
    const { $ } = this, c = game.city
    $.money = h('b'); $.net = h('small'); $.pop = h('b'); $.rank = h('small'); $.happy = h('b'); $.face = h('i.ic'); $.alerts = h('div.alerts'); $.goals = h('div.goals'); $.toasts = h('div.toasts'); $.dock = h('div.dock'); $.tray = h('div.tray'); $.bar = h('div.place'); $.legend = h('div.legend')
    $.speed = btn('round', '', I.play, () => { this.cycle() }, L('Hız', 'Speed')); $.council = btn('round.council.hide', '', I.council, () => this.card(), L('Meclis', 'Council'));
    const pill = (cls: string, svg: string | HTMLElement, a: HTMLElement, b: HTMLElement | null, fn: () => void) => h('button.pill.' + cls, { onclick: () => { audio.play('open'); fn() }, type: 'button' }, typeof svg === 'string' ? icon(svg) : svg, h('span', null, a, b))
    this.el.append(
      h('div.top', null, pill('p-money', I.coin, $.money, $.net, () => this.shop()), pill('p-pop', I.people, $.pop, $.rank, () => this.cityPanel('city')), btn('round.menu', '', I.menu, () => this.menu(), L('Menü', 'Menu'))),
      h('div.side', null, $.speed, $.council),
      h('div.left', null, $.goals, $.alerts), $.toasts, $.legend, h('div.bottom', null, $.bar, $.tray, $.dock), btn('round.photo-out', '', I.close, () => this.setPhoto(false), L('Fotoğraf modundan çık', 'Leave photo mode')))
    this.el.querySelector('.p-money')!.append(h('i.plus', null, '+')); this.el.querySelector('.p-pop')!.append(h('span.mood', null, $.face, $.happy))
    for (const d of DEFS) if (c.unlocked(d.id)) this.seenNew.add(d.id)
    this.renderDock(); this.goals()
    const s = game.stage; s.onTap = (x, y, b) => this.tap(x, y, b); s.onPaint = (p, x, y, b) => this.onPaint(p, x, y, b); s.onGhost = (x, y) => this.moveGhost(x, y); s.onHold = () => buzz('light')
    this.timer = window.setInterval(() => this.update(), 200); this.update()
  }
  destroy() { clearInterval(this.timer); this.setTool({ k: 'none' }); this.closePanel(); this.game.stage.setOverlay(null); this.el.remove(); const s = this.game.stage; s.onTap = () => {}; s.onPaint = () => {}; s.onGhost = () => {}; s.onHold = () => {} }
  get c() { return this.game.city }

  // ---- sürekli güncellenen sayılar
  update() {
    const c = this.c, s = c.s, { $ } = this
    if (c.landValue < 1.08) this.dear = false; else if (!this.dear) { this.dear = true; this.toast(L('Kent büyüyor, arsa değerlendi: fiyatlar artmaya başladı.', 'The city is growing and land gains value: prices are starting to rise.'), I.coin, '', 4500) }
    set($.money, num(Math.floor(c.money))); set($.net, (s.net > -.05 ? '+' : '−') + Math.abs(s.net).toFixed(1).replace('.', settings.lang ? '.' : ',') + L('/sn', '/s')); $.net.className = s.net < -.05 ? 'neg' : ''; $.money.className = c.money < 0 ? 'neg' : ''
    set($.pop, num(Math.floor(s.pop))); set($.rank, t(RANKS[c.rank].name)); set($.happy, s.pop > .5 ? String(Math.round(s.happy)) : '–'); const f = face(s.happy); if ($.face.dataset.f !== tone(s.happy)) { $.face.dataset.f = tone(s.happy); $.face.innerHTML = f; $.face.className = 'ic ' + tone(s.happy) }
    const sp = this.game.paused ? 'p' : String(this.game.speed); if ($.speed.dataset.s !== sp) { $.speed.dataset.s = sp; $.speed.innerHTML = ''; $.speed.append(icon(sp === 'p' ? I.pause : sp === '1' ? I.play : I.fast)); $.speed.classList.toggle('on', sp === 'p') }
    $.council.classList.toggle('hide', !c.card); document.documentElement.style.setProperty('--bh', (this.el.querySelector('.bottom') as HTMLElement).offsetHeight + 'px'); this.goals(); this.alerts(); this.afford()
    if (this.tool.k === 'place') this.barState(); else if (this.tool.k === 'move') this.moveState(); this.panel?.update?.()
    const day = this.game.stage.day, st = this.game.stage; audio.mood(day < .25 || day > .8 ? 1 : 0, Math.max(0, 1 - st.dist / 45))
  }
  private cycle() { audio.play('tap'); const g = this.game; if (g.paused) { g.paused = false; g.speed = 1 } else if (g.speed === 1) g.speed = 2; else g.paused = true; this.update(); this.toast(g.paused ? L('Zaman durdu', 'Paused') : L(`Hız ×${g.speed}`, `Speed ×${g.speed}`), I.play, '', 900) }
  private goals() {
    const c = this.c, { $ } = this, free = c.endless
    const key = c.stage + c.done.join() + c.judged + settings.lang + (free ? JSON.stringify(c.goals) : ''); if ($.goals.dataset.k !== key) {
      $.goals.dataset.k = key; $.goals.innerHTML = ''; const n = c.done.filter(Boolean).length
      const head = h('button.g-head', { onclick: () => { $.goals.classList.toggle('all'); audio.play('tap') }, type: 'button' }, icon(I.star), h('b', null, free ? L('Görevler', 'Tasks') : c.finished ? L('Hedefler tamam', 'Goals complete') : L(`${c.stage + 1}. aşama`, `Stage ${c.stage + 1}`)), h('small', null, free ? L(`${c.tasks} bitti`, `${c.tasks} done`) : `${n}/${c.done.length}`)); $.goals.append(head)
      if (c.finished) $.goals.append(btn('gold.sm', c.judged ? L('Jüriyi yeniden çağır', 'Call the jury again') : L('Jüriyi çağır', 'Call the jury'), I.jury, () => this.onJury()))
      for (const i of c.activeGoals()) { const g = c.goals[i]; $.goals.append(h('div.goal', { 'data-i': i }, icon(I[goalIcon(g)]), h('span', null, h('em', null, goalText(g) + (free ? ` · +${num(c.reward(i))}` : '')), h('u', null, h('i')))) ) }
    }
    for (const e of $.goals.querySelectorAll<HTMLElement>('.goal')) { const g = c.goals[+e.dataset.i!], v = c.goalValue(g); (e.querySelector('u i') as HTMLElement).style.width = Math.min(100, Math.max(0, v / g.n * 100)) + '%' }
  }
  private alertKey = ''
  private alerts() {
    const c = this.c, s = c.s, a: [string, Icon, string, string, () => void][] = []
    const fire = c.list.find(b => b.fire); if (fire) a.push(['fire', 'fire', L('Yangın! Dokunarak söndür', 'Fire! Tap to put it out'), 'bad', () => this.game.stage.focus(fire.x + .5, fire.y + .5, 13)])
    const cut = c.list.find(b => !b.link); if (cut) a.push(['cut', 'road', L('Bu yapıya yol lazım', 'This building needs a road'), 'mid', () => this.game.stage.focus(cut.x + .5, cut.y + .5, 14)])
    const tips = this.tips(3), tipCost = (id: string) => costOfTip(c, id), tip = tips.find(x => !tips[0].bad && x.id === this.shown && tipCost(x.id) <= c.money) ?? tips[0], act = (x: Tip) => () => { if (tipCost(x.id) > c.money && DEF[x.id]) this.broke(tipCost(x.id)); else this.take(x.id) }, say = (x: Tip) => x.id === 'bulvar' ? L('Yolu genişlet', 'Widen the road') : x.id === 'yol' ? L('Yolu uzat', 'Extend the road') : x.id === 'gelistir' ? L('Bir yapıyı geliştir', 'Upgrade a building') : `${t(DEF[x.id].name)} ${L('kur', '')}`.trim()
    this.shown = tip?.id ?? ''; if (tip?.bad) a.push([tip.id + '!', 'info', `${t(tip.why)}: ${say(tip)}`, 'bad', act(tip)])
    if (s.pop > 60 && s.flow < 65 && tip?.id !== 'bulvar') a.push(['jam', 'car', L('Yollar tıkalı, göster', 'Roads are jammed, show me'), 'mid', () => this.setLayer('traffic')])
    if (s.net < -.3 && s.pop > 10) a.push(['net', 'coin', L('Kent zarar ediyor', 'The city is losing money'), 'mid', () => this.cityPanel('budget')])
    if (tip && !tip.bad && !this.teaching && tipCost(tip.id) <= c.money) a.push([tip.id, DEF[tip.id] ? 'info' : tip.id === 'gelistir' ? 'up' : 'road', `${DEF[tip.id] ? L('Öneri', 'Tip') : t(tip.why)}: ${say(tip)}`, 'tip', act(tip)])
    // pahalı hedef: ne için biriktirdiğini bilsin
    const goal = c.activeGoals().map(i => c.goals[i]).find(g => g.k === 'build' && c.goalValue(g) < g.n && c.unlocked(g.id) && c.price(g.id) > c.money)
    if (goal?.k === 'build' && !this.teaching) { const need = c.price(goal.id), pc = Math.max(0, Math.floor(c.money / need * 20) * 5); a.push([`${goal.id}#${pc}`, 'coin', L(`${t(DEF[goal.id].name)} için biriktir: %${pc}`, `Save for ${t(DEF[goal.id].name)}: ${pc}%`), 'tip', () => this.toast(L(`${num(need)} altın gerekiyor`, `You need ${num(need)} gold`), I.coin, '', 2200)]) }
    const one = this.tool.k === 'none' && !this.cat ? a[0] : undefined, k = (one?.[0] ?? '') + settings.lang; if (k === this.alertKey) return; this.alertKey = k; this.$.alerts.innerHTML = ''; if (!one) return; const [key, ic, tx, cl, fn] = one, pic = this.pics[key.replace(/[!#].*/, '')]
    this.$.alerts.append(h('button.alert.' + cl, { onclick: () => { audio.play('tap'); fn() }, type: 'button' }, pic ? h('img', { src: pic, alt: '' }) : icon(I[ic]), h('span', null, tx), icon(I.next)))
  }
  toast(text: string, svg: string | null, img = '', ms = 2800, cls = '') { const box = this.$.toasts; while (box.children.length > 2) box.firstElementChild!.remove(); const e = h('div.toast' + (cls ? '.' + cls : ''), null, img ? h('img', { src: img, alt: '' }) : svg ? icon(svg) : null, h('span', null, text)); box.append(e); setTimeout(() => { e.classList.add('bye'); setTimeout(() => e.remove(), 300) }, ms) }
  event(e: Ev) {
    const c = this.c
    if (e.k === 'goal') { audio.play('goal'); buzz('ok'); this.game.stage.fireworks(4); this.toast(L(`${c.endless ? 'Görev' : 'Hedef'} tamam! +${num(e.n)}`, `${c.endless ? 'Task' : 'Goal'} complete! +${num(e.n)}`), I.star, '', 3200, 'gold') }
    if (e.k === 'goals') { audio.play('rank'); this.game.stage.fireworks(14); this.game.save(); setTimeout(() => modal({ title: L(`${c.stage + 1}. aşama tamam!`, `Stage ${c.stage + 1} complete!`), body: h('p', null, L(`Şimdi söz jüride: üç emu, üç ayrı göz ve hiç acımayan puanlar. Geçmek için ortalama ${fmt1(PASS[c.stage])} gerek. Önce kenti biraz daha güzelleştirebilirsin.`, `Now it is up to the jury: three emus, three points of view and merciless scores. You need an average of ${fmt1(PASS[c.stage])} to pass. You can polish the city a little first.`)), acts: [[L('Biraz daha', 'Not yet'), 'ghost', () => {}], [L('Jüriyi çağır', 'Call the jury'), 'gold', () => this.onJury()]] }), 1400) }
    if (e.k === 'unlock') { audio.play('coin'); this.toast(L('Yeni yapı: ', 'New building: ') + t(DEF[e.id].name), null, this.pics[e.id]); this.renderDock() }
    if (e.k === 'build' && progress.stats.built === 8 && !this.teaching) this.toast(L('Yerini beğenmediğin yapıya dokun, Taşı\'yı seç.', 'Not happy with a spot? Tap the building and choose Move.'), I.move, '', 5000)
    if (e.k === 'rank') { audio.play('rank'); this.game.stage.fireworks(6); this.banner(t(RANKS[e.i].name), L('Kentin artık bir', 'Your city is now a')) }
    if (e.k === 'card') { audio.play('card'); this.toast(L('Meclis toplandı, seni bekliyor', 'The council is waiting for you'), I.council) }
    if (e.k === 'fire') { audio.play('fire'); buzz('warn'); this.toast(L('Yangın: ', 'Fire: ') + t(DEF[e.id].name), I.fire, '', 3400, 'red') } if (e.k === 'saved') { audio.play('douse'); this.toast(L('Yangın söndü', 'The fire is out'), I.water) } if (e.k === 'burnt') this.toast(L('Yapı yangında hasar gördü', 'The building was damaged by fire'), I.fire, '', 3400, 'red')
    if (e.k === 'aid') this.toast(L(`Belediyeler birliğinden destek: +${e.n}`, `Aid from the union of cities: +${e.n}`), I.coin, '', 4000, 'gold'); if (e.k === 'poor') this.toast(t(REASON.money), I.coin, '', 1800, 'red')
  }
  badge(id: string) { const b = BADGES.find(b => b.id === id)!; audio.play('star'); this.toast(L('Rozet: ', 'Badge: ') + t(b.name), I[b.ic], '', 3800, 'gold') }
  /** seviye, günün işi ve gün sonu haberleri */
  news(n: News) {
    const gold = `+${num(n.gold)}`
    if (n.k === 'level') { audio.play('rank'); buzz('ok'); this.game.stage.fireworks(6); this.banner(L(`Seviye ${n.n}`, `Level ${n.n}`), t(title(n.n))); this.toast(L(`${gold} altın, kalıcı gelir artık %${Math.round(bonus(n.n) * 100)}`, `${gold} gold, permanent income now +${Math.round(bonus(n.n) * 100)}%`), I.coin, '', 4200, 'gold') }
    if (n.k === 'job') { audio.play('goal'); buzz('ok'); this.toast(L(`Günün işi bitti: ${jobText(n.job!, n.n)} ${gold}`, `Daily job done: ${jobText(n.job!, n.n)} ${gold}`), I.check, '', 3800, 'gold') }
    if (n.k === 'day') { audio.play('star'); this.game.stage.fireworks(8); this.toast(L(`Bugünün bütün işleri tamam! ${gold}`, `All of today's jobs are done! ${gold}`), I.medal, '', 4600, 'gold') }
  }
  private freeAt = 0
  /** Kutlama yazıları üst üste binmez, sırayla çıkar. */
  private banner(big: string, small: string) { const now = performance.now(), late = this.freeAt - now; if (late > 0) { this.freeAt += 3300; setTimeout(() => { if (this.el.isConnected) this.flag(big, small) }, late); return } this.freeAt = now + 3300; this.flag(big, small) }
  private flag(big: string, small: string) { const e = h('div.banner', null, h('small', null, small), h('b', null, big)); this.el.append(e); setTimeout(() => e.remove(), 3200) }

  // ---- alt çubuk
  private renderDock() {
    const { $ } = this, road = this.cat === 'yol' || this.tool.k === 'road' || this.tool.k === 'bin', build = (!!this.cat && this.cat !== 'yol') || this.tool.k === 'place', fresh = DEFS.some(d => d.id !== 'belediye' && this.c.unlocked(d.id) && !this.seenNew.has(d.id))
    if (!$.dock.firstChild) {
      const tab = (k: string, ic: string, n: string, fn: () => void) => { const e = h('button.tab.d-' + k, { onclick: () => { audio.play('tap'); buzz(); e.classList.remove('hop'); void e.offsetWidth; e.classList.add('hop'); fn() }, type: 'button', 'data-cat': k }, icon(ic), h('span', null, n)); return e }
      $.dock.append(h('i.navpill'), tab('yol', I.road, L('Yol', 'Road'), () => this.cat === 'yol' ? this.closeTray() : this.openCat('yol')), tab('kur', I.house, L('Kur', 'Build'), () => this.cat && this.cat !== 'yol' ? this.closeTray() : this.openCat('oner')), tab('magaza', I.bag, L('Mağaza', 'Shop'), () => this.shop()))
    }
    const at = road ? 0 : build ? 1 : this.inShop ? 2 : -1; $.dock.dataset.at = String(at); if (at >= 0) $.dock.style.setProperty('--at', String(at)); $.dock.querySelectorAll('.tab').forEach((e, i) => e.classList.toggle('on', i === at))
    const kur = $.dock.querySelector('.d-kur')!, dot = kur.querySelector('.dot'); if (fresh && !dot) kur.append(h('i.dot')); else if (!fresh) dot?.remove()
    if (this.cat) this.renderTray()
  }
  private inShop = false
  private tips(n: number) { if (this.c.t - this.fullAt > 60 || this.c.t < this.fullAt) { this.full.clear(); this.fullAt = this.c.t } return advise(this.c, n, this.full) }
  shop() { this.closePanel(); this.closeTray(); if (this.tool.k !== 'none') this.setTool({ k: 'none' }); const p = shop(true, () => { this.panel = null; this.inShop = false; this.renderDock() }); this.panel = p; this.inShop = true; this.renderDock() }
  private broke(cost: number) { audio.play('bad'); poor(cost - this.c.money, () => this.shop()) }
  openCat(cat: Tab) { this.closePanel(); if (this.tool.k !== 'none') this.setTool({ k: 'none' }); this.cat = cat; if (cat !== 'yol') this.lastCat = cat; this.$.tray.innerHTML = ''; this.renderDock(); for (const d of DEFS) if (d.cat === cat && this.c.unlocked(d.id)) this.seenNew.add(d.id) }
  /** Üyelik başladı ya da bitti: özel süslerin kilidi değişir */
  member() { this.renderDock() }
  refreshTray() { if (this.cat) this.renderTray() }
  closeTray() { this.cat = null; this.$.tray.innerHTML = ''; this.$.tray.classList.remove('open'); this.renderDock() }
  private renderTray() {
    const { $ } = this, c = this.c, x = $.tray.querySelector('.cards')?.scrollLeft ?? 0, y = $.tray.querySelector('.cats')?.scrollLeft ?? 0; $.tray.innerHTML = ''; $.tray.classList.add('open'); const cards = h('div.cards')
    const card = (id: string, name: string, cost: string, lock: string | null, pic: HTMLElement, fn: () => void, n: number) => h('button.card' + (lock ? '.lock' : ''), { onclick: () => { if (lock) { audio.play('bad'); this.toast(lock, I.lock, '', 2000); return } if (n > c.money) { this.broke(n); return } audio.play('open'); fn() }, type: 'button', 'data-id': id, 'data-cost': n }, pic, h('b', null, name), h('small', null, lock ? icon(I.lock) : n ? icon(I.coin) : null, cost))
    const build = (d: Def, why?: string) => { if (d.vip && !c.vip) { const k = card(d.id, t(d.name), L('Üyeye özel', 'Members'), null, h('img.pic', { src: this.pics[d.id], alt: '', draggable: 'false' }), () => this.shop(), 0); k.classList.add('lock', 'uye'); k.querySelector('small')!.prepend(icon(I.star)); k.querySelector('b')!.after(this.gives(d)); return k } const un = c.unlocked(d.id), own = d.unique && c.list.some(b => b.id === d.id), need = d.unlock - c.map.head, k = card(d.id, t(d.name), un ? num(c.price(d.id)) : num(need), un ? own ? t(REASON.unique) : null : L(`${t(d.name)}: ${num(need)} nüfusta açılır`, `${t(d.name)}: unlocks at ${num(need)} residents`), h('img.pic', { src: this.pics[d.id], alt: '', draggable: 'false' }), () => this.begin(d.id), c.price(d.id)); if (!un) k.querySelector('small')!.append(icon(I.people)); k.querySelector('b')!.after(this.gives(d)); if (why) k.append(h('em.cwhy', null, why)); else if (un && !this.seenNew.has(d.id)) k.append(h('i.new', null, L('yeni', 'new'))); return k }
    const p = (k: number) => h('div.pic.road' + k, { html: `<svg viewBox="0 0 60 44"><path d="M4 40 22 4h16l18 36z" fill="#5E6B73" stroke="#FFF4DC" stroke-width="3" stroke-linejoin="round"/>${k === 2 ? '<path d="M28.500 6 26 38M31.500 6 34 38" stroke="#F0A92C" stroke-width="2"/><path d="M22 12 14 36M38 12l8 24" stroke="#fff" stroke-width="1.600" stroke-dasharray="4 4"/>' : '<path d="M30 6v32" stroke="#fff" stroke-width="2.600" stroke-dasharray="6 5"/>'}</svg>` })
    if (this.cat === 'yol') {
      cards.append(card('yol1', L('Yol', 'Road'), String(ROAD_COST), null, p(1), () => this.setTool({ k: 'road', kind: 1 }), ROAD_COST)); const far = AVENUE_UNLOCK - c.map.head, wide = card('yol2', L('Bulvar', 'Avenue'), c.avenue ? String(AVENUE_COST) : num(far), c.avenue ? null : L(`Bulvar: ${num(far)} nüfusta açılır`, `Avenue: unlocks at ${num(far)} residents`), p(2), () => this.setTool({ k: 'road', kind: 2 }), AVENUE_COST); if (!c.avenue) wide.querySelector('small')!.append(icon(I.people)); cards.append(wide)
      cards.append(card('yik', L('Yık', 'Clear'), L('iade var', 'refund'), null, h('div.pic.pbin', { html: I.bin }), () => { this.closeTray(); this.setTool({ k: 'bin', sel: [] }) }, 0))
    } else {
      const chip = (k: Tab, n: string) => h('button.cat' + (this.cat === k ? '.on' : ''), { type: 'button', 'data-tab': k, onclick: () => { audio.play('tap'); this.openCat(k) } }, n)
      const cats = h('div.cats', null, chip('oner', L('Önerilen', 'Suggested')), ...CATS.filter(k => k.id !== 'yol').map(k => chip(k.id, t(k.name)))); $.tray.append(cats); requestAnimationFrame(() => { cats.scrollLeft = y; const on = cats.querySelector<HTMLElement>('.on'); if (on && (on.offsetLeft + on.offsetWidth > cats.scrollLeft + cats.clientWidth || on.offsetLeft < cats.scrollLeft)) cats.scrollLeft = on.offsetLeft - 40 })
      if (this.cat === 'oner') { const tips = this.want ? [{ id: this.want, why: ['Şimdi bu', 'This one'] as T2, bad: false }] : this.tips(6); cards.append(...tips.map(x => { if (DEF[x.id]) return build(DEF[x.id], t(x.why)); if (x.id === 'gelistir') { const b = c.get(x.uid!)!, k = card(x.id, L(`${t(DEF[b.id].name)}: geliştir`, `Upgrade: ${t(DEF[b.id].name)}`), num(c.upPrice(b)), null, h('img.pic', { src: this.pics[b.id], alt: '', draggable: 'false' }), () => this.take(x.id), c.upPrice(b)); k.append(h('em.cwhy', null, t(x.why))); return k } const k = card(x.id, x.id === 'bulvar' ? L('Yolu genişlet', 'Widen road') : L('Yolu uzat', 'Extend road'), L('çizimi hazır', 'ready to go'), null, p(x.id === 'bulvar' ? 2 : 1), () => this.take(x.id), 0); k.append(h('em.cwhy', null, t(x.why))); return k })) }
      else { const all = DEFS.filter(d => d.cat === this.cat && d.id !== 'belediye'), shut = all.filter(d => !c.unlocked(d.id)).sort((a, b) => Number(!!a.vip) - Number(!!b.vip) || a.unlock - b.unlock); cards.append(...[...all.filter(d => c.unlocked(d.id)), ...shut].map(d => build(d))) }
    }
    $.tray.append(cards); cards.scrollLeft = x; this.afford()
  }
  private afford() { for (const e of this.$.tray.querySelectorAll<HTMLElement>('.card')) e.classList.toggle('poor', !e.classList.contains('lock') && +e.dataset.cost! > this.c.money) }

  // ---- araçlar
  setTool(tl: Tool) {
    const s = this.game.stage; this.tool = tl; this.closePanel(); this.painting = false; this.paint = []; s.mode = tl.k === 'place' || tl.k === 'move' ? 'ghost' : tl.k === 'road' || tl.k === 'bin' ? 'paint' : 'view'; s.setGhost(null); s.path(null); this.$.bar.innerHTML = ''; this.$.bar.classList.toggle('open', tl.k !== 'none'); this.el.classList.toggle('tooling', tl.k !== 'none')
    if (tl.k === 'place') { s.setGhost(tl.id, tl.x, tl.y, !this.block(tl)); s.snapGhost(); this.bar() } else if (tl.k !== 'none') { this.bar(); if (tl.k === 'move') s.snapGhost() }; this.renderDock()
  }
  /** Öneriyi uygular: yapı için yer seçer, yol işi için çizimi hazırlar. */
  take(id: string) {
    if (DEF[id]) { this.begin(id); return } if (id === 'gelistir') { const b = upgradePick(this.c); if (b) { this.closeTray(); this.building(b) } return } const c = this.c, s = this.game.stage, plan = id === 'bulvar' ? widenPlan(c) : roadPlan(c, 'ev', s.tx - .5, s.tz - .5)
    if (plan) this.showPlan(plan, id === 'bulvar' ? 2 : 1); else this.openCat('yol')
  }
  private hideTray() { this.cat = null; this.$.tray.innerHTML = ''; this.$.tray.classList.remove('open') }
  private showPlan(plan: [number, number][], kind: 1 | 2, then?: string) { const s = this.game.stage, m = plan[plan.length >> 1]; this.hideTray(); this.setTool({ k: 'road', kind, plan, then }); s.focus(m[0] + .5, m[1] + .5, Math.min(s.dist, 22)); this.drawPlan(plan, kind) }
  private drawPlan(cells: [number, number][], kind: 1 | 2) { const c = this.c; let cost = 0, ok = true; this.game.stage.path(cells.map(([i, j]) => { const k = planCost(c, i, j, kind); if (k < 0 || cost + Math.max(0, k) > c.money) ok = false; else cost += k; return [i, j, ok] as [number, number, boolean] })); set(this.$.bar.querySelector<HTMLElement>('.p-cost')!, num(cost)) }
  /** Uygun yer yoksa önce yolu uzatmayı önerir. */
  /** Elektriksiz ya da susuz eve kimse taşınmaz: ev kurdurmaz, eksik yapıyı önerir. */
  private dry(id: string) {
    const n = starved(this.c, id); if (!n) return false; const d = DEF[n.id], power = n.k === 'power'; audio.play('bad'); buzz('warn'); if (this.tool.k !== 'none') this.setTool({ k: 'none' })
    modal({ title: power ? L('Elektrik yetmiyor', 'Not enough power') : L('Su yetmiyor', 'Not enough water'), body: h('p', null, power ? L('Yeni eve elektrik kalmadı. Elektriksiz eve kimse taşınmaz, vergi de gelmez.', 'There is no power left for a new home. Nobody moves in without it, so there is no tax either.') : L('Yeni eve su kalmadı. Susuz eve kimse taşınmaz, vergi de gelmez.', 'There is no water left for a new home. Nobody moves in without it, so there is no tax either.')), acts: [[L('Sonra', 'Later'), 'ghost', () => {}], [`${t(d.name)} · ${num(this.c.price(d.id))}`, 'gold', () => { if (this.c.price(d.id) > this.c.money) this.broke(this.c.price(d.id)); else this.begin(n.id) }]] }); return true
  }
  begin(id: string, x = this.game.stage.tx - .5, y = this.game.stage.tz - .5) {
    if (this.dry(id)) return
    const s = this.game.stage, z = DEF[id].size / 2, go = place(this.c, id, x, y); if (go?.k === 'road') { this.showPlan(go.cells, 1, id); return } const at = go?.at
    if (!at) { this.full.add(id); this.fullAt = this.c.t; this.toast(L('Boş yer yok. Eski bir evi yıkıp yerine kurabilirsin.', 'No free spot. You can demolish an old house and build there.'), I.info, '', 3200) }
    const [i, j] = at ?? [Math.max(1, Math.min(this.c.n - 2, Math.round(x))), Math.max(1, Math.min(this.c.n - 2, Math.round(y)))]; this.hideTray(); this.setTool({ k: 'place', id, x: i, y: j, swap: go?.k === 'swap' }); s.focus(i + z, j + z, Math.min(s.dist, 22))
  }
  /** Kurulu yapıyı yerinden kaldırıp yeni yerine sürükletir. */
  private carry(b: Building) { const z = DEF[b.id].size / 2, s = this.game.stage; this.hideTray(); this.setTool({ k: 'move', b, x: b.x, y: b.y }); s.focus(b.x + z, b.y + z, Math.min(s.dist, 26)) }
  private moveState() {
    const tl = this.tool; if (tl.k !== 'move') return; const c = this.c, b = tl.b; if (!c.get(b.uid)) { this.setTool({ k: 'none' }); return }
    const same = tl.x === b.x && tl.y === b.y, why = same ? null : c.fits(b.id, tl.x, tl.y, b.uid), e = this.$.bar.querySelector<HTMLElement>('.p-state')!
    set(e, same ? L('Sürükle ya da yeni yerine dokun', 'Drag it, or tap the new spot') : why ? t(REASON[why]) : L('Buraya taşınır, ücretsiz', 'Moves here, free of charge')); e.classList.toggle('neg', !!why); this.$.bar.querySelector('.yes')!.classList.toggle('off', same || !!why); this.game.stage.setGhost(b.id, tl.x, tl.y, !why, b)
  }
  private settle() {
    const tl = this.tool; if (tl.k !== 'move') return; const c = this.c, b = tl.b, same = tl.x === b.x && tl.y === b.y, why = same ? null : c.fits(b.id, tl.x, tl.y, b.uid)
    if (same || why || b.fire) { audio.play('bad'); buzz('warn'); this.toast(b.fire ? L('Yanan yapı taşınamaz, önce söndür.', 'A burning building cannot be moved. Put the fire out first.') : why ? t(REASON[why]) : L('Önce yeni yerini seç.', 'Pick the new spot first.'), I.info, '', 1700); return }
    c.move(b, tl.x, tl.y); buzz('medium'); this.game.flush(); this.setTool({ k: 'none' }); this.update()
  }
  private moveGhost(x: number, y: number) { const tl = this.tool; if (tl.k !== 'place' && tl.k !== 'move') return; const z = DEF[tl.k === 'move' ? tl.b.id : tl.id].size; x = Math.max(0, Math.min(this.c.n - z, x)); y = Math.max(0, Math.min(this.c.n - z, y)); if (x === tl.x && y === tl.y) return; tl.x = x; tl.y = y; if (tl.k === 'move') this.moveState(); else { tl.swap = false; this.barState() } buzz() }
  /** kurulmasının önündeki engel; küçük evin yerine kurulacaksa yalnız para sorulur */
  private block(tl: { id: string; x: number; y: number; swap?: boolean }) { const why = this.c.check(tl.id, tl.x, tl.y); return tl.swap && why !== 'lock' && why !== 'unique' ? this.c.money < this.c.costOf(tl.id, tl.x, tl.y) ? 'money' as const : null : why }
  private confirm() {
    const tl = this.tool; if (tl.k !== 'place') return; const c = this.c, d = DEF[tl.id], why = this.block(tl); if (why === 'money') { this.broke(c.costOf(tl.id, tl.x, tl.y)); return } if (why) { audio.play('bad'); buzz('warn'); this.toast(t(REASON[why]), I.info, '', 1700); return }
    if (tl.swap) { swap(c, tl.id, tl.x, tl.y); buzz('medium'); this.game.flush(); this.setTool({ k: 'none' }); this.update(); return }
    if (this.dry(tl.id)) return; c.place(tl.id, tl.x, tl.y); buzz('medium'); this.game.flush(); this.update()
    if (d.unique || c.money < c.price(d.id)) { this.setTool({ k: 'none' }); this.openCat(this.lastCat); return } if (this.dry(tl.id)) return; const go = place(c, tl.id, tl.x, tl.y); if (go?.k !== 'site') { if (go?.k === 'road') this.showPlan(go.cells, 1, tl.id); else { this.setTool({ k: 'none' }); this.openCat(this.lastCat) } return } const [x, y] = go.at; this.tool = { k: 'place', id: tl.id, x, y }; this.game.stage.setGhost(tl.id, x, y, !c.check(tl.id, x, y)); this.barState()
  }
  private bar() {
    const b = this.$.bar, tl = this.tool; b.innerHTML = ''; const no = btn('round.no', '', I.close, () => { audio.play('tap'); const cat = tl.k === 'place' ? DEF[tl.id].cat : tl.k === 'road' ? 'yol' : null; this.setTool({ k: 'none' }); if (cat) this.openCat(tl.k === 'place' ? this.lastCat : 'yol') }, L('Vazgeç', 'Cancel'))
    if (tl.k === 'place') { const d = DEF[tl.id]; b.append(no, h('img.pic', { src: this.pics[d.id], alt: '' }), h('div.p-info', null, h('b', null, t(d.name)), h('small.p-state')), btn('round.yes', '', I.check, () => this.confirm(), L('Kur', 'Build')), h('div.p-gain', null, h('div.chips', null, ...this.chips(d)), h('small.p-note'))); this.barState() }
    else if (tl.k === 'move') { const id = tl.b.id; b.append(no, h('img.pic', { src: this.pics[id === 'ev' ? 'ev' + tl.b.lvl + '0' : id === 'yali' ? 'yali' + tl.b.lvl : id], alt: '' }), h('div.p-info', null, h('b', null, L(`${id === 'ev' ? t(NAMES_LVL[tl.b.lvl]) : t(DEF[id].name)}: taşı`, `Move: ${id === 'ev' ? t(NAMES_LVL[tl.b.lvl]) : t(DEF[id].name)}`)), h('small.p-state')), btn('round.yes', '', I.check, () => this.settle(), L('Taşı', 'Move'))); this.moveState() }
    else if (tl.k === 'road' && tl.plan) b.append(no, h('div.p-info', null, h('b', null, tl.kind === 2 ? L('Yolu genişlet', 'Widen the road') : L('Yolu uzat', 'Extend the road')), h('small.p-state', null, tl.kind === 2 ? L('En sıkışık yeri işaretledim. Onayla, bulvar olsun.', 'I marked the busiest stretch. Confirm to make it an avenue.') : inWay(this.c, tl.plan) ? L(`Boş araziye geçit açar; önündeki ${inWay(this.c, tl.plan)} yapı kalkar.`, `Opens a way to free land; removes ${inWay(this.c, tl.plan)} building(s) in the way.`) : L('Yer açmak için çizdim. Onayla ya da kendin çiz.', 'I drew this to make room. Confirm, or draw your own.'))), h('span.p-cost'), btn('round.yes', '', I.check, () => this.lay(), L('Onayla', 'Confirm')))
    else if (tl.k === 'road') b.append(no, h('div.p-info', null, h('b', null, tl.kind === 2 ? L('Bulvar çiz', 'Draw an avenue') : L('Yol çiz', 'Draw a road')), h('small.p-state', null, L('Sürükle ve bırak. İki parmakla kaydır.', 'Drag and release. Pan with two fingers.'))), h('span.p-cost'))
    else if (tl.k === 'bin') b.append(no, h('div.p-info', null, h('b', null, L('Yıkım', 'Demolish')), h('small.p-state')), h('span.p-cost'), btn('round.yes.red', '', I.bin, () => this.raze(), L('Yık', 'Demolish'))), this.binState()
  }
  /** hazır yol çizimini döşer; bir yapı bekliyorsa ona geçer */
  private lay() {
    const tl = this.tool, c = this.c; if (tl.k !== 'road' || !tl.plan) return; const need = tl.plan.reduce((a, [x, y]) => a + Math.max(0, planCost(c, x, y, tl.kind)), 0); if (need > c.money) { this.broke(need); return }
    lay(c, tl.plan, tl.kind); audio.play('road'); buzz('medium'); this.game.flush(); this.setTool({ k: 'none' }); this.update(); if (tl.then) this.begin(tl.then, ...tl.plan[tl.plan.length - 1])
  }
  /** Kartın altındaki tek satır: bu yapı en çok ne getirir? */
  private gives(d: Def) {
    const n = earns(this.c, d), f = d.cover && (Object.keys(d.cover)[0] as Field)
    const [ic, v]: [Icon, string] = d.vip ? ['star', L('kente süs', 'decoration')] : d.cap ? ['people', L(`+${d.cap[0]} kişi`, `+${d.cap[0]} people`)] : d.power! > 0 ? ['power', L(`+${d.power} elektrik`, `+${d.power} power`)] : d.water! > 0 ? ['water', L(`+${d.water} su`, `+${d.water} water`)]
      : d.cat === 'is' ? ['coin', perSec(n)] : d.cat === 'simge' && d.tourism ? ['camera', L(`+${d.tourism} turizm`, `+${d.tourism} tourism`)] : joy(d) ? ['happy', L(`+${joy(d)} mutluluk`, `+${joy(d)} mood`)] : f ? ['fire', L('yangın söner', 'stops fires')] : ['leaf', L('temiz hava', 'clean air')]
    return h('i.chip.good.cgain', null, icon(I[ic]), v)
  }
  private chips(d: Def) {
    const o: HTMLElement[] = d.vip ? [h('i.chip.good', null, icon(I.star), L('Süs: geliri ve gideri yok', 'Decoration: no income, no upkeep'))] : [], add = (ic: Icon, v: string, cl = '') => o.push(h('i.chip' + (cl ? '.' + cl : ''), null, icon(I[ic]), v)); const pm = (v: number) => (v > 0 ? '+' : '−') + num(Math.abs(v))
    const n = earns(this.c, d); if (d.cap) add('people', L(`+${num(d.cap[0])} kişi`, `+${num(d.cap[0])} people`), 'good'); if (Math.abs(n) >= .05) add('coin', n > 0 && (d.cap || d.jobs) ? L(`dolunca ${perSec(n)}`, `${perSec(n)} when full`) : perSec(n), n > 0 ? 'good' : 'bad'); if (d.jobs) add('work', L(`${num(d.jobs)} iş`, `${num(d.jobs)} jobs`), 'good'); if (d.power) add('power', d.power > 0 ? L(`+${d.power} elektrik, ${d.power} küçük eve yeter`, `+${d.power} power, enough for ${d.power} small homes`) : L(`${pm(d.power)} elektrik`, `${pm(d.power)} power`), d.power > 0 ? 'good' : ''); if (d.water) add('water', d.water > 0 ? L(`+${d.water} su, ${d.water} küçük eve yeter`, `+${d.water} water, enough for ${d.water} small homes`) : L(`${pm(d.water)} su`, `${pm(d.water)} water`), d.water > 0 ? 'good' : ''); if (d.tourism) add('camera', L(`+${d.tourism} turizm`, `+${d.tourism} tourism`), 'good'); if (d.pollution) add('smoke', L(`+${d.pollution} kirlilik`, `+${d.pollution} pollution`), 'bad'); if (d.clean && d.clean > 1) add('leaf', L(`+${d.clean} temiz hava`, `+${d.clean} clean air`), 'good'); if (d.cover) for (const f in d.cover) add(FIELD_NAME[f as Field][1], `${t(FIELD_NAME[f as Field][0])}: ${JOY[f as Field] ? L(`+${JOY[f as Field]} mutluluk, `, `+${JOY[f as Field]} mood, `) : ''}${d.cover[f as Field]} ${L('karo', 'tiles')}`, 'good'); return o
  }
  private barState() {
    const tl = this.tool; if (tl.k !== 'place') return; const c = this.c, d = DEF[tl.id], why = this.block(tl), e = this.$.bar.querySelector<HTMLElement>('.p-state'); if (!e) return; const n = this.game.stage.reach(tl.id, tl.x, tl.y).length
    set(e, why ? t(REASON[why]) : tl.swap ? L('Boş yer yok: evin yerine kurulur', 'No free spot: replaces a home') : num(c.costOf(tl.id, tl.x, tl.y)) + L(' altın', ' gold') + (d.cover ? L(` · ${n} konuta ulaşır`, ` · reaches ${n} homes`) : d.pollution && n ? L(` · ${n} konutu kirletir!`, ` · pollutes ${n} homes!`) : '')); e.classList.toggle('neg', !!why || !!(d.pollution && n)); const no = earns(c, d) > 0 ? idle(c, d) : 0, q = this.$.bar.querySelector<HTMLElement>('.p-note'); if (q) { set(q, d.id === 'ev' ? L(`Mutlu olursa apartmanda ${d.cap![1]}, kulede ${d.cap![2]} kişi olur.`, `Happy homes grow to ${d.cap![1]}, then ${d.cap![2]} residents.`) : no ? L(`${no} işe çalışan yok: tam kazanç için konut kur.`, `${no} jobs have no workers: build homes for full income.`) : t(d.desc)); q.classList.toggle('neg', !!no) } this.$.bar.querySelector('.yes')!.classList.toggle('off', !!why); this.game.stage.setGhost(tl.id, tl.x, tl.y, !why)
  }
  /** Yıkılacakları parmakla seçer: sürüklenen her yol ve yapı seçilir, geri gelince bırakılır; seçili olana dokunmak onu çıkarır. */
  private mark(p: 'start' | 'move' | 'end', x: number, y: number, b?: Building) {
    const tl = this.tool, c = this.c; if (tl.k !== 'bin') return
    if (p === 'start') { this.painting = true; this.paint = [[x, y]]; this.held = b } else if (p === 'move' && this.painting) this.trail(x, y)
    const one = this.paint.length < 2, hit: [number, number][] = one && this.held ? [[this.held.x, this.held.y]] : this.paint
    if (p === 'end') {
      const paint = this.painting; this.painting = false; this.paint = []; this.held = undefined; if (!paint || (one && x < 0)) { this.binState(); return }
      const { roads, builds } = c.razable(hit)
      if (one) {
        const at = c.in(...hit[0]) ? c.at(...hit[0]) : undefined; if (at?.id === 'belediye') { audio.play('bad'); this.toast(L('Belediye yıkılamaz. Denendi.', 'The town hall cannot be demolished. It has been tried.'), I.info); this.binState(); return }
        const same = (q: [number, number]) => at ? c.at(...q) === at : q[0] === hit[0][0] && q[1] === hit[0][1]; if (tl.sel.some(same)) { tl.sel = tl.sel.filter(q => !same(q)); audio.play('tap'); this.binState(); return }
      }
      if (roads.length + builds.length) { audio.play('tap'); buzz(); tl.sel = [...tl.sel, ...roads, ...builds.map(q => [q.x, q.y] as [number, number])] } this.binState(); return
    }
    this.binState(hit)
  }
  private binState(extra: [number, number][] = []) {
    const tl = this.tool, c = this.c, $b = this.$.bar; if (tl.k !== 'bin') return; const { roads, builds, refund } = c.razable([...tl.sel, ...extra]), n = roads.length + builds.length, parts: string[] = []
    if (roads.length) parts.push(L(`${roads.length} yol`, `${roads.length} road`)); if (builds.length === 1 && !roads.length) parts.push(t(DEF[builds[0].id].name)); else if (builds.length) parts.push(L(`${builds.length} yapı`, `${builds.length} building${builds.length > 1 ? 's' : ''}`))
    set($b.querySelector<HTMLElement>('.p-state')!, n ? parts.join(', ') + L(' seçildi, iadesi:', ' selected, refund:') : L('Üstünden sürükle ya da dokun. İki parmakla kaydır.', 'Drag over or tap. Pan with two fingers.')); set($b.querySelector<HTMLElement>('.p-cost')!, n ? '+' + num(refund) : ''); $b.querySelector('.yes')!.classList.toggle('off', !n)
    this.game.stage.doom([...roads, ...builds.flatMap(b => { const z = DEF[b.id].size; return Array.from({ length: z * z }, (_, i) => [b.x + i % z, b.y + ((i / z) | 0)] as [number, number]) })])
  }
  private raze() {
    const tl = this.tool; if (tl.k !== 'bin') return; if (!this.c.raze(tl.sel)) { audio.play('bad'); this.toast(L('Önce yıkacaklarını seç.', 'Pick what to remove first.'), I.info, '', 1700); return }
    buzz('medium'); this.game.flush(); this.setTool({ k: 'bin', sel: [] }); this.update()
  }
  /** Parmağın izini karo karo uzatır; iz üstünde geri gelince kısaltır. */
  private trail(x: number, y: number) {
    const c = this.c; let [a, b] = this.paint.at(-1)!; const back = this.paint.findIndex(q => q[0] === x && q[1] === y)
    if (back >= 0) this.paint.length = back + 1; else { let g = 0; while ((a !== x || b !== y) && g++ < 60) { if (Math.abs(x - a) >= Math.abs(y - b)) a += Math.sign(x - a); else b += Math.sign(y - b); if (c.in(a, b)) this.paint.push([a, b]) } }
  }
  private onPaint(p: 'start' | 'move' | 'end', x: number, y: number, on?: Building) {
    const tl = this.tool; if (tl.k === 'bin') { this.mark(p, x, y, on); return } if (tl.k !== 'road') return; const c = this.c, s = this.game.stage
    if (p === 'start') { if (tl.plan) { this.tool = { k: 'road', kind: tl.kind }; this.bar() } this.painting = true; this.paint = [[x, y]] } else if (p === 'move' && this.painting) this.trail(x, y)
    else if (p === 'end') { this.painting = false; if (x >= 0 || this.paint.length > 1) { const n = c.drawRoad(this.paint, tl.kind); if (n) { audio.play('road'); buzz('medium') } else if (this.paint.some(q => c.roadCost(q[0], q[1], tl.kind) < 0)) audio.play('bad') } this.paint = []; s.path([]); set(this.$.bar.querySelector<HTMLElement>('.p-cost')!, ''); this.game.flush(); this.update(); return }
    let cost = 0, ok = true; const cells = this.paint.map(([i, j]) => { const k = c.roadCost(i, j, tl.kind); if (k < 0 || cost + Math.max(0, k) > c.money) ok = false; else cost += k; return [i, j, ok] as [number, number, boolean] }); s.path(cells); set(this.$.bar.querySelector<HTMLElement>('.p-cost')!, num(cost))
  }
  private tap(x: number, y: number, b?: Building) {
    const c = this.c, tl = this.tool, s = this.game.stage; if (this.photo) return
    if (tl.k === 'move') { const z = DEF[tl.b.id].size; if (x >= tl.x && y >= tl.y && x < tl.x + z && y < tl.y + z && (tl.x !== tl.b.x || tl.y !== tl.b.y)) this.settle(); else this.moveGhost(x - (z > 1 ? 1 : 0), y - (z > 1 ? 1 : 0)); return }
    if (tl.k === 'place') { const d = DEF[tl.id], in_ = x >= tl.x && y >= tl.y && x < tl.x + d.size && y < tl.y + d.size; if (in_) this.confirm(); else this.moveGhost(x - (d.size > 1 ? 1 : 0), y - (d.size > 1 ? 1 : 0)); return }
    b ??= c.at(x, y); if (b?.fire) { c.douse(b); audio.play('douse'); buzz('medium'); s.fx.splash(b.x + DEF[b.id].size / 2, s.heightOf(b) * .6, b.y + DEF[b.id].size / 2); if (!b.fire) { progress.stats.fires++; void saveProgress() } this.game.flush(); return }
    if (this.cat) this.closeTray(); if (b) { audio.play('tap'); this.building(b) } else this.closePanel()
  }

  // ---- paneller
  closePanel() { if (this.panel) { this.panel.close(); this.panel = null } if (this.sel) { this.sel = null; this.game.stage.select(null) } }
  building(b: Building) {
    this.closePanel(); this.sel = b; const c = this.c, d = DEF[b.id], s = this.game.stage; s.select(b); s.focus(b.x + d.size / 2, b.y + d.size / 2 + s.dist * .06, Math.min(s.dist, 26))
    const body = h('div.binfo'), name = () => d.id === 'ev' ? t(NAMES_LVL[b.lvl]) : t(d.name); let key = '', sure = false
    const draw = () => {
      if (!c.get(b.uid)) { this.closePanel(); return } const why = d.cap ? c.why(b) : [], needs = c.growNeeds(b), k = [b.lvl, b.max, Math.round(b.pop), Math.round(b.happy), why.join(), needs?.join(), b.link, Math.round(c.s.net), c.upMax, c.upPrice(b) > 0 && c.upPrice(b) <= c.money, c.upPrice(b)].join('|'); if (k === key) return; key = k; const sc = body.scrollTop; body.innerHTML = ''
      const row = (ic: Icon, a: string, v: string, cl = '') => h('div.row' + (cl ? '.' + cl : ''), null, icon(I[ic]), h('span', null, a), h('b', null, v))
      if (!b.link) body.append(h('div.note.bad', null, icon(I.road), L('Belediyeye bağlı bir yola komşu değil, çalışmıyor.', 'Not connected to the town hall by road, so it is not working.')))
      if (d.cap) {
        body.append(h('div.meter', null, h('i.ic.' + tone(b.happy), { html: face(b.happy) }), h('span', null, h('em', null, L('Memnuniyet', 'Happiness')), h('u', null, h('i.' + tone(b.happy), { style: `width:${b.happy}%` }))), h('b', null, String(Math.round(b.happy)))), h('div.duo', null, row('people', L('Oturan', 'Residents'), `${Math.round(b.pop)}/${d.cap[b.lvl]}`), row('coin', L('Vergi', 'Tax'), '+' + (b.pop * [.03, .05, .072][c.taxLvl] * (d.tax ?? 1)).toFixed(1).replace('.', settings.lang ? '.' : ','))))
        body.append(h('h4', null, L('Neden böyle hissediyorlar?', 'Why do they feel this way?')), h('div.why', null, ...why.sort((a, q) => q[1] - a[1]).map(([w, v]) => h('div.w' + (v > 0 ? '.good' : '.bad'), null, icon(I[WHY_ICON[w]]), h('span', null, t(WHY[w])), h('b', null, (v > 0 ? '+' : '−') + String(Math.abs(v)).replace('.', settings.lang ? '.' : ','))))))
        if (needs) body.append(h('div.note' + (needs.length ? '' : '.good'), null, icon(I.landmark), needs.length ? h('span', null, L('Büyümesi için: ', 'To grow it needs: '), needs.map(n => n === 'mood' ? L(`memnuniyet ${c.growHappy(b)}`, `happiness ${c.growHappy(b)}`) : t(WHY[n]).toLocaleLowerCase(settings.lang ? 'en' : 'tr')).join(', ')) : L('Yakında bir kat daha yükselecek!', 'It will grow soon!')))
        if (d.cap.length > 1) body.append(h('h4', null, L('Kat izni', 'Height permit')), h('div.seg', null, ...[0, 1, 2].map(i => h('button' + (b.max === i ? '.on' : ''), { type: 'button', disabled: i < b.lvl, onclick: () => { b.max = i; audio.play('tap'); draw() } }, d.id === 'ev' ? t(NAMES_LVL[i]) : L(`${i + 2} kat`, `${i + 2} floors`)))), h('p.desc', null, L('Bina en fazla buraya kadar büyür. Elektrik, su ya da yol yetmiyorsa düşük tut.', 'The building grows no taller than this. Keep it low if power, water or roads fall short.')))
      } else {
        body.append(h('p.desc', null, t(d.desc))); const g = h('div.duo'), up = upgradable(d), k = UP_GAIN[up ? b.lvl : 0], r1 = (v: number) => Math.round(v * 10) / 10
        if (up) {
          const price = c.upPrice(b), next = b.lvl + 2, pips = h('span.pips', null, ...[0, 1, 2].map(i => h('i' + (i <= b.lvl ? '.on' : ''))))
          body.append(h('div.upg', null, h('div.upg-h', null, pips, h('b', null, L(`${b.lvl + 1}. seviye`, `Level ${b.lvl + 1}`)), h('small', null, b.lvl > 1 ? L('En üst seviye', 'Top level') : L(`Sonraki: ${gain(c, d, b.lvl)}`, `Next: ${gain(c, d, b.lvl)}`))),
            price ? btn('gold.wide' + (price > c.money ? '.poor' : ''), L(`${next}. seviyeye geliştir · ${num(price)}`, `Upgrade to level ${next} · ${num(price)}`), I.up, () => { if (price > c.money) { this.broke(price); return } if (c.upgrade(b)) { buzz('medium'); this.game.flush(); this.update() } }) : b.lvl > 1 ? null
              : h('p.desc', null, c.map.sandbox ? L(`${b.lvl ? 400 : 120} nüfusta açılır.`, `Unlocks at ${b.lvl ? 400 : 120} residents.`) : L(`Kentin ${b.lvl + 2}. aşamasında açılır.`, `Unlocks in stage ${b.lvl + 2} of the city.`))))
        }
        body.append(g); const near = this.game.stage.reach(b.id, b.x, b.y, up ? b.lvl : 0)
        if (d.jobs) { const fill = c.s.jobs ? Math.min(1, c.s.workers / c.s.jobs) : 0; g.append(row('work', L('Çalışan', 'Workers'), `${Math.round(d.jobs * k * fill)}/${Math.round(d.jobs * k)}`)); if (d.pay) g.append(row('coin', L('Gelir', 'Income'), '+' + (d.jobs * k * fill * d.pay * c.efficiency).toFixed(1).replace('.', settings.lang ? '.' : ','))) }
        if (d.upkeep) g.append(row('bin', L('Bakım', 'Upkeep'), '−' + (d.upkeep * UP_KEEP[up ? b.lvl : 0]).toFixed(1).replace('.', settings.lang ? '.' : ','))); if (d.power) g.append(row('power', L('Elektrik', 'Power'), d.power > 0 ? '+' + num(d.power * k) : String(d.power))); if (d.water) g.append(row('water', L('Su', 'Water'), d.water > 0 ? '+' + num(d.water * k) : String(d.water))); if (d.tourism) g.append(row('camera', L('Turizm', 'Tourism'), '+' + num(d.tourism * k))); if (d.pollution) g.append(row('smoke', L('Kirlilik', 'Pollution'), '+' + d.pollution, 'bad')); if (d.clean) g.append(row('leaf', L('Hava temizliği', 'Air cleaning'), '+' + r1(d.clean * k)))
        if (d.cover) body.append(h('div.note.good', null, icon(I.people), L(`${near.length} konuta, ${num(near.reduce((a, q) => a + q.pop, 0))} kişiye ulaşıyor.`, `Reaches ${near.length} homes and ${num(near.reduce((a, q) => a + q.pop, 0))} residents.`)))
      }
      if (b.id === 'belediye') body.append(h('p.desc', null, L('Belediyenin yeri sabittir: taşınmaz ve yıkılmaz.', 'The town hall stays put: it cannot be moved or demolished.')))
      else { body.prepend(btn('cream.wide.carry', L('Taşı', 'Move'), I.move, () => { audio.play('tap'); this.closePanel(); this.carry(b) })); const x = btn(sure ? 'ghost.wide.red' : 'ghost.wide', sure ? L('Emin misin? Yeniden dokun', 'Sure? Tap again') : L('Yık', 'Demolish') + ` (+${num(c.refund(b.x, b.y))})`, I.bin, () => { if (sure) { c.demolish(b.x, b.y); this.closePanel(); this.game.flush(); buzz('medium') } else { sure = true; x.classList.add('red'); x.querySelector('span')!.textContent = L('Emin misin? Yeniden dokun', 'Sure? Tap again') } }); body.append(x) } body.scrollTop = sc
    }
    const p = sheet({ title: name(), pic: this.pics[b.id === 'ev' ? 'ev' + b.lvl + '0' : b.id === 'yali' ? 'yali' + b.lvl : b.id === 'belediye' && c.vip ? 'belediyealtin' : b.id], body, small: true, onClose: () => { this.panel = null; this.sel = null; s.select(null) } }); this.panel = { ...p, update: draw }; draw()
  }
  cityPanel(tab: 'city' | 'budget' | 'service') {
    this.closePanel(); this.closeTray(); if (this.tool.k !== 'none') this.setTool({ k: 'none' }); const c = this.c, body = h('div.cinfo'), seg = h('div.seg'), tabs: [typeof tab, string][] = [['city', L('Kent', 'City')], ['budget', L('Bütçe', 'Budget')], ['service', L('Harita', 'Maps')]]; let wait = 0
    const bar = (ic: Icon, a: string, v: string, p: number, cl: string) => h('div.meter', null, icon(I[ic], cl), h('span', null, h('em', null, a), h('u', null, h('i.' + cl, { style: `width:${Math.max(2, Math.min(100, p))}%` }))), h('b', null, v)), g3 = (v: number, a = 75, b = 50) => v >= a ? 'good' : v >= b ? 'mid' : 'bad', n1 = (v: number) => v.toFixed(1).replace('.', settings.lang ? '.' : ',')
    const draw = () => {
      const s = c.s; body.innerHTML = ''; seg.innerHTML = ''; for (const [k, n] of tabs) seg.append(h('button' + (k === tab ? '.on' : ''), { type: 'button', onclick: () => { tab = k; audio.play('tap'); draw() } }, n))
      if (tab === 'city') { const r = RANKS[c.rank + 1]; body.append(h('div.rank', null, h('b', null, t(RANKS[c.rank].name)), r ? h('small', null, L(`${t(r.name)} için ${num(r.pop)} nüfus`, `${num(r.pop)} residents to become a ${t(r.name).toLowerCase()}`)) : h('small', null, L('Zirvedesin', 'You are at the top')), h('u', null, h('i', { style: `width:${r ? Math.min(100, c.peak / r.pop * 100) : 100}%` }))))
        body.append(bar('people', L('Nüfus / kapasite', 'Population / capacity'), `${num(s.pop)}/${num(s.cap)}`, s.cap ? s.pop / s.cap * 100 : 0, 'good'), bar('happy', L('Memnuniyet', 'Happiness'), String(Math.round(s.happy)), s.happy, tone(s.happy)), bar('work', L('İş / çalışan', 'Jobs / workers'), `${num(s.jobs)}/${num(s.workers)}`, s.workers ? s.jobs / s.workers * 100 : 100, g3(s.workers ? s.jobs / s.workers * 100 : 100, 99, 70)), bar('power', L('Elektrik: kullanılan / üretilen', 'Power: used / made'), `${num(s.powerUse)}/${num(s.powerMake)}`, s.powerUse / Math.max(1, s.powerMake) * 100, s.powerUse > s.powerMake ? 'bad' : s.powerUse > s.powerMake * .85 ? 'mid' : 'good'), bar('water', L('Su: kullanılan / üretilen', 'Water: used / made'), `${num(s.waterUse)}/${num(s.waterMake)}`, s.waterUse / Math.max(1, s.waterMake) * 100, s.waterUse > s.waterMake ? 'bad' : s.waterUse > s.waterMake * .85 ? 'mid' : 'good'), bar('leaf', L('Temiz hava', 'Clean air'), String(Math.round(s.clean)), s.clean, g3(s.clean)), bar('car', L('Trafik akışı', 'Traffic flow'), String(Math.round(s.flow)), s.flow, g3(s.flow)), bar('leaf', L('Orman', 'Forest'), String(Math.round(s.green)), s.green, g3(s.green, 60, 35)), h('div.duo', null, h('div.row', null, icon(I.landmark), h('span', null, L('Kule', 'Towers')), h('b', null, num(s.towers))), h('div.row', null, icon(I.camera), h('span', null, L('Turizm', 'Tourism')), h('b', null, num(s.tourism))))) }
      if (tab === 'budget') { const row = (a: string, v: number) => h('div.line', null, h('span', null, a), h('b' + (v < 0 ? '.neg' : '.pos'), null, (v < 0 ? '−' : '+') + n1(Math.abs(v)))); body.append(h('div.lines', null, row(L('Konut vergisi', 'Housing tax'), s.tax), row(L('İş yerleri', 'Businesses'), s.work), row(L('Turizm', 'Tourism'), s.tourIncome), row(L('Bakım giderleri', 'Upkeep'), -s.upkeep), h('div.line.sum', null, h('span', null, L('Saniyede net', 'Net per second')), h('b' + (s.net < 0 ? '.neg' : '.pos'), null, (s.net < 0 ? '−' : '+') + n1(Math.abs(s.net))))), h('h4', null, L('Vergi', 'Tax')), h('div.seg', null, ...[L('Düşük', 'Low'), L('Normal', 'Normal'), L('Yüksek', 'High')].map((n, i) => h('button' + (c.taxLvl === i ? '.on' : ''), { type: 'button', onclick: () => { c.setTax(i); audio.play('tap'); draw() } }, n))), h('p.desc', null, [L('Halk memnun, kasa ince. Memnuniyet +5.', 'Happy residents, thin treasury. Happiness +5.'), L('Dengeli.', 'Balanced.'), L('Kasa dolar, suratlar asılır. Memnuniyet −10.', 'The treasury fills and faces fall. Happiness −10.')][c.taxLvl]))
        if (c.mods.length) body.append(h('h4', null, L('Süren kararlar', 'Active decisions')), h('div.why', null, ...c.mods.map(m => { const good = m.k === 'traffic' ? m.v < 0 : m.v > 0, pc = m.k === 'happy' || m.k === 'clean'; return h('div.w' + (good ? '.good' : '.bad'), null, icon(I[MOD[m.k][1]]), h('span', null, `${t(MOD[m.k][0])} · ${m.t}${L(' sn', 's')}`), h('b', null, (m.v > 0 ? '+' : '−') + (pc ? Math.abs(m.v) : Math.round(Math.abs(m.v) * 100) + '%'))) }))) }
      if (tab === 'service') { body.append(h('p.desc', null, L('Dokun, haritada gör.', 'Tap to see it on the map.'))); for (const [k, ic, n] of [['traffic', 'car', L('Trafik', 'Traffic')], ['dirt', 'leaf', L('Temiz hava', 'Clean air')]] as [Overlay, Icon, string][]) { const v = k === 'traffic' ? s.flow : s.clean, e = bar(ic, n, String(Math.round(v)), v, g3(v)); e.classList.add('tapme'); e.addEventListener('click', () => { this.closePanel(); this.setLayer(k) }); body.append(e) } for (const f of FIELDS) { const v = s.covered[f] * 100, e = bar(FIELD_NAME[f][1], t(FIELD_NAME[f][0]), L('%' + Math.round(v), Math.round(v) + '%'), v, g3(v, 80, 45)); e.classList.add('tapme'); e.addEventListener('click', () => { this.closePanel(); this.setLayer(f) }); body.append(e) } }
    }
    this.panel = { ...sheet({ title: t(c.map.name), body: h('div', null, seg, body), onClose: () => { this.panel = null } }), update: () => { if (++wait % 5 === 0) draw() } }; draw()
  }
  setLayer(o: Overlay) { this.game.stage.setOverlay(o); const l = this.$.legend; l.innerHTML = ''; l.classList.toggle('open', !!o); if (!o) return; const n = o === 'traffic' ? L('Trafik', 'Traffic') : o === 'dirt' ? L('Kirlilik', 'Pollution') : o === 'happy' ? L('Memnuniyet', 'Happiness') : t(FIELD_NAME[o][0]); l.append(h('b', null, n), FIELDS.includes(o as Field) ? h('span', null, h('i.sw', { style: 'background:#4abe6e' }), L('ulaşıyor', 'covered'), h('i.sw', { style: 'background:#e84a3a' }), L('ulaşmıyor', 'not covered')) : h('span', null, L('kötü', 'bad'), h('i.ramp'), L('iyi', 'good')), btn('round.xs', '', I.close, () => this.setLayer(null), L('Kapat', 'Close'))) }
  effect(e: Effect) { const o: HTMLElement[] = [], m = this.c.cardMoney(e); if (m) o.push(h('i.chip' + (m > 0 ? '.good' : '.bad'), null, icon(I.coin), (m > 0 ? '+' : '−') + num(Math.abs(m)))); for (const x of e.mods ?? []) { const good = x.k === 'traffic' ? x.v < 0 : x.v > 0, pc = x.k === 'happy' || x.k === 'clean'; o.push(h('i.chip' + (good ? '.good' : '.bad'), null, icon(I[MOD[x.k][1]]), (x.v > 0 ? '+' : '−') + (pc ? Math.abs(x.v) : Math.round(Math.abs(x.v) * 100) + '%') + ' ' + t(MOD[x.k][0]))) } return o }
  card() {
    const c = this.c, k = c.card; if (!k) return; audio.play('card'); const was = this.game.paused; this.game.paused = true; const who = k.who === 'halk' ? L('Halk adına bir emu', 'An emu of the people') : t(JURORS[k.who].name); let m: { close: () => void }
    const pick = (i: 0 | 1) => { c.choose(i); this.game.decided(); audio.play('coin'); buzz(); m.close(); this.game.paused = was; this.update() }
    const opt = (i: 0 | 1) => h('button.opt', { type: 'button', onclick: () => pick(i) }, h('b', null, t(i ? k.b : k.a)), h('div.chips', null, ...this.effect(i ? k.eb : k.ea)))
    m = modal({ cls: 'council-m', pic: this.pics['juri:' + k.who], over: who, title: t(k.title), body: h('div', null, h('p', null, t(k.text)), opt(0), opt(1)), onClose: () => { this.game.paused = was } })
  }
  setPhoto(v: boolean) { this.photo = v; if (v) { this.closePanel(); this.closeTray(); this.setTool({ k: 'none' }); this.setLayer(null) } this.el.classList.toggle('photo', v) }
  private menu() {
    audio.play('open'); this.closePanel(); const was = this.game.paused; this.game.paused = true; let go = false; const m = modal({ title: t(this.c.map.name), body: h('div.stack', null, journey(), btn('gold.wide', L('Kente dön', 'Back to the city'), I.play, () => m.close()), btn('cream.wide', L('Fotoğraf modu', 'Photo mode'), I.camera, () => { m.close(); this.setPhoto(true) }), btn('cream.wide', L('Ayarlar', 'Settings'), I.gear, () => { m.close(); settingsSheet(this.game, () => {}) }), btn('cream.wide', L('Ana menü', 'Main menu'), I.house, () => { go = true; m.close(); this.game.save(); this.exit() })), onClose: () => { if (!go) this.game.paused = was } })
  }
}
/** Geliştirmenin getireceği şey, kısaca */
function gain(c: City, d: Def, lvl: number) {
  const o: string[] = [], m = earns(c, d, lvl + 1) - earns(c, d, lvl); if (d.cat === 'is' && m > 0) o.push(perSec(m)); const up = (v: number) => num(v * UP_GAIN[lvl + 1]); if (d.power && d.power > 0) o.push(L(`${up(d.power)} elektrik`, `${up(d.power)} power`)); if (d.water && d.water > 0) o.push(L(`${up(d.water)} su`, `${up(d.water)} water`)); if (d.jobs) o.push(L(`${up(d.jobs)} iş`, `${up(d.jobs)} jobs`)); if (d.tourism) o.push(L(`${up(d.tourism)} turizm`, `${up(d.tourism)} tourism`)); if (d.cover) o.push(L('daha geniş alan', 'wider area')); return o.slice(0, 2).join(', ')
}
export function juryScene(hud: Hud, done: (pass: boolean, next: boolean) => void) {
  const c = hud.c, stage = c.stage, v = judge(c), had = Math.min(stage, 3), won = had + (v.pass ? 1 : 0), { pics } = hud, el = h('div.jury'), cols = v.list.map(x => { const sc = h('b.score', null, '?'); return { sc, x, el: h('div.juror', null, h('img', { src: pics['juri:' + x.who], alt: '' }), sc, h('div.jbox', null, h('strong', null, t(JURORS[x.who].name)), h('small', null, t(JURORS[x.who].job)), h('p', null, `“${t(x.line)}”`), h('div.parts', null, ...x.parts.map(p => h('span', null, h('em', null, t(p.name)), h('u', null, h('i.' + (p.v >= 7 ? 'good' : p.v >= 4.5 ? 'mid' : 'bad'), { style: `width:${p.v * 10}%` }))))))) } })
  const fmt = fmt1, stars = h('div.stars', null, ...[1, 2, 3].map(i => icon(I.star, i <= had ? 'on' : ''))), foot = h('div.jfoot', null, stars, h('p.javg')); el.append(h('h2', null, icon(I.jury), L('Jüri kararını veriyor', 'The jury decides')), h('div.jrow', null, ...cols.map(k => k.el)), foot); document.body.append(el); audio.play('jury')
  const at = (ms: number, f: () => void) => setTimeout(f, ms); at(60, () => el.classList.add('in'))
  cols.forEach((k, i) => at(1300 + i * 1300, () => { k.el.classList.add('show'); k.sc.textContent = fmt(k.x.score); audio.play(k.x.score >= 7 ? 'goal' : k.x.score >= 5 ? 'coin' : 'bad'); buzz('medium'); k.el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }))
  at(5400, () => { foot.classList.add('show'); foot.querySelector('.javg')!.textContent = L(`Ortalama ${fmt(v.avg)} · geçme notu ${fmt(v.need)}`, `Average ${fmt(v.avg)} · pass mark ${fmt(v.need)}`); if (v.pass) { at(420, () => { stars.children[had].classList.add('on'); audio.play('star') }); hud.game.stage.fireworks(won * 5) } const end = (n: boolean) => { el.classList.remove('in'); setTimeout(() => el.remove(), 350); done(v.pass, n) }; foot.append(h('p.jtip', null, won === 3 && v.pass ? L('Üç yıldız! Bu kent ders kitabına girer.', 'Three stars! This city goes in the textbook.') : v.pass ? L('Aşamayı geçtin. Kent büyümeye devam ediyor, jüri de daha titiz olacak.', 'You passed the stage. The city keeps growing, and the jury will be stricter.') : L('Bu kez olmadı. Yorumlar sana yol gösteriyor; düzeltip yeniden çağır.', 'Not this time. The comments point the way; fix things and call them again.')), h('div.acts', null, v.pass ? btn('cream', L('Bölümler', 'Chapters'), I.map, () => end(true)) : null, btn('gold', v.pass && won < 3 ? L(`${won + 1}. aşama`, `Stage ${won + 1}`) : L('Kente dön', 'Back to the city'), null, () => end(false)))); foot.scrollIntoView({ behavior: 'smooth', block: 'end' }) })
}
