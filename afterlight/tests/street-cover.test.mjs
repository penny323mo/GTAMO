import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Cover,wallsOf} from '../src/render/cover.ts'

const box=(x,z,r,top,base=0)=>[x-r,base,z-r,x+r,top,z+r]
const wall=(o)=>({x:0,z:0,width:40,depth:12,height:30,yaw:0,...o})
const seen=(walls,b,eye=[0,1.6,0],drift=1.5)=>{const c=new Cover(drift);c.build(wallsOf(walls),...eye);return !c.hides(b)}
// The honest answer, by tracing from many eyes to every corner of the box.
function traced(walls,b,drift){
 const solid=(x,y,z)=>walls.some(w=>{const dx=x-w.x,dz=z-w.z,s=Math.sin(w.yaw),c=Math.cos(w.yaw);return Math.abs(dx*c-dz*s)<w.width/2&&Math.abs(dx*s+dz*c)<w.depth/2&&y>(w.base??0)-3*(w.base?0:1)&&y<w.height})
 for(const [i,j] of [[0,0],[drift,0],[-drift,0],[0,drift],[0,-drift],[drift*.7,drift*.7],[-drift*.7,-drift*.7]])
  for(let k=0;k<27;k++){
   const t=[b[0]+(b[3]-b[0])*(k%3)/2,b[1]+(b[4]-b[1])*(Math.floor(k/3)%3)/2,b[2]+(b[5]-b[2])*Math.floor(k/9)/2]
   let hit=false
   for(let n=0;n<1500&&!hit;n++){const f=n/1500;hit=solid(i+(t[0]-i)*f,1.6+(t[1]-1.6)*f,j+(t[2]-j)*f)}
   if(!hit)return true
  }
 return false
}
test('a building hides what stands well behind it, and nothing beside, above or inside it',()=>{
 const w=[wall({z:30})]
 assert.ok(!seen(w,box(0,120,5,8)))
 assert.ok(seen(w,box(120,120,5,8)),'beside');assert.ok(seen(w,box(0,120,5,160)),'above')
 assert.ok(seen(w,box(0,30,2,3)),'inside');assert.ok(seen(w,box(0,42,2,3)),'its own back rooms');assert.ok(seen(w,box(0,12,2,3)),'in front')
 assert.ok(seen([wall({z:30,base:5})],box(0,120,5,4)),'under a raised storey')
 assert.ok(seen([wall({z:30,vault:true})],box(0,120,5,8)),'an arch')
})
test('over many random streets nothing that can be seen is dropped',()=>{
 let n=7;const rnd=()=>(n=(n*16807)%2147483647)/2147483647
 let hidden=0
 for(let k=0;k<220;k++){
  const walls=Array.from({length:7},()=>{const a=rnd()*6.283,d=22+rnd()*70;return wall({x:Math.sin(a)*d,z:Math.cos(a)*d,yaw:rnd()*3,width:10+rnd()*45,depth:.2+rnd()*20,height:8+rnd()*40})})
  const a=rnd()*6.283,d=70+rnd()*250,b=box(Math.sin(a)*d,Math.cos(a)*d,1+rnd()*9,2+rnd()*20)
  if(seen(walls,b))continue
  hidden++;assert.ok(!traced(walls,b,1.5),'case '+k+' was visible')
 }
 assert.ok(hidden>25,'only '+hidden+' hidden')
})
