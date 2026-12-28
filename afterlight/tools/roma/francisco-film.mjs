// RECORD=1 node tools/roma/francisco-film.mjs NEW_OUTPUT
import {webkit} from 'playwright'
import {createServer} from 'vite'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {recording,closePage} from '../hero/street-video.mjs'
const dir=process.argv[2]
assert.ok(dir&&process.argv.length===3&&process.env.RECORD==='1')
await mkdir(dir)
const W=1060,H=636
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'})
await server.listen()
const report={started:new Date().toISOString(),errors:[],entries:0,physicalDevice:false,complete:false}
const digest=b=>createHash('sha256').update(b).digest('hex')
const save=(name,data)=>writeFile(join(dir,name),data,{flag:'wx'})
const times=file=>JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries',
  'packet=pts_time','-of','json',join(dir,file)])).packets.map(v=>Number(v.pts_time)).sort((a,b)=>a-b)
let browser
try{
  browser=await webkit.launch()
  report.browser=browser.version()
  const p=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1,...recording(dir,W,H)})
  p.on('pageerror',e=>{console.error(e.message);report.errors.push(e.message.slice(0,160))})
  p.on('framenavigated',f=>{if(f===p.mainFrame())report.entries++})
  p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),new URL(r.url()).pathname])})
  try{
    const file='tools/roma/francisco-film.html'
    const page=await p.goto(server.resolvedUrls.local[0]+file+'?renderer=webgl')
    assert.equal(page.status(),200)
    await p.waitForFunction(()=>typeof window.take==='function',null,{timeout:60000})
    const result=await p.evaluate(()=>window.take())
    const bytes=JSON.stringify(result)+'\n'
    await save('trace.json',bytes)
    const {frames,steps,runMs,backend,geometry}=result
    const drawn=frames.filter(([,ms])=>ms!==null)
    Object.assign(report,{backend,geometry,runMs,hash:digest(bytes),draws:drawn.length,
      distinct:new Set(drawn.map(f=>f[0])).size,steps:steps.length,ways:[...new Set(steps.map(s=>s.way))],
      last:steps.at(-1),longestFrameMs:Math.max(...drawn.slice(1).map((f,k)=>f[1]-drawn[k][1]))})
    assert.equal(backend,'WebGL2');assert.ok(geometry>0)
    assert.equal(steps.length,988);assert.ok(steps.at(-1).end)
    assert.deepEqual(report.ways,[206824315,1125564093,192182431])
    assert.ok(steps.every(d=>d.ground&&d.level&&d.damage===0&&d.speed>=2.4&&d.y===0))
    assert.ok(drawn.every((f,i)=>f[2]>0&&(!i||f[0]>=drawn[i-1][0])))
    assert.equal(drawn.at(-1)[0],steps.length-1)
    await p.waitForTimeout(240)
  }finally{await closePage(p,dir,'turn',report)}
  const raw=(await readdir(dir)).filter(x=>x.endsWith('.webm'))
  assert.equal(raw.length,1)
  const pts=times(raw[0])
  assert.deepEqual(times('turn.mp4'),pts)
  assert.ok(pts.length&&pts.every((v,i)=>Math.abs(v-i/25)<.001))
  assert.equal(report.entries,1)
  assert.deepEqual(report.errors,[])
  report.frames=pts.length;report.complete=true
  console.log(JSON.stringify(report))
}finally{
  report.finished=new Date().toISOString()
  await save('report.json',JSON.stringify(report,null,2)+'\n')
  await browser?.close();await server.close()
}
