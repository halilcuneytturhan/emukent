import * as audio from '../audio'
import { L } from '../i18n'
import { btn, h, icon } from './dom'
import { I } from './icons'
/** Alttan açılan panel */
export function sheet(o: { title: string; pic?: string; body: HTMLElement; small?: boolean; onClose?: () => void }) {
  let gone = false; const close = () => { if (gone) return; gone = true; el.classList.remove('in'); setTimeout(() => el.remove(), 280); o.onClose?.() }
  const head = h('div.s-head', null, o.pic ? h('img', { src: o.pic, alt: '' }) : null, h('h3', null, o.title), btn('round.xs', '', I.close, () => { audio.play('tap'); close() }, L('Kapat', 'Close')))
  const el = h('div.sheet' + (o.small ? '.small' : ''), { role: 'dialog' }, head, o.body); let y0 = 0, dy = 0
  head.addEventListener('pointerdown', e => { if ((e.target as HTMLElement).closest('button')) return; y0 = e.clientY; head.setPointerCapture(e.pointerId); el.style.transition = 'none' }); head.addEventListener('pointermove', e => { if (!y0) return; dy = Math.max(0, e.clientY - y0); el.style.transform = `translateY(${dy}px)` }); const up = () => { if (!y0) return; y0 = 0; el.style.transition = ''; el.style.transform = ''; if (dy > 70) close(); dy = 0 }; head.addEventListener('pointerup', up); head.addEventListener('pointercancel', up)
  document.body.append(el); requestAnimationFrame(() => el.classList.add('in')); return { el, close }
}
/** Ortada açılan pencere */
export function modal(o: { title: string; over?: string; pic?: string; cls?: string; body: HTMLElement; acts?: [string, string, () => void][]; onClose?: () => void }) {
  let gone = false; const close = () => { if (gone) return; gone = true; el.classList.remove('in'); setTimeout(() => el.remove(), 260); o.onClose?.() }
  const box = h('div.mbox', { role: 'dialog' }, o.pic ? h('img.mpic', { src: o.pic, alt: '' }) : null, o.over ? h('small.over', null, o.over) : null, h('h3', null, o.title), o.body, o.acts ? h('div.acts', null, ...o.acts.map(([n, c, f]) => btn(c, n, null, () => { audio.play('tap'); close(); f() }))) : null)
  const el = h('div.modal' + (o.cls ? '.' + o.cls : ''), { onclick: (e: Event) => { if (e.target === el && !o.acts) close() } }, box); if (!o.acts) box.append(btn('round.xs.mx', '', I.close, () => { audio.play('tap'); close() }, L('Kapat', 'Close')))
  document.body.append(el); requestAnimationFrame(() => el.classList.add('in')); return { el, close }
}
void icon
