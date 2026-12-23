import * as audio from '../audio'
import { L } from '../i18n'
import { progress, saveProgress } from '../store'
import { btn, h } from './dom'
import type { Hud } from './hud'
/** İlk bölümde adım adım öğretici: her adım gerçek bir eylemle ilerler. */
export function tutorial(hud: Hud) {
  const c = hud.c, s = hud.game.stage, count = (id: string) => c.list.filter(b => b.id === id).length, start = { x: s.tx, z: s.tz, d: s.dist, roads: c.s.roads }, tap = { b: false }
  const inTool = (id: string) => hud.tool.k === 'place' && hud.tool.id === id, cat = (k: string) => `[data-cat="${k}"]`, card = (k: string) => `.card[data-id="${k}"]`
  const place = (k: string, id: string) => () => inTool(id) ? '.place .yes' : document.querySelector(card(id)) ? card(id) : cat(k)
  const steps: { text: string; at?: () => string | null; ok: () => boolean }[] = [
    { text: L('Hoş geldin başkan! Ben Yeşim. Önce koya bir göz at: parmağınla kaydır, iki parmakla yaklaş ve döndür.', 'Welcome, mayor! I am Yeşim. Take a look around the bay first: drag to move, pinch to zoom and rotate.'), ok: () => Math.hypot(s.tx - start.x, s.tz - start.z) > 1.2 || Math.abs(s.dist - start.d) > 3 },
    { text: L('Her şey yolla başlar. Yol sekmesini aç, Yol\'u seç ve belediyenin önündeki yolu parmağınla en az 4 karo uzat.', 'Everything starts with a road. Open Roads, choose Road and drag to extend the street in front of the town hall by at least 4 tiles.'), at: () => hud.tool.k === 'road' ? null : document.querySelector(card('yol1')) ? card('yol1') : cat('yol'), ok: () => c.s.roads >= start.roads + 4 },
    { text: L('Harika! Şimdi emulara yuva lazım. Yol kenarına 3 konut kur. Hayalet eve dokunmak da onaylar.', 'Lovely! Now the emus need homes. Build 3 homes along the road. Tapping the ghost house also confirms.'), at: place('konut', 'ev'), ok: () => count('ev') >= 3 },
    { text: L('Taşınıyorlar! Hem alışveriş hem iş için bir dükkân kur.', 'They are moving in! Build a shop for groceries and jobs.'), at: place('is', 'dukkan'), ok: () => count('dukkan') >= 1 },
    { text: L('Belediyenin jeneratörü uzun dayanmaz. Bir rüzgâr türbini dik; onun yola ihtiyacı yok.', 'The town hall\'s generator will not last. Put up a wind turbine; it needs no road.'), at: place('altyapi', 'ruzgar'), ok: () => count('ruzgar') >= 1 },
    { text: L('Ve en sevdiğim: park! Sarı yanan karolar ulaşacağı evler. En çok evi yakaladığın yere kur.', 'And my favourite: a park! Tiles in yellow are the homes it reaches. Put it where it reaches the most.'), at: place('yesil', 'park'), ok: () => count('park') >= 1 },
    { text: L('Bir eve dokun. Kim neden mutlu, neden değil, orada yazar.', 'Tap a house. It tells you who is happy and why.'), at: () => null, ok: () => { if (document.querySelector('.binfo .why')) tap.b = true; return tap.b } },
    { text: L('Bu kadar! Sol üstteki hedefleri bitirince jüriyi çağırırsın. Üç emu puan verir, yıldızlar yeni bölüm açar. Bana iyi puan yazdır, olur mu?', 'That is it! Finish the goals at the top left, then call the jury. Three emus score you and stars open new chapters. Make me give you a good score, will you?'), at: () => '.goals', ok: () => false },
  ]
  let i = 0, dead = false; const p = h('p'), n = h('small'), ring = h('div.tring'), last = () => i === steps.length - 1
  const next = btn('gold.sm', L('Anladım', 'Got it'), null, () => end()), skip = btn('link', L('Geç', 'Skip'), null, () => end()), box = h('div.tuto', null, h('img', { src: hud.pics['juri:yesim'], alt: '' }), h('div', null, p, h('div.tfoot', null, n, skip, next)))
  document.body.append(box, ring); const show = () => { p.textContent = steps[i].text; n.textContent = `${i + 1}/${steps.length}`; next.classList.toggle('hide', !last()); skip.classList.toggle('hide', last()); box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop') }
  const iv = setInterval(() => {
    const busy = !!document.querySelector('.modal, .jury'); box.classList.toggle('hide', busy); if (busy) { ring.style.display = 'none'; return }
    box.classList.toggle('low', !!document.querySelector('.sheet')); if (steps[i].ok()) { audio.play('goal'); i++; show() }
    const q = document.querySelector('.sheet') ? null : steps[i].at?.(), e = q ? document.querySelector<HTMLElement>(q) : null; if (e) { const r = e.getBoundingClientRect(); ring.style.cssText = `display:block;left:${r.left - 5}px;top:${r.top - 5}px;width:${r.width + 10}px;height:${r.height + 10}px;border-radius:${Math.min(26, r.height / 2 + 5)}px` } else ring.style.display = 'none'
  }, 250)
  function end() { if (dead) return; dead = true; clearInterval(iv); box.remove(); ring.remove(); progress.tutorial = true; void saveProgress() } show()
  return { end: () => { if (dead) return; dead = true; clearInterval(iv); box.remove(); ring.remove() } }
}
