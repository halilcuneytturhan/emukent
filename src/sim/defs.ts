import type { T2 } from '../i18n'

export type Cat = 'yol' | 'konut' | 'is' | 'altyapi' | 'hizmet' | 'yesil' | 'simge'
export type Field = 'green' | 'school' | 'health' | 'fire' | 'culture' | 'transit' | 'shop'
export interface Def {
  id: string; name: T2; desc: T2; cat: Cat; size: 1 | 2; cost: number; upkeep: number; unlock: number
  power?: number; water?: number; jobs?: number; pay?: number; shop?: boolean
  cover?: Partial<Record<Field, number>>; pollution?: number; clean?: number
  hub?: boolean; coast?: boolean; unique?: boolean; /** yalnız Başkan Üyeliği'nde kurulur; kente güç vermez, süstür */ vip?: boolean; cap?: number[]; tax?: number; tourism?: number; free?: boolean
}
const d = (id: string, tr: string, en: string, dtr: string, den: string, cat: Cat, size: 1 | 2, cost: number, upkeep: number, unlock: number, x: Partial<Def> = {}): Def =>
  ({ id, name: [tr, en], desc: [dtr, den], cat, size, cost, upkeep, unlock, ...x })

/** power/water: + üretim, − tüketim. unlock: bu nüfusta açılır. */
export const DEFS: Def[] = [
  d('ev', 'Konut', 'Housing', 'Mutlu olursa önce apartmana, sonra kuleye dönüşür.', 'Grows into an apartment, then a tower, when residents are happy.', 'konut', 1, 70, 0, 0, { power: -1, water: -1, cap: [6, 18, 45] }),
  d('yali', 'Yalı', 'Seaside mansion', 'Deniz kıyısına kurulur. Az kişi, bol vergi.', 'Built on the shore. Few residents, high taxes.', 'konut', 1, 400, 0, 140, { power: -2, water: -1, cap: [8, 12, 16], tax: 3, coast: true }),
  d('villa', 'Bahçeli villa', 'Garden villa', 'Havuzlu, sakin bir ev. Az kişi, iyi vergi.', 'A quiet home with a pool. Few residents, good taxes.', 'konut', 1, 300, 0, 70, { power: -2, water: -2, cap: [9], tax: 2.2 }),
  d('rezidans', 'Rezidans', 'Residence', 'Hazır iki kule: büyümesini beklemeden kalabalık olursun.', 'Two finished towers: a crowd without the wait.', 'konut', 2, 3250, 3, 420, { power: -14, water: -12, cap: [150] }),

  d('dukkan', 'Dükkân', 'Shop', 'Yakındaki evlere alışveriş, kente iş sağlar.', 'Shopping for nearby homes, jobs for the city.', 'is', 1, 110, .3, 0, { power: -1, water: -1, jobs: 6, pay: .15, shop: true, cover: { shop: 5 } }),
  d('sera', 'Sera', 'Greenhouse', 'Kirletmeyen, sakin iş alanı.', 'Clean and quiet jobs.', 'is', 1, 130, .3, 12, { water: -2, jobs: 8, pay: .11 }),
  d('atolye', 'Atölye', 'Workshop', 'Çok iş verir, biraz gürültülüdür.', 'Plenty of jobs, a little noisy.', 'is', 1, 200, .5, 30, { power: -2, water: -1, jobs: 14, pay: .13, pollution: 2 }),
  d('balik', 'Balıkçı barınağı', 'Fishing harbour', 'Kıyıda kurulur, tekneler denize açılır.', 'Built on the shore; boats head out to sea.', 'is', 1, 260, .5, 50, { power: -1, jobs: 14, pay: .16, coast: true, tourism: 2 }),
  d('kafe', 'Kahvehane', 'Café', 'İnce belli çay, kısa molalar. Biraz iş, biraz kültür.', 'Tea, coffee and gossip. A few jobs and some culture.', 'is', 1, 210, .5, 40, { power: -1, water: -1, jobs: 6, pay: .15, cover: { culture: 3 }, tourism: 1 }),
  d('ciftlik', 'Çiftlik', 'Farm', 'Tarla, ahır ve temiz hava. Hiç kirletmez.', 'Fields, a barn and fresh air. Never pollutes.', 'is', 2, 520, 1, 90, { water: -5, jobs: 26, pay: .13, clean: 2 }),
  d('pazar', 'Pazar yeri', 'Street market', 'Renkli tezgâhlar. Geniş alana alışveriş götürür.', 'Colourful stalls. Shopping for a wide area.', 'is', 2, 580, 1.2, 110, { power: -1, water: -1, jobs: 24, pay: .16, shop: true, cover: { shop: 7 }, tourism: 2 }),
  d('fabrika', 'Fabrika', 'Factory', 'En çok iş burada, ama havayı kirletir. Evlerden uzağa!', 'The most jobs, but it pollutes. Keep it away from homes!', 'is', 2, 780, 2, 150, { power: -6, water: -4, jobs: 60, pay: .15, pollution: 5 }),
  d('carsi', 'Kapalı çarşı', 'Grand bazaar', 'Geniş bir alana alışveriş ve gelir getirir.', 'Shopping and income for a wide area.', 'is', 2, 980, 2.2, 200, { power: -4, water: -2, jobs: 36, pay: .24, shop: true, cover: { shop: 9 }, tourism: 5 }),
  d('otel', 'Sahil oteli', 'Beach hotel', 'Kıyıda kurulur. Kent ne kadar güzelse o kadar kazanır.', 'Built on the shore. Earns more in a beautiful city.', 'is', 2, 1400, 3, 260, { power: -4, water: -4, jobs: 30, pay: .2, coast: true, tourism: 14 }),
  d('ofis', 'Ofis kulesi', 'Office tower', 'Az yere çok iş sığdırır.', 'Fits many jobs in a small space.', 'is', 1, 1190, 3, 300, { power: -5, water: -2, jobs: 60, pay: .2 }),
  d('marina', 'Marina', 'Marina', 'Kıyıda kurulur. Yatlar gelir, turistler peşinden.', 'Built on the shore. Yachts arrive and tourists follow.', 'is', 2, 2250, 4, 400, { power: -4, water: -3, jobs: 34, pay: .22, coast: true, tourism: 20 }),
  d('avm', 'Alışveriş merkezi', 'Shopping mall', 'Bir çatı altında yüz dükkân. Neredeyse bütün kente yeter.', 'A hundred shops under one roof. Serves most of the city.', 'is', 2, 2900, 6, 520, { power: -10, water: -5, jobs: 95, pay: .22, shop: true, cover: { shop: 14 }, tourism: 6 }),
  d('teknopark', 'Teknopark', 'Tech park', 'Temiz, yüksek gelirli iş.', 'Clean, high-income jobs.', 'is', 2, 3000, 7, 600, { power: -10, water: -4, jobs: 120, pay: .26 }),

  d('ruzgar', 'Rüzgâr türbini', 'Wind turbine', 'Temiz enerji. Yola bağlanması gerekmez.', 'Clean energy. Needs no road.', 'altyapi', 1, 150, .4, 0, { power: 14, free: true }),
  d('sukulesi', 'Su kulesi', 'Water tower', 'Kente su verir. Yola bağlanması gerekmez.', 'Supplies water. Needs no road.', 'altyapi', 1, 140, .4, 0, { water: 22, free: true }),
  d('dalga', 'Dalga santrali', 'Wave power plant', 'Kıyıda kurulur, denizin gücünü elektriğe çevirir.', 'Built on the shore; turns waves into power.', 'altyapi', 1, 650, .8, 150, { power: 36, coast: true, free: true }),
  d('termik', 'Termik santral', 'Coal plant', 'Ucuz ve güçlü, ama çok kirletir.', 'Cheap and powerful, but very dirty.', 'altyapi', 2, 650, 3, 120, { power: 90, water: -4, jobs: 12, pay: .1, pollution: 7 }),
  d('gunes', 'Güneş tarlası', 'Solar farm', 'Geniş yer ister, hiç kirletmez.', 'Needs space, never pollutes.', 'altyapi', 2, 1120, 1, 180, { power: 60, free: true }),
  d('geridonusum', 'Geri dönüşüm', 'Recycling centre', 'Çevresindeki kirliliği azaltır.', 'Reduces pollution around it.', 'altyapi', 1, 600, 1.6, 220, { power: -3, jobs: 10, pay: .08, clean: 7 }),
  d('biyogaz', 'Biyogaz tesisi', 'Biogas plant', 'Çöpü elektriğe çevirir, havayı da temizler.', 'Turns waste into power and cleans the air.', 'altyapi', 1, 1020, 1.8, 300, { power: 48, water: -2, jobs: 10, pay: .1, clean: 3 }),
  d('aritma', 'Su arıtma', 'Water works', 'Büyük kentler için bol su.', 'Plenty of water for big cities.', 'altyapi', 2, 1220, 2.5, 280, { power: -4, water: 130, jobs: 8, pay: .1 }),

  d('okul', 'Okul', 'School', 'Konutların apartmana dönüşmesi için şart.', 'Homes need it to grow into apartments.', 'hizmet', 1, 350, 1.4, 35, { power: -2, water: -1, jobs: 8, pay: .02, cover: { school: 7 } }),
  d('itfaiye', 'İtfaiye', 'Fire station', 'Alanındaki yangınları kendiliğinden söndürür.', 'Puts out fires in its area by itself.', 'hizmet', 1, 400, 1.4, 80, { power: -2, water: -2, jobs: 8, pay: .02, cover: { fire: 9 } }),
  d('durak', 'Otobüs durağı', 'Bus stop', 'Çevresindekiler arabayı bırakır, trafik rahatlar.', 'People nearby leave the car at home.', 'hizmet', 1, 190, .9, 90, { power: -1, cover: { transit: 5 } }),
  d('klinik', 'Sağlık ocağı', 'Clinic', 'Kulelerin yükselmesi için sağlık hizmeti gerekir.', 'Homes need health care to become towers.', 'hizmet', 1, 520, 2, 130, { power: -2, water: -2, jobs: 10, pay: .02, cover: { health: 7 } }),
  d('vapur', 'Vapur iskelesi', 'Ferry pier', 'Denizden ulaşım: geniş alanda trafiği azaltır.', 'Travel by sea: cuts traffic over a wide area.', 'hizmet', 1, 700, 2, 240, { power: -2, jobs: 8, pay: .06, coast: true, hub: true, cover: { transit: 9 }, tourism: 4 }),
  d('universite', 'Üniversite', 'University', 'Neredeyse bütün kente okul, üstüne kültür.', 'Schooling for almost the whole city, plus culture.', 'hizmet', 2, 2500, 6, 440, { power: -8, water: -5, jobs: 50, pay: .06, cover: { school: 14, culture: 8 }, tourism: 3 }),
  d('metro', 'Metro istasyonu', 'Metro station', 'Yerin altından gider: çok geniş alanda trafiği bitirir.', 'Goes underground and cuts traffic over a very wide area.', 'hizmet', 1, 1900, 4, 480, { power: -6, jobs: 12, pay: .06, hub: true, cover: { transit: 12 } }),
  d('hastane', 'Hastane', 'Hospital', 'Neredeyse bütün kente sağlık hizmeti.', 'Health care for almost the whole city.', 'hizmet', 2, 2100, 6, 420, { power: -8, water: -6, jobs: 50, pay: .03, cover: { health: 14 } }),

  d('park', 'Park', 'Park', 'Çevredeki herkesi mutlu eder.', 'Makes everyone nearby happy.', 'yesil', 1, 80, .3, 0, { water: -1, cover: { green: 4 }, clean: 1 }),
  d('oyunparki', 'Çocuk parkı', 'Playground', 'Kaydırak, salıncak ve çok gürültü. Yeşil ve kültür sayılır.', 'A slide, swings and lots of noise. Counts as green and culture.', 'yesil', 1, 200, .5, 45, { water: -1, cover: { green: 3, culture: 3 } }),
  d('koru', 'Koru', 'Grove', 'Boş araziyi yeniden ormana çevirir, havayı temizler.', 'Turns bare land back into forest and cleans the air.', 'yesil', 1, 55, .1, 25, { cover: { green: 2 }, clean: 3, free: true }),
  d('meydan', 'Meydan', 'Plaza', 'Kentin buluşma yeri. Kültür alanı sayılır.', 'The city\'s meeting place. Counts as culture.', 'yesil', 1, 300, .8, 70, { power: -1, cover: { culture: 5, green: 2 }, tourism: 2 }),
  d('kutuphane', 'Kütüphane', 'Library', 'Okul ve kültür alanını genişletir.', 'Extends schooling and culture.', 'yesil', 1, 580, 1.6, 160, { power: -2, jobs: 8, pay: .02, cover: { culture: 8, school: 5 } }),
  d('plaj', 'Halk plajı', 'Public beach', 'Kıyıda kurulur. Şezlong bedava, güneş de.', 'Built on the shore. Free loungers and free sun.', 'yesil', 1, 420, .8, 100, { water: -1, coast: true, cover: { green: 4, culture: 4 }, tourism: 8 }),
  d('sinema', 'Sinema', 'Cinema', 'Akşam olunca ışıkları yanar, kuyruk uzar.', 'When night falls the lights come on and the queue grows.', 'yesil', 1, 800, 1.8, 210, { power: -4, water: -1, jobs: 14, pay: .12, cover: { culture: 9 }, tourism: 4 }),
  d('kentparki', 'Kent parkı', 'Central park', 'Göletli büyük park. Çok geniş alana nefes.', 'A big park with a pond. A breath of air for miles.', 'yesil', 2, 950, 1.6, 230, { water: -4, cover: { green: 9, culture: 3 }, clean: 5, tourism: 5 }),
  d('stadyum', 'Stadyum', 'Stadium', 'Maç günü bütün kent burada.', 'On match day the whole city is here.', 'yesil', 2, 2750, 6, 480, { power: -8, water: -4, jobs: 30, pay: .1, cover: { culture: 15 }, tourism: 14 }),

  d('fener', 'Deniz feneri', 'Lighthouse', 'Geceleri denizi aydınlatır, turist çeker.', 'Lights the sea at night and draws tourists.', 'simge', 1, 650, .8, 100, { coast: true, unique: true, tourism: 12, cover: { culture: 6 }, free: true }),
  d('heykel', 'Dev Emu Heykeli', 'Giant Emu Statue', 'Altın kaplama. Boynu biraz uzun, bakışı biraz gururlu.', 'Gold plated. The neck is a bit long and the look a bit proud.', 'simge', 1, 880, .6, 160, { unique: true, tourism: 14, cover: { culture: 7 } }),
  d('saat', 'Saat kulesi', 'Clock tower', 'Kentin simgesi.', 'The symbol of the city.', 'simge', 1, 1120, 1, 220, { unique: true, tourism: 16, cover: { culture: 10 } }),
  d('balon', 'Balon Parkı', 'Balloon Park', 'Sıcak hava balonları kentin üstünde süzülür.', 'Hot-air balloons drift above the city.', 'simge', 2, 1900, 2, 340, { unique: true, tourism: 24, cover: { green: 5, culture: 8 } }),
  d('donmedolap', 'Dönme dolap', 'Ferris wheel', 'Işıl ışıl bir panayır yeri.', 'A sparkling fairground.', 'simge', 2, 2400, 3, 380, { unique: true, power: -6, tourism: 28, cover: { culture: 10, green: 4 } }),
  d('amfi', 'Antik Tiyatro', 'Ancient Theatre', 'İki bin yıllık taş basamaklar. Akustiği hâlâ kusursuz.', 'Two-thousand-year-old stone steps. The acoustics are still perfect.', 'simge', 2, 3000, 2, 450, { unique: true, tourism: 32, cover: { culture: 13 } }),
  d('akvaryum', 'Akvaryum', 'Aquarium', 'Kıyıda kurulur. Camın öte yanında bir balina seni izler.', 'Built on the shore. A whale watches you from behind the glass.', 'simge', 2, 3600, 5, 500, { unique: true, power: -8, water: -6, jobs: 24, pay: .1, coast: true, tourism: 38, cover: { culture: 10 } }),
  d('muze', 'Emu Müzesi', 'Emu Museum', 'Emuların bilinen ve bilinmeyen tarihi.', 'The known and unknown history of emus.', 'simge', 2, 4000, 5, 520, { unique: true, power: -6, water: -2, jobs: 24, pay: .1, tourism: 40, cover: { culture: 14 } }),
  d('kale', 'Emu Kalesi', 'Emu Castle', 'Surlar, burçlar ve rüzgârda dalgalanan bayraklar.', 'Walls, towers and flags in the wind.', 'simge', 2, 5250, 5, 750, { unique: true, tourism: 48, cover: { culture: 15 } }),
  d('uzay', 'Emu Uzay Üssü', 'Emu Space Base', 'Uçamayan kuşların en büyük hayali.', 'The greatest dream of flightless birds.', 'simge', 2, 11250, 12, 1400, { unique: true, power: -20, water: -6, jobs: 80, pay: .28, tourism: 80, cover: { culture: 12 } }),

  d('emuaile', 'Altın Emu Ailesi', 'Golden Emu Family', 'Anne önde, yavrular arkada. Kimse sıradan çıkmıyor.', 'Mother leads, the chicks follow. Nobody leaves the line.', 'simge', 1, 300, 0, 0, { vip: true, free: true }),
  d('gulbahce', 'Gül Bahçesi', 'Rose Garden', 'Dört renk gül, bir de fener. Koparmak yasak.', 'Roses in four colours and a lantern. No picking.', 'simge', 1, 300, 0, 0, { vip: true, free: true }),
  d('kameriye', 'Sedef Kameriye', 'Pearl Gazebo', 'Altın kubbeli, sekiz fenerli. Akşamları en güzel yer.', 'A golden dome and eight lanterns. The best spot at dusk.', 'simge', 1, 450, 0, 0, { vip: true, free: true }),
  d('kemer', 'Zafer Takı', 'Victory Arch', 'Kentin girişine yakışır. Tepesinde kim var, belli.', 'Fit for the city gates. You can guess who stands on top.', 'simge', 1, 600, 0, 0, { vip: true, free: true }),
  d('isikhavuz', 'Işıklı Havuz', 'Fountain of Lights', 'On iki fıskiye, gece renk renk yanar.', 'Twelve jets that glow in colour at night.', 'simge', 2, 900, 0, 0, { vip: true, free: true }),

  d('belediye', 'Belediye', 'Town hall', 'Kentin kalbi. Bütün yollar buradan başlar.', 'The heart of the city. All roads start here.', 'hizmet', 2, 0, 0, 1e9, { power: 10, water: 14, jobs: 10, pay: .05, cover: { culture: 3, shop: 4 }, unique: true }),
]
export const DEF: Record<string, Def> = Object.fromEntries(DEFS.map(x => [x.id, x]))

