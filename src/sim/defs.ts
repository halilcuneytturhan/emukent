import type { T2 } from '../i18n'

export type Cat = 'yol' | 'konut' | 'is' | 'altyapi' | 'hizmet' | 'yesil' | 'simge'
export type Field = 'green' | 'school' | 'health' | 'fire' | 'culture' | 'transit' | 'shop'
export interface Def {
  id: string; name: T2; desc: T2; cat: Cat; size: 1 | 2; cost: number; upkeep: number; unlock: number
  power?: number; water?: number; jobs?: number; pay?: number; shop?: boolean
  cover?: Partial<Record<Field, number>>; pollution?: number; clean?: number
  coast?: boolean; unique?: boolean; cap?: number[]; tourism?: number; free?: boolean
}
const d = (id: string, tr: string, en: string, dtr: string, den: string, cat: Cat, size: 1 | 2, cost: number, upkeep: number, unlock: number, x: Partial<Def> = {}): Def =>
  ({ id, name: [tr, en], desc: [dtr, den], cat, size, cost, upkeep, unlock, ...x })

/** power/water: + üretim, − tüketim. unlock: bu nüfusta açılır. */
export const DEFS: Def[] = [
  d('ev', 'Konut', 'Housing', 'Mutlu olursa önce apartmana, sonra kuleye dönüşür.', 'Grows into an apartment, then a tower, when residents are happy.', 'konut', 1, 60, 0, 0, { power: -1, water: -1, cap: [6, 18, 45] }),
  d('yali', 'Yalı', 'Seaside mansion', 'Deniz kıyısına kurulur. Az kişi, bol vergi.', 'Built on the shore. Few residents, high taxes.', 'konut', 1, 320, 0, 140, { power: -2, water: -1, cap: [8, 12, 16], coast: true }),

  d('dukkan', 'Dükkân', 'Shop', 'Yakındaki evlere alışveriş, kente iş sağlar.', 'Shopping for nearby homes, jobs for the city.', 'is', 1, 90, .3, 0, { power: -1, water: -1, jobs: 6, pay: .15, shop: true, cover: { shop: 5 } }),
  d('sera', 'Sera', 'Greenhouse', 'Kirletmeyen, sakin iş alanı.', 'Clean and quiet jobs.', 'is', 1, 110, .3, 12, { water: -2, jobs: 8, pay: .11 }),
  d('atolye', 'Atölye', 'Workshop', 'Çok iş verir, biraz gürültülüdür.', 'Plenty of jobs, a little noisy.', 'is', 1, 160, .5, 30, { power: -2, water: -1, jobs: 14, pay: .13, pollution: 2 }),
  d('balik', 'Balıkçı barınağı', 'Fishing harbour', 'Kıyıda kurulur, tekneler denize açılır.', 'Built on the shore; boats head out to sea.', 'is', 1, 210, .5, 50, { power: -1, jobs: 14, pay: .16, coast: true, tourism: 2 }),
  d('fabrika', 'Fabrika', 'Factory', 'En çok iş burada, ama havayı kirletir. Evlerden uzağa!', 'The most jobs, but it pollutes. Keep it away from homes!', 'is', 2, 620, 2, 150, { power: -6, water: -4, jobs: 60, pay: .15, pollution: 5 }),
  d('carsi', 'Kapalı çarşı', 'Grand bazaar', 'Geniş bir alana alışveriş ve gelir getirir.', 'Shopping and income for a wide area.', 'is', 2, 780, 2.2, 200, { power: -4, water: -2, jobs: 36, pay: .24, shop: true, cover: { shop: 9 }, tourism: 5 }),
  d('otel', 'Sahil oteli', 'Beach hotel', 'Kıyıda kurulur. Kent ne kadar güzelse o kadar kazanır.', 'Built on the shore. Earns more in a beautiful city.', 'is', 2, 1100, 3, 260, { power: -4, water: -4, jobs: 30, pay: .2, coast: true, tourism: 14 }),
  d('ofis', 'Ofis kulesi', 'Office tower', 'Az yere çok iş sığdırır.', 'Fits many jobs in a small space.', 'is', 1, 950, 3, 300, { power: -5, water: -2, jobs: 60, pay: .2 }),
  d('teknopark', 'Teknopark', 'Tech park', 'Temiz, yüksek gelirli iş.', 'Clean, high-income jobs.', 'is', 2, 2400, 7, 600, { power: -10, water: -4, jobs: 120, pay: .26 }),

  d('ruzgar', 'Rüzgâr türbini', 'Wind turbine', 'Temiz enerji. Yola bağlanması gerekmez.', 'Clean energy. Needs no road.', 'altyapi', 1, 130, .4, 0, { power: 14, free: true }),
  d('sukulesi', 'Su kulesi', 'Water tower', 'Kente su verir. Yola bağlanması gerekmez.', 'Supplies water. Needs no road.', 'altyapi', 1, 120, .4, 0, { water: 22, free: true }),
  d('termik', 'Termik santral', 'Coal plant', 'Ucuz ve güçlü, ama çok kirletir.', 'Cheap and powerful, but very dirty.', 'altyapi', 2, 520, 3, 120, { power: 90, water: -4, jobs: 12, pay: .1, pollution: 7 }),
  d('gunes', 'Güneş tarlası', 'Solar farm', 'Geniş yer ister, hiç kirletmez.', 'Needs space, never pollutes.', 'altyapi', 2, 900, 1, 180, { power: 60, free: true }),
  d('geridonusum', 'Geri dönüşüm', 'Recycling centre', 'Çevresindeki kirliliği azaltır.', 'Reduces pollution around it.', 'altyapi', 1, 480, 1.6, 220, { power: -3, jobs: 10, pay: .08, clean: 7 }),
  d('aritma', 'Su arıtma', 'Water works', 'Büyük kentler için bol su.', 'Plenty of water for big cities.', 'altyapi', 2, 980, 2.5, 280, { power: -4, water: 130, jobs: 8, pay: .1 }),

  d('okul', 'Okul', 'School', 'Konutların apartmana dönüşmesi için şart.', 'Homes need it to grow into apartments.', 'hizmet', 1, 280, 1.4, 35, { power: -2, water: -1, jobs: 8, pay: .02, cover: { school: 7 } }),
  d('itfaiye', 'İtfaiye', 'Fire station', 'Alanındaki yangınları kendiliğinden söndürür.', 'Puts out fires in its area by itself.', 'hizmet', 1, 320, 1.4, 80, { power: -2, water: -2, jobs: 8, pay: .02, cover: { fire: 9 } }),
  d('durak', 'Otobüs durağı', 'Bus stop', 'Çevresindekiler arabayı bırakır, trafik rahatlar.', 'People nearby leave the car at home.', 'hizmet', 1, 150, .9, 90, { power: -1, cover: { transit: 5 } }),
  d('klinik', 'Sağlık ocağı', 'Clinic', 'Kulelerin yükselmesi için sağlık hizmeti gerekir.', 'Homes need health care to become towers.', 'hizmet', 1, 420, 2, 130, { power: -2, water: -2, jobs: 10, pay: .02, cover: { health: 7 } }),
  d('vapur', 'Vapur iskelesi', 'Ferry pier', 'Denizden ulaşım: geniş alanda trafiği azaltır.', 'Travel by sea: cuts traffic over a wide area.', 'hizmet', 1, 560, 2, 240, { power: -2, jobs: 8, pay: .06, coast: true, cover: { transit: 9 }, tourism: 4 }),
  d('hastane', 'Hastane', 'Hospital', 'Neredeyse bütün kente sağlık hizmeti.', 'Health care for almost the whole city.', 'hizmet', 2, 1700, 6, 420, { power: -8, water: -6, jobs: 50, pay: .03, cover: { health: 14 } }),

  d('park', 'Park', 'Park', 'Çevredeki herkesi mutlu eder.', 'Makes everyone nearby happy.', 'yesil', 1, 70, .3, 0, { water: -1, cover: { green: 4 }, clean: 1 }),
  d('koru', 'Koru', 'Grove', 'Boş araziyi yeniden ormana çevirir, havayı temizler.', 'Turns bare land back into forest and cleans the air.', 'yesil', 1, 45, .1, 25, { cover: { green: 2 }, clean: 3, free: true }),
  d('meydan', 'Meydan', 'Plaza', 'Kentin buluşma yeri. Kültür alanı sayılır.', 'The city\'s meeting place. Counts as culture.', 'yesil', 1, 240, .8, 70, { power: -1, cover: { culture: 5, green: 2 }, tourism: 2 }),
  d('kutuphane', 'Kütüphane', 'Library', 'Okul ve kültür alanını genişletir.', 'Extends schooling and culture.', 'yesil', 1, 460, 1.6, 160, { power: -2, jobs: 8, pay: .02, cover: { culture: 8, school: 5 } }),
  d('kentparki', 'Kent parkı', 'Central park', 'Göletli büyük park. Çok geniş alana nefes.', 'A big park with a pond. A breath of air for miles.', 'yesil', 2, 760, 1.6, 230, { water: -4, cover: { green: 9, culture: 3 }, clean: 5, tourism: 5 }),
  d('stadyum', 'Stadyum', 'Stadium', 'Maç günü bütün kent burada.', 'On match day the whole city is here.', 'yesil', 2, 2200, 6, 480, { power: -8, water: -4, jobs: 30, pay: .1, cover: { culture: 15 }, tourism: 14 }),

  d('fener', 'Deniz feneri', 'Lighthouse', 'Geceleri denizi aydınlatır, turist çeker.', 'Lights the sea at night and draws tourists.', 'simge', 1, 520, .8, 100, { coast: true, unique: true, tourism: 12, cover: { culture: 6 }, free: true }),
  d('saat', 'Saat kulesi', 'Clock tower', 'Kentin simgesi.', 'The symbol of the city.', 'simge', 1, 900, 1, 220, { unique: true, tourism: 16, cover: { culture: 10 } }),
  d('donmedolap', 'Dönme dolap', 'Ferris wheel', 'Işıl ışıl bir panayır yeri.', 'A sparkling fairground.', 'simge', 2, 1900, 3, 380, { unique: true, power: -6, tourism: 28, cover: { culture: 10, green: 4 } }),
  d('muze', 'Emu Müzesi', 'Emu Museum', 'Emuların bilinen ve bilinmeyen tarihi.', 'The known and unknown history of emus.', 'simge', 2, 3200, 5, 520, { unique: true, power: -6, water: -2, jobs: 24, pay: .1, tourism: 40, cover: { culture: 14 } }),

  d('belediye', 'Belediye', 'Town hall', 'Kentin kalbi. Bütün yollar buradan başlar.', 'The heart of the city. All roads start here.', 'hizmet', 2, 0, 0, 1e9, { power: 10, water: 14, jobs: 10, pay: .05, cover: { culture: 3, shop: 4 }, unique: true }),
]
export const DEF: Record<string, Def> = Object.fromEntries(DEFS.map(x => [x.id, x]))

export const ROAD_COST = 8, AVENUE_COST = 26, BRIDGE_COST = 60, CLEAR_COST = 15
export const ROAD_CAP = 60, AVENUE_CAP = 220, AVENUE_UNLOCK = 60

export const CATS: { id: Cat; name: T2 }[] = [
  { id: 'yol', name: ['Yol', 'Roads'] }, { id: 'konut', name: ['Konut', 'Homes'] }, { id: 'is', name: ['İş', 'Jobs'] },
  { id: 'altyapi', name: ['Altyapı', 'Utilities'] }, { id: 'hizmet', name: ['Hizmet', 'Services'] },
  { id: 'yesil', name: ['Yaşam', 'Life'] }, { id: 'simge', name: ['Simge', 'Icons'] },
]
export const RANKS: { pop: number; name: T2 }[] = [
  { pop: 0, name: ['Köy', 'Village'] }, { pop: 60, name: ['Kasaba', 'Town'] }, { pop: 180, name: ['İlçe', 'District'] },
  { pop: 400, name: ['Şehir', 'City'] }, { pop: 900, name: ['Büyükşehir', 'Metropolis'] }, { pop: 1800, name: ['Megakent', 'Megacity'] },
]
