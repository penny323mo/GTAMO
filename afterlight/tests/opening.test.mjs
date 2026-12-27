import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const data=file=>readFile(new URL('../'+file,import.meta.url))
const source=async file=>String(await data(file))
test('traditional Chinese lettering is local, variable weight and credited offline',async()=>{
  const [html,css,notice,licence,font]=await Promise.all([source('index.html'),source('src/ui/style.css'),
    source('public/THIRD-PARTY.txt'),source('design/type/OFL.txt'),data('public/assets/gtamo-tc.woff2')])
  assert.ok(html.includes('href="./assets/gtamo-tc.woff2"'))
  assert.match(css,/font-family:"GTAmo UI TC";[\s\S]*font-weight:600 850;/)
  assert.ok(css.includes('/assets/gtamo-tc.woff2'))
  assert.equal(font.toString('ascii',0,4),'wOF2')
  assert.equal(font.length,font.readUInt32BE(8))
  assert.ok(notice.includes('GTAmo UI TC')&&notice.includes(licence.trim()))
})

test('an illustrated logo appears on both the title and pause screen',async()=>{
  const html=await source('index.html')
  for(const id of ['pause','loading']){
    const block=html.split('id="'+id+'"')[1].split('</section>')[0]
    assert.match(block,/<img [^>]*class="gameLogo"[^>]*src="\.\/assets\/gtamo-skyline\.webp"[^>]*alt="GTAmo"/)
  }
  const bytes=await data('public/assets/gtamo-skyline.webp')
  assert.equal(bytes.toString('ascii',8,16),'WEBPVP8X')
  assert.ok(bytes[20]&16,'transparent brand artwork')
  assert.deepEqual([bytes.readUIntLE(24,3)+1,bytes.readUIntLE(27,3)+1],[2172,724])
  assert.match(html,/<details[^>]*><summary>操作指南<\/summary>/)
})

test('GTAmo install name, scope, menus and existing saves',async()=>{
  const html=await source('index.html'),app=JSON.parse(await source('public/manifest.webmanifest'))
  assert.ok(html.includes('<title>GTAmo</title>')&&html.includes('name="apple-mobile-web-app-title" content="GTAmo"'))
  assert.ok(!/澳門夜行|afterlight/i.test(html))
  assert.deepEqual([app.name,app.short_name,app.id,app.start_url,app.scope],['GTAmo','GTAmo','./','./','./'])
  assert.ok((await source('src/persistence/street-save.ts')).includes("'afterlight-street-progress'"))
  assert.ok((await source('src/actors/wardrobe.ts')).includes("'afterlight-wardrobe'"))
})
test('install icons are opaque square PNGs at the intended sizes',async()=>{
  assert.ok((await source('index.html')).includes('rel="apple-touch-icon" sizes="180x180" href="./touch.png"'))
  assert.ok((await source('public/mark.svg')).includes('<title>GTAmo</title>'))
  for(const [file,n] of [['touch',180],['lantern-192',192],['lantern-512',512],['lantern-mask',512]]){
    const b=await data('public/'+file+'.png')
    assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20),b[25]],[n,n,2])
    assert.equal(b.indexOf(Buffer.from('tRNS')),-1)
  }
})
test('cold launch has local art, progress and retry before script execution',async()=>{
  const html=await source('index.html'),ui=html.slice(html.indexOf('<section id="loading"'),html.indexOf('<output id="diagnostics"'))
  for(const name of ['launchTitle','launchArt','launchPlace','progress','launchTrack','launchPercent','retry'])assert.ok(ui.includes('id="'+name+'"'),name)
  assert.ok(ui.includes('aria-label="GTAmo"')&&ui.includes('role="progressbar"')&&ui.includes('aria-valuenow="0"'))
  assert.ok(ui.includes('OpenStreetMap')&&ui.includes('./assets/macao-dusk.webp')&&!/https?:/.test(ui))
  const img=await data('public/assets/macao-dusk.webp')
  assert.equal(img.toString('ascii',8,12),'WEBP')
  assert.ok(img.length<450000)
})
test('rejection is not success, duplicate district views count once, first render finishes the street',async()=>{
  const {trackOpening}=await import('../src/ui/opening.ts'),events=[]
  const p=trackOpening(n=>events.push(n)),hold=Promise.withResolvers()
  const pending=p.wait('model',hold.promise)
  await assert.rejects(p.wait('renderer',Promise.reject(Error('gpu'))),/gpu/)
  assert.deepEqual(events,[0])
  const payload={}
  for(const step of ['renderer','city','surface','save','physics','roads'])assert.equal(await p.wait(step,Promise.resolve(payload)),payload)
  hold.resolve(87);assert.equal(await pending,87)
  p.done('scene');p.done('district');p.done('district')
  assert.deepEqual(events,[0,10,20,30,40,50,60,70,80,90])
  p.done('frame');p.done('frame');p.done('district')
  assert.deepEqual(events,[0,10,20,30,40,50,60,70,80,90,100])
})