export const ROAD_COST = 10, AVENUE_COST = 32, BRIDGE_COST = 75, CLEAR_COST = 20
export const ROAD_CAP = 60, AVENUE_CAP = 220, AVENUE_UNLOCK = 60

/** Geliştirme: konut dışındaki yapılar iki kez yükselir. Etki, gider ve fiyat çarpanları seviyeye göre (0, 1, 2). */
export const UP_GAIN = [1, 1.5, 2.2], UP_KEEP = [1, 1.35, 1.8]
export const upgradable = (d: Def) => !d.cap && !d.vip && d.cost > 0 && d.id !== 'koru'
/** `lvl` seviyesinden bir üste çıkmanın fiyatı */
export const upCost = (d: Def, lvl: number) => lvl ? Math.max(2200, d.cost * 7) : Math.max(550, d.cost * 3)

export const CATS: { id: Cat; name: T2 }[] = [
  { id: 'yol', name: ['Yol', 'Roads'] }, { id: 'konut', name: ['Konut', 'Homes'] }, { id: 'is', name: ['İş', 'Jobs'] },
  { id: 'altyapi', name: ['Altyapı', 'Utilities'] }, { id: 'hizmet', name: ['Hizmet', 'Services'] },
  { id: 'yesil', name: ['Yaşam', 'Life'] }, { id: 'simge', name: ['Simge', 'Icons'] },
]
export const RANKS: { pop: number; name: T2 }[] = [
  { pop: 0, name: ['Köy', 'Village'] }, { pop: 60, name: ['Kasaba', 'Town'] }, { pop: 180, name: ['İlçe', 'District'] },
  { pop: 400, name: ['Şehir', 'City'] }, { pop: 900, name: ['Büyükşehir', 'Metropolis'] }, { pop: 1800, name: ['Megakent', 'Megacity'] },
  { pop: 3500, name: ['Emu Metropolü', 'Emu Metropolis'] }, { pop: 6000, name: ['Efsane Kent', 'Legendary City'] },
]
