import type { T2 } from './i18n'
import type { City } from './sim/city'
import { DEF } from './sim/defs'
import { MAPS } from './sim/maps'
import type { Icon } from './ui/icons'
import { level } from './seviye'
import { progress, totalStars } from './store'
const ALL_STARS = MAPS.filter(m => !m.sandbox).length * 3, ICONS = ['fener', 'heykel', 'saat', 'balon', 'donmedolap', 'amfi', 'akvaryum', 'muze', 'kale']
const has = (c: City, id: string) => c.list.filter(b => b.id === id).length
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
  { id: 'yildiz', ic: 'star', name: ['Jüri gözdesi', 'Jury\'s favourite'], desc: ['Bölümlerin bütün yıldızlarını topla.', 'Collect every star in the chapters.'], ok: () => totalStars() >= ALL_STARS },
  { id: 'ciftci', ic: 'leaf', name: ['Toprak kokusu', 'Smell of the soil'], desc: ['4 çiftlik kur.', 'Build 4 farms.'], ok: c => has(c, 'ciftlik') >= 4 },
  { id: 'yaz', ic: 'water', name: ['Yaz geldi', 'Summer is here'], desc: ['3 halk plajı ve bir marina kur.', 'Build 3 public beaches and a marina.'], ok: c => has(c, 'plaj') >= 3 && has(c, 'marina') >= 1 },
  { id: 'enerji', ic: 'power', name: ['Rüzgâr, güneş, dalga', 'Wind, sun and waves'], desc: ['Kömürsüz 200 elektrik üret.', 'Make 200 power without coal.'], ok: c => c.s.powerMake >= 200 && !has(c, 'termik') },
  { id: 'okumus', ic: 'school', name: ['Diplomalı kent', 'City of graduates'], desc: ['Üniversite, okul ve kütüphaneyi aynı kentte kur.', 'Have a university, a school and a library in one city.'], ok: c => ['universite', 'okul', 'kutuphane'].every(i => has(c, i)) },
  { id: 'yeralti', ic: 'bus', name: ['Yerin altından', 'Going underground'], desc: ['3 metro istasyonu kur.', 'Build 3 metro stations.'], ok: c => has(c, 'metro') >= 3 },
  { id: 'gurme', ic: 'bag', name: ['Çarşı pazar', 'Shop till you drop'], desc: ['Pazar yeri, kapalı çarşı ve alışveriş merkezini topla.', 'Own a street market, a grand bazaar and a mall.'], ok: c => ['pazar', 'carsi', 'avm'].every(i => has(c, i)) },
  { id: 'uzay', ic: 'landmark', name: ['Uçamayan astronot', 'Flightless astronaut'], desc: ['Emu Uzay Üssü\'nü kur.', 'Build the Emu Space Base.'], ok: c => has(c, 'uzay') >= 1 },
  { id: 'harika', ic: 'camera', name: ['Dokuz harika', 'Nine wonders'], desc: ['Uzay üssü dışındaki dokuz simgeyi aynı kentte topla.', 'Own the nine icons besides the space base in one city.'], ok: c => ICONS.every(i => DEF[i] && has(c, i)) },
  { id: 'gorev', ic: 'star', name: ['Söz verdim, yaptım', 'Promises kept'], desc: ['Serbest Kent\'te 25 görev bitir.', 'Finish 25 tasks in Free City.'], ok: c => c.tasks >= 25 },
  { id: 'asama', ic: 'star', name: ['Köyden metropole', 'From village to metropolis'], desc: ['Bir kentin üç aşamasını da geç.', 'Pass all three stages of a city.'], ok: c => !c.map.sandbox && c.stage >= 3 },
  { id: 'usta', ic: 'up', name: ['Durmak yok', 'Always improving'], desc: ['Bir kentte 40 geliştirme yap.', 'Make 40 upgrades in one city.'], ok: c => c.upgrades >= 40 },
  { id: 'hafta', ic: 'medal', name: ['Çalışkan başkan', 'Hard-working mayor'], desc: ['7 gün günün işlerini bitir.', 'Finish the daily jobs on 7 days.'], ok: () => progress.daily.days >= 7 },
  { id: 'onuncu', ic: 'jury', name: ['Tecrübe konuşuyor', 'Experience speaks'], desc: ['10. başkanlık seviyesine çık.', 'Reach mayor level 10.'], ok: () => level().l >= 10 },
  { id: 'efsane', ic: 'people', name: ['Efsane kent', 'City of legend'], desc: ['6.000 nüfusa ulaş.', 'Reach a population of 6,000.'], ok: c => c.s.pop >= 6000 },
]
