import type { T2 } from './i18n'
import type { City } from './sim/city'
import type { Icon } from './ui/icons'
import { progress, totalStars } from './store'
export const BADGES: { id: string; ic: Icon; name: T2; desc: T2; ok: (c: City) => boolean }[] = [
  { id: 'ilkev', ic: 'house', name: ['Anahtar teslim', 'Keys in hand'], desc: ['İlk 5 konutunu kur.', 'Build your first 5 homes.'], ok: c => c.list.filter(b => b.id === 'ev').length >= 5 },
  { id: 'yuz', ic: 'people', name: ['Kalabalık olduk', 'Getting crowded'], desc: ['100 nüfusa ulaş.', 'Reach a population of 100.'], ok: c => c.s.pop >= 100 },
  { id: 'bin', ic: 'people', name: ['Binlerce boyun', 'A thousand necks'], desc: ['1.000 nüfusa ulaş.', 'Reach a population of 1,000.'], ok: c => c.s.pop >= 1000 },
  { id: 'mega', ic: 'people', name: ['Megakent', 'Megacity'], desc: ['3.000 nüfusa ulaş.', 'Reach a population of 3,000.'], ok: c => c.s.pop >= 3000 },
  { id: 'mutlu', ic: 'happy', name: ['Gülen kent', 'Smiling city'], desc: ['En az 150 nüfusla 85 memnuniyet.', '85 happiness with 150+ residents.'], ok: c => c.s.pop >= 150 && c.s.happy >= 85 },
  { id: 'zengin', ic: 'coin', name: ['Kasa dolu', 'Full treasury'], desc: ['Bütçende 20.000 biriktir.', 'Save up 20,000.'], ok: c => c.money >= 20000 && !c.map.sandbox || c.money >= 40000 },
  { id: 'kopru', ic: 'road', name: ['Köprü mühendisi', 'Bridge engineer'], desc: ['Denizin üstüne 10 karo yol çiz.', 'Draw 10 road tiles over the sea.'], ok: c => c.road.reduce((a, r, i) => a + +(r > 0 && c.land[i] === 0), 0) >= 10 },
  { id: 'temiz', ic: 'leaf', name: ['Derin nefes', 'Deep breath'], desc: ['300 nüfusla temiz hava 98.', 'Clean air 98 with 300 residents.'], ok: c => c.s.pop >= 300 && c.s.clean >= 98 },
  { id: 'kule', ic: 'landmark', name: ['Ufuk çizgisi', 'Skyline'], desc: ['15 kule yükselt.', 'Raise 15 towers.'], ok: c => c.s.towers >= 15 },
  { id: 'yali', ic: 'water', name: ['Boğaz havası', 'Life by the strait'], desc: ['5 yalı kur.', 'Build 5 seaside mansions.'], ok: c => c.list.filter(b => b.id === 'yali').length >= 5 },
  { id: 'turist', ic: 'camera', name: ['Kartpostal', 'Postcard'], desc: ['Turizm 120\'yi geçsin.', 'Push tourism above 120.'], ok: c => c.s.tourism >= 120 },
  { id: 'simge', ic: 'landmark', name: ['Koleksiyoncu', 'Collector'], desc: ['Dört simge yapıyı aynı kentte topla.', 'Own all four icons in one city.'], ok: c => ['fener', 'saat', 'donmedolap', 'muze'].every(i => c.list.some(b => b.id === i)) },
  { id: 'servis', ic: 'service', name: ['Kimse geride kalmasın', 'No one left behind'], desc: ['300 nüfusta herkes okul, sağlık ve itfaiye alanında olsun.', 'With 300 residents, cover everyone with school, health and fire services.'], ok: c => c.s.pop >= 300 && c.s.covered.school > .98 && c.s.covered.health > .98 && c.s.covered.fire > .98 },
  { id: 'akis', ic: 'car', name: ['Yeşil dalga', 'Green wave'], desc: ['800 nüfusla trafik akışı 95.', 'Traffic flow 95 with 800 residents.'], ok: c => c.s.pop >= 800 && c.s.flow >= 95 },
  { id: 'itfaiyeci', ic: 'fire', name: ['Gönüllü itfaiyeci', 'Volunteer firefighter'], desc: ['Dokunarak 5 yangın söndür.', 'Put out 5 fires by tapping.'], ok: () => progress.stats.fires >= 5 },
  { id: 'baskan', ic: 'council', name: ['Söz meclisten içeri', 'The floor is yours'], desc: ['20 meclis kararı ver.', 'Make 20 council decisions.'], ok: () => progress.stats.cards >= 20 },
  { id: 'insaat', ic: 'work', name: ['Vinç operatörü', 'Crane operator'], desc: ['Toplam 300 yapı kur.', 'Build 300 buildings in total.'], ok: () => progress.stats.built >= 300 },
  { id: 'yildiz', ic: 'star', name: ['Jüri gözdesi', 'Jury\'s favourite'], desc: ['Bölümlerden 18 yıldızın tamamını topla.', 'Collect all 18 stars.'], ok: () => totalStars() >= 18 },
]
