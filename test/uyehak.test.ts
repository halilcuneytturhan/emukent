import { expect, it, vi } from 'vitest'
import { City } from '../src/sim/city'
import { DEFS, upgradable } from '../src/sim/defs'
import { buildTerrain, MAPS, rng, SEA } from '../src/sim/maps'
import { place } from '../src/sim/plan'
vi.mock('@capacitor/preferences', () => { const m = new Map<string, string>(); return { Preferences: { get: async ({ key }: { key: string }) => ({ value: m.get(key) ?? null }), set: async ({ key, value }: { key: string; value: string }) => { m.set(key, value) }, remove: async ({ key }: { key: string }) => { m.delete(key) } } } })
const decor = DEFS.filter(d => d.vip)
it('özel süsler yalnız üyede kurulur; üyelik bitince kurulmuş olan kalır, taşınır ve kayda girer', () => {
  const c = new City('koy', rng(1)); c.money = 1e5; expect(decor.length).toBe(5)
  for (const d of decor) { expect(c.unlocked(d.id), d.id).toBe(false); expect(c.check(d.id, c.map.hall[0] + 4, c.map.hall[1] + 4)).toBe('lock') }
  c.vip = true; for (const d of decor) { const p = place(c, d.id, ...c.map.hall); expect(p?.k, d.id).toBe('site'); if (p?.k === 'site') expect(c.place(d.id, ...p.at)).toBeTruthy() }
  const e = City.load(c.save(), rng(1)); expect(e.vip).toBe(false); expect(e.list.filter(b => decor.some(d => d.id === b.id)).length).toBe(5); const b = e.list.find(b => b.id === 'kemer')!
  let to: [number, number] | null = null; for (let i = 0; i < e.occ.length && !to; i++) { const x = i % e.n, y = (i / e.n) | 0; if (Math.abs(x - b.x) > 2 && !e.fits('kemer', x, y, b.uid)) to = [x, y] } expect(e.move(b, ...to!)).toBe(true)
})
it('süsler kente güç vermez: gelir, turizm, memnuniyet ve jüri değişmez', () => {
  const c = new City('koy', rng(1)); c.vip = true; c.money = 1e5; const p = place(c, 'ev', ...c.map.hall); if (p?.k === 'site') c.place('ev', ...p.at); for (let i = 0; i < 40; i++) c.tick(); c.measure(); const was = { ...c.s }
  for (const d of decor) { expect(upgradable(d)).toBe(false); const q = place(c, d.id, ...c.map.hall); if (q?.k === 'site') c.place(d.id, ...q.at) } c.measure(); expect([c.s.net, c.s.tourism, c.s.happy, c.s.clean, c.s.green]).toEqual([was.net, was.tourism, was.happy, was.clean, was.green])
})
it('üye olmayana süs görevi gelmez', () => { const c = new City('serbest', rng(5)); c.money = 1e6; c.peak = 800; for (let i = 0; i < 3000; i++) { c.tick(); for (const g of c.goals) if (g.k === 'build') expect(decor.some(d => d.id === g.id)).toBe(false) } })
it('çevrimdışı gelir üyede 8 saat birikir, ama katlanmaz', () => {
  const run = (sec: number, h: number) => { const c = new City('koy', rng(1)); c.s.net = 100; return c.offline(sec, h) }
  expect(run(7200, 8)).toBe(run(7200, 2)); expect(run(8 * 3600, 8)).toBeGreaterThan(run(8 * 3600, 2) * 1.5); expect(run(8 * 3600, 8)).toBeLessThan(run(8 * 3600, 2) * 3); expect(run(1e6, 8)).toBe(run(8 * 3600, 8)); expect(run(1e6, 2)).toBe(36000)
})
it('üç serbest kent ayrı haritadır ve ayrı kaydedilir', async () => {
  const { loadAll, progress, saveCity } = await import('../src/store'), free = MAPS.filter(m => m.sandbox); expect(free.map(m => !!m.vip)).toEqual([false, true, true]); expect(new Set(free.map(m => buildTerrain(m).join(''))).size).toBe(3)
  for (const [i, m] of free.entries()) { const land = buildTerrain(m).filter(l => l !== SEA).length; expect(land, m.id).toBeGreaterThan(1100); const c = new City(m.id, rng(1)); c.money = 1000 + i; await saveCity(c.save()) }
  progress.saves = {}; await loadAll(); expect(free.map(m => Math.floor(progress.saves[m.id].money))).toEqual([1000, 1001, 1002])
})
