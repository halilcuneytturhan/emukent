import { beforeEach, expect, it, vi } from 'vitest'
vi.mock('../src/audio', () => ({ suspend() {}, resume() {}, play() {} }))
import * as gelir from '../src/gelir'
import { progress } from '../src/store'
const game = { playing: true, paused: false, city: { money: 0, s: { net: 1 } }, save: async () => {} }
vi.stubGlobal('document', { createElement: () => ({ remove() {} }), body: { append() {} } })
beforeEach(async () => { Object.assign(progress, { vip: false, vault: 0, tx: [], ad: { day: '', n: 0, at: 0 }, stars: {}, tutorial: true }); game.playing = true; game.city.money = 0; await gelir.init(game as never) })
it('altın paketi açık kente, kent yoksa kumbaraya girer', async () => {
  await gelir.buy(gelir.PACKS[0].id); expect(game.city.money).toBe(3000)
  game.playing = false; await gelir.buy(gelir.PACKS[1].id); expect([game.city.money, progress.vault]).toEqual([3000, 12000])
})
it('destek altını üyeye de yalnız reklamla gelir', async () => {
  await gelir.buy(gelir.MONTH); expect(progress.vip).toBe(true); const ad = vi.spyOn(document, 'createElement'); expect(await gelir.support()).toBe(120); expect(ad).toHaveBeenCalledTimes(1); ad.mockRestore()
})
it('bölüm arası reklam üyeye çıkmaz', async () => {
  progress.stars = { koy: 1 }; const ad = vi.spyOn(document, 'createElement'), now = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1e6); await gelir.between(); expect(ad).toHaveBeenCalledTimes(1)
  progress.vip = true; now.mockReturnValue(Date.now() + 2e6); await gelir.between(); expect(ad).toHaveBeenCalledTimes(1); now.mockRestore(); ad.mockRestore()
})
it('destek altını art arda alınamaz', async () => { expect(await gelir.support()).toBe(120); expect(gelir.supportWait()).toBeGreaterThan(170); expect(await gelir.support()).toBe(0); expect(game.city.money).toBe(120) })
it('günlük sınır', () => { progress.ad = { day: new Date().toISOString().slice(0, 10), n: gelir.PER_DAY, at: 0 }; expect(gelir.supportWait()).toBe(Infinity) })
