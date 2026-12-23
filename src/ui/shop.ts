import * as audio from '../audio'
import * as gelir from '../gelir'
import { L, num } from '../i18n'
import { progress } from '../store'
import { btn, h, icon } from './dom'
import { I } from './icons'
import { modal, sheet } from './sheet'

const info = (title: string, text: string) => modal({ title, body: h('p', null, text), acts: [[L('Tamam', 'OK'), 'gold', () => {}]] })
async function purchase(id: string, after: () => void) {
  audio.play('open'); const r = await gelir.buy(id)
  if (r === 'pending') info(L('Onay bekleniyor', 'Waiting for approval'), L('Satın alma onaylanınca kendiliğinden eklenecek.', 'It will be added as soon as the purchase is approved.'))
  if (r === 'error') info(L('Satın alınamadı', 'Purchase failed'), L('Mağazaya ulaşılamadı. Bağlantını denetleyip yeniden dene. Senden ücret alınmadıysa bir şey yapman gerekmez.', 'The store could not be reached. Check your connection and try again. If you were not charged, there is nothing to do.')); after()
}
/** Mağaza. `inCity`: açık bir kent var, destek altını verilebilir. */
export function shop(inCity: boolean, onClose?: () => void) {
  const body = h('div.shop'); let timer = 0
  const support = () => {
    const wait = gelir.supportWait(), n = gelir.supportGold(), b = btn('gold.sm', wait === Infinity ? L('Yarın yine', 'Tomorrow') : wait ? `${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}` : progress.vip ? L('Al', 'Take') : L('İzle', 'Watch'), wait || progress.vip ? null : I.play, async () => {
      if (gelir.supportWait()) return; b.classList.add('off'); const got = await gelir.support(); if (got) audio.play('coin'); else info(L('Reklam gelmedi', 'No ad right now'), L('Şu an gösterilecek reklam yok ya da yarıda kapandı. Biraz sonra yeniden dene.', 'There is no ad to show, or it was closed early. Try again shortly.')); draw()
    }); if (wait) b.classList.add('off')
    return h('div.srow2.free', null, icon(I.coin), h('div', null, h('b', null, `+${num(n)} ${L('altın', 'gold')}`), h('small', null, progress.vip ? L('Başkana özel, reklamsız', 'Mayor\'s bonus, no ad') : L('Kısa bir reklam izle', 'Watch a short ad'))), b)
  }
  const draw = () => {
    body.innerHTML = ''; if (inCity && gelir.canReward()) body.append(support())
    if (!Object.keys(gelir.price).length) { body.append(h('div.note', null, icon(I.info), h('span', null, L('App Store\'a şu an ulaşılamıyor. İnternet bağlantını denetle.', 'The App Store cannot be reached right now. Check your connection.'))), btn('ghost.wide', L('Yeniden dene', 'Try again'), null, () => void gelir.loadPrices().then(draw)), restoreBtn()); return }
    if (gelir.price[gelir.VIP]) body.append(h('div.vip', null, h('h4', null, icon(I.star), L('Başkan Paketi', 'Mayor Pack')), h('ul', null, h('li', null, L('Bölüm arası reklamlar kalkar', 'No more ads between chapters')), h('li', null, L('Destek altını reklam izlemeden gelir', 'Bonus gold without watching ads')), h('li', null, L('Sen yokken biriken altın iki katı', 'Double gold while you are away'))), progress.vip ? h('div.owned', null, icon(I.check), L('Senin', 'Yours')) : btn('gold.wide', gelir.price[gelir.VIP], null, () => void purchase(gelir.VIP, draw))))
    const names = [L('Kese', 'Pouch'), L('Sandık', 'Chest'), L('Hazine', 'Treasure')]
    body.append(h('div.packs', null, ...gelir.PACKS.map((p, i) => gelir.price[p.id] ? h('button.pack', { type: 'button', onclick: () => void purchase(p.id, draw) }, h('i.coins.c' + i, null, ...Array.from({ length: i + 1 }, () => icon(I.coin))), h('small', null, names[i]), h('b', null, num(p.n)), h('span.price', null, gelir.price[p.id])) : null)))
    if (!inCity) body.append(h('p.desc', null, progress.vault ? L(`Bekleyen ${num(progress.vault)} altın, açacağın ilk kentin kasasına girer.`, `${num(progress.vault)} gold is waiting for the next city you open.`) : L('Altın, açacağın ilk kentin kasasına girer.', 'Gold goes to the next city you open.'))); else body.append(h('p.desc', null, L('Altın bu kentin kasasına girer. Oyun, satın almadan da baştan sona bitirilebilir.', 'Gold goes to this city. The whole game can be finished without buying anything.')))
    body.append(restoreBtn())
  }
  const restoreBtn = () => progress.vip ? h('span') : btn('link', L('Satın almaları geri yükle', 'Restore purchases'), null, () => void gelir.restore().then(ok => { info(ok ? L('Geri yüklendi', 'Restored') : L('Bulunamadı', 'Nothing found'), ok ? L('Başkan Paketi yeniden senin.', 'The Mayor Pack is yours again.') : L('Bu Apple hesabında geri yüklenecek bir satın alma yok ya da mağazaya ulaşılamadı.', 'There is nothing to restore on this Apple account, or the store could not be reached.')); draw() }))
  draw(); timer = window.setInterval(() => { if (inCity && Number.isFinite(gelir.supportWait()) && progress.ad.at && body.querySelector('.free')) body.querySelector('.free')!.replaceWith(support()) }, 1000)
  return sheet({ title: L('Mağaza', 'Shop'), body, onClose: () => { clearInterval(timer); onClose?.() } })
}
/** Altın yetmediğinde */
export function poor(need: number, openShop: () => void) {
  const ad = gelir.canReward() && !gelir.supportWait(), n = ad ? gelir.supportGold() : 0
  modal({ title: L('Altın yetmiyor', 'Not enough gold'), body: h('p', null, L(`${num(Math.ceil(need))} altın daha lazım. Biraz bekleyebilir ya da kasayı şimdi doldurabilirsin.`, `You need ${num(Math.ceil(need))} more. Wait a little, or fill the treasury now.`)), acts: [[L('Beklerim', 'I\'ll wait'), 'ghost', () => {}], ad ? [progress.vip ? `+${num(n)}` : L(`İzle +${num(n)}`, `Watch +${num(n)}`), 'gold', () => void gelir.support().then(g => { if (g) audio.play('coin'); else openShop() })] : [L('Mağaza', 'Shop'), 'gold', openShop]] })
}
