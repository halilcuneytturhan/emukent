import { beforeEach, expect, it, vi } from 'vitest'
vi.mock('../src/audio', () => ({ suspend() {}, resume() {}, play() {} }))
import * as gelir from '../src/gelir'
import { progress } from '../src/store'
const game = { playing: true, paused: false, city: { money: 0, s: { net: 1 } }, save: async () => {} }
vi.stubGlobal('document', { createElement: () => ({ remove() {} }), body: { append() {} } })
beforeEach(async () => { Object.assign(progress, { vip: false, vault: 0, tx: [], ad: { day: '', n: 0, at: 0 }, stars: {}, tutorial: true }); game.playing = true; game.city.money = 0; await gelir.init(game as never) })
it('altın paketi açık kente, kent yoksa kumbaraya girer', async () => {
  await gelir.buy(gelir.PACKS[0].id); expect(game.city.money).toBe(5000)
  game.playing = false; await gelir.buy(gelir.PACKS[1].id); expect([game.city.money, progress.vault]).toEqual([5000, 25000])
})
it('Başkan Üyeliği destek altınını reklamsız verir', async () => { await gelir.buy(gelir.MONTH); expect(progress.vip).toBe(true); expect(await gelir.support()).toBe(250) })
it('destek altını art arda alınamaz', async () => { expect(await gelir.support()).toBe(250); expect(gelir.supportWait()).toBeGreaterThan(170); expect(await gelir.support()).toBe(0); expect(game.city.money).toBe(250) })
it('günlük sınır', () => { progress.ad = { day: new Date().toISOString().slice(0, 10), n: gelir.PER_DAY, at: 0 }; expect(gelir.supportWait()).toBe(Infinity) })
