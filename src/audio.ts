import { settings } from './store'
/** Sesler gerçek kayıt, müzik gerçek çalgı: public/ses (kaynaklar dev/ses/KAYNAK.md). Kod ses üretmez. */
export type Sfx = 'tap' | 'open' | 'build' | 'road' | 'demolish' | 'grow' | 'goal' | 'bad' | 'coin' | 'fire' | 'douse' | 'card' | 'star' | 'firework' | 'rank' | 'jury'
const SFX: Sfx[] = ['tap', 'open', 'build', 'road', 'demolish', 'grow', 'goal', 'bad', 'coin', 'fire', 'douse', 'card', 'star', 'firework', 'rank', 'jury']
/** Döngü uzunluğu (sn). Dosyada sonuna 0,2 sn pay eklidir; döngü .1'den başlar, dikiş duyulmaz. */
const LOOP: Record<string, number> = { deniz: 5, cirik: 9, gunduz: 16 * 8 * 30 / 88, gecemuzik: 16 * 8 * 30 / 72 }
let ac: AudioContext | null = null, music: GainNode, sfx: GainNode, night = 0, sea = 0, gull = 0
const buf: Record<string, AudioBuffer> = {}, bed: Record<string, GainNode> = {}, last: Partial<Record<Sfx, number>> = {}
let song: { name: string; g: GainNode; s: AudioBufferSourceNode } | null = null, loading = ''

const load = async (n: string) => ac!.decodeAudioData(await (await fetch(`ses/${n}.mp3`)).arrayBuffer())
function loop(b: AudioBuffer, n: string, out: AudioNode) {
  const s = ac!.createBufferSource(), g = ac!.createGain(); s.buffer = b; s.loop = true; s.loopStart = .1; s.loopEnd = Math.min(b.duration, .1 + LOOP[n]); g.gain.value = 0; s.connect(g); g.connect(out); s.start(0, .1); return { g, s }
}
export function unlock() {
  if (ac) { if (ac.state !== 'running') void ac.resume(); return }
  try { ac = new AudioContext() } catch { return }
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3; comp.connect(ac.destination)
  music = ac.createGain(); sfx = ac.createGain(); music.connect(comp); sfx.connect(comp)
  for (const n of [...SFX, 'marti']) void load(n).then(b => { buf[n] = b }).catch(() => {})
  for (const n of ['deniz', 'cirik']) void load(n).then(b => { bed[n] = loop(b, n, sfx).g; volume() }).catch(() => {})
  volume(); window.setInterval(tick, 1000)
}
export function volume() {
  if (!ac) return; const t = ac.currentTime
  music.gain.setTargetAtTime(settings.music * .55, t, .1); sfx.gain.setTargetAtTime(settings.sfx * .8, t, .05)
  bed.deniz?.gain.setTargetAtTime(.5 * sea, t, .8); bed.cirik?.gain.setTargetAtTime(night > .5 ? .35 : 0, t, 1.5); tune()
}
export function suspend() { void ac?.suspend() }
export function resume() { void ac?.resume() }
export function mood(n: number, nearSea: number) { const turn = (n > .5) !== (night > .5); night = n; if (turn || Math.abs(nearSea - sea) > .05) { sea = nearSea; volume() } }
/** Gündüz ve gece parçası arasında yavaş geçiş; çalmayan parça bellekte tutulmaz. */
function tune() {
  const n = night > .5 ? 'gecemuzik' : 'gunduz'; if (!ac || settings.music <= 0 || song?.name === n || loading === n) return
  loading = n
  void load(n).then(b => {
    if (loading !== n) return; const t = ac!.currentTime, old = song; if (old) { old.g.gain.setTargetAtTime(0, t, 1); old.s.stop(t + 6) }
    song = { name: n, ...loop(b, n, music) }; song.g.gain.setTargetAtTime(1, t, 1.5); loading = ''
  }).catch(() => { if (loading === n) loading = '' })
}
/** Deniz kıyısında arada bir martı. */
function tick() { if (!ac || ac.state !== 'running') return; tune(); if (--gull < 0) { gull = 12 + Math.random() * 25; if (sea > .3 && night < .4 && settings.sfx > 0) shot('marti', .25 * sea, .92 + Math.random() * .16) } }
function shot(n: string, v: number, rate: number) { const b = buf[n]; if (!b || !ac) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(sfx); s.start() }
const TUNED = new Set<Sfx>(['goal', 'grow', 'star', 'rank'])
export function play(k: Sfx) {
  if (!ac || settings.sfx <= 0 || ac.state !== 'running') return
  const t = ac.currentTime; if (t - (last[k] ?? -1) < .05) return; last[k] = t
  shot(k, 1, TUNED.has(k) ? 1 : .94 + Math.random() * .12) // aynı ses hiç birebir tekrarlanmaz
}
