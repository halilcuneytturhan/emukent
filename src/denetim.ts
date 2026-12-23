import type { Game } from './game'
import { wait } from './ui/dom'
/** Yalnız simülatör denetiminde (VITE_DENETIM): oyunu WKWebView içinde ekrandaki düğmelerle bir tur oynar. Yayın derlemesine girmez. */
export async function selfPlay(game: Game, open: (id: string, fresh: boolean) => void) {
  const find = (q: string) => document.querySelector<HTMLElement>(q), say = (...a: unknown[]) => console.info('emukent: denetim', ...a)
  const tap = async (q: string, ms = 25000) => { const t = performance.now(); while (!find(q)) { if (performance.now() - t > ms) throw new Error('bulunamadı: ' + q); await wait(200) } await wait(500); find(q)!.click(); await wait(700) }
  addEventListener('error', e => console.error('emukent: hata', e.message)); addEventListener('unhandledrejection', e => console.error('emukent: hata', String(e.reason)))
  try {
    await wait(45000); open('koy', true); await tap('.intro .gold'); await tap('.tuto .link')
    for (let i = 0; i < 3; i++) { if (!find('.place.open .yes')) await tap('.alert'); await tap('.place.open .yes'); say('kurulan', game.city.list.length - 1) }
    if (find('.place.open .no')) await tap('.place.open .no'); await tap('[data-cat="yol"]'); await tap('[data-cat="magaza"]'); await wait(1500); say('mağaza', !!find('.sheet .shop')); await tap('.sheet .s-head .round')
    await game.save(); if (game.city.list.length < 4) throw new Error('yapı kurulmadı'); say('tamam')
  } catch (e) { console.error('emukent: denetim kaldı', String(e)) }
}
