import type { T2 } from '../i18n'
export const SEA = 0, SAND = 1, GRASS = 2, FOREST = 3, ROCK = 4
export type Goal =
  | { k: 'pop' | 'happy' | 'income' | 'clean' | 'flow' | 'green' | 'towers' | 'roads' | 'tourism' | 'upgrade'; n: number }
  | { k: 'build'; id: string; n: number }
export interface MapDef {
  id: string; name: T2; story: T2; n: number; seed: number; money: number; head: number
  theme: 'yaz' | 'guz' | 'kis' | 'tropik' | 'bozkir' | 'bahar'
  hall: [number, number]; land: (x: number, y: number, n: (x: number, y: number, s: number) => number) => number
  /** 1. aşamanın hedefleri; `more` 2. ve 3. aşama. Her aşama jüriyle biter ve bir yıldız verir. */
  goals: Goal[]; more?: [Goal[], Goal[]]; pre?: { id: string; x: number; y: number }[]; need: number; tutorial?: boolean; sandbox?: boolean; /** Başkan Üyeliği'nin serbest kentleri */ vip?: boolean
  /** yanardağın krateri (karo) */
  crater?: [number, number]
}
export function rng(seed: number) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
export function noise(seed: number) {
  const h = (x: number, y: number) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
  const v = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, w = y - j; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - w) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * w }
  return (x: number, y: number, s: number) => v(x / s, y / s) * .65 + v(x / s * 2.1 + 7, y / s * 2.1 + 3) * .35
}
// land(): >0 kara, 0–1 arası; >1 dağ, 2+ orman ağırlığı ayrı gürültüden gelir
const blob = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => 1 - Math.hypot((x - cx) / rx, (y - cy) / ry)

