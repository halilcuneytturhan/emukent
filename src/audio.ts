import { settings } from './store'
/** Müzik ve efektler WebAudio ile üretilir; dosya yok. */
let ac: AudioContext | null = null, music: GainNode, sfx: GainNode, wet: GainNode, amb: GainNode, timer = 0, next = 0, step = 0, night = 0, sea = 0
const f = (n: number) => 440 * 2 ** ((n - 69) / 12)
export function unlock() {
  if (ac) { if (ac.state !== 'running') void ac.resume(); return }
  try { ac = new AudioContext() } catch { return }
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(ac.destination)
  music = ac.createGain(); sfx = ac.createGain(); amb = ac.createGain(); wet = ac.createGain(); music.connect(comp); sfx.connect(comp); amb.connect(comp)
  const len = ac.sampleRate * 2.2, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2 }
  const rev = ac.createConvolver(); rev.buffer = ir; wet.gain.value = .32; wet.connect(rev); rev.connect(music)
  waves(); volume(); next = ac.currentTime + .2; timer = window.setInterval(sched, 120)
}
export function volume() { if (!ac) return; music.gain.setTargetAtTime(settings.music * .5, ac.currentTime, .1); sfx.gain.setTargetAtTime(settings.sfx * .7, ac.currentTime, .05); amb.gain.setTargetAtTime(settings.sfx * .09 * (.35 + sea), ac.currentTime, .6) }
export function suspend() { void ac?.suspend() } export function resume() { if (ac) { next = Math.max(next, ac.currentTime + .1); void ac.resume() } }
export function mood(n: number, nearSea: number) { night = n; if (Math.abs(nearSea - sea) > .05) { sea = nearSea; volume() } }
function waves() {
  const c = ac!, b = c.createBuffer(1, c.sampleRate * 6, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .97 + (Math.random() * 2 - 1) * .03; d[i] = l * 9 * (.55 + .45 * Math.sin(i / d.length * Math.PI * 2)) }
  const s = c.createBufferSource(); s.buffer = b; s.loop = true; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; s.connect(lp); lp.connect(amb); s.start()
}
function tone(t: number, freq: number, dur: number, vol: number, type: OscillatorType, out: AudioNode, o: { a?: number; to?: number; rev?: boolean; lp?: number } = {}) {
  const c = ac!, s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(freq, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + dur)
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (o.a ?? .005)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); let n: AudioNode = s; if (o.lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = o.lp; s.connect(q); n = q } n.connect(g); g.connect(out); if (o.rev) g.connect(wet); s.start(t); s.stop(t + dur + .05)
}
function noise(t: number, dur: number, vol: number, freq: number, out: AudioNode, type: BiquadFilterType = 'bandpass', to?: number) {
  const c = ac!, b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; q.type = type; q.frequency.setValueAtTime(freq, t); if (to) q.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(q); q.connect(g); g.connect(out); s.start(t)
}
const marimba = (t: number, n: number, v: number) => { tone(t, f(n), .9, v, 'sine', music, { rev: true }); tone(t, f(n + 24) * 1.003, .16, v * .28, 'sine', music) }
// D majör, sakin; 8 ölçülük döngü. Her akor: bas, pad sesleri
const CH = [[38, 62, 66, 69, 73], [35, 62, 66, 69, 71], [31, 62, 67, 71, 74], [33, 61, 64, 69, 71], [38, 62, 66, 69, 76], [30, 61, 66, 69, 73], [31, 59, 67, 71, 74], [33, 62, 64, 69, 73]]
const SCALE = [74, 76, 78, 81, 83, 86, 88]; let mel = 2
function sched() {
  if (!ac || ac.state !== 'running' || settings.music <= 0) { if (ac) next = Math.max(next, ac.currentTime + .1); return }
  const beat = 60 / (night > .5 ? 74 : 86) / 2
  while (next < ac.currentTime + .4) {
    const bar = (step >> 3) % 8, k = step % 8, c = CH[bar], sect = (step >> 6) % 4
    if (k === 0) { for (const n of c.slice(1)) tone(next, f(n - 12), beat * 8.4, .026, 'triangle', music, { a: beat * 1.5, rev: true, lp: 900 }); tone(next, f(c[0]), beat * 4, .15, 'sine', music, { a: .02 }) }
    if (k === 5) tone(next, f(c[0] + (bar % 2 ? 7 : 12)), beat * 2, .09, 'sine', music, { a: .02 })
    if (sect !== 3 && (k % 2 === 0 || Math.random() < .3)) marimba(next + Math.random() * .012, c[1 + (k * 3 + bar) % 4] + (k % 4 === 2 ? 12 : 0), night > .5 ? .035 : .055)
    if (sect > 0 && Math.random() < (night > .5 ? .22 : .36)) { mel = Math.max(0, Math.min(SCALE.length - 1, mel + ((Math.random() * 5) | 0) - 2)); marimba(next, SCALE[mel], .075) }
    if (night < .5 && sect > 0) { if (k % 4 === 2) noise(next, .05, .022, 7000, music, 'highpass'); if (k === 0 || k === 5) tone(next, 110, .13, .1, 'sine', music, { to: 45 }) }
    if (night > .5 && Math.random() < .12) for (let i = 0; i < 4; i++) tone(next + i * .055, 4300, .035, .006, 'sine', amb)
    if (k === 0 && Math.random() < .12 && night < .4) for (let i = 0; i < 3; i++) tone(next + i * .28, 1500, .2, .12 * sea, 'sawtooth', amb, { to: 900, lp: 2400 })
    next += beat; step++
  }
}
export type Sfx = 'tap' | 'open' | 'build' | 'road' | 'demolish' | 'grow' | 'goal' | 'bad' | 'coin' | 'fire' | 'douse' | 'card' | 'star' | 'firework' | 'rank' | 'jury'
export function play(k: Sfx) {
  if (!ac || settings.sfx <= 0 || ac.state !== 'running') return; const t = ac.currentTime, o = sfx, seq = (n: number[], d: number, v = .16, l = .4) => n.forEach((x, i) => { tone(t + i * d, f(x), l, v, 'triangle', o); tone(t + i * d, f(x + 12), l * .6, v * .3, 'sine', o) })
  if (k === 'tap') tone(t, 620, .06, .12, 'sine', o, { to: 820 }); else if (k === 'open') { tone(t, 420, .1, .1, 'sine', o, { to: 640 }) }
  else if (k === 'build') { noise(t, .12, .3, 500, o, 'lowpass'); tone(t, 150, .16, .4, 'sine', o, { to: 60 }); seq([74, 81], .07, .12, .3) }
  else if (k === 'road') { noise(t, .05, .14, 1800, o); tone(t, 300 + Math.random() * 60, .05, .1, 'square', o, { lp: 900 }) }
  else if (k === 'demolish') { noise(t, .4, .4, 900, o, 'lowpass', 120); tone(t, 110, .3, .3, 'sine', o, { to: 40 }) }
  else if (k === 'grow') seq([69, 74, 78, 81], .06, .1, .35); else if (k === 'goal') seq([74, 78, 81, 86], .1, .16, .6); else if (k === 'rank') { seq([62, 66, 69, 74, 78, 81, 86], .085, .15, .8) }
  else if (k === 'bad') { tone(t, 220, .16, .16, 'triangle', o, { to: 150 }) } else if (k === 'coin') seq([88, 93], .06, .09, .25); else if (k === 'fire') { for (let i = 0; i < 4; i++) tone(t + i * .2, i % 2 ? 660 : 880, .19, .1, 'square', o, { lp: 1600 }) }
  else if (k === 'douse') noise(t, .35, .3, 2600, o, 'bandpass', 700); else if (k === 'card') { noise(t, .1, .14, 3000, o); seq([81, 76], .09, .1) } else if (k === 'star') { seq([86, 90, 93], .05, .15, .7) } else if (k === 'jury') { for (let i = 0; i < 14; i++) noise(t + i * .055, .05, .05 + i * .012, 260, o, 'lowpass') }
  else { noise(t, .5, .16, 1400, o, 'lowpass', 160) }
}
void timer
