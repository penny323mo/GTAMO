// Run from afterlight with Node 24+: node tools/hero/journey-receipt.mjs STAGED_DIST LOG_PREFIX NEW_JSON
// LOG_PREFIX-<suite>-<engine>/report.json and sibling PNGs must all exist.
// Recheck the sealed build, producer code, raw evidence and event sequence before writing anything.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {lstatSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const [dist,prefix,out]=process.argv.slice(2)
assert.ok(dist&&prefix&&out&&process.argv.length===5,'Expected STAGED_DIST LOG_PREFIX NEW_JSON')
const {duo}=await import(pathToFileURL(resolve('tools/hero/duo-sizes.mjs')))
const {walks,regions,findWalk,journeyStart}=await import(pathToFileURL(resolve('src/world/walks.ts')))
const sha=b=>createHash('sha256').update(b).digest('hex')
function read(file){
  assert.ok(lstatSync(file).isFile(),'Expected a regular file')
  return readFileSync(file)
}
const raw=read(join(dist,'version.json')),manifest=sha(raw),{build,...release}=JSON.parse(raw)
const {game,version,files}=release,assetCount=Object.keys(files).length
assert.equal(game,'GTAmo')
assert.match(version,/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/)
assert.match(build,/^[a-f0-9]{20}$/)
if(process.env.BUILD)assert.equal(build,process.env.BUILD)
const sw=read(join(dist,'sw.js')),header='const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify({...files,'version.json':manifest})+';\n'
assert.ok(sw.toString().startsWith(header),'Wrong worker build or asset map')
assert.equal(sha(JSON.stringify(release)+sw.toString().slice(header.length)).slice(0,20),build)
assert.ok(lstatSync(join(dist,'assets')).isDirectory())
for(const [file,hash] of Object.entries(files)){
  assert.match(file,/^(?:assets\/)?[a-zA-Z0-9_][\w.-]+$/)
  assert.ok(!['version.json','sw.js'].includes(file))
  assert.equal(sha(read(join(dist,file))),hash,file)
}
const art='assets/macao-dusk.webp',model='assets/long.glb'
const branding=['manifest.webmanifest',art,'assets/gtamo-skyline.webp','assets/gtamo-tc.woff2','touch.png','mark.svg','lantern-192.png','lantern-512.png','lantern-mask.png']
for(const file of ['index.html',model,...branding])assert.ok(Object.hasOwn(files,file),file)
const app=JSON.parse(read(join(dist,'manifest.webmanifest')))
assert.deepEqual([app.name,app.short_name,app.scope,app.start_url,app.display],[game,game,'./','./','standalone'])
function png(bytes,width,height){
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  assert.equal(bytes.toString('ascii',12,16),'IHDR')
  assert.equal(bytes.toString('ascii',bytes.length-8,bytes.length-4),'IEND')
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[width,height])
}
for(const [file,size] of [['touch.png',180],['lantern-192.png',192],['lantern-512.png',512],['lantern-mask.png',512]]){
  png(read(join(dist,file)),size,size)
  if(file!=='touch.png')assert.ok(app.icons.some(i=>i.src===file&&i.type==='image/png'&&i.sizes===size+'x'+size&&
    (i.purpose==='maskable')===(file==='lantern-mask.png')),file)
}
const scope='/GTAMO-play/play/'+build+'/',next='/play/'+build+'/'
function origin(url,suffix){
  const u=new URL(url)
  assert.match(u.origin,/^http:\/\/127\.0\.0\.1:\d+$/)
  assert.equal(url,u.origin+suffix)
  return u.origin
}
const sizes=[{id:'safari',width:1280,height:723},...duo,{id:'wide',width:1280,height:720},
  {id:'short',width:568,height:320},{id:'upright',width:320,height:568},{id:'panorama',width:932,height:348}]
const size=id=>sizes.find(s=>s.id===id),inner=size('inner-wide')
assert.equal(new Set(sizes.map(s=>s.id)).size,15)
const groups=regions.map(region=>walks.filter(w=>w.region===region).map(journeyStart))
assert.deepEqual(groups.map(g=>g.length),[4,4,4])
const stops=groups.flatMap((group,region)=>group.map(({id,zh,pt})=>({region,id,zh,pt})))
const equal=assert.deepEqual
const engines=['webkit','chromium'],suites=['journey','opening','launch-retry','replace-start']
const receipt={game,version,build,manifest,worker:sha(sw),verifier:sha(read(new URL(import.meta.url))),
  site:'loopback',physicalDevice:false,viewportEmulation:true,dpr:2,engines:{},suites:{},counts:{}}
