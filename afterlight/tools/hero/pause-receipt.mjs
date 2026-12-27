// Run from afterlight: BUILD=... node tools/hero/pause-receipt.mjs STAGED_DIST LOG_PREFIX NEW_JSON
// Revalidate two completed loopback sessions. Trial taps are distinct from real activations.
// No browser, network, game state, fixture generation or modification of the original evidence.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {lstatSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {crc32,inflateSync} from 'node:zlib'

const [dist,prefix,out]=process.argv.slice(2)
assert.ok(dist&&prefix&&out&&process.argv.length===5,'Expected STAGED_DIST LOG_PREFIX NEW_JSON')
const {duo}=await import(pathToFileURL(resolve('tools/hero/duo-sizes.mjs')))
const {findWalk,regions}=await import(pathToFileURL(resolve('src/world/walks.ts')))
const equal=assert.deepEqual,sha=bytes=>createHash('sha256').update(bytes).digest('hex')
function read(file){
  assert.ok(lstatSync(file).isFile(),'Expected a regular file '+file)
  return readFileSync(file)
}
const raw=read(join(dist,'version.json')),manifest=sha(raw),{build,...release}=JSON.parse(raw)
const {game,version,files}=release,script=sha(read('tools/hero/pause-style.mjs'))
const logo='assets/gtamo-skyline.webp',art='assets/macao-dusk.webp',font='assets/gtamo-tc.woff2'
const credits=['GEODATA.txt','macao.json.gz','THIRD-PARTY.txt']
assert.equal(game,'GTAmo')
assert.match(build,/^[a-f0-9]{20}$/)
if(process.env.BUILD!==undefined)assert.equal(build,process.env.BUILD)
const sw=read(join(dist,'sw.js')),header='const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify({...files,'version.json':manifest})+';\n'
assert.ok(sw.toString().startsWith(header),'Worker file inventory')
assert.equal(sha(JSON.stringify(release)+sw.toString().slice(header.length)).slice(0,20),build)
assert.ok(lstatSync(join(dist,'assets')).isDirectory())
for(const name of ['index.html','manifest.webmanifest','assets/long.glb',font,art,logo,...credits])assert.ok(Object.hasOwn(files,name),name)
for(const [name,digest] of Object.entries(files)){
  assert.match(name,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.ok(!['sw.js','version.json'].includes(name))
  const b=read(join(dist,name))
  assert.equal(sha(b),digest,name)
  if(name===font)equal([b.toString('ascii',0,4),b.readUInt32BE(8)],['wOF2',b.length])
  if(name===logo||name===art)equal([b.toString('ascii',0,4),b.toString('ascii',8,12),b.readUInt32LE(4)],['RIFF','WEBP',b.length-8])
  if(name===logo)equal([b.toString('ascii',12,16),b.readUIntLE(24,3)+1,b.readUIntLE(27,3)+1],['VP8X',2172,724])
  if(name===art)equal([b.toString('ascii',12,16),b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383],['VP8 ',1672,941])
}
const ccm=findWalk('ccm'),roma=findWalk('roma'),dpr=2
const sizes=[{id:'safari',width:1280,height:723},{id:'upright',width:320,height:568},{id:'short',width:568,height:320},...duo]
const focus=['safari','upright','short','outer-upright','inner-wide']
const inner=sizes.find(s=>s.id==='inner-wide')
assert.equal(new Set(sizes.map(s=>s.id)).size,13)
const labels={resume:'繼續遊戲',showCreator:'創建角色',showPortrait:'人物近鏡',weather:'天氣晴天',time:'時段日間',
  atlas:'街區導覽',pauseOptions:'遊戲設定',homeStreet:'返回羅馬街',returnTitle:'返回主選單'}
const ids=Object.keys(labels),engines=['webkit','chromium']
const steps=['#newGame','#districts button[data-region="'+regions.indexOf(ccm.region)+'"]','#startingStops button[data-walk="ccm"]',
  '#startJourney','#menu',...sizes.flatMap(()=>['#pauseHelp summary','#pauseHelp summary','#pauseInfo summary','#pauseInfo summary']),
  '#pauseOptions','#cancelOptions','#resume','#menu','#weather','#time','#atlas','#guideClose','#resume','#menu',
  '#showPortrait','#backToStreet','#menu','#showCreator','#creatorCancel','#menu','#homeStreet','#menu','#returnTitle']
const receipt={game,version,build,manifest,worker:sha(sw),verifier:sha(read(new URL(import.meta.url))),script,
  site:'loopback',physicalDevice:false,viewportEmulation:true,dpr,engines:{},counts:{}}
function count(name,completed,required){
  assert.equal(completed,required,name)
  const total=receipt.counts[name]??={completed:0,required:0}
  total.completed+=completed;total.required+=required
}
count('sealedAssets',Object.keys(files).length,Object.keys(files).length)
const keys=(obj,expected)=>equal(Object.keys(obj).sort(),[...expected].sort())
const numbers=(...list)=>assert.ok(list.every(Number.isFinite),'Non-finite measurement')
function inside(b,p,label){
  numbers(b.x,b.y,b.width,b.height)
  assert.ok(b.width>0&&b.height>0&&b.x>=p.x-.75&&b.y>=p.y-.75&&
    b.x+b.width<=p.x+p.width+.75&&b.y+b.height<=p.y+p.height+.75,label)
}
function brand(b,entry,area,paused){
  const mark=b.logo,scene=b.art
  equal([mark.source,mark.alt,mark.natural,mark.fit,mark.visible],[entry+logo,game,[2172,724],'contain',true])
  equal([scene.source,scene.natural,scene.fit,scene.visible],[entry+art,[1672,941],'cover',true])
  const frame={x:scene.x,y:scene.y,width:scene.w,height:scene.h}
  inside(frame,area,'illustration outside visible area')
  inside({x:mark.x,y:mark.y,width:mark.w,height:mark.h},frame,'wordmark outside illustration')
  numbers(...b.area)
  assert.ok(b.area.length===2&&Math.abs(scene.w-b.area[0])<=1&&Math.abs(scene.h-b.area[1])<=1&&
    Math.abs(mark.w-3*mark.h)<=1&&Math.abs(scene.w-area.width)<=3,'Artwork dimensions')
  if(!paused)equal(b.area,[area.width,area.height])
  assert.equal(b.ready,true)
  equal(b.styles,Array(paused?10:2).fill('GTAmo UI TC'))
  assert.ok(b.faces.some(f=>f.status==='loaded'&&f.weight==='600 850'),'GTAmo UI TC variable face')
}
function panel(row,r,entry){
  const {id,width,height,panel:p,scrollHeight,buttons,hits,help,info}=row
  equal(row.errors,[])
  equal(row.frozen,r.frozen,id+' paused telemetry changed')
  equal([row.city,row.save,row.offline],['遊戲暫停','本機進度 · '+ccm.zh+'　MOP 300','可離線遊玩 · '+build.slice(0,8)])
  inside(p,{x:0,y:0,width,height},id+' panel')
  assert.ok(Number.isSafeInteger(scrollHeight)&&scrollHeight>0)
  brand(row.brand,entry,p,true)
  equal(buttons.map(b=>b.id),ids,id+' buttons')
  keys(hits,ids)
  for(const [i,b] of buttons.entries()){
    assert.equal(b.label.replace(/\s/g,''),labels[b.id],b.id)
    assert.ok(b.width>=44&&b.height>=44,b.id+' target too small')
    inside(b,{...p,height:Math.max(p.height,scrollHeight+2)},id+' '+b.id)
    for(const a of buttons.slice(0,i))assert.ok(Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)<=.5||
      Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)<=.5,id+' overlapping buttons')
    const h=hits[b.id]
    equal([h.hit,h.fits],[true,true],id+' '+b.id+' hit')
    numbers(h.top,h.bottom,h.scroll)
    assert.ok(h.scroll>=0&&h.scroll<=Math.max(0,scrollHeight-p.height+3)&&h.top>=p.y-.5&&h.bottom<=p.y+p.height+.5&&
      Math.abs(h.bottom-h.top-b.height)<=.5&&Math.abs(h.top+h.scroll-b.y)<=.75,id+' '+b.id+' hit geometry')
  }
  equal([help.summary,help.fits,help.links],['操作指南',true,[]])
  for(const phrase of ['轉鏡','煞車','倒車','WASD'])assert.ok(help.text.includes(phrase),id+' '+phrase)
  equal([info.summary,info.fits,info.links],['版本及授權',true,credits.map(f=>entry+f)])
  for(const phrase of [r.frozen.backend,'地圖來源','ODbL 1.0','程式授權'])assert.ok(info.text.includes(phrase),id+' '+phrase)
}
function play(r){
  const {frozen,walk:{before,after,distance},afterQuickSettings:quick,home}=r
  assert.ok(['WebGPU','WebGL2'].includes(frozen.backend))
  let prior
  for(const [s,stop,wet] of [[frozen,ccm,0],[before,ccm,0],[after,ccm,0],[quick,ccm,1],[home,roma,1]]){
    equal([s.mode,s.drive,s.stop,s.backend,s.wet,s.frameTag],['street',null,stop.id,frozen.backend,wet,s.frame])
    numbers(s.frame,s.age,s.clock,s.x,s.y,s.z,s.ground)
    assert.ok(Number.isSafeInteger(s.frame)&&s.frame>6&&s.age>0&&Math.abs(s.y-s.ground)<.01)
    if(prior)assert.ok(s.frame>prior.frame&&s.age>=prior.age,'Telemetry sequence reversed')
    if([frozen,before,home].includes(s))assert.ok(Math.hypot(s.x-stop.point[0],s.z-stop.point[1])<.35,'Unexpected street')
    prior=s
  }
  assert.ok(frozen.clock>=15.9&&frozen.clock<16.9&&before.frame>frozen.frame+6&&before.age>frozen.age&&before.clock>frozen.clock)
  const metres=Math.hypot(before.x-after.x,before.z-after.z)
  numbers(distance,metres)
  assert.ok(after.age>before.age&&after.clock>before.clock&&metres>1&&Math.abs(metres-distance)<1e-9,'Walk not proven')
  assert.ok(quick.clock>=19.2&&quick.clock<20.2&&home.clock>=quick.clock,'Quick time change missing')
  return metres
}

