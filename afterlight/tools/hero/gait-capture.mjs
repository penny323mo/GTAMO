import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {width,height,viewNames} from './gait-probe.mjs'

export async function render(dir,append=false){
 const errors=[],results=[],seen=new Set()
 const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'})
 await server.listen()
 let browser
 try{
  browser=await chromium.launch({channel:'chromium'})
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:2})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
  await mkdir(dir+'/frames',{recursive:true})
  await page.exposeFunction('takeGaitFrame',async({action,i,png})=>{
    assert.ok(['walk','run'].includes(action)&&Number.isSafeInteger(i)&&i>=120&&i<360)
    const key=action+'-'+i
    assert.ok(!seen.has(key));seen.add(key)
    const b=Buffer.from(png,'base64')
    assert.equal(b.readUInt32BE(16),1200);assert.equal(b.readUInt32BE(20),840)
    await writeFile(dir+'/frames/'+key+'.png',b,{flag:'wx'})
  })
  await page.goto(server.resolvedUrls.local[0]+'tools/hero/gait-view.html?renderer=webgl')
  await page.waitForFunction(()=>window.captureGait!==undefined,null,{timeout:30000})
  for(const action of ['walk','run']){
    const cpu=JSON.parse(await readFile(dir+'/'+action+'-120.json'))
    const existing=append?new Set(await readdir(dir+'/frames')):new Set()
    const skip=cpu.map(row=>row.i).filter(i=>existing.has(action+'-'+i+'.png'))
    const {rows,...stats}=await page.evaluate(([a,e])=>window.captureGait(a,e),[action,skip])
    assert.equal(stats.backend,'WebGL2');assert.equal(stats.scale,2)
    assert.deepEqual(stats.shape,[52,21,1])
    assert.deepEqual([stats.w,stats.h],[width*2,height*2])
    assert.equal(rows.length,cpu.length)
    let maxMm=0,maxPx=0
    for(const [j,row] of rows.entries()){
      const expected=cpu[j]
      assert.equal(row.i,expected.i)
      if(!skip.includes(row.i))assert.ok(seen.has(action+'-'+row.i))
      for(const s of ['L','R']){
        const a=row[s],b=expected[s]
        assert.equal(a.planted,b.planted)
        for(const k of Object.keys(a.mm)){
          for(let j=0;j<3;j++)maxMm=Math.max(maxMm,Math.abs(a.mm[k][j]-b.mm[k][j]))
          for(const v of viewNames)for(let j=0;j<2;j++)maxPx=Math.max(maxPx,Math.abs(a.projection[v][k][j]-b.projection[v][k][j]))
        }
      }
    }
    assert.ok(maxMm<.1&&maxPx<.05)
    assert.equal(stats.frames+skip.length,cpu.length)
    const result={action,...stats,maxMm,maxPx,retained:skip.length}
    console.log('rendered',JSON.stringify(result))
    results.push(result)
  }
  assert.deepEqual(errors,[])
  await writeFile(dir+(append?'/render-remaining.json':'/render.json'),JSON.stringify({browser:browser.version(),results,errors},null,2)+'\n')
 }finally{
  await browser?.close()
  await server.close()
 }
}
