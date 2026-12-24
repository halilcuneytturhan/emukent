import { Preferences } from '@capacitor/preferences'
import type { Save } from './sim/city'
import { MAPS } from './sim/maps'
import type { Daily } from './seviye'
export interface Settings { lang: 0 | 1; music: number; sfx: number; quality: 0 | 1 | 2; haptics: boolean; dayLock: boolean }
export interface Progress { stars: Record<string, number>; best: Record<string, number>; badges: string[]; last: string | null; tutorial: boolean; saves: Record<string, Save>; stats: { built: number; fires: number; cards: number }; vip: boolean; vault: number; tx: string[]; since: string; ad: { day: string; n: number; at: number }; xp: number; daily: Daily }
export const settings: Settings = { lang: 0, music: .6, sfx: .8, quality: 2, haptics: true, dayLock: false }
export const progress: Progress = { stars: {}, best: {}, badges: [], last: null, tutorial: false, saves: {}, stats: { built: 0, fires: 0, cards: 0 }, vip: false, vault: 0, tx: [], since: '', ad: { day: '', n: 0, at: 0 }, xp: 0, daily: { day: '', days: 0, jobs: [] } }
const read = async (k: string) => { try { const v = (await Preferences.get({ key: k })).value; return v ? JSON.parse(v) : null } catch { return null } }
export async function loadAll() {
  const s = await read('ayarlar'), p = await read('ilerleme')
  if (s) Object.assign(settings, s); else { settings.lang = (navigator.language || 'tr').toLowerCase().startsWith('tr') ? 0 : 1 }
  if (p) { Object.assign(progress, p); progress.stats = { built: 0, fires: 0, cards: 0, ...p.stats } }
  await Promise.all(MAPS.map(async m => { const v = await read('kent_' + m.id); if (v?.v === 1 && v.map === m.id) progress.saves[m.id] = v }))
}
const write = (k: string, v: unknown) => Preferences.set({ key: k, value: JSON.stringify(v) }).catch(() => {})
export const saveSettings = () => write('ayarlar', settings)
export const saveProgress = () => { const { saves: _, ...p } = progress; return write('ilerleme', p) }
export function saveCity(s: Save) { progress.saves[s.map] = s; progress.last = s.map; return Promise.all([write('kent_' + s.map, s), saveProgress()]) }
export function dropCity(id: string) { delete progress.saves[id]; if (progress.last === id) progress.last = Object.keys(progress.saves)[0] ?? null; void Preferences.remove({ key: 'kent_' + id }); return saveProgress() }
export async function wipe() { for (const m of MAPS) await Preferences.remove({ key: 'kent_' + m.id }); Object.assign(progress, { stars: {}, best: {}, badges: [], last: null, tutorial: false, saves: {}, stats: { built: 0, fires: 0, cards: 0 }, xp: 0, daily: { day: '', days: 0, jobs: [] } }); await saveProgress() }
export const totalStars = () => Object.values(progress.stars).reduce((a, b) => a + b, 0)