/** Haritalar küçük ölçekle çizilir, bu oranda büyütülür (kullanıcı isteği: önce kenarı 1,5 kat, sonra arazisi 2 kat). Hazır yapılar belediyeye göre yerinde kalır. */
const WIDE = Math.SQRT2
function grow(m: MapDef, K = 1.5 * WIDE): MapDef {
  const hall = m.hall.map(v => Math.round(v * K)) as [number, number]
  return { ...m, n: Math.round(m.n * K), hall, land: (x, y, n) => m.land(x / K, y / K, n), pre: m.pre?.map(p => ({ ...p, x: p.x - m.hall[0] + hall[0], y: p.y - m.hall[1] + hall[1] })) }
}
export const MAPS: MapDef[] = [
  grow({
    id: 'koy', name: ['Martı Koyu', 'Seagull Bay'], theme: 'yaz', n: 22, seed: 11, money: 750, head: 0, need: 0, tutorial: true, hall: [10, 10],
    story: ['Küçük bir koy, büyük bir hayal. İlk kentini burada kuruyorsun.', 'A small bay and a big dream. Your first city starts here.'],
    land: (x, y, n) => Math.max(blob(x, y, 11, 10, 10.5, 9.5) + (n(x, y, 5) - .5) * .5, -1) - Math.max(0, blob(x, y, 13, 20, 5.5, 6)) * 1.6,
    goals: [{ k: 'pop', n: 30 }, { k: 'build', id: 'park', n: 2 }, { k: 'pop', n: 220 }, { k: 'build', id: 'okul', n: 1 }, { k: 'build', id: 'kafe', n: 1 }, { k: 'happy', n: 68 }, { k: 'pop', n: 600 }],
    more: [
      [{ k: 'pop', n: 800 }, { k: 'upgrade', n: 6 }, { k: 'build', id: 'itfaiye', n: 1 }, { k: 'build', id: 'meydan', n: 1 }, { k: 'towers', n: 8 }, { k: 'pop', n: 1150 }],
      [{ k: 'build', id: 'fener', n: 1 }, { k: 'upgrade', n: 18 }, { k: 'build', id: 'saat', n: 1 }, { k: 'tourism', n: 90 }, { k: 'towers', n: 20 }, { k: 'pop', n: 1900 }],
    ],
  }),
  grow({
    id: 'vadi', name: ['Çamlı Vadi', 'Pine Valley'], theme: 'guz', n: 24, seed: 23, money: 900, head: 40, need: 1, hall: [7, 11],
    story: ['Kenti ikiye bölen bir ırmak var. Köprüleri kur, ormana dokunurken iki kez düşün.', 'A river splits the land. Build bridges, and think twice before touching the forest.'],
    land: (x, y, n) => { const r = Math.abs(x - 13 - Math.sin(y * .42) * 2.3); let v = Math.min(blob(x, y, 12, 12, 13, 12.5) + (n(x, y, 6) - .4) * .5, 1); if (r < 1.15) v = -.3; if (x > 18 && y < 9 && n(x, y, 4) > .36 && v > .15) v = 2; return v },
    goals: [{ k: 'roads', n: 30 }, { k: 'pop', n: 180 }, { k: 'green', n: 60 }, { k: 'build', id: 'ciftlik', n: 1 }, { k: 'build', id: 'durak', n: 2 }, { k: 'pop', n: 650 }, { k: 'happy', n: 70 }],
    more: [
      [{ k: 'pop', n: 800 }, { k: 'upgrade', n: 9 }, { k: 'build', id: 'klinik', n: 2 }, { k: 'towers', n: 14 }, { k: 'income', n: 60 }, { k: 'pop', n: 1350 }],
      [{ k: 'build', id: 'universite', n: 1 }, { k: 'upgrade', n: 27 }, { k: 'build', id: 'heykel', n: 1 }, { k: 'tourism', n: 150 }, { k: 'towers', n: 32 }, { k: 'pop', n: 2600 }],
    ],
  }),
  grow({
    id: 'ada', name: ['Rüzgârlı Adalar', 'Windy Isles'], theme: 'tropik', n: 26, seed: 37, money: 1200, head: 120, need: 3, hall: [8, 9],
    story: ['Üç ada, tek kent. Turist çek, ama denizi kirletme.', 'Three islands, one city. Attract tourists without spoiling the sea.'],
    land: (x, y, n) => Math.max(blob(x, y, 8, 8.5, 6.8, 6.6), blob(x, y, 20, 8.5, 4.6, 5.8), blob(x, y, 15, 20, 8, 4.4)) + (n(x, y, 4) - .5) * .22,
    goals: [{ k: 'build', id: 'fener', n: 1 }, { k: 'build', id: 'plaj', n: 1 }, { k: 'build', id: 'otel', n: 1 }, { k: 'pop', n: 380 }, { k: 'tourism', n: 70 }, { k: 'clean', n: 85 }, { k: 'pop', n: 850 }],
    more: [
      [{ k: 'build', id: 'marina', n: 1 }, { k: 'pop', n: 1200 }, { k: 'upgrade', n: 12 }, { k: 'build', id: 'balik', n: 3 }, { k: 'tourism', n: 220 }, { k: 'pop', n: 1800 }],
      [{ k: 'build', id: 'donmedolap', n: 1 }, { k: 'upgrade', n: 33 }, { k: 'build', id: 'akvaryum', n: 1 }, { k: 'towers', n: 38 }, { k: 'tourism', n: 400 }, { k: 'pop', n: 3200 }],
    ],
  }),
  grow({
    id: 'liman', name: ['Eski Liman', 'Old Harbour'], theme: 'bozkir', n: 26, seed: 53, money: 2600, head: 200, need: 5, hall: [12, 12],
    story: ['Bacalar tütüyor, halk mutsuz. Eski sanayi limanını yeniden yaşanır kıl.', 'Chimneys smoke and people are unhappy. Make the old industrial harbour liveable again.'],
    land: (x, y, n) => { let v = Math.min(1, (20.5 - y) * .22 + (n(x, y, 5) - .5) * .9); if (x < 1 || x > 24 || y < 1) v = Math.min(v, -.2); if (y > 14 && x > 8 && x < 11) v = -.4; if (y < 5 && x > 15 && n(x, y, 4) > .4 && v > 0) v = 2; return v },
    pre: [{ id: 'termik', x: 14, y: 9 }, { id: 'fabrika', x: 10, y: 9 }, { id: 'fabrika', x: 16, y: 11 }, { id: 'ev', x: 11, y: 15 }, { id: 'ev', x: 14, y: 15 }, { id: 'ev', x: 15, y: 15 }, { id: 'ev', x: 16, y: 15 }, { id: 'ev', x: 10, y: 11 }, { id: 'ev', x: 9, y: 11 }, { id: 'sukulesi', x: 18, y: 15 }],
    goals: [{ k: 'build', id: 'geridonusum', n: 2 }, { k: 'pop', n: 400 }, { k: 'clean', n: 80 }, { k: 'build', id: 'pazar', n: 1 }, { k: 'flow', n: 75 }, { k: 'towers', n: 7 }, { k: 'pop', n: 1000 }],
    more: [
      [{ k: 'build', id: 'dalga', n: 2 }, { k: 'pop', n: 1400 }, { k: 'upgrade', n: 15 }, { k: 'build', id: 'hastane', n: 1 }, { k: 'clean', n: 85 }, { k: 'towers', n: 20 }, { k: 'pop', n: 2100 }],
      [{ k: 'build', id: 'ofis', n: 4 }, { k: 'upgrade', n: 39 }, { k: 'build', id: 'muze', n: 1 }, { k: 'income', n: 250 }, { k: 'towers', n: 45 }, { k: 'pop', n: 3700 }],
    ],
  }),
  grow({
    id: 'yayla', name: ['Karlı Yayla', 'Snowy Plateau'], theme: 'kis', n: 26, seed: 71, money: 2600, head: 280, need: 8, hall: [11, 13],
    story: ['Arazi dar, kış uzun. Enerjiyi ve her karış toprağı iyi kullan.', 'Land is scarce and winter is long. Use your energy and every inch of ground well.'],
    land: (x, y, n) => { let v = Math.min(1, blob(x, y, 13, 13, 13.4, 13) + (n(x, y, 6) - .35) * .5); if (v > .1 && n(x + 40, y, 5) > .56 && Math.hypot(x - 12, y - 14) > 4) v = 2; if (blob(x, y, 18, 18, 3.4, 2.6) > 0) v = -.3; return v },
    goals: [{ k: 'build', id: 'gunes', n: 2 }, { k: 'pop', n: 450 }, { k: 'towers', n: 10 }, { k: 'build', id: 'sinema', n: 1 }, { k: 'income', n: 50 }, { k: 'happy', n: 72 }, { k: 'pop', n: 1050 }],
    more: [
      [{ k: 'build', id: 'biyogaz', n: 2 }, { k: 'pop', n: 1250 }, { k: 'upgrade', n: 16 }, { k: 'build', id: 'kutuphane', n: 2 }, { k: 'income', n: 110 }, { k: 'towers', n: 20 }, { k: 'pop', n: 1550 }],
      [{ k: 'build', id: 'metro', n: 2 }, { k: 'upgrade', n: 40 }, { k: 'build', id: 'amfi', n: 1 }, { k: 'tourism', n: 280 }, { k: 'towers', n: 30 }, { k: 'pop', n: 2000 }],
    ],
  }),
  grow({
    id: 'gol', name: ['Nilüfer Gölü', 'Waterlily Lake'], theme: 'bahar', n: 40, seed: 113, money: 2600, head: 340, need: 11, hall: [19, 29],
    story: ['Kentin ortasında dev bir göl var. Kıyısını plajla, marinayla ve balonlarla doldur.', 'A huge lake sits in the middle. Fill its shore with beaches, a marina and balloons.'],
    land: (x, y, n) => { let v = Math.min(1, blob(x, y, 20, 20, 20.5, 19.5) + (n(x, y, 8) - .4) * .5); const lake = blob(x, y, 20, 17, 9.5, 6.5) + (n(x, y, 5) - .5) * .4; if (lake > 0) v = blob(x, y, 22, 17, 2.6, 2.2) > 0 ? .6 : -.3; return v },
    goals: [{ k: 'build', id: 'plaj', n: 2 }, { k: 'pop', n: 600 }, { k: 'build', id: 'balon', n: 1 }, { k: 'clean', n: 85 }, { k: 'build', id: 'marina', n: 1 }, { k: 'tourism', n: 90 }, { k: 'pop', n: 1200 }],
    more: [
      [{ k: 'build', id: 'otel', n: 2 }, { k: 'pop', n: 1500 }, { k: 'upgrade', n: 18 }, { k: 'build', id: 'kentparki', n: 2 }, { k: 'tourism', n: 320 }, { k: 'pop', n: 2200 }],
      [{ k: 'build', id: 'donmedolap', n: 1 }, { k: 'upgrade', n: 48 }, { k: 'build', id: 'teknopark', n: 2 }, { k: 'towers', n: 48 }, { k: 'tourism', n: 650 }, { k: 'pop', n: 3700 }],
    ],
  }, WIDE),
  {
    id: 'volkan', name: ['Uyuyan Yanardağ', 'Sleeping Volcano'], theme: 'tropik', n: 59, seed: 149, crater: [30, 24], money: 2800, head: 420, need: 14, hall: [27, 45],
    story: ['Ada güzel, ortasında bir yanardağ var. Uyuyor, sen de sessizce kur.', 'A lovely island with a volcano in the middle. It is asleep, so build quietly.'],
    land: (x, y, n) => { let v = Math.min(1, blob(x, y, 29.7, 29.7, 29, 28.3) + (n(x, y, 8.5) - .45) * .4); if (blob(x, y, 30, 24, 8.5, 7.5) + (n(x, y, 4) - .5) * .5 > 0) v = 2; return v },
    goals: [{ k: 'build', id: 'dalga', n: 2 }, { k: 'pop', n: 700 }, { k: 'green', n: 55 }, { k: 'build', id: 'universite', n: 1 }, { k: 'flow', n: 75 }, { k: 'towers', n: 12 }, { k: 'pop', n: 1350 }],
    more: [
      [{ k: 'build', id: 'gunes', n: 2 }, { k: 'pop', n: 1650 }, { k: 'upgrade', n: 20 }, { k: 'income', n: 150 }, { k: 'towers', n: 28 }, { k: 'pop', n: 2300 }],
      [{ k: 'build', id: 'kale', n: 1 }, { k: 'upgrade', n: 51 }, { k: 'build', id: 'metro', n: 2 }, { k: 'tourism', n: 450 }, { k: 'towers', n: 42 }, { k: 'pop', n: 3300 }],
    ],
  },
  grow({
    id: 'vaha', name: ['Altın Vaha', 'Golden Oasis'], theme: 'bozkir', n: 44, seed: 173, money: 3000, head: 500, need: 17, hall: [21, 27],
    story: ['Bozkırın ortasında bir avuç su. Çiftliklerle doyur, çarşılarla zenginleştir.', 'A handful of water in the middle of the steppe. Feed it with farms and enrich it with markets.'],
    land: (x, y, n) => { let v = Math.min(1, blob(x, y, 22, 22, 24, 23) + (n(x, y, 7) - .35) * .5); if (blob(x, y, 22, 18, 5, 3.6) + (n(x, y, 4) - .5) * .5 > 0) v = -.3; if (Math.hypot(x - 22, y - 23) > 14 && n(x + 60, y, 6) > .6 && v > .2) v = 2; return v },
    goals: [{ k: 'build', id: 'ciftlik', n: 3 }, { k: 'pop', n: 850 }, { k: 'build', id: 'aritma', n: 2 }, { k: 'build', id: 'avm', n: 1 }, { k: 'income', n: 90 }, { k: 'happy', n: 74 }, { k: 'pop', n: 1650 }],
    more: [
      [{ k: 'build', id: 'pazar', n: 3 }, { k: 'pop', n: 2050 }, { k: 'upgrade', n: 24 }, { k: 'build', id: 'balon', n: 1 }, { k: 'income', n: 190 }, { k: 'pop', n: 2900 }],
      [{ k: 'build', id: 'teknopark', n: 3 }, { k: 'upgrade', n: 60 }, { k: 'build', id: 'muze', n: 1 }, { k: 'tourism', n: 700 }, { k: 'towers', n: 55 }, { k: 'pop', n: 4700 }],
    ],
  }, WIDE),
  grow({
    id: 'baskent', name: ['Emu Başkent', 'Emu Capital'], theme: 'bahar', n: 32, seed: 97, money: 4500, head: 560, need: 20, hall: [15, 15],
    story: ['Jürinin son sınavı: emuların başkentini sen planlıyorsun.', 'The jury\'s final exam: you are planning the emu capital.'],
    land: (x, y, n) => { let v = Math.min(1, blob(x, y, 16, 16, 16.4, 15.6) + (n(x, y, 7) - .4) * .55); const r = Math.abs(y - 20 - Math.sin(x * .36) * 1.8); if (r < 1) v = -.3; if (x < 10 && y < 9 && v > .2 && n(x, y, 4) > .4) v = 2; return v },
    goals: [{ k: 'pop', n: 900 }, { k: 'build', id: 'muze', n: 1 }, { k: 'build', id: 'stadyum', n: 1 }, { k: 'towers', n: 24 }, { k: 'build', id: 'metro', n: 1 }, { k: 'flow', n: 75 }, { k: 'happy', n: 75 }, { k: 'pop', n: 2300 }],
    more: [
      [{ k: 'pop', n: 2800 }, { k: 'upgrade', n: 30 }, { k: 'build', id: 'universite', n: 2 }, { k: 'build', id: 'kale', n: 1 }, { k: 'income', n: 250 }, { k: 'towers', n: 38 }, { k: 'pop', n: 3700 }],
      [{ k: 'build', id: 'metro', n: 4 }, { k: 'upgrade', n: 74 }, { k: 'build', id: 'uzay', n: 1 }, { k: 'tourism', n: 900 }, { k: 'towers', n: 64 }, { k: 'pop', n: 4700 }],
    ],
  }),
  grow({
    id: 'serbest', name: ['Serbest Kent', 'Free City'], theme: 'yaz', n: 34, seed: 131, money: 5000, head: 1e8, need: 0, sandbox: true, hall: [16, 16],
    story: ['Bütün yapılar açık. Görevleri yap, altın kazan ya da keyfine göre kur.', 'Everything is unlocked. Take on tasks for gold, or just build as you like.'],
    land: (x, y, n) => { let v = Math.max(blob(x, y, 15, 16, 14.5, 13), blob(x, y, 28, 26, 5, 6)) + (n(x, y, 6) - .42) * .6; if (v > .25 && x > 20 && y < 11 && n(x, y, 4) > .42) v = 2; return Math.min(v, 2) },
    goals: [],
  }),
  grow({
    id: 'serbest2', name: ['Kış Kenti', 'Winter City'], theme: 'kis', n: 34, seed: 211, money: 5000, head: 1e8, need: 0, sandbox: true, vip: true, hall: [15, 20],
    story: ['Donmayan bir körfez, karlı tepeler, bol çam. Bütün yapılar açık.', 'A bay that never freezes, snowy hills and plenty of pines. Everything is unlocked.'],
    land: (x, y, n) => { let v = Math.max(blob(x, y, 16, 17, 15.5, 15), .1 - Math.hypot(x - 30, y - 30) / 9) + (n(x, y, 6) - .42) * .55; v = Math.min(v, Math.hypot((x - 25) / 7, (y - 21) / 5) - .75); if (v > .3 && y < 10 && n(x, y, 4) > .4) v = 2; return Math.min(v, 2) },
    goals: [],
  }),
  grow({
    id: 'serbest3', name: ['Mercan Adaları', 'Coral Isles'], theme: 'tropik', n: 36, seed: 263, money: 5000, head: 1e8, need: 0, sandbox: true, vip: true, hall: [15, 18],
    story: ['Bir büyük ada, çevresinde üç küçük ada. Köprüleri sen çizersin, bütün yapılar açık.', 'One big island with three small ones around it. You draw the bridges; everything is unlocked.'],
    land: (x, y, n) => { let v = Math.max(blob(x, y, 15, 18, 11.5, 11), blob(x, y, 30.5, 9, 4.6, 5.4), blob(x, y, 30, 26, 5, 5.6), blob(x, y, 9, 4, 6, 3.2)) + (n(x, y, 6) - .45) * .35; if (v > .55 && x < 12 && n(x, y, 4) > .5) v = 2; return Math.min(v, 2) },
    goals: [],
  }),
]
export function buildTerrain(m: MapDef): Uint8Array {
  const N = m.n, f = noise(m.seed), g = noise(m.seed + 999), out = new Uint8Array(N * N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const edge = Math.min(x, y, N - 1 - x, N - 1 - y)
    let v = m.land(x, y, f); if (edge === 0) v = -1
    const nearHall = Math.max(Math.abs(x - m.hall[0]), Math.abs(y - m.hall[1])) < 4
    if (v >= 2) out[y * N + x] = nearHall ? GRASS : ROCK
    else if (v > .02) out[y * N + x] = g(x, y, 4.5) > (m.id === 'vadi' ? .5 : .62) && !nearHall ? FOREST : GRASS
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; if (out[i] !== GRASS && out[i] !== FOREST) continue
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (out[(y + b) * N + x + a] === SEA) out[i] = SAND
  }
  return out
}
