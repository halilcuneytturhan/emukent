import type { T2 } from '../i18n'

export type ModK = 'happy' | 'income' | 'tour' | 'clean' | 'traffic'
/** money nüfusla ölçeklenir; mods: süreli etkiler (t = saniye). */
export interface Effect { money?: number; mods?: { k: ModK; v: number; t: number }[] }
export interface Card { id: string; who: 'beton' | 'yesim' | 'nuket' | 'halk'; min?: number; title: T2; text: T2; a: T2; ea: Effect; b: T2; eb: Effect }

const h = (v: number, t = 90) => ({ k: 'happy' as const, v, t })
const inc = (v: number, t = 90) => ({ k: 'income' as const, v, t })
const tour = (v: number, t = 120) => ({ k: 'tour' as const, v, t })
const cl = (v: number, t = 120) => ({ k: 'clean' as const, v, t })
const tr = (v: number, t = 90) => ({ k: 'traffic' as const, v, t })

export const CARDS: Card[] = [
  { id: 'simit', who: 'halk', title: ['Simit krizi', 'The bagel crisis'], text: ['Fırıncılar simide zam istiyor. Halk pencerelerden tencere çalıyor.', 'Bakers want to raise bagel prices. People are banging pots at their windows.'],
    a: ['Simidi destekle', 'Subsidise bagels'], ea: { money: -120, mods: [h(6)] }, b: ['Zam gelsin', 'Allow the rise'], eb: { mods: [inc(.12), h(-4)] } },
  { id: 'marti', who: 'nuket', title: ['Martı çetesi', 'Seagull gang'], text: ['Martılar turistlerin dondurmasını çalıyor. Liderleri "Kaptan Gaga" aranıyor.', 'Seagulls keep stealing ice cream from tourists. Their boss "Captain Beak" is wanted.'],
    a: ['Dondurma bekçisi tut', 'Hire ice cream guards'], ea: { money: -90, mods: [tour(.25)] }, b: ['Martıları maskot yap', 'Make them mascots'], eb: { mods: [h(3), tour(-.1)] } },
  { id: 'cam', who: 'yesim', title: ['Yaşlı çınar', 'The old plane tree'], text: ['300 yaşındaki çınarın dalı bir otoparkın üstüne düşmek üzere.', 'A branch of a 300-year-old plane tree is about to drop onto a car park.'],
    a: ['Çınarı koru', 'Protect the tree'], ea: { money: -110, mods: [h(4), cl(1)] }, b: ['Otoparkı büyüt', 'Expand the car park'], eb: { money: 90, mods: [h(-4), tr(.15)] } },
  { id: 'reklam', who: 'beton', title: ['Dev reklam panosu', 'Giant billboard'], text: ['Bir şampuan markası belediye binasını baştan aşağı kaplamak istiyor.', 'A shampoo brand wants to wrap the entire town hall.'],
    a: ['Kaplasın', 'Let them'], ea: { money: 260, mods: [h(-5)] }, b: ['Bina bize yeter', 'No thanks'], eb: { mods: [h(3)] } },
  { id: 'bisiklet', who: 'yesim', title: ['Bisiklet haftası', 'Bike week'], text: ['Emular pedala yetişmekte zorlanıyor ama hevesleri büyük.', 'Emus struggle to reach the pedals, but they are keen.'],
    a: ['Yolları bisiklete aç', 'Open the roads to bikes'], ea: { mods: [tr(-.3), inc(-.06)] }, b: ['Bir tur atsınlar yeter', 'One lap is enough'], eb: { mods: [h(2)] } },
  { id: 'festival', who: 'halk', title: ['Kültür festivali', 'Culture festival'], text: ['Üç gün müzik, dans ve tartışmalı bir emu operası.', 'Three days of music, dance and one controversial emu opera.'],
    a: ['Perde açılsın', 'Raise the curtain'], ea: { money: -180, mods: [h(7), tour(.4)] }, b: ['Bu yıl olmasın', 'Not this year'], eb: { mods: [h(-2)] } },
  { id: 'balina', who: 'nuket', title: ['Koyda balina', 'Whale in the bay'], text: ['Bir balina koya girdi, keyfi yerinde. Teknelerin değil.', 'A whale has entered the bay and is enjoying itself. The boats are not.'],
    a: ['Tekneleri durdur', 'Stop the boats'], ea: { mods: [tour(.5), inc(-.1)] }, b: ['Kibarca uğurla', 'Politely see it off'], eb: { money: -60, mods: [h(-1)] } },
  { id: 'gece', who: 'beton', title: ['Gece mesaisi', 'Night shift'], text: ['Atölyeler geceleri de çalışmak istiyor. Çekiç sesi ninni sayılır mı?', 'Workshops want to run at night. Does hammering count as a lullaby?'],
    a: ['İzin ver', 'Allow it'], ea: { mods: [inc(.2), h(-6)] }, b: ['Kent uyusun', 'Let the city sleep'], eb: { mods: [h(3)] } },
  { id: 'heykel', who: 'halk', title: ['Adınıza heykel', 'A statue of you'], text: ['Halk heykelinizi dikmek istiyor. Taslakta boynunuz biraz uzun.', 'People want to build your statue. The neck looks a bit long in the draft.'],
    a: ['Dikilsin!', 'Build it!'], ea: { money: -150, mods: [tour(.2), h(-2)] }, b: ['Parasıyla bank yapın', 'Buy benches instead'], eb: { money: -60, mods: [h(4)] } },
  { id: 'cop', who: 'yesim', title: ['Sahil temizliği', 'Beach clean-up'], text: ['Okullar kumsalı temizlemek için gönüllü. Öğretmenler pek değil.', 'Schools volunteered to clean the beach. Teachers, less so.'],
    a: ['Ekipman yolla', 'Send equipment'], ea: { money: -70, mods: [cl(2), tour(.15)] }, b: ['Dersler aksamasın', 'Keep them in class'], eb: { mods: [cl(-1)] } },
  { id: 'taksi', who: 'nuket', title: ['Taksiciler toplantıda', 'Taxi drivers meeting'], text: ['"Kısa mesafe yok" tabelası asmak istiyorlar.', 'They want to put up "no short trips" signs.'],
    a: ['Kesinlikle hayır', 'Absolutely not'], ea: { mods: [h(4), tr(.1)] }, b: ['Bir hafta denesinler', 'Try it for a week'], eb: { money: 110, mods: [h(-5), tr(-.1)] } },
  { id: 'film', who: 'halk', title: ['Film seti', 'Film set'], text: ['Ünlü bir yönetmen "Son Emu Bükücü" için ana yolu kapatmak istiyor.', 'A famous director wants to close the main road for "The Last Emubender".'],
    a: ['Motor!', 'Action!'], ea: { money: 200, mods: [tr(.35, 60), tour(.2)] }, b: ['Yol halkındır', 'The road is for people'], eb: { mods: [h(2)] } },
  { id: 'kedi', who: 'halk', title: ['Kediler meclisi', 'The cats\' council'], text: ['Kediler belediye merdivenini işgal etti. Talepleri: güneş ve mama.', 'Cats have occupied the town hall steps. Demands: sun and food.'],
    a: ['Mama köşesi kur', 'Set up food corners'], ea: { money: -80, mods: [h(6)] }, b: ['Merdiveni paylaş', 'Share the steps'], eb: { mods: [h(2), inc(-.03)] } },
  { id: 'maden', who: 'beton', min: 120, title: ['Maden teklifi', 'Mining offer'], text: ['Bir şirket tepenin altında bakır bulmuş. Tepeyi de istiyor.', 'A company found copper under the hill. They want the hill too.'],
    a: ['Kazsınlar', 'Let them dig'], ea: { money: 420, mods: [cl(-3, 150), h(-4)] }, b: ['Tepe yerinde kalsın', 'The hill stays'], eb: { mods: [h(4), cl(1)] } },
  { id: 'maas', who: 'nuket', min: 100, title: ['Kaptanlar zam istiyor', 'Captains want a rise'], text: ['Vapur ve otobüs kaptanları kornaya basarak pazarlık ediyor.', 'Ferry and bus captains are negotiating with their horns.'],
    a: ['Anlaş', 'Agree'], ea: { money: -160, mods: [tr(-.2), h(2)] }, b: ['Kulak tıkacı dağıt', 'Hand out earplugs'], eb: { money: -20, mods: [h(-5), tr(.15)] } },
  { id: 'yarisma', who: 'halk', title: ['En uzun boyun yarışması', 'Longest neck contest'], text: ['Komşu kentten bir zürafa da başvurdu. İtirazlar var.', 'A giraffe from the next town has also applied. There are objections.'],
    a: ['Zürafa da yarışsın', 'Let the giraffe in'], ea: { mods: [tour(.3), h(-2)] }, b: ['Yalnız emular', 'Emus only'], eb: { mods: [h(4)] } },
  { id: 'yagmur', who: 'yesim', title: ['Yağmur hasadı', 'Rain harvest'], text: ['Çatılara yağmur fıçısı koyalım diyorlar. Fıçılar şimdiden dekoratif.', 'They want rain barrels on every roof. The barrels are already decorative.'],
    a: ['Fıçı dağıt', 'Give out barrels'], ea: { money: -130, mods: [cl(2), h(3)] }, b: ['Fıçılar satılsın', 'Sell the barrels'], eb: { money: 90 } },
  { id: 'kira', who: 'beton', min: 150, title: ['Kiralar uçtu', 'Rents are flying'], text: ['Ev sahipleri memnun, kiracılar valizde.', 'Landlords are happy; tenants are packing.'],
    a: ['Kira tavanı koy', 'Cap the rents'], ea: { mods: [h(7), inc(-.12)] }, b: ['Piyasa bilir', 'Leave it to the market'], eb: { mods: [inc(.14), h(-6)] } },
  { id: 'elektrikli', who: 'yesim', min: 150, title: ['Elektrikli araçlar', 'Electric cars'], text: ['Sessiz, temiz ve arkadan gelince ödü koparıyor.', 'Quiet, clean and terrifying when they sneak up on you.'],
    a: ['Teşvik ver', 'Offer grants'], ea: { money: -220, mods: [cl(3, 180), h(2)] }, b: ['Kornası olsun', 'Just add a horn'], eb: { mods: [h(1)] } },
  { id: 'bayram', who: 'halk', title: ['Bayram hazırlığı', 'Holiday preparations'], text: ['Bütün kent misafirliğe gidecek. Aynı anda. Aynı yoldan.', 'The whole city is going visiting. At once. On the same road.'],
    a: ['Toplu taşıma bedava', 'Free public transport'], ea: { money: -140, mods: [h(6), tr(-.25)] }, b: ['Şeker dağıt yeter', 'Just hand out sweets'], eb: { money: -40, mods: [h(3), tr(.2)] } },
  { id: 'define', who: 'nuket', title: ['Batık haritası', 'Shipwreck map'], text: ['Balıkçı ağından eski bir harita çıktı. X işareti otoparkın tam ortasında.', 'A fisherman netted an old map. The X is right in the middle of the car park.'],
    a: ['Kazı başlasın', 'Start digging'], ea: { money: -100, mods: [tour(.45, 150)] }, b: ['Haritayı müzeye sat', 'Sell it to a museum'], eb: { money: 170 } },
  { id: 'wifi', who: 'beton', min: 200, title: ['Bedava internet', 'Free internet'], text: ['Meydanlarda internet olsun mu? Güvercinler de bağlanmış.', 'Free internet in the squares? The pigeons are already online.'],
    a: ['Bağlansın herkes', 'Connect everyone'], ea: { money: -200, mods: [h(4), inc(.1)] }, b: ['Güvercinler yeter', 'Pigeons only'], eb: { mods: [h(-2)] } },
  { id: 'gokdelen', who: 'beton', min: 300, title: ['Rekor denemesi', 'Record attempt'], text: ['Prof. Beton dünyanın en uzun çatı antenini önerdi. Bina kısa ama anten uzun.', 'Prof. Beton proposes the world\'s tallest rooftop antenna. Short building, long antenna.'],
    a: ['Göğe kadar', 'To the sky'], ea: { money: -260, mods: [tour(.35), inc(.08)] }, b: ['Televizyon çekiyor zaten', 'The TV works fine'], eb: { mods: [h(2)] } },
  { id: 'koku', who: 'halk', title: ['Gizemli koku', 'A mysterious smell'], text: ['Kentte bir koku var. Uzmanlar ikiye bölündü: peynir mi, çorap mı?', 'There is a smell in town. Experts are divided: cheese or socks?'],
    a: ['Peynir festivali yap', 'Hold a cheese festival'], ea: { money: -90, mods: [tour(.3), cl(-1)] }, b: ['Havalandır', 'Air it out'], eb: { money: -50, mods: [cl(2)] } },
  { id: 'okuma', who: 'yesim', title: ['Kitap kurtları', 'Bookworms'], text: ['Kütüphane kuyruğu kaldırıma taştı. Kimse şikâyetçi değil, herkes okuyor.', 'The library queue spills into the street. Nobody minds; they are all reading.'],
    a: ['Gezici kütüphane al', 'Buy a mobile library'], ea: { money: -130, mods: [h(6, 120)] }, b: ['Kuyruğa sandalye koy', 'Put chairs in the queue'], eb: { money: -30, mods: [h(3)] } },
  { id: 'emuduz', who: 'halk', title: ['Düz emu derneği', 'The Flat Emu Society'], text: ['Dernek, haritanın kenarından düşülebileceğini savunuyor ve korkuluk istiyor.', 'The society claims you can fall off the edge of the map and demands a railing.'],
    a: ['Korkuluk yap', 'Build a railing'], ea: { money: -100, mods: [tour(.2), h(2)] }, b: ['Tekne turu hediye et', 'Give them a boat tour'], eb: { money: -40, mods: [h(1)] } },
]
