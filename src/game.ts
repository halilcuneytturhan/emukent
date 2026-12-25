import { App } from '@capacitor/app'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import * as audio from './audio'
import { BADGES } from './badges'
import { Stage } from './gfx/stage'
import { City, type Ev, type Save } from './sim/city'
import { bonus, count, earn, follow, level, XP, type News } from './seviye'
import { progress, saveCity, saveProgress, settings } from './store'
export interface Listener { event?(e: Ev): void; badge?(id: string): void; news?(n: News): void; tick?(): void; member?(): void }
export const buzz = (k: 'light' | 'medium' | 'ok' | 'warn' = 'light') => { if (!settings.haptics) return; void (k === 'ok' || k === 'warn' ? Haptics.notification({ type: k === 'ok' ? NotificationType.Success : NotificationType.Warning }) : Haptics.impact({ style: k === 'light' ? ImpactStyle.Light : ImpactStyle.Medium })).catch(() => {}) }
/** Oyun döngüsü: simülasyonu ilerletir, sahneyi çizer, olayları arayüze iletir */
export class Game {
  stage: Stage; city!: City; speed = 1; paused = false; playing = false; ui: Listener = {}; private acc = 0; private last = 0; private since = 0; private slow = 0; private hidden = false
  constructor(canvas: HTMLCanvasElement) { this.stage = new Stage(canvas, settings.quality); this.stage.dayLock = settings.dayLock }
  start() {
    const loop = (t: number) => { requestAnimationFrame(loop); if (this.hidden) { this.last = t; return } const dt = Math.min(.1, (t - this.last) / 1000 || .016); this.last = t; this.frame(dt) }; requestAnimationFrame(loop)
    const hide = () => { if (this.hidden) return; this.hidden = true; void this.save(); audio.suspend() }, show = () => { this.hidden = false; audio.resume() }
    document.addEventListener('visibilitychange', () => document.hidden ? hide() : show()); void App.addListener('appStateChange', s => s.isActive ? show() : hide()); addEventListener('pagehide', hide)
  }
  open(id: string | Save, playing: boolean) {
    this.city = typeof id === 'string' ? new City(id) : City.load(id); this.playing = playing; this.city.vip = this.stage.regal = progress.vip; this.city.bonus = playing ? bonus(level().l) : 0; this.speed = 1; this.paused = false; this.acc = 0; this.since = 0; this.stage.setCity(this.city); return this.city
  }
  private frame(dt: number) {
    if (!this.city) return; if (this.city.vip !== progress.vip) { this.city.vip = this.stage.regal = progress.vip; this.stage.sync(true); this.ui.member?.() } const sp = this.paused ? 0 : this.speed
    if (sp) { this.acc += dt * sp; let n = 0; while (this.acc >= 1 && n++ < 5) { this.acc -= 1; this.city.tick(); if (this.playing) { this.badges(); this.ui.tick?.(); if (++this.since >= 15) void this.save() } } }
    this.flush(); this.stage.update(dt, dt * Math.min(sp, 2.5))
    if (this.stage.quality && dt > .045) { if (++this.slow > 240) { this.slow = 0; this.stage.r.setPixelRatio(Math.max(1, this.stage.r.getPixelRatio() * .8)) } } else this.slow = Math.max(0, this.slow - 1)
  }
  /** biriken sim olaylarını işle */
  flush() {
    const ev = this.city.events; if (!ev.length) return; this.city.events = []
    let crash = false // toplu yıkımda ses bir kez çalar
    for (const e of ev) {
      if (e.k === 'build' || e.k === 'move' || e.k === 'grow' || e.k === 'upgrade') { const set = e.k === 'build' || e.k === 'move'; this.stage.sync(); this.stage.pop(e.x, e.y, e.size, !set); if (this.playing) audio.play(set ? 'build' : 'grow') }
      if (e.k === 'demolish' || e.k === 'burnt') { this.stage.fx.dust(e.x + e.size / 2, e.y + e.size / 2, e.size * 1.6); if (this.playing && !crash) { crash = true; audio.play('demolish') } }
      if (e.k === 'saved') this.stage.fx.splash(e.x + e.size / 2, .6, e.y + e.size / 2)
      if (e.k === 'build' && this.playing) progress.stats.built++
      if (this.playing) { this.ui.event?.(e); this.tell(follow(e, this.city)) }
    }
  }
  private tell(news: News[]) { if (!news.length) return; for (const n of news) this.ui.news?.(n); void this.save() }
  /** meclis kararı verildi */
  decided() { progress.stats.cards++; this.tell([...earn(XP.card, this.city), ...count('card', 1, this.city)]); void saveProgress() }
  /** Jüri aşamayı geçirdi: yıldız, tecrübe ve sıradaki aşama. */
  promoted() { const c = this.city, s = c.stage; progress.stars[c.map.id] = Math.max(progress.stars[c.map.id] ?? 0, s + 1); c.advance(); this.tell(earn(XP.jury[s], c)); void this.save() }
  private badges() { for (const b of BADGES) if (!progress.badges.includes(b.id) && b.ok(this.city)) { progress.badges.push(b.id); this.ui.badge?.(b.id); this.tell(earn(XP.badge, this.city)); void saveProgress() } }
  async save() { this.since = 0; if (this.playing) await saveCity(this.city.save()) }
}
