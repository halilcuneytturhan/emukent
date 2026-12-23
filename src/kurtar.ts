/** iOS ekran belleğini (WebGL bağlamını) geri alabilir. Kendiliğinden dönmezse kent kaydedilip oyun yeniden açılır. */
const KEY = 'emukent_kurtar'
const tries = () => { try { const [n, at] = (sessionStorage.getItem(KEY) ?? '0,0').split(',').map(Number); return Date.now() - at < 60e3 ? n : 0 } catch { return 9 } }
/** Bir dakikada en çok üç kez yeniler; sonra vazgeçip false döner. */
export function restart(): boolean { const n = tries(); if (n >= 3) return false; try { sessionStorage.setItem(KEY, `${n + 1},${Date.now()}`) } catch { return false } location.reload(); return true }
/** Açılamadığında: önce sessizce yenile, olmazsa oyuncuya düğme göster. */
export function bootFailed() {
  if (restart()) return
  const en = !/^tr/i.test(navigator.language), e = document.createElement('div'), b = document.createElement('button'); e.style.cssText = 'position:fixed;inset:0;z-index:999;display:flex;flex-direction:column;gap:18px;align-items:center;justify-content:center;background:#073C4D;color:#FFF4DC;font:700 18px/1.4 Figtree,sans-serif;text-align:center;padding:30px'
  e.textContent = en ? 'The game could not start. Closing other apps may help.' : 'Oyun açılamadı. Diğer uygulamaları kapatmak işe yarayabilir.'; b.className = 'gold'; b.type = 'button'; b.style.cssText = 'padding:14px 28px;border-radius:18px'; b.textContent = en ? 'Try again' : 'Yeniden dene'
  b.onclick = () => { try { sessionStorage.removeItem(KEY) } catch { /* yok */ } location.reload() }; e.append(b); document.body.append(e)
}
/** Oyun sırasında bağlam giderse: kaydet, 3 sn bekle, dönmediyse yenile. Arka plandayken beklenir. */
export function guard(canvas: HTMLCanvasElement, save: () => Promise<void>) {
  let lost = false, timer = 0
  const check = () => { clearTimeout(timer); if (lost && !document.hidden) timer = window.setTimeout(() => { if (lost && !document.hidden) void save().finally(() => { if (!restart()) bootFailed() }) }, 3000) }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; void save(); check() }); canvas.addEventListener('webglcontextrestored', () => { lost = false; clearTimeout(timer) }); document.addEventListener('visibilitychange', check)
}
