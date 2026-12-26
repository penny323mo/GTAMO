import {chromium,webkit} from 'playwright'
import {host} from '../static.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {gaitCadence} from '../../src/actors/locomotion.ts'
const engine=process.env.ENGINE==='webkit'?webkit:chromium
const label=process.argv[2]||'current'
assert.match(label,/^[a-z0-9-]+$/)
await mkdir('evidence/hero',{recursive:true})
const service=await host(process.env.RELEASE||'dist')
const browser=await engine.launch(engine===chromium?{channel:'chromium'}:{})
const rows=[],errors=[]
try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(service.url+'?view=create&renderer=webgl&diagnostics=1')
  await page.locator('body[data-ready=yes]').waitFor({timeout:40000})
  await page.locator('#category-body').tap()
  await page.locator('#preview-run').tap()
  for(const height of [155,198,179]){
    await page.locator('#range-height').fill(String(height))
    await page.waitForFunction(h=>{
      const s=JSON.parse(document.querySelector('#diagnostics').textContent)
      return s.mode==='creator'&&s.look.height===h&&s.action==='run'&&s.cadence>0
    },height)
    const row=await page.evaluate(async()=>{
      const diag=document.querySelector('#diagnostics')
      const next=()=>new Promise(ok=>requestAnimationFrame(()=>ok(JSON.parse(diag.textContent))))
      const start=await next()
      let old=start,cycles=0,frames=0
      for(let i=0;i<25;i++){
        const current=await next()
        if(current.frame===old.frame)continue
        cycles+=(1+current.phase-old.phase)%1
        old=current
        frames++
      }
      return {height:old.look.height,frames,pose:cycles/(old.time-start.time),solver:old.cadence}
    })
    rows.push({...row,expected:gaitCadence('run',5.4)*1.785669/(height*.01)})
  }
  console.table(rows)
  assert.deepEqual(errors,[])
  for(const row of rows){
    assert.ok(row.frames>=20)
    assert.ok(Math.abs(row.pose-row.solver)<.00001 && Math.abs(row.pose-row.expected)<.00001,'preview diverged at '+row.height)
  }
}finally{
  await writeFile('evidence/hero/cadence-'+label+'-'+engine.name()+'.json',JSON.stringify({rows,errors},null,2)+'\n')
  await browser.close()
  await service.close()
}
