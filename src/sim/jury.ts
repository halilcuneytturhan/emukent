import type { T2 } from '../i18n'
import type { City } from './city'
import { DEF } from './defs'
import { SEA } from './maps'

export type Juror = 'beton' | 'yesim' | 'nuket'
export interface Verdict { who: Juror; score: number; parts: { name: T2; v: number }[]; line: T2 }
export const JURORS: Record<Juror, { name: T2; job: T2 }> = {
  beton: { name: ['Prof. Beton', 'Prof. Beton'], job: ['Ekonomi ve yoğunluk', 'Economy and density'] },
  yesim: { name: ['Yeşim', 'Yeşim'], job: ['Doğa ve kıyı', 'Nature and coast'] },
  nuket: { name: ['Kaptan Nüket', 'Captain Nüket'], job: ['Ulaşım ve hizmet', 'Transport and services'] },
}
const c10 = (v: number) => Math.max(0, Math.min(10, v))
type Part = { name: T2; v: number; bad: T2 }
const PRAISE: Record<Juror, T2[]> = {
  beton: [['Hesap tutuyor, kolonlar düz. Gözlerim doldu, tozdandır.', 'The sums add up and the columns are straight. My eyes are wet; must be the dust.'], ['Böyle bir kente adımı verirdim. Vermeyin ama düşünün.', 'I would lend my name to this city. Do not ask, but do think about it.']],
  yesim: [['Ağaçlar burada fısıldaşmıyor, şarkı söylüyor.', 'The trees here do not whisper, they sing.'], ['Kıyıda yürüdüm, ayakkabımı unuttum. İltifat sayın.', 'I walked along the shore and forgot my shoes. Take it as a compliment.']],
  nuket: [['Limandan otele sekiz dakikada geldim. Kornaya hiç basmadım!', 'Eight minutes from harbour to hotel, and I never touched the horn!'], ['Rota temiz, mürettebat sağlıklı. Tam yol ileri!', 'Clear route, healthy crew. Full speed ahead!']],
}
/** Aşamayı geçmek için gereken ortalama: jüri her aşamada biraz daha titiz. */
export const PASS = [5, 6, 6.5]
export function judge(c: City): { list: Verdict[]; avg: number; need: number; pass: boolean } {
  const s = c.s, homes = c.list.filter(b => DEF[b.id].cap), hl = Math.max(1, homes.length)
  let coast = 0, ugly = 0
  for (let i = 0; i < c.occ.length; i++) if (c.land[i] !== SEA && c.near(i).some(j => c.land[j] === SEA)) { coast++; const b = c.get(c.occ[i]); if ((b && DEF[b.id].pollution) || c.dirt[i] > 1.5) ugly++ }
  const want = Math.max(40, c.goals.reduce((a, g) => g.k === 'pop' ? Math.max(a, g.n) : a, 0) || 1200)
  const parts: Record<Juror, Part[]> = {
    beton: [
      { name: ['Bütçe', 'Budget'], v: c10(2 + s.net / Math.max(6, s.pop * .075) * 8), bad: ['Kasaya baktım, kasa da bana baktı. İkimiz de boştuk.', 'I looked into the treasury and it looked back at me. We were both empty.'] },
      { name: ['Yoğunluk', 'Density'], v: c10(s.pop / hl / (want < 200 ? 9 : 17) * 7 + s.towers / hl * 8), bad: ['Bu kadar arsaya bu kadar az kat. Kolonlarım sızladı.', 'So much land, so few floors. My columns ache.'] },
      { name: ['İstihdam', 'Employment'], v: c10(s.workers ? s.jobs / s.workers * 10 : 0), bad: ['Gençler kahvede iş ilanı okuyor. İlan da yok, menü okuyorlar.', 'The young read job ads in the café. There are none, so they read the menu.'] },
      { name: ['Altyapı', 'Utilities'], v: c10(c.efficiency * 10), bad: ['Asansörde kaldım. Mum ışığında güzelmiş ama yine de.', 'I got stuck in the lift. Lovely by candlelight, but still.'] },
    ],
    yesim: [
      { name: ['Yeşil alan', 'Green space'], v: c10(s.covered.green * 10), bad: ['Bir ağaç aradım. Bana saksı gösterdiler. Plastikti.', 'I asked for a tree. They showed me a pot plant. It was plastic.'] },
      { name: ['Temiz hava', 'Clean air'], v: c10((s.clean - 45) / 5), bad: ['Derin bir nefes aldım ve hemen pişman oldum.', 'I took a deep breath and regretted it at once.'] },
      { name: ['Kıyı', 'Coast'], v: c10(10 - ugly / Math.max(1, coast) * 34), bad: ['Kumsalda deniz kabuğu değil, cıvata topladım.', 'I went collecting shells on the beach and came back with bolts.'] },
      { name: ['Orman', 'Forest'], v: c10(2 + s.green / 9), bad: ['Orman nerede diye sordum, otopark dediler.', 'I asked where the forest was. "The car park," they said.'] },
    ],
    nuket: [
      { name: ['Trafik', 'Traffic'], v: c10((s.flow - 20) / 7.6), bad: ['Kavşakta öyle bekledim ki gemim beni terk etti.', 'I waited so long at the junction that my ship left without me.'] },
      { name: ['Ulaşım', 'Transport'], v: c10(1.5 + s.covered.transit * 9), bad: ['Durakta üç mevsim bekledim. Durak da yokmuş zaten.', 'I waited three seasons for a bus. There was no bus stop either.'] },
      { name: ['Okul ve sağlık', 'School and health'], v: c10((s.covered.school * .5 + s.covered.health * .5) * 10), bad: ['Doktor sordum, veteriner önerdiler. Kırıldım.', 'I asked for a doctor and they suggested a vet. I was hurt.'] },
      { name: ['Güvenlik', 'Safety'], v: c10(1 + s.covered.fire * 9), bad: ['Yangın olursa ne yapıyorsunuz dedim. "Üflüyoruz" dediler.', 'I asked what you do about fires. "We blow on them," they said.'] },
    ],
  }
  const list = (Object.keys(parts) as Juror[]).map(who => {
    const p = parts[who], low = p.reduce((a, b) => b.v < a.v ? b : a), avg = p.reduce((a, b) => a + b.v, 0) / p.length
    const score = Math.round(c10(avg * .55 + low.v * .45 + (s.happy - 70) / 20) * 10) / 10
    return { who, score, parts: p.map(({ name, v }) => ({ name, v: Math.round(v * 10) / 10 })), line: low.v >= 7.5 ? PRAISE[who][c.t % 2] : low.bad }
  })
  const avg = Math.round(list.reduce((a, v) => a + v.score, 0) / 3 * 10) / 10
  const need = PASS[Math.min(2, c.stage)]; return { list, avg, need, pass: avg >= need }
}
