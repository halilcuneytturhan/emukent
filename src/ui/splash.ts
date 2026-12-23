import { h, wait } from './dom'
/** İnce altın çizgili, çember boyunca dizilmiş kent silueti */
function ring() {
  const R = 150, p: string[] = [], pt = (a: number, r: number) => `${(200 + Math.sin(a) * r).toFixed(1)} ${(200 - Math.cos(a) * r).toFixed(1)}`; let a = 0, k = 7, extra = ''
  const r = () => { k = (k * 16807) % 2147483647; return k / 2147483647 }; p.push('M' + pt(0, R))
  while (a < Math.PI * 2 - .05) {
    const w = Math.min(.07 + r() * .08, Math.PI * 2 - a - .012), t = 9 + r() * 26, kind = (r() * 5) | 0, b = a + w, m = a + w / 2
    p.push('L' + pt(a, R + t)); if (kind === 0) p.push('L' + pt(m, R + t + 9)); if (kind === 1) p.push('L' + pt(m - .004, R + t), 'L' + pt(m - .004, R + t + 11), 'L' + pt(m + .004, R + t + 11), 'L' + pt(m + .004, R + t)); if (kind === 2) p.push(`Q${pt(m, R + t + 12)} ${pt(b, R + t)}`); else p.push('L' + pt(b, R + t)); p.push('L' + pt(b, R))
    if (t > 18) for (let y = 6; y < t - 4; y += 6) for (const u of [.3, .7]) if (r() < .6) extra += `<circle cx="${pt(a + w * u, R + y).split(' ')[0]}" cy="${pt(a + w * u, R + y).split(' ')[1]}" r=".9"/>`
    a = b + .012; if (a < Math.PI * 2 - .05) p.push(`L${pt(a, R)}`)
  }
  let ticks = ''; for (let i = 0; i < 72; i++) ticks += `M${pt(i / 72 * Math.PI * 2, 143)}L${pt(i / 72 * Math.PI * 2, i % 6 ? 140 : 135)}`
  return `<svg viewBox="0 0 400 400"><g fill="none" stroke="#F0A92C" stroke-width="1.1" stroke-linejoin="round"><path d="${p.join('')}Z"/><circle cx="200" cy="200" r="147"/><path d="${ticks}" stroke-width=".8"/><circle cx="200" cy="200" r="131" stroke-dasharray="1 5"/></g><g fill="#F0A92C">${extra}</g></svg>`
}
export function splash() {
  const bar = h('i'), el = h('div#splash.splash', null, h('div.sp-ring', { html: ring() }), h('div.sp-logo', null, h('img.sp-emu', { src: './brand/layer_emu.png', alt: 'Emu Kent' }), h('img.sp-arc', { src: './brand/layer_arc.png', alt: '' }), h('div.sp-kent', null, h('b'), ...'KENT'.split('').map(c => h('span', null, c)), h('b'))), h('div.sp-bar', null, bar))
  el.id = 'splash'; el.className = 'splash'; document.body.append(el); const t0 = performance.now()
  return {
    progress: (v: number) => { bar.style.transform = `scaleX(${v})` },
    async done() { bar.style.transform = 'scaleX(1)'; const left = 3100 - (performance.now() - t0); if (left > 0) await wait(left); el.classList.add('out'); await wait(650); el.remove() },
  }
}