function count(name,completed,required){
  assert.equal(completed,required,name)
  const n=receipt.counts[name]??={completed:0,required:0}
  n.completed+=completed;n.required+=required
}
count('sealedAssets',assetCount,assetCount)
const keys=(obj,expected)=>equal(Object.keys(obj).sort(),[...expected].sort())
function layouts(rows,expected,selectors){
  equal(rows.map(({id,width,height})=>({id,width,height})),expected)
  for(const {width,height,bad,boxes} of rows){
    equal(bad,[])
    keys(boxes,selectors)
    const seen=[]
    for(const [key,b] of Object.entries(boxes)){
      const {left,top,right,bottom}=b
      assert.ok([left,top,right,bottom].every(Number.isFinite))
      assert.ok(left>=-.5&&top>=-.5&&right<=width+.5&&bottom<=height+.5&&right>left&&bottom>top,key)
      if(['#newGame','#continueGame','#openSettings','#openHelp','#retry'].includes(key))
        assert.ok(Math.min(right-left,bottom-top)>=44,key)
      for(const a of seen)assert.ok(Math.min(a.right,right)-Math.max(a.left,left)<=.5||
        Math.min(a.bottom,bottom)-Math.max(a.top,top)<=.5,'Overlapping controls')
      seen.push(b)
    }
  }
}
function artwork(rows){
  for(const {art} of rows)assert.ok(art.length===2&&art.every(n=>Number.isSafeInteger(n)&&n>0))
  for(const r of rows)equal(r.art,rows[0].art)
}
const region=i=>'#districts button[data-region="'+i+'"]'
const stop=id=>'#startingStops button[data-walk="'+id+'"]'
const option=(key,n)=>'#gameOptions [data-option="'+key+'"] button[data-value="'+n+'"]'
const pick=(i,id)=>['#newGame',region(i),stop(id),'#startJourney']
const back=['#menu','#returnTitle']
const slot=(stop,revision,cash=300,damage=0)=>({version:1,ownerSeed:6601,revision,stop,cash,damage})
const label=w=>[w.zh,w.pt]
function journey(r,shot){
  layouts(r.layouts,sizes,['#launchTitle','#newGame','#continueGame','#openSettings','#openHelp'])
  artwork(r.layouts)
  count('titleLayouts',r.layouts.length,15)
  for(const s of sizes)shot('title-'+s.id,s)
  equal(r.stops,stops)
  count('stopSelections',r.stops.length,12)
  const original={time:[15.9],rain:[0],look:[1]},chosen={time:[19.2],rain:[1],look:[.7]}
  equal(r.settings,['initial','after-cancel','selected','after-reload','after-game-and-reload'].map((stage,i)=>
    ({stage,values:i<2?original:chosen})))
  count('optionStates',r.settings.length,5)
  equal(r.actions,['#openHelp','#closeHelp','#openSettings',option('time',11),'#cancelOptions','#openSettings',
    option('time',19.2),option('rain',1),option('look',.7),'#applyOptions','#openSettings','#cancelOptions',
    '#newGame','#backTitle','#newGame',...groups.flatMap((g,i)=>[region(i),...g.map(w=>stop(w.id))]),
    region(1),stop('ccm'),'#startJourney',...back,'#continueGame',...back,...pick(2,'mgm'),'#cancelJourney',
    '#backTitle','#openSettings','#cancelOptions','#continueGame'])
  count('menuActions',r.actions.length,47)
  const base=origin(r.navigations[0],scope+'?diagnostics=1')
  equal(r.navigations,Array(5).fill(r.navigations[0]))
  const ccm=findWalk('ccm'),saved=slot('ccm',1)
  equal(r.visits.map(v=>v.stage),['ccm-first','ccm-continued','ccm-after-cancel'])
  for(const [i,v] of r.visits.entries()){
    equal([v.worker,v.manifest,v.label,v.receipt,v.saveStatus],[base+scope+'sw.js',manifest,label(ccm),saved,i?'loaded':'saved'])
    assert.match(v.clock,/^19:[1-5]\d$/)
  }
  count('journeyVisits',r.visits.length,3)
  equal(r.cancellation,{before:saved,after:saved,requested:'mgm'})
  const {start,after,distance}=r.walk
  assert.ok(Math.hypot(start.x-ccm.point[0],start.z-ccm.point[1])<.35&&start.frame>10&&after.frame>start.frame)
  for(const d of [start,after]){
    assert.ok([d.x,d.y,d.z,d.frame,d.triangles,d.clock,d.ground].every(Number.isFinite))
    assert.ok(d.stop==='ccm'&&d.drive===null&&d.triangles>0&&Math.abs(d.y-d.ground)<.01&&d.wet===1)
    assert.ok(['WebGPU','WebGL2'].includes(d.backend)&&d.backend===start.backend&&d.clock>=19.2&&d.clock<20.2)
  }
  assert.ok(distance>1&&Math.abs(Math.hypot(after.x-start.x,after.z-start.z)-distance)<1e-8)
  count('playableWalks',1,1)
  for(const id of ['help','options',...stops.map(s=>'pick-'+s.id),'ccm-first','ccm-walk','continue-available',
    'ccm-continued','replace-prompt','ccm-after-cancel'])shot(id)
}
function opening(r,shot){
  equal([r.name,r.held,r.intercepted,r.navigations,r.choice,r.assets],[game,model,1,1,'#newGame',assetCount])
  equal(r.verified,Object.fromEntries([...branding,'version.json'].map(f=>[f,f==='version.json'?manifest:files[f]])))
  count('openingAssets',Object.keys(r.verified).length,10)
  layouts(r.rows,sizes,['#launchTitle','#progress','#launchPercent','#launchTrack','#loading footer'])
  artwork(r.rows)
  count('loadingLayouts',r.rows.length,15)
  let last=-1
  assert.ok(r.history.length>=3)
  for(const [i,event] of r.history.entries()){
    const {now,text,hidden,retry}=event
    assert.match(now,/^(?:0|[1-9]\d?|100)$/)
    assert.ok(+now>=last&&text===now+'%'&&retry===false)
    assert.equal(hidden,i===r.history.length-1)
    assert.equal(hidden,+now===100)
    last=+now
  }
  equal([r.history[0].now,last],['0',100])
  last=-1
  for(const row of r.rows){
    assert.ok(Number.isFinite(row.now)&&row.now>=last&&row.now>=0&&row.now<100&&row.text===row.now+'%')
    assert.ok(row.caption.trim()&&r.history.some(v=>+v.now===row.now))
    last=row.now;shot(row.id,row)
  }
  shot('street')
  count('progressTraces',1,1)
}
function retry(r,shot){
  assert.equal(r.assets,assetCount)
  const plans={transport:['short'],'long-upright':['short',...duo.map(s=>s.id),'upright'],'long-duo':['outer-wide'],'missing-art':[]}
  equal(r.cases.map(c=>c.kind),Object.keys(plans))
  for(const c of r.cases){
    const {kind,final,requests,message}=c,missing=kind==='missing-art',long=kind.startsWith('long-')
    assert.ok(c.complete===true&&!Object.hasOwn(c,'failure')&&c.choice==='#newGame')
    equal(c.errors,[])
    equal([c.navigations,final.build,final.navigation,final.ready,final.offline,final.loadingHidden,final.retryHidden],
      [missing?1:2,build,missing?'navigate':'reload','yes',missing?'incomplete':'ready',true,true])
    const viewports=plans[kind].map(size)
    layouts(c.layouts,viewports,['#progress','#retry','#loading footer'])
    const file=id=>kind+'-'+id+'.png'
    keys(c.screens,[...plans[kind],...(missing?['fallback']:[]),'street'].map(file))
    for(const row of c.layouts){
      assert.equal(row.text,message)
      const b=row.boxes['#retry']
      assert.ok(Math.abs(row.x-(b.left+b.right)/2)<.01&&Math.abs(row.y-(b.top+b.bottom)/2)<.01)
      shot(file(row.id),row,c.screens)
    }
    shot(file('street'),viewports.at(-1)??size('short'),c.screens)
    assert.ok(requests.includes('sw.js')&&requests.includes('version.json')&&requests.includes('model-ok'))
    const order=requests.filter(e=>!['sw.js','version.json'].includes(e))
    if(missing){
      equal(final.controller,null)
      assert.ok(order[0]==='art-404'&&order.every(e=>['art-404','model-ok'].includes(e)))
      assert.equal(c.retryChoice,undefined)
      shot(file('fallback'),size('short'),c.screens)
    }else{
      origin(final.controller,scope+'sw.js')
      assert.ok(['#newGame','#continueGame'].includes(c.retryChoice))
      assert.match(message,/^未能啟動遊戲。.+/)
      const faults=long?['redirect','model-503']:['partial-model']
      equal(order.slice(0,faults.length),faults)
      assert.ok(order.slice(faults.length).every(e=>e==='model-ok'))
      if(long)assert.ok(message.includes('lost-connection-'+'0123456789abcdef'.repeat(32))&&message.includes('503'))
    }
    if(long||missing){
      const fault=missing?[scope+art,404]:[scope+model,503]
      assert.ok(c.http.length>=1)
      for(const h of c.http)equal(h,fault)
      equal(c.transport,[])
      // launch-retry truncates console messages to 420 characters. A long fetch
      // ends inside the token, so match it against the full caption and HTTP evidence.
      assert.ok(c.console.every(m=>m.startsWith('Failed to load resource:')&&m.includes('status of '+fault[1])||
        long&&m.length===420&&/^[\w$]+: fetch for "/.test(m)&&message.includes(m.slice(m.indexOf('fetch for "')))))
    }else{
      equal(c.http,[])
      assert.ok(c.transport.length>=1&&c.transport.every(([path,reason])=>path===scope+model&&reason.length>0))
      assert.ok(c.console.every(m=>/lost|Load failed|ERR_CONTENT_LENGTH_MISMATCH|Failed to fetch/i.test(m)))
    }
  }
  count('launchFailuresHandled',r.cases.length,4)
  count('retryLayouts',r.cases.reduce((n,c)=>n+c.layouts.length,0),14)
  count('reloadRecoveries',r.cases.filter(c=>c.final.navigation==='reload').length,3)
  count('missingArtFallbacks',r.cases.filter(c=>c.final.offline==='incomplete').length,1)
}
function replacement(r,shot){
  equal(r.viewport,{width:inner.width,height:inner.height})
  equal(r.scopes,[scope,next])
  equal(r.idle.map(v=>v.label),['idle-empty','idle-after-failure','idle-after-replacement'])
  for(const i of r.idle)assert.ok(i.ok===true&&Number.isInteger(i.frames)&&i.frames>1&&Number.isFinite(i.elapsed)&&i.elapsed>=3000)
  count('idleTitleChecks',r.idle.length,3)
  const confirm=(i,id)=>[...pick(i,id),'#confirmJourney']
  equal(r.actions,[...pick(1,'ccm'),...back,'#continueGame',...back,...confirm(2,'mgm'),'#retry',...confirm(2,'mgm'),
    ...back,'#continueGame',...back,...confirm(1,'ccm'),...back,...confirm(1,'lotus'),...back,'#continueGame'])
  count('replacementActions',r.actions.length,40)
  const initial={local:slot('ccm',1)},damaged=slot('ccm',2,120,1)
  const paidTow={local:damaged,'local:tow':{...damaged,version:2,towPaid:true}}
  const finished={local:slot('mgm',3)},winner={local:slot('ccm',4)}
  equal(r.fixture,{origin:'isolated loopback context',initial,paidTow})
  const f=r.fault
  equal([f.file,f.requests,f.responses,f.pending,f.after],[model,1,[[next+model,503]],paidTow,paidTow])
  assert.match(f.message,/^未能啟動遊戲。.*long\.glb.*503/)
  assert.ok(f.console.every(s=>s.includes('503')))
  count('failedSaveProtections',1,1)
  const {warning,...conflict}=r.conflict
  assert.match(warning,/另一分頁已更新，今次進度未儲存/)
  equal(conflict,{stale:finished,peer:winner,attempted:'lotus',after:winner,reopened:winner})
  const visits=[['prior-ccm','ccm','saved',initial],['paid-tow-ccm','ccm','loaded',paidTow],
    ['replacement-mgm','mgm','saved',finished],['resumed-mgm','mgm','loaded',finished],['peer-committed-ccm','ccm','saved',winner],
    ['stale-lotus-conflict','lotus','conflict',winner],['reopened-peer-ccm','ccm','loaded',winner]]
  equal(r.visits.map(v=>v.label),visits.map(v=>v[0]))
  const base=origin(r.visits[0].state.worker,scope+'sw.js')
  for(const [i,v] of r.visits.entries()){
    const [,id,status,expected]=visits[i],s=v.state,w=journeyStart(findWalk(id))
    equal(v.receipt,expected)
    equal([s.label,s.worker,s.manifest,s.drive,s.stop,s.status,s.cash,s.damage],
      [label(w),base+(i<2?scope:next)+'sw.js',manifest,null,id,status,expected.local.cash,expected.local.damage])
    assert.ok([s.x,s.z,s.frame,s.triangles].every(Number.isFinite)&&s.frame>=12&&s.triangles>0&&Math.hypot(s.x-w.point[0],s.z-w.point[1])<.35)
  }
  count('replacementVisits',r.visits.length,7)
  count('staleTabProtections',1,1)
  for(const id of [...r.idle.map(i=>i.label),...visits.map(v=>v[0]),'confirm-fault','failed-model','confirm-normal',
    'peer-confirm-ccm','stale-confirm-lotus','stale-conflict-warning'])shot(id)
}
const checks={journey,opening,'launch-retry':retry,'replace-start':replacement}
const imageCounts={journey:35,opening:16,'launch-retry':19,'replace-start':16}
const accepted=new Set()
for(const suite of suites){
  const script=sha(read('tools/hero/'+suite+'.mjs'))
  const summary=receipt.suites[suite]={script,reports:{}}
  for(const engine of engines){
    const dir=prefix+'-'+suite+'-'+engine
    assert.ok(lstatSync(dir).isDirectory())
    const bytes=read(join(dir,'report.json')),r=JSON.parse(bytes),report=sha(bytes)
    assert.ok(!accepted.has(report)&&!Object.hasOwn(r,'failure'),suite+' '+engine)
    equal([r.engine,r.script,r.build,r.manifest,r.site,r.complete,r.viewportEmulation,r.dpr,r.physicalDevice],
      [engine,script,build,manifest,'loopback',true,true,2,false],suite+' '+engine+' identity or completion mismatch')
    if(suite!=='launch-retry')equal(r.errors,[])
    assert.equal(new Date(r.started).toISOString(),r.started)
    const browser=suite==='launch-retry'?r.browser:r.version
    assert.match(browser,engine==='chromium'?/^\d+\.\d+\.\d+\.\d+$/:/^\d+\.\d+(?:\.\d+)?$/)
    receipt.engines[engine]??=browser
    assert.equal(receipt.engines[engine],browser,'Mixed browser versions')
    const seen=new Set()
    function shot(id,s=inner,images=r.screens){
      const file=id.endsWith('.png')?id:id+'.png'
      assert.match(file,/^[a-z0-9-]+\.png$/)
      assert.ok(!seen.has(file),file)
      const data=read(join(dir,file)),hash=sha(data)
      const width=s.width*r.dpr,height=s.height*r.dpr
      png(data,width,height)
      if(suite==='journey'||suite==='opening')equal(images[id],{width,height,sha256:hash},file)
      else assert.equal(images[id],hash,file)
      seen.add(file)
    }
    checks[suite](r,shot)
    if(suite!=='launch-retry')keys(r.screens,[...seen].map(f=>f.slice(0,-4)))
    equal(readdirSync(dir).filter(s=>/\.png$/i.test(s)).sort(),[...seen].sort())
    count('screenshots',seen.size,imageCounts[suite])
    summary.reports[engine]={sha256:report,screenshots:seen.size}
    accepted.add(report)
  }
}
count('reports',accepted.size,suites.length*engines.length)
count('engines',Object.keys(receipt.engines).length,2)
receipt.complete=true
const result=JSON.stringify(receipt,null,2)+'\n'
writeFileSync(out,result,{flag:'wx'})
console.log('JOURNEY_VERIFIED',build,accepted.size+' reports',receipt.counts.screenshots.completed+' PNGs',sha(result))
