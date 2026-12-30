/** Try the candidate bays against the built street in a running game and
 * write those with nothing solid inside to src/roma/kerbside-data.ts.
 *   node tools/kerbside/check.mjs candidates.json http://127.0.0.1:PORT/ */
import fs from 'node:fs'
import {chromium} from 'playwright'
const [file,url]=process.argv.slice(2),list=JSON.parse(fs.readFileSync(file))
export function write(good){
  const rows=good.map(b=>`[${b.way},${b.seed},'${b.kind[0]}',${b.x},${b.z},${b.yaw},${b.bay},${b.empty?1:0}]`)
  fs.writeFileSync(new URL('../../src/roma/kerbside-data.ts',import.meta.url),`/** Written by tools/kerbside. Road positions © OpenStreetMap contributors, ODbL 1.0.
 * The bays themselves are estimated: way, number, kind, x, z, yaw, length, empty. */
export type KerbRow=readonly [way:number,seed:number,kind:'c'|'v'|'s',x:number,z:number,yaw:number,bay:number,empty:0|1]
export const kerbRows:readonly KerbRow[]=[
${rows.join(',\n')},
]
`)
}
if(!url)write(list)
else{
  const b=await chromium.launch({channel:'chromium',args:['--use-angle=metal','--enable-gpu']}),p=await b.newPage()
  await p.goto(url+'?diagnostics=1&story=off');await p.locator('#newGame:not([disabled])').click();await p.locator('#startJourney').click()
  await p.locator('body[data-ready=yes]').waitFor({timeout:45000})
  const cells=new Map(),good=[]
  for(const b of list){const k=Math.floor(b.x/110)+','+Math.floor(b.z/110);cells.set(k,[...cells.get(k)??[],b])}
  for(const group of cells.values()){
    const mid=['x','z'].map(k=>group.reduce((a,b)=>a+b[k],0)/group.length)
    await p.evaluate(([x,z])=>{const g=gtamoGame;g.player.place(x,z,0);g.stream.focus(x,z,true)},mid);await p.waitForTimeout(2600)
    const free=await p.evaluate(group=>group.map(b=>{
      const [w,d]=b.kind==='scooter'?[.13,.8]:[.72,2.2],s=Math.sin(b.yaw),q=Math.cos(b.yaw)
      gtamoGame.player.place(b.x+400,b.z+400,0)
      for(let i=-1;i<=1;i+=.5)for(let j=-1;j<=1;j+=.25)if(!gtamoGame.physics.isClear(b.x+q*i*w+s*j*d,.02,b.z-s*i*w+q*j*d,.24))return false
      return true
    }),group)
    good.push(...group.filter((_,i)=>free[i]))
  }
  write(good.sort((a,b)=>a.seed-b.seed));await b.close()
}
