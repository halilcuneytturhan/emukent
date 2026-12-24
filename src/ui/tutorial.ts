import * as audio from '../audio'
import { L } from '../i18n'
import { progress, saveProgress } from '../store'
import { btn, h } from './dom'
import type { Hud } from './hud'
/** İlk bölümde (ya da oyuncu oradan başlarsa Serbest Kent'te) adım adım öğretici: her adım gerçek bir eylemle ilerler. */
export function tutorial(hud: Hud) {
  const c = hud.c, s = hud.game.stage, count = (id: string) => c.list.filter(b => b.id === id).length, start = { x: s.tx, z: s.tz, d: s.dist, roads: c.s.roads }
  const inTool = (id: string) => hud.tool.k === 'place' && hud.tool.id === id, card = (k: string) => `.card[data-id="${k}"]`
  const place = (id: string) => () => inTool(id) ? '.place .yes' : document.querySelector(card(id)) ? card(id) : '[data-cat="kur"]'
  const steps: { text: string; want?: string; at?: () => string | null; ok: () => boolean }[] = [
    { text: L('Hoş geldin başkan! Sürükleyip koyu gez; basılı tutup sürüklersen kent döner.', 'Welcome, mayor! Drag to look around; hold, then drag to turn the view.'), ok: () => Math.hypot(s.tx - start.x, s.tz - start.z) > 1.2 || Math.abs(s.dist - start.d) > 3 },
    { text: L('Önce yol. Yol\'u seç, belediyenin önündeki yolu parmağınla uzat.', 'Roads first. Choose Road and drag to extend the street by the town hall.'), at: () => hud.tool.k === 'road' ? null : document.querySelector(card('yol1')) ? card('yol1') : '[data-cat="yol"]', ok: () => c.s.roads >= start.roads + 4 },
    { text: L('Şimdi 3 ev kur. Yerini ben seçtim, yeşil düğmeye basman yeter.', 'Now build 3 homes. I picked the spots, just tap the green button.'), want: 'ev', at: place('ev'), ok: () => count('ev') >= 3 },
    { text: L('Taşınıyorlar! Bir dükkân kur; hem alışveriş hem iş.', 'They are moving in! Build a shop for groceries and jobs.'), want: 'dukkan', at: place('dukkan'), ok: () => count('dukkan') >= 1 },
    { text: L('Elektrik için bir rüzgâr türbini.', 'A wind turbine for power.'), want: 'ruzgar', at: place('ruzgar'), ok: () => count('ruzgar') >= 1 },
    { text: L('Ve en sevdiğim: park!', 'And my favourite: a park!'), want: 'park', at: place('park'), ok: () => count('park') >= 1 },
    { text: L('Bu kadar! Ne kuracağını bilemezsen Kur\'a bas, önerilere bak.', 'That is it! Not sure what to build? Tap Build and see the suggestions.') + (c.map.sandbox ? '' : L(' Hedefler bitince jüriyi çağır.', ' Finish the goals, then call the jury.')), at: () => '.goals', ok: () => false },
  ]
  hud.teaching = true; let i = 0, dead = false; const p = h('p'), n = h('small'), ring = h('div.tring'), last = () => i === steps.length - 1
  const next = btn('gold.sm', L('Anladım', 'Got it'), null, () => end()), skip = btn('link', L('Geç', 'Skip'), null, () => end()), box = h('div.tuto', null, h('img', { src: hud.pics['juri:yesim'], alt: '' }), h('div', null, p, h('div.tfoot', null, n, skip, next)))
  document.body.append(box, ring); const show = () => { hud.want = steps[i].want ?? null; if (hud.tool.k === 'place' && hud.want && hud.tool.id !== hud.want) hud.setTool({ k: 'none' }); hud.refreshTray(); p.textContent = steps[i].text; n.textContent = `${i + 1}/${steps.length}`; next.classList.toggle('hide', !last()); skip.classList.toggle('hide', last()); box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop') }
  const iv = setInterval(() => {
    const busy = !!document.querySelector('.modal, .jury'); box.classList.toggle('hide', busy); if (busy) { ring.style.display = 'none'; return }
    box.classList.toggle('low', !!document.querySelector('.sheet')); if (steps[i].ok()) { audio.play('goal'); i++; show() }
    const q = document.querySelector('.sheet') ? null : steps[i].at?.(), e = q ? document.querySelector<HTMLElement>(q) : null; if (e) { const r = e.getBoundingClientRect(); ring.style.cssText = `display:block;left:${r.left - 5}px;top:${r.top - 5}px;width:${r.width + 10}px;height:${r.height + 10}px;border-radius:${Math.min(26, r.height / 2 + 5)}px` } else ring.style.display = 'none'
  }, 250)
  function end() { if (dead) return; dead = true; hud.want = null; hud.teaching = false; clearInterval(iv); box.remove(); ring.remove(); progress.tutorial = true; void saveProgress() } show()
  return { end: () => { if (dead) return; dead = true; hud.want = null; hud.teaching = false; clearInterval(iv); box.remove(); ring.remove() } }
}
