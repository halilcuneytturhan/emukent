// Chrome'u görünmeden açar, verilen sayfaları çeker. İş listesini dev/gorsel.mjs verir.
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
export async function cek(jobs) {
const exe = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', prof = mkdtempSync(join(tmpdir(), 'cek-')), port = 9400 + (process.pid % 500)
const ch = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', '--hide-scrollbars', '--mute-audio', '--enable-gpu', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' })
const wait = ms => new Promise(r => setTimeout(r, ms))
const J = async (p, o) => { for (let i = 0; ; i++) try { return await (await fetch(`http://127.0.0.1:${port}${p}`, o)).json() } catch (e) { if (i > 60) throw e; await wait(200) } }
async function shot(j) {
  const t = await J('/json/new?about:blank', { method: 'PUT' }), ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r)
  let id = 0; const wai = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wai.get(m.id)(m); wai.delete(m.id) } else if (m.method === 'Runtime.exceptionThrown') console.log(j.out, 'HATA', m.params.exceptionDetails.exception?.description?.slice(0, 300)) }
  const S = (method, params = {}) => new Promise(r => { wai.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
  const ev = async x => { const r = await S('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(j.out + ': ' + (r.result.exceptionDetails.exception?.description ?? 'betik')); return r.result?.result?.value }
  await S('Page.enable'); await S('Runtime.enable'); await S('Emulation.setDeviceMetricsOverride', { width: j.w ?? 440, height: j.h ?? 956, deviceScaleFactor: j.s ?? 3, mobile: true })
  if (j.safe) await S('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, topMax: 59, bottom: 34, bottomMax: 34 } })
  if (j.pre) await S('Page.addScriptToEvaluateOnNewDocument', { source: j.pre })
  await S('Page.navigate', { url: 'http://localhost:5173' + j.url }); for (let i = 0; !(await ev(j.ready ?? "document.title==='ok'").catch(() => false)); i++) { if (i > 200) throw new Error(j.out + ': sayfa hazır olmadı'); await wait(200) }
  for (const s of j.steps ?? []) typeof s === 'number' ? await wait(s) : await ev(s)
  const jpg = j.out.endsWith('.jpg'), r = await S('Page.captureScreenshot', { format: jpg ? 'jpeg' : 'png', ...(jpg ? { quality: j.q ?? 93 } : {}) }); mkdirSync(dirname(j.out), { recursive: true }); writeFileSync(j.out, Buffer.from(r.result.data, 'base64')); console.log('tamam', j.out); ws.close(); await J('/json/close/' + t.id).catch(() => {})
}
let bad = 0; const list = [...jobs]; const run = async () => { while (list.length) { const j = list.shift(); await shot(j).catch(e => { bad++; console.log('KALDI', String(e)) }) } }
await Promise.all([run(), run(), run()]); ch.kill(); await wait(500); try { rmSync(prof, { recursive: true, force: true }) } catch {} return bad
}
