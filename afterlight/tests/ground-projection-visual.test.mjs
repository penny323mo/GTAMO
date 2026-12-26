// Opt in with GROUND_CAPTURE=before|after|webkit|webgpu. Use the real worker, PBR materials and zone renderer.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'

const sha=data=>createHash('sha256').update(data).digest('hex')
async function compare(page,reference,id,stats,png){
  const old=JSON.parse(await readFile(resolve(reference,'record.json'),'utf8')).shots.find(s=>s.id===id)
  const baseline=await readFile(resolve(reference,id+'.png'))
  assert.equal(sha(baseline),old.sha256)
  for(const k of ['eye','to','hour','wet','backend','draws'])assert.deepEqual(stats[k],old[k])
  const result=await page.evaluate(async({pair,id})=>{
    const all=await Promise.all(pair.map(async s=>{
      const pic=new Image()
      pic.src='data:image/png;base64,'+s;await pic.decode()
      const c=document.createElement('canvas')
      c.width=pic.naturalWidth;c.height=pic.naturalHeight
      if(c.width!==1060||c.height!==636)throw Error('unexpected camera size')
      const ctx=c.getContext('2d')
      ctx.drawImage(pic,0,0)
      return ctx.getImageData(0,0,c.width,c.height).data
    }))
    const saturated=[0,0],detail=[0,0]
    let total=0,delta=0,changedFrame=0
    for(let i=0;i<all[0].length;i+=4){
      const r=all[1][i]-all[0][i],g=all[1][i+1]-all[0][i+1],b=all[1][i+2]-all[0][i+2]
      if(Math.max(Math.abs(r),Math.abs(g),Math.abs(b))>2)changedFrame++
      const x=i/4%1060,y=Math.floor(i/(1060*4))
      if(id==='east-wet'||id==='east-dry'){
        if(x<359||x>710||y<350||y>509)continue
      }else if(id==='east-level'){
        if(x<392||x>642||y<392||y>420)continue
      }
      total++
      delta+=(r+g+b)/3
      for(let k=0;k<2;k++){
        if(all[k][i]===255&&all[k][i+1]===255)saturated[k]++
        if(x>0)detail[k]+=Math.abs(all[k][i+1]-all[k][i-3])
      }
    }
    return {changedFrame,total,delta:delta/total,saturated,detail:detail.map(x=>x/total)}
  },{pair:[baseline.toString('base64'),png.toString('base64')],id})
  if(['east-wet','east-dry','east-level'].includes(id)){
    assert.ok(result.delta>.45,'no light recovered on '+id)
    assert.ok(result.saturated[1]<result.total*.01,'clipped pavement on '+id)
    assert.ok(result.detail[1]>.5*result.detail[0],'paving detail washed out on '+id)
  }
  if(id.startsWith('arm-'))assert.ok(result.changedFrame>4000)
  if(id==='parked-tree'||id==='east-day')assert.equal(result.changedFrame,0)
  return {...result,triangleDelta:stats.triangles-old.triangles}
}
const label=process.env.GROUND_CAPTURE
if(label)test('matched ground projections on Rua de Roma',{timeout:180000},async()=>{
  assert.match(label,/^[a-z0-9-]+$/)
  const {chromium,webkit}=await import('playwright'),{createServer}=await import('vite')
  const engine=label.includes('webkit')?webkit:chromium,backend=label.includes('webgpu')?'auto':'webgl'
  const dir=resolve(process.env.GROUND_RECEIPTS??'evidence/ground-light',label)
  const reference=process.env.GROUND_REFERENCE
  if(reference)assert.match(reference,/^[a-z0-9-]+$/)
  const cases=[
    ['east-wet',[133.33,2.55,12.83],[129.72,.28,15.53],21.4,1],
    ['east-dry',[133.33,2.55,12.83],[129.72,.28,15.53],21.4,0],
    ['east-level',[132.1,1.64,9.15],[129.86,.94,15.64],21.4,1],
    ['arm-west',[18.13,4.35,-11.17],[16.66,.12,-6.22],21.4,1],
    ['arm-mid',[48.33,3.12,-11.71],[46.85,.13,-7.6],21.4,1],
    ['arm-right',[90.88,3.54,-10.6],[88.77,.12,-6.32],21.4,1],
    ['arm-east',[117.63,3.36,-9.55],[117.57,.35,-4.79],21.4,1],
    ['ramp',[125.53,2.69,-8.84],[123.41,.19,-4.93],21.4,1],
    ['parked-tree',[43.57,1.83,5.96],[43.17,.61,3.38],16.25,0],
    ['east-day',[133.33,2.55,12.83],[129.72,.28,15.53],14,0],
    ['outer-south',[133,1.67,150],[141,2.2,237],21.4,1],
    ['outer-west',[-100,1.64,-4],[-150,2.1,0],21.4,1],
  ]
  await mkdir(dir,{recursive:true})
  const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'})
  const errors=[],warnings=[],shots=[]
  let browser
  try{
    await server.listen()
    browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
    const page=await browser.newPage({viewport:{width:1060,height:636},deviceScaleFactor:1})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{
      if(m.type()==='error')errors.push(m.text().slice(0,260))
      if(m.type()==='warning')warnings.push(m.text().slice(0,200))
    })
    await page.goto(server.resolvedUrls.local[0]+'tools/roma/lenses.html?renderer='+backend)
    await page.waitForFunction(()=>window.districtWitness!==undefined,null,{timeout:80000})
    for(const [id,eye,to,hour,wet] of cases){
      const {counts,...stats}=await page.evaluate(p=>window.districtWitness(...p),[id,eye,to,hour,wet,1])
      const png=await page.screenshot({path:resolve(dir,id+'.png')})
      assert.ok(stats.triangles>0&&png.length>40000)
      assert.equal(stats.backend,backend==='auto'?'WebGPU':'WebGL2')
      const comparison=reference?await compare(page,resolve(dir,'..',reference),id,{...stats,hour,wet},png):undefined
      shots.push({...stats,hour,wet,sha256:sha(png),comparison})
      console.log(id,stats.backend,stats.draws,stats.triangles)
    }
    assert.equal(shots.length,cases.length)
    if(reference)assert.ok(shots[0].comparison.delta>shots[1].comparison.delta)
    assert.deepEqual(errors,[])
  }finally{
    await writeFile(resolve(dir,'record.json'),JSON.stringify({shots,errors,warnings:[...new Set(warnings)],
      engine:engine.name(),version:browser?.version(),localFixture:true,physicalDevice:false,releaseCredit:0},null,2)+'\n')
    await browser?.close()
    await server.close()
  }
})
