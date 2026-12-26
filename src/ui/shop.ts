import * as audio from '../audio'
import * as gelir from '../gelir'
import { L, num } from '../i18n'
import { progress } from '../store'
import { btn, h, icon } from './dom'
import { I } from './icons'
import { DEFS } from '../sim/defs'
import { pics, privacy } from './menu'
import { modal, sheet } from './sheet'

const info = (title: string, text: string) => modal({ title, body: h('p', null, text), acts: [[L('Tamam', 'OK'), 'gold', () => {}]] })
/** Apple'ın standart kullanım koşulları (EULA); abonelik satan uygulamada bağlantısı zorunlu. */
const TERMS = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'
/** "3 gün ücretsiz"; deneme yoksa boş */
const trialText = ({ trial: n, unit }: gelir.Item) => !n ? '' : unit === 'week' ? L(`${n * 7} gün ücretsiz`, `${n * 7}-day free trial`) : unit === 'month' ? L(`${n} ay ücretsiz`, `${n}-month free trial`) : unit === 'year' ? L(`${n} yıl ücretsiz`, `${n}-year free trial`) : L(`${n} gün ücretsiz`, `${n}-day free trial`)
async function purchase(id: string, after: () => void) {
  audio.play('open'); const r = await gelir.buy(id)
  if (r === 'pending') info(L('Onay bekleniyor', 'Waiting for approval'), L('Satın alma onaylanınca kendiliğinden eklenecek.', 'It will be added as soon as the purchase is approved.'))
  if (r === 'error') info(L('Satın alınamadı', 'Purchase failed'), L('Mağazaya ulaşılamadı. Bağlantını denetleyip yeniden dene. Senden ücret alınmadıysa bir şey yapman gerekmez.', 'The store could not be reached. Check your connection and try again. If you were not charged, there is nothing to do.')); after()
}
/** Mağaza. `inCity`: açık bir kent var, destek altını verilebilir. */
export function shop(inCity: boolean, onClose?: () => void) {
  const body = h('div.shop'); let timer = 0, plan = gelir.YEAR
  const support = () => {
    const wait = gelir.supportWait(), n = gelir.supportGold(), b = btn('gold.sm', wait === Infinity ? L('Yarın yine', 'Tomorrow') : wait ? `${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}` : L('İzle', 'Watch'), wait ? null : I.play, async () => {
      if (gelir.supportWait()) return; b.classList.add('off'); const got = await gelir.support(); if (got) audio.play('coin'); else info(L('Reklam gelmedi', 'No ad right now'), L('Şu an gösterilecek reklam yok ya da yarıda kapandı. Biraz sonra yeniden dene.', 'There is no ad to show, or it was closed early. Try again shortly.')); draw()
    }); if (wait) b.classList.add('off')
    return h('div.srow2.free', null, icon(I.coin), h('div', null, h('b', null, `+${num(n)} ${L('altın', 'gold')}`), h('small', null, L('Kısa bir reklam izle', 'Watch a short ad'))), b)
  }
  const membership = () => {
    const decor = DEFS.filter(d => d.vip), perks = h('div', null, h('div.vpics', null, ...['belediyealtin', ...decor.map(d => d.id)].map(k => h('img', { src: pics[k], alt: '' }))), h('ul', null, ...[
      L('Belediyen altın kubbeli olur', 'Your town hall gets golden domes'),
      L(`${decor.length} özel süs: Kur → Simge`, `${decor.length} exclusive decorations: Build → Icons`),
      L('İki yeni serbest kent: karlı ve tropik', 'Two more free cities: snowy and tropical'),
      L('Sen yokken 8 saate kadar gelir (normalde 2)', 'Income for up to 8 hours away (normally 2)'),
      ...(gelir.hasBreaks ? [L('Bölüm aralarında reklam çıkmaz', 'No ads between chapters')] : [])].map(x => h('li', null, x))), h('p.fine', null, L('Üyelik biterse kurduğun süsler ve kentlerin sende kalır.', 'If your membership ends, you keep the decorations and cities you built.')))
    const head = h('h4', null, icon(I.star), L('Başkan Üyeliği', 'Mayor Membership'))
    if (progress.vip) return h('div.vip', null, head, perks, h('div.owned', null, icon(I.check), L('Üyeliğin sürüyor', 'You are a member')), btn('link', L('Aboneliği yönet', 'Manage subscription'), null, () => void gelir.manage().then(draw)))
    if (!gelir.items[plan]) plan = gelir.SUBS.find(id => gelir.items[id])!
    const it = gelir.items[plan], yearly = plan === gelir.YEAR, free = gelir.freeMonths(), trial = trialText(it)
    const row = (id: string) => { const p = gelir.items[id], y = id === gelir.YEAR; return p ? h('button.plan' + (id === plan ? '.on' : ''), { type: 'button', role: 'radio', 'aria-checked': String(id === plan), onclick: () => { audio.play('tap'); plan = id; draw() } }, h('i.rad'), h('div', null, h('b', null, y ? L('Yıllık', 'Yearly') : L('Aylık', 'Monthly')), h('small', null, y ? (p.monthly ? L(`ayda ${p.monthly} eder`, `${p.monthly} a month`) : '') : L('İstediğin an iptal et', 'Cancel anytime'))), y && free ? h('span.tag', null, L(`${free} ay bizden`, `${free} months free`)) : null, h('span.cost', null, p.price, h('small', null, y ? L('/yıl', '/year') : L('/ay', '/month')))) : null }
    const cost = yearly ? L(`yılda ${it.price}`, `${it.price} a year`) : L(`ayda ${it.price}`, `${it.price} a month`)
    return h('div.vip', null, head, perks, h('div.plans', { role: 'radiogroup', 'aria-label': L('Plan', 'Plan') }, ...gelir.SUBS.map(row)), btn('gold.wide', trial ? L(`${trial} dene`, `Start ${trial}`) : L('Üye ol', 'Join'), null, () => void purchase(plan, draw)), h('p.fine', null, trial ? L(`Deneme bitince ${cost}. Deneme bitmeden en az 24 saat önce iptal edersen ücret alınmaz.`, `Then ${cost}. Cancel at least 24 hours before the trial ends and you will not be charged.`) : L(`Ücret ${cost}, kendiliğinden yenilenir.`, `${cost}, renews automatically.`)))
  }
  const legal = () => h('div.legal', null, h('p', null, L('Ödeme, onayladığında Apple hesabından alınır. Abonelik, dönem bitmeden en az 24 saat önce iptal edilmezse aynı süre ve ücretle kendiliğinden yenilenir. App Store hesap ayarlarından yönetip iptal edebilirsin.', 'Payment is charged to your Apple account when you confirm. The subscription renews for the same period and price unless cancelled at least 24 hours before the period ends. Manage or cancel it in your App Store account settings.')), h('div', null, btn('link', L('Kullanım Koşulları', 'Terms of Use'), null, () => void window.open(TERMS, '_blank')), btn('link', L('Gizlilik politikası', 'Privacy policy'), null, () => { audio.play('open'); privacy() })))
  const draw = () => {
    body.innerHTML = ''; if (inCity && gelir.canReward()) body.append(support())
    if (!Object.keys(gelir.items).length) { body.append(h('div.note', null, icon(I.info), h('span', null, L('App Store\'a şu an ulaşılamıyor. İnternet bağlantını denetle.', 'The App Store cannot be reached right now. Check your connection.'))), btn('ghost.wide', L('Yeniden dene', 'Try again'), null, () => void gelir.loadPrices().then(draw)), restoreBtn()); return }
    if (gelir.SUBS.some(id => gelir.items[id])) body.append(membership())
    const names = [L('Kese', 'Pouch'), L('Sandık', 'Chest'), L('Hazine', 'Treasure')]
    body.append(h('div.packs', null, ...gelir.PACKS.map((p, i) => gelir.items[p.id] ? h('button.pack', { type: 'button', onclick: () => void purchase(p.id, draw) }, h('i.coins.c' + i, null, ...Array.from({ length: i + 1 }, () => icon(I.coin))), h('small', null, names[i]), h('b', null, num(p.n)), h('span.price', null, gelir.items[p.id].price)) : null)))
    if (!inCity) body.append(h('p.desc', null, progress.vault ? L(`Bekleyen ${num(progress.vault)} altın, açacağın ilk kentin kasasına girer.`, `${num(progress.vault)} gold is waiting for the next city you open.`) : L('Altın, açacağın ilk kentin kasasına girer.', 'Gold goes to the next city you open.'))); else body.append(h('p.desc', null, L('Altın bu kentin kasasına girer. Oyun, satın almadan da baştan sona bitirilebilir.', 'Gold goes to this city. The whole game can be finished without buying anything.')))
    body.append(restoreBtn()); if (gelir.SUBS.some(id => gelir.items[id])) body.append(legal())
  }
  const restoreBtn = () => progress.vip ? h('span') : btn('link', L('Satın almaları geri yükle', 'Restore purchases'), null, () => void gelir.restore().then(ok => { info(ok ? L('Geri yüklendi', 'Restored') : L('Bulunamadı', 'Nothing found'), ok ? L('Başkan Üyeliğin yeniden etkin.', 'Your Mayor Membership is active again.') : L('Bu Apple hesabında etkin bir üyelik yok ya da mağazaya ulaşılamadı.', 'There is no active membership on this Apple account, or the store could not be reached.')); draw() }))
  draw(); timer = window.setInterval(() => { if (inCity && Number.isFinite(gelir.supportWait()) && progress.ad.at && body.querySelector('.free')) body.querySelector('.free')!.replaceWith(support()) }, 1000)
  return sheet({ title: L('Mağaza', 'Shop'), body, onClose: () => { clearInterval(timer); onClose?.() } })
}
/** Altın yetmediğinde */
export function poor(need: number, openShop: () => void) {
  const ad = gelir.canReward() && !gelir.supportWait(), n = ad ? gelir.supportGold() : 0
  modal({ title: L('Altın yetmiyor', 'Not enough gold'), body: h('p', null, L(`${num(Math.ceil(need))} altın daha lazım. Biraz bekleyebilir ya da kasayı şimdi doldurabilirsin.`, `You need ${num(Math.ceil(need))} more. Wait a little, or fill the treasury now.`)), acts: [[L('Beklerim', 'I\'ll wait'), 'ghost', () => {}], ad ? [L(`İzle +${num(n)}`, `Watch +${num(n)}`), 'gold', () => void gelir.support().then(g => { if (g) audio.play('coin'); else openShop() })] : [L('Mağaza', 'Shop'), 'gold', openShop]] })
}
