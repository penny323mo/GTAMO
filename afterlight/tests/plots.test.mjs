import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Mission,plots,failures} from '../src/life/mission.ts'
const calm={x:0,z:0,driving:false,met:false,rivals:3,bag:false,stars:0,busted:false,beaten:false}
const deeds={meet:{met:true},ride:{driving:true},fight:{rivals:0},stop:{stopped:true},pickup:{bag:true},swap:{driving:true,swapped:true},take:{driving:true,prize:true},bring:{driving:true,prize:true}}
const finish=m=>{const s=m.stage;if(s.goal==='lose'){m.step(1,{...calm,stars:2});return m.step(1,calm)}return m.step(1,{...calm,...s.at,...deeds[s.goal]})}
for(const plot of plots)test(plot.title+': every stage follows the last, ends in a result, and says only what it can stage',()=>{
 const m=new Mission(plot),seen=[];while(m.status!=='passed')seen.push(finish(m).id)
 assert.deepEqual(seen,plot.stages.map(s=>s.id));assert.equal(m.outcome.pay,plot.pay);assert.ok(plot.won)
 assert.equal(new Set(seen).size,seen.length);assert.equal(plot.rivals.length,3);assert.ok(plot.hosted.includes('meet'))
 const at=plot.stages.find(s=>s.id==='brawl').at;for(const r of plot.rivals)assert.ok(Math.hypot(r.x-at.x,r.z-at.z)<12)
 // The car to be brought back never shares its place with the borrowed one.
 if(plot.prize)for(const p of Object.values(plot.spare))assert.ok(Math.hypot(p.x-plot.prize.x,p.z-plot.prize.z)>7)
 for(const id of [...plot.late,...plot.again,...plot.hosted])assert.ok(seen.includes(id),id)
 const end=plot.stages.at(-1).at;assert.ok(Math.hypot(plot.taker.x-end.x,plot.taker.z-end.z)<(plot.prize?9:3),'somebody is there to take it')
 for(const s of plot.stages)for(const [who,text] of s.lines??[])assert.ok(who&&text.length<60)
 // Pulling up at the kerb nearest the fight has to count as having arrived.
 const reach=plot.stages.find(s=>s.goal==='reach');assert.ok(Math.hypot(plot.spare.fight.x-reach.at.x,plot.spare.fight.z-reach.at.z)<reach.reach,'the kerb is within reach')
 // Nobody can be asked to drive the last stretch faster than a town allows.
 const drop=plot.stages.at(-1),from=plot.spare.late;assert.ok(Math.hypot(drop.at.x-from.x,drop.at.z-from.z)*1.6/plot.limit<14)
})
test('another job starts from its first word with its own clock',()=>{
 const m=new Mission();finish(m);finish(m);m.take(plots[1]);assert.equal(m.status,'offered');assert.equal(m.stage.id,'meet');assert.equal(m.seconds,0);assert.equal(m.left,plots[1].limit)
 while(m.stage.goal!=='deliver')finish(m);for(let i=0;i<plots[1].limit+2;i++)m.step(1,calm);assert.equal(m.failure,'late');assert.ok(plots[1].ends.late[1]!==failures.late[1]);m.retry();assert.equal(m.left,plots[1].limit)
})
const map=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const inside=(p,ring)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [a,b]=ring[i],[d,e]=ring[j];if((b>p.z)!==(e>p.z)&&p.x<(d-a)*(p.z-b)/(e-b)+a)c=!c}return c}
for(const plot of plots)test(plot.title+': nobody and nothing is put inside a building',()=>{
 const spots=[...plot.prize?[plot.prize]:[],plot.host,plot.taker,plot.getaway,...Object.values(plot.spare),...plot.rivals,...plot.mates??[],...plot.stages.flatMap(s=>s.at?[s.from,s.at]:[s.from])]
 for(const p of spots)for(const b of map.buildings)if(!b.base&&b.id!==389178786/* the bus station: a roof on posts */)assert.ok(!inside(p,b.points??b.ring??b.polygon),JSON.stringify(p)+' in '+b.id)
})
test('a car to be brought back has to come back whole, and has to be that car',()=>{
 const m=new Mission(plots.find(p=>p.prize));while(m.stage.goal!=='take')finish(m)
 m.step(1,{...calm,driving:true});assert.equal(m.stage.goal,'take');m.step(1,{...calm,wrecked:true});assert.equal(m.status,'running')
 while(m.stage.goal!=='bring')finish(m);m.step(1,{...calm,...m.stage.at,driving:true});assert.equal(m.status,'running','somebody else’s car will not do')
 m.step(1,{...calm,wrecked:true});assert.equal(m.failure,'wrecked');m.retry();finish(m);assert.equal(m.status,'passed')
})