// Check every original PNG, including IDAT integrity and decoded length. For the title
// and each pause capture, unfilter its wordmark region and check for both inks.
// This is an image-content check, not a claim of aesthetic or hardware acceptance.
function pixels(bytes,width,height,mark){
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  const idat=[]
  let i=8,type,channels
  while(i<bytes.length){
    const n=bytes.readUInt32BE(i),end=i+8+n
    type=bytes.toString('ascii',i+4,i+8)
    assert.ok(end+4<=bytes.length)
    assert.equal(crc32(bytes.subarray(i+4,end)),bytes.readUInt32BE(end),'PNG CRC')
    if(i===8){
      equal([type,n,bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes[24],...bytes.subarray(26,29)],['IHDR',13,width,height,8,0,0,0])
      assert.ok([2,6].includes(bytes[25]))
      channels=bytes[25]===6?4:3
    }else if(type==='IDAT')idat.push(bytes.subarray(i+8,end))
    else if(type==='IEND')assert.ok(!n&&end+4===bytes.length)
    else assert.ok(/^[a-z]/.test(type)&&type!=='tRNS','Unexpected PNG chunk')
    i=end+4
  }
  assert.equal(type,'IEND')
  const stride=channels*width,len=(stride+1)*height
  const raw=inflateSync(Buffer.concat(idat),{maxOutputLength:len})
  assert.equal(raw.length,len)
  for(let y=0;y<height;y++)assert.ok(raw[y*(stride+1)]<=4,'Illegal PNG filter')
  if(!mark)return
  const x0=Math.max(0,Math.ceil(mark.x*dpr)),x1=Math.min(width,Math.floor((mark.x+mark.w)*dpr))
  const y0=Math.max(0,Math.ceil(mark.y*dpr)),y1=Math.min(height,Math.floor((mark.y+mark.h)*dpr))
  let cream=0,orange=0
  for(let y=0;y<y1;y++){
    const start=y*(stride+1)+1,f=raw[start-1]
    for(let x=0;x<x1*channels;x++){
      const p=start+x,left=x>=channels?raw[p-channels]:0,up=y?raw[p-stride-1]:0,diag=y&&x>=channels?raw[p-stride-1-channels]:0
      const a=Math.abs(up-diag),b=Math.abs(left-diag),c=Math.abs(left+up-2*diag)
      const paeth=a<=b&&a<=c?left:b<=c?up:diag
      raw[p]+=f===0?0:f===1?left:f===2?up:f===3?(left+up)>>1:paeth
    }
    if(y<y0)continue
    for(let x=x0;x<x1;x++){
      const p=start+x*channels
      if(channels===4&&raw[p+3]<230)continue
      if(raw[p]>=225&&raw[p+1]>=205&&raw[p+2]>=150)cream++
      if(raw[p]>=210&&raw[p+1]<170&&raw[p+2]<105)orange++
    }
  }
  const area=(x1-x0)*(y1-y0)
  assert.ok(area>0&&cream>area*.01&&orange>area*.01,'Missing visible two-tone wordmark')
  return {area,cream,orange}
}
const reports=new Set(),pngs=new Set()
for(const engine of engines){
  const dir=prefix+'-pause-style-'+engine
  assert.ok(lstatSync(dir).isDirectory())
  const bytes=read(join(dir,'report.json')),r=JSON.parse(bytes),hash=sha(bytes)
  assert.ok(!reports.has(hash)&&!Object.hasOwn(r,'failure'))
  equal([r.engine,r.script,r.build,r.manifest,r.site,r.complete,r.viewportEmulation,r.physicalDevice,r.dpr,r.errors],
    [engine,script,build,manifest,'loopback',true,true,false,dpr,[]],engine+' evidence identity or completion')
  assert.match(r.version,engine==='webkit'?/^\d+\.\d+(?:\.\d+)?$/:/^\d+\.\d+\.\d+\.\d+$/)
  for(const time of [r.started,r.finished])assert.equal(new Date(time).toISOString(),time)
  assert.ok(Date.parse(r.finished)>Date.parse(r.started))
  const origin=new URL(r.navigations[0]).origin,entry=origin+'/GTAMO-play/play/'+build+'/'
  assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/)
  equal(r.navigations,[entry+'?diagnostics=1',entry+'?diagnostics=1'])
  equal(r.release,{worker:entry+'sw.js',hashes:{'version.json':manifest,[logo]:files[logo],[art]:files[art],[font]:files[font]}})
  equal(r.activated,ids,'Incomplete set of real button activations')
  equal(r.actions,steps,'Unexpected recorded action order')
  const metres=play(r)
  brand(r.title,entry,{x:0,y:0,...sizes[0]},false)
  equal(r.layouts.map(({id,width,height})=>({id,width,height})),sizes)
  for(const row of r.layouts)panel(row,r,entry)
  const expected=new Map([['title',sizes[0]],['selected-ccm',sizes[0]],['street-ccm',sizes[0]],['resumed-walk',inner],['returned-title',inner]])
  const marks=new Map([['title',r.title.logo]])
  for(const row of r.layouts){
    expected.set('pause-'+row.id,row)
    marks.set('pause-'+row.id,row.brand.logo)
    if(focus.includes(row.id))for(const kind of ['help','info'])expected.set(row.id+'-'+kind,row)
  }
  keys(r.screens,[...expected.keys()])
  equal(readdirSync(dir).filter(name=>/\.png$/i.test(name)).sort(),[...expected.keys()].map(id=>id+'.png').sort())
  const ink={}
  for(const [id,viewport] of expected){
    const file=read(join(dir,id+'.png')),sha256=sha(file),width=viewport.width*dpr,height=viewport.height*dpr
    equal(r.screens[id],{width,height,sha256},engine+' '+id)
    assert.ok(!pngs.has(sha256),'Repeated screenshot '+id)
    const measured=pixels(file,width,height,marks.get(id))
    if(measured)ink[id]=measured
    pngs.add(sha256)
  }
  count('screenshots',expected.size,28)
  count('wordmarkRegions',Object.keys(ink).length,14)
  count('pauseLayouts',r.layouts.length,13)
  count('frozenSamples',r.layouts.length,13)
  count('trialHits',r.layouts.reduce((n,row)=>n+Object.keys(row.hits).length,0),117)
  count('activatedControls',r.activated.length,9)
  count('helpAndLicensePanels',r.layouts.length*2,26)
  count('resumedWalks',1,1)
  reports.add(hash)
  receipt.engines[engine]={version:r.version,backend:r.frozen.backend,report:hash,started:r.started,finished:r.finished,
    frozen:{frame:r.frozen.frame,age:r.frozen.age,clock:r.frozen.clock},walkMetres:metres,images:expected.size,ink}
}
count('reports',reports.size,2)
count('engines',Object.keys(receipt.engines).length,2)
receipt.complete=true
const result=JSON.stringify(receipt,null,2)+'\n'
writeFileSync(out,result,{flag:'wx'})
console.log('PAUSE_VERIFIED',build,reports.size+' reports',pngs.size+' PNGs',sha(result))
