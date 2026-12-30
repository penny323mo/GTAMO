import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EncounterFraming} from '../src/render/encounter-framing.ts'
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
function brawl(steady){
 const f=new EncounterFraming();f.steady=steady
 const player={x:0,y:0,z:0},look={yaw:0,pitch:.1};let last=0,total=0,most=0,window=[],lost=0
 for(let i=0;i<1200;i++){
  // Three opponents around the front, a different one every 0.7 s.
  const a=[-.9,.5,1.5][Math.floor(i/42)%3],other={x:Math.sin(a)*1.2,y:0,z:Math.cos(a)*1.2}
  const yaw=f.update(1/60,player,look,other,844/390).yaw,d=wrap(yaw-last);last=yaw
  total+=Math.abs(d);window.push(d);if(window.length>30)window.shift()
  most=Math.max(most,Math.abs(window.reduce((x,y)=>x+y,0)))
  // Neither hidden behind the player nor out of the picture once settled.
  const off=Math.abs(wrap(yaw-a));if(i%42>36&&off>1.5)lost++
 }
 return {total,most,lost}
}
test('changing opponents in a brawl does not whip the view round',()=>{
 const old=brawl(false),now=brawl(true)
 assert.ok(old.most>Math.PI/3);assert.ok(now.most<Math.PI/4,'half a second turned '+now.most)
 assert.ok(now.total<old.total*.5);assert.equal(now.lost,0)
})
