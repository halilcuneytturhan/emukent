import * as audio from '../audio'
import { BADGES } from '../badges'
import type { Game } from '../game'
import { THEMES } from '../gfx/world'
import { L, num, setLang, t } from '../i18n'
import { RANKS } from '../sim/defs'
import { buildTerrain, FOREST, MAPS, ROCK, SAND, SEA, type Goal, type MapDef } from '../sim/maps'
import { bonus, daily, dailyOpen, jobsDone, level, title, type Job } from '../seviye'
import type { City } from '../sim/city'
import { progress, saveSettings, settings, totalStars, wipe } from '../store'
import { btn, h, icon } from './dom'
import { goalIcon, goalText } from './hud'
import { I, type Icon } from './icons'
import { modal, sheet } from './sheet'
import { shop } from './shop'
import { hasAds, adsPrivacy, privacyForm } from '../gelir'

/** Bölüm kartı için kuşbakışı harita */
function mini(m: MapDef) {
  const k = 8, c = h('canvas.mini', { width: m.n * k, height: m.n * k }) as HTMLCanvasElement, g = c.getContext('2d')!, a = buildTerrain(m), T = THEMES[m.theme], x = (n: number) => '#' + n.toString(16).padStart(6, '0'); g.fillStyle = x(T.mid); g.fillRect(0, 0, c.width, c.height)
  const each = (f: (l: number, i: number, j: number) => void) => a.forEach((l, q) => f(l, q % m.n, (q / m.n) | 0)), r = (i: number, j: number, p: number) => { g.beginPath(); g.roundRect(i * k - p, j * k - p, k + p * 2, k + p * 2, p + 2); g.fill() }
  g.fillStyle = x(T.shallow); each((l, i, j) => { if (l !== SEA) r(i, j, 9) }); g.fillStyle = x(T.sand); each((l, i, j) => { if (l !== SEA) r(i, j, 2) }); g.fillStyle = x(T.grass); each((l, i, j) => { if (l !== SEA && l !== SAND) r(i, j, 2) })
  each((l, i, j) => { if (l === FOREST) { g.fillStyle = m.theme === 'guz' ? ['#e79a3c', '#d2603a', '#3f8a5a'][(i + j * 3) % 3] : m.theme === 'bahar' && (i + j) % 2 ? '#f4aebf' : m.theme === 'bozkir' ? '#7f9450' : '#3f8f52'; g.beginPath(); g.arc(i * k + 4, j * k + 4, 4.6, 0, 7); g.fill() } if (l === ROCK) { g.fillStyle = (i + j) % 2 ? x(T.rock) : '#c9c8c4'; g.beginPath(); g.moveTo(i * k - 2, j * k + 9); g.lineTo(i * k + 4, j * k - 5); g.lineTo(i * k + 10, j * k + 9); g.fill() } })
  g.fillStyle = '#F2715B'; g.beginPath(); g.arc((m.hall[0] + 1) * k, (m.hall[1] + 1) * k, 8, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); return c
}
const starRow = (n: number) => h('div.srow', null, ...[1, 2, 3].map(i => icon(I.star, i <= n ? 'on' : '')))
export function mainMenu(game: Game, open: (id: string, fresh: boolean) => void, rebuild: () => void) {
  const last = progress.last && progress.saves[progress.last] ? MAPS.find(m => m.id === progress.last)! : null, el = h('div.mainmenu', null, h('img.mlogo', { src: './brand/logo.png', alt: 'Emu Kent' }), h('div.mstack', null,
    last ? btn('gold.big', L('Devam et', 'Continue'), I.play, () => { audio.play('open'); open(last.id, false) }) : btn('gold.big', L('Oyna', 'Play'), I.play, () => { audio.play('open'); open('koy', true) }), last ? h('small.msub', null, `${t(last.name)} · ${num(progress.saves[last.id].b.reduce((a, b) => a + b[5], 0))} ${L('nüfus', 'residents')}${stageOf(last)}`) : null,
    btn('cream.big', L('Bölümler', 'Chapters'), I.map, () => { audio.play('open'); chapters(open) }), h('div.mrow', null, btn('glass', L('Serbest', 'Free play'), I.house, () => { audio.play('open'); free(open) }), btn('glass', L('Mağaza', 'Shop'), I.bag, () => { audio.play('open'); shop(false) }), btn('glass', L('Ayarlar', 'Settings'), I.gear, () => { audio.play('open'); settingsSheet(game, rebuild) }))))
  if (dailyOpen() && jobsDone() < 3) el.querySelector('.cream.big')!.append(h('em.jobs', { 'aria-label': L('Günün işleri', 'Daily jobs') }, `${jobsDone()}/3`))
  return el
}
const stageOf = (m: MapDef) => { const s = progress.saves[m.id]; return m.sandbox || !s ? '' : (s.stage ?? 0) >= 3 ? L(' · tamamlandı', ' · completed') : L(` · ${(s.stage ?? 0) + 1}. aşama`, ` · stage ${(s.stage ?? 0) + 1}`) }
export function jobText(k: Job, n: number) {
  switch (k) {
    case 'build': return L(`${n} yapı kur`, `Build ${n} buildings`); case 'home': return L(`${n} konut kur`, `Build ${n} homes`); case 'work': return L(`${n} iş yeri aç`, `Open ${n} businesses`)
    case 'green': return L(`${n} yaşam alanı kur`, `Build ${n} parks or venues`); case 'goal': return L(`${n} hedef ya da görev bitir`, `Finish ${n} goals or tasks`); case 'card': return L(`${n} meclis kararı ver`, `Make ${n} council decisions`)
    case 'grow': return L(`${n} konut kat çıksın`, `Have ${n} homes grow`); case 'upgrade': return L(`${n} yapı geliştir`, `Upgrade ${n} buildings`); case 'road': return L(`${n} karo yol çiz`, `Draw ${n} road tiles`)
  }
}
/** Başkanlık seviyesi ve günün işleri: Bölümler'in başında ve oyun içi menüde durur. */
export function journey() {
  const v = level(), d = dailyOpen() ? daily() : null, n = d ? jobsDone(d) : 0, left = 7 - (d?.days ?? 0) % 7
  return h('div.journey', null,
    h('div.rank', null, h('b', null, L(`${v.l}. seviye`, `Level ${v.l}`)), h('small', null, `${t(title(v.l))}${v.l > 1 ? L(` · gelir +%${Math.round(bonus(v.l) * 100)}`, ` · income +${Math.round(bonus(v.l) * 100)}%`) : ''}`), h('u', null, h('i', { style: `width:${v.at / v.of * 100}%` }))),
    d ? h('div.jobs-c', null, h('div.jobs-h', null, h('b', null, L('Günün işleri', 'Daily jobs')), h('small', null, n === 3 ? L('Bitti, yarın yenileri gelir', 'Done, new ones tomorrow') : L(`${left} gün sonra büyük sandık`, `Big chest in ${left} days`))),
      ...d.jobs.map(j => h('div.job' + (j.v >= j.n ? '.on' : ''), null, icon(j.v >= j.n ? I.check : I.star), h('span', null, h('em', null, jobText(j.k, j.n)), h('u', null, h('i', { style: `width:${j.v / j.n * 100}%` }))), h('b', null, `${j.v}/${j.n}`))))
      : h('p.desc', null, L('Günün işleri 2. seviyede açılır. Hedef bitirdikçe seviyen yükselir.', 'Daily jobs open at level 2. Finishing goals raises your level.')))
}
function start(m: MapDef, open: (id: string, fresh: boolean) => void) {
  const s = progress.saves[m.id]; if (!s) { open(m.id, true); return }
  const pop = Math.round(s.b.reduce((a, b) => a + b[5], 0)); modal({ title: t(m.name), body: h('p', null, L(`Burada ${num(pop)} nüfuslu bir kentin var. Kaldığın yerden sürdür ya da baştan başla.`, `You have a city of ${num(pop)} here. Carry on or start over.`)), acts: [...(m.vip && !progress.vip ? [] : [[L('Baştan başla', 'Start over'), 'ghost', () => modal({ title: L('Emin misin?', 'Are you sure?'), body: h('p', null, L('Bu kent silinecek. Yıldızların kalır.', 'This city will be deleted. You keep your stars.')), acts: [[L('Vazgeç', 'Cancel'), 'cream', () => {}], [L('Sil ve başla', 'Delete and start'), 'red', () => open(m.id, true)]] })] as [string, string, () => void]]), [L('Sürdür', 'Continue'), 'gold', () => open(m.id, false)]] })
}
/** Serbest Kent: üyede üç ayrı harita. Üye olmayan doğrudan ilkine girer; üyeliği biten eski kentlerini oynamayı sürdürür. */
function free(open: (id: string, fresh: boolean) => void) {
  const list = MAPS.filter(m => m.sandbox); if (!progress.vip && !list.some(m => m.vip && progress.saves[m.id])) { start(list[0], open); return } let sh: { close: () => void }
  sh = sheet({ title: L('Serbest Kentler', 'Free Cities'), body: h('div.maps', null, ...list.map(m => { const s = progress.saves[m.id], ok = !m.vip || progress.vip || !!s; return h('button.map' + (ok ? '' : '.lock'), { type: 'button', onclick: () => { audio.play('open'); sh.close(); if (ok) start(m, open); else shop(false) } }, mini(m), h('div.minfo', null, h('small', null, s ? `${t(RANKS.filter(r => s.peak >= r.pop).at(-1)!.name)} · ${num(s.b.reduce((a, b) => a + b[5], 0))} ${L('nüfus', 'residents')}` : L('Yeni kent', 'New city')), h('b', null, t(m.name)), h('span', null, t(m.story)), ok ? null : h('div.need', null, icon(I.lock), L('Başkan Üyeliği ile açılır', 'Opens with Mayor Membership')))) })) })
}
export function chapters(open: (id: string, fresh: boolean) => void) {
  const st = totalStars(), list = MAPS.filter(m => !m.sandbox); let sh: { close: () => void }
  sh = sheet({ title: L('Bölümler', 'Chapters'), body: h('div.maps', null, journey(), h('p.desc', null, icon(I.star, 'on'), L(` ${st} / ${list.length * 3} yıldız`, ` ${st} / ${list.length * 3} stars`)), btn('cream.wide', L('Rozetler', 'Badges') + ` ${progress.badges.length}/${BADGES.length}`, I.medal, () => { audio.play('open'); badges() }), ...list.map((m, i) => { const ok = st >= m.need, s = progress.saves[m.id]; return h('button.map' + (ok ? '' : '.lock'), { type: 'button', onclick: () => { if (!ok) { audio.play('bad'); return } audio.play('open'); sh.close(); start(m, open) } }, mini(m), h('div.minfo', null, h('small', null, L(`${i + 1}. bölüm`, `Chapter ${i + 1}`) + (s ? ' · ' + t(RANKS.filter(r => s.peak >= r.pop).at(-1)!.name) + stageOf(m) : '')), h('b', null, t(m.name)), h('span', null, t(m.story)), ok ? starRow(progress.stars[m.id] ?? 0) : h('div.need', null, icon(I.lock), L(`${m.need} yıldızla açılır`, `Needs ${m.need} stars`)))) })) })
}
export function badges() { sheet({ title: L('Rozetler', 'Badges') + ` ${progress.badges.length}/${BADGES.length}`, body: h('div.badges', null, ...BADGES.map(b => { const on = progress.badges.includes(b.id); return h('div.badge' + (on ? '.on' : ''), null, icon(I[on ? b.ic : 'lock']), h('b', null, t(b.name)), h('small', null, t(b.desc))) })) }) }
/** Yapı resimleri açılışta bir kez üretilir */
export let pics: Record<string, string> = {}
export const usePics = (p: Record<string, string>) => { pics = p }
/** Görev sayfası: harita, yıldızlar, varsa yenilik ve her görev kendi resmi ve ödülüyle. Bölüme girerken ve aşama atlayınca açılır. */
function goalPage(c: City, o: { title: string; over: string; text: string; news?: [Icon, string]; go: () => void; label: string }) {
  const m = c.map, won = m.sandbox ? 0 : Math.min(3, c.stage)
  const row = (g: Goal, i: number) => h('div.gt', { style: `animation-delay:${.12 + i * .06}s` }, g.k === 'build' ? h('img', { src: pics[g.id], alt: '' }) : h('i.gt-i.gk-' + g.k, null, icon(I[goalIcon(g)])), h('b', null, goalText(g)), h('span', null, icon(I.coin), '+' + num(c.reward(i))))
  modal({ cls: 'intro.goalp', title: o.title, body: h('div', null,
    h('div.gp-top', null, mini(m), h('div', null, h('small', null, o.over), h('h3', null, o.title), m.sandbox ? null : h('div.gp-st', null, ...[1, 2, 3].map(i => h('i' + (i <= won ? '.on' : i === won + 1 ? '.now' : ''), { html: I.star }))))),
    h('p', null, o.text), o.news ? h('div.gp-new', null, icon(I[o.news[0]]), h('span', null, o.news[1])) : null,
    h('div.gts', null, h('div.gt-h', null, h('small', null, L('Görevler', 'Goals')), h('small', null, L('Bitirince ödül', 'Reward'))), ...c.goals.map(row))), acts: [[o.label, 'gold', o.go]] })
}
export function intro(c: City, go: () => void) { const m = c.map; goalPage(c, { title: t(m.name), over: m.sandbox ? L('Serbest mod', 'Free play') : L('Yeni bölüm · 1. aşama', 'New chapter · stage 1'), text: t(m.story), go, label: L('Kente başla', 'Start building') }) }
/** Jüri geçirince: sıradaki aşamada ne var? */
export function nextStage(c: City, go: () => void) {
  const s = c.stage; goalPage(c, { over: t(c.map.name), title: c.endless ? L('Kent tamamlandı!', 'City complete!') : L(`${s + 1}. aşama`, `Stage ${s + 1}`), go, label: L('Devam', 'Continue'),
    text: c.endless ? L('Üç yıldızın üçü de senin. Kent bitmeyen görevlerle yaşamaya devam ediyor.', 'All three stars are yours. The city lives on with endless tasks.') : s === 1 ? L('Kent büyüyor. Arsa değerlendikçe fiyatlar da artar.', 'The city is growing. As land gains value, prices rise too.') : L('Son aşama: bu kenti metropole dönüştür.', 'The final stage: turn this city into a metropolis.'),
    news: c.endless ? undefined : s === 1 ? ['up', L('Yeni: yapıları geliştir. Bir yapıya dokun, daha çok iş, elektrik ya da turist getirsin.', 'New: upgrade buildings. Tap one to get more jobs, power or tourists.')] : ['up', L('Yeni: yapılar 3. seviyeye çıkabilir.', 'New: buildings can reach level 3.')] })
}
/** docs/privacy.html ile aynı içerik; çevrimdışı da okunsun diye içeride durur */
export function privacy() {
  const p = (b: string, x: string) => h('p', null, h('b', null, b + ' '), x)
  modal({ title: L('Gizlilik politikası', 'Privacy policy'), body: h('div.policy', null,
    p(L('Hesap yok.', 'No account.'), L('Bizim sunucumuz yok; kentlerin, yıldızların ve ayarların yalnız bu cihazda saklanır. Cihaz yedeğinde yer alabilirler.', 'We have no servers; your cities, stars and settings are stored only on this device. They may be part of your device backup.')),
    hasAds ? p(L('Reklamlar.', 'Ads.'), L('Reklamları Google AdMob gösterir. Kişiselleştirilmez, takip izni istenmez. Google, reklamı göstermek, ölçmek ve kötüye kullanımı önlemek için cihaz bilgisi, IP\'den yaklaşık konum ve reklam etkileşimi gibi verileri işleyebilir.', 'Ads are shown by Google AdMob. They are not personalised and no tracking permission is requested. Google may process device information, approximate location from your IP and ad interactions to show and measure ads and prevent abuse.')) : null,
    p(L('Satın alma.', 'Purchases.'), L('Ödemeyi ve abonelikleri Apple yürütür; kart bilgilerin bize ulaşmaz. Satın almaları RevenueCat hizmetiyle doğrularız: rastgele anonim bir kimlik, satın alma kaydın ve cihaz türü, ülke gibi teknik bilgiler gider; adın ve e-postan gitmez.', 'Apple handles payments and subscriptions; we never see your card details. We verify purchases with RevenueCat, which receives a random anonymous ID, your purchase record and technical details such as device type and country, never your name or email.')),
    p(L('Silmek için.', 'To delete it.'), L('Ana menüden Ayarlar, "Bütün ilerlemeyi sil". Bu, Başkan Üyeliği\'ni iptal etmez; aboneliği App Store hesabından iptal edersin.', 'Main menu, Settings, "Delete all progress". This does not cancel a Mayor Membership; cancel it in your App Store account.'))), acts: [[L('Tamam', 'OK'), 'gold', () => {}]] })
}
export function settingsSheet(game: Game, rebuild: () => void) {
  const body = h('div.sets'), draw = () => {
    body.innerHTML = ''; const slider = (n: string, ic: string, v: number, f: (v: number) => void) => { const i = h('input', { type: 'range', min: 0, max: 100, value: v * 100, 'aria-label': n }) as HTMLInputElement; const fill = () => i.style.setProperty('--v', i.value + '%'); fill(); i.oninput = () => { fill(); f(+i.value / 100); audio.volume() }; i.onchange = () => { void saveSettings(); audio.play('tap') }; return h('label.set', null, icon(ic), h('span', null, n), i) }
    const seg = (n: string, o: string[], v: number, f: (i: number) => void) => h('div.set.col', null, h('span', null, n), h('div.seg', null, ...o.map((x, i) => h('button' + (i === v ? '.on' : ''), { type: 'button', onclick: () => { audio.play('tap'); f(i); void saveSettings(); draw() } }, x)))), sw = (n: string, d: string, v: boolean, f: (v: boolean) => void) => h('button.set.sw' + (v ? '.on' : ''), { type: 'button', role: 'switch', 'aria-checked': String(v), onclick: () => { f(!v); void saveSettings(); audio.play('tap'); draw() } }, h('span', null, n, h('small', null, d)), h('i.knob'))
    body.append(slider(L('Müzik', 'Music'), I.note, settings.music, v => { settings.music = v }), slider(L('Efektler', 'Effects'), I.sound, settings.sfx, v => { settings.sfx = v }), seg(L('Dil', 'Language'), ['Türkçe', 'English'], settings.lang, i => { settings.lang = i as 0 | 1; setLang(settings.lang); sh.el.querySelector('h3')!.textContent = L('Ayarlar', 'Settings'); lang = true }), seg(L('Görüntü kalitesi', 'Graphics quality'), [L('Sade', 'Low'), L('Orta', 'Medium'), L('Yüksek', 'High')], settings.quality, i => { settings.quality = i as 0 | 1 | 2; game.stage.setQuality(settings.quality) }), sw(L('Hep gündüz', 'Always daytime'), L('Gece-gündüz döngüsünü durdurur', 'Stops the day and night cycle'), settings.dayLock, v => { settings.dayLock = v; game.stage.dayLock = v; if (v) game.stage.day = .42 }), sw(L('Titreşim', 'Haptics'), L('Kurarken hafif dokunuş', 'A light tap when you build'), settings.haptics, v => { settings.haptics = v }),
      ...(privacyForm ? [btn('ghost.wide', L('Reklam onayını değiştir', 'Change ad consent'), I.gear, () => void adsPrivacy())] : []), btn('ghost.wide', L('Gizlilik politikası', 'Privacy policy'), I.lock, () => { audio.play('open'); privacy() }), ...(game.playing ? [] : [btn('ghost.wide', L('Bütün ilerlemeyi sil', 'Delete all progress'), I.bin, () => modal({ title: L('Her şey silinsin mi?', 'Delete everything?'), body: h('p', null, L('Kentlerin, yıldızların ve rozetlerin kalıcı olarak silinir.', 'Your cities, stars and badges will be permanently deleted.')), acts: [[L('Vazgeç', 'Cancel'), 'cream', () => {}], [L('Sil', 'Delete'), 'red', () => { void wipe().then(() => location.reload()) }]] }))]), h('small.ver', null, 'Emu Kent 1.0 · Emu Technologies'))
  }
  let lang = false; const sh = sheet({ title: L('Ayarlar', 'Settings'), body, onClose: () => { if (lang) rebuild(); if (lang) dispatchEvent(new Event('dil')) } }); draw()
}
