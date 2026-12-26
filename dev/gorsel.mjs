// Mağaza görsellerini baştan üretir. Önce: VITE_REKLAMSIZ=1 npx vite --port 5173 --strictPort --bypass-lock (reklamlı sürüm için değişkensiz)
//   node dev/gorsel.mjs ham [süzgeç]    oyunun gerçek ekranları → node_modules/.ham
//   node dev/gorsel.mjs afis [süzgeç]   App Store afişleri → store/ekran/{tr,en}/1-8.jpg (1320x2868)
import { cek } from './cek.mjs'
const [, , ne = 'afis', suz] = process.argv, H = 'node_modules/.ham', jobs = []
if (ne === 'ham') {
  for (const [lang, k] of [[0, 'tr'], [1, 'en']]) {
    const pre = `localStorage.setItem('CapacitorStorage.ayarlar', JSON.stringify({lang:${lang},music:0,sfx:0,quality:2,haptics:false,dayLock:true}))`
    const kent = `(async()=>{const css=document.createElement('style'); css.textContent='.toasts,.alerts,.banner{display:none!important}'; document.head.append(css); const d=JSON.parse(JSON.stringify((await import('/src/demo.json')).default)); d.at=Date.now(); G.progress.tutorial=true; G.progress.stars={koy:3,vadi:3,ada:3,liman:2,yayla:2}; G.progress.saves.koy=d; G.open('koy',false); await new Promise(r=>setTimeout(r,1800)); G.game.stage.dayLock=true; G.game.stage.day=.42; for(let i=0;i<14;i++) G.game.city.tick()})()`
    const add = (n, ...steps) => jobs.push({ url: '/', pre, safe: true, ready: "!!window.G && !!document.querySelector('.mainmenu') && !document.querySelector('.splash')", out: `${H}/${k}-${n}.png`, steps: [400, kent, ...steps] })
    add('kur', "{const c=G.game.city,h=c.map.hall; let best=null; for(let x=1;x<c.n-3;x++)for(let y=1;y<c.n-3;y++) if(!c.check('muze',x,y)){const d=Math.hypot(x-h[0],y-h[1]); if(!best||d<best[0]) best=[d,x,y]} G.hud.setTool({k:'place',id:'muze',x:best[1],y:best[2]}); G.game.stage.focus(best[1]+1,best[2]+1.8,22)}", 5000)
    add('halk', "{const b=G.game.city.list.filter(b=>b.id==='ev'&&b.lvl>=1).sort((a,b)=>b.happy-a.happy)[0]; G.hud.tap(b.x,b.y,b)}", 6000)
    add('meclis', "(async()=>{const {CARDS}=await import('/src/sim/cards.ts'); G.game.city.card=CARDS.find(c=>c.id==='simit'); G.hud.card()})()", 5000)
    add('gorev', "(async()=>{G.open('volkan',true)})()", 5000)
    add('juri', 'G.hud.onJury()', 9500)
    add('uyelik', 'G.hud.shop()', 3000)
    add('uyelik-aylik', 'G.hud.shop()', 2000, "document.querySelectorAll('.sheet .rad')[1].closest('button').click()", 1500)
    add('altin', 'G.hud.shop()', 2000, "[...document.querySelectorAll('.sheet *')].find(e=>/3[.,]000/.test(e.textContent)&&e.children.length<4).scrollIntoView({block:'center'})", 1500)
  }
  // bölümler: her biri kendi mevsimi ve ışığıyla
  for (const [m, t, d, z, x, y, a, w = ''] of [['koy', 1500, .4, 24, -9, -2, .5], ['vadi', 1500, .36, 23, 4, -4, -.9], ['ada', 1500, .44, 26, 8, -1, -.9], ['liman', 900, .745, 20, 1, 4, -.7], ['yayla', 1300, .42, 24, 4, -4, -.5, '&w=snow'], ['gol', 900, .5, 22, -2, -5, -.5], ['volkan', 900, .4, 34, 4, -15, 0], ['vaha', 900, .45, 24, -2, -9, -.2], ['baskent', 1200, .95, 19, 0, 1, -.5]])
    jobs.push({ url: `/dev/scene.html?m=${m}&t=${t}&d=${d}&z=${z}&dx=${x}&dy=${y}&a=${a}${w}`, out: `${H}/m-${m}.png`, h: 150 })
} else for (const l of ['tr', 'en']) for (let n = 1; n < 9; n++) jobs.push({ url: `/dev/afis.html?n=${n}&l=${l}`, out: `store/ekran/${l}/${n}.jpg`, ready: "document.title!==''" })
// dil ayarı sekmeler arasında ortak (localStorage): diller sırayla çekilir, yoksa birbirine karışır
let bad = 0
for (const g of [/tr/, /en/, /m-/]) { const l = jobs.filter(j => (ne === 'ham' ? j.out.slice(H.length + 1) : j.out.slice(12)).search(g) === 0 && (!suz || new RegExp(suz).test(j.out))); if (l.length) bad += await cek(l) }
process.exit(bad ? 1 : 0)
