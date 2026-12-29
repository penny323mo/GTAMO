import assert from 'node:assert/strict'
import test from 'node:test'
import {Pedals} from '../src/ui/pedals.ts'
import {AxleBody,shaft} from '../src/sim/axle-dynamics.ts'

const key='BrakeReverse'
function run(parking,hold,rate=60,grip=1.04){
 const b=new AxleBody(),p=new Pedals(),dt=1/60
 let dist=0,first=-1,pressed=0,off=0,speed=0
 for(let i=0;i<hold+120;i++){
  const pad={right:0,forward:0,down:(...codes)=>i<hold&&codes.includes(key)}
  const cmd=p.command(pad,b.u,dt,parking)
  if((cmd.forward??0)<0&&first<0)first=i
  if(i>=hold&&b.u<0)assert.ok(cmd.brake)
  b.advance(shaft(b,cmd,dt,0,false,true),grip,dt)
  dist-=b.u*dt
  if(i===hold-1){pressed=dist;speed=-b.u}
  if(i>=hold&&b.u===0&&!off)off=(i-hold+1)/rate
  assert.ok(b.u<=0&&b.gripUse<=1+1e-10)
 }
 return {first,pressed,dist,speed,off}
}

test('the same held brake that drove into the Roma rider must let a saloon back roughly one bay width',t=>{
 for(const grip of [1.04,.55]){
  // Same dwell and 89 powered reverse ticks from rest as in tourC53. The
  // moving street hazard contacted the tail after just 2.38 m displacement.
  const current=run(false,105,60,grip),next=run(true,105,60,grip)
  t.diagnostic(JSON.stringify({grip,current,next}))
  assert.equal(next.first,16)
  assert.equal(next.first,current.first)
  assert.ok(current.pressed>2.38)
  assert.ok(next.pressed>=1&&next.pressed<1.8&&next.dist<2.1)
  assert.ok(next.off>0&&next.off<.52)
  const held=run(true,300,60,grip)
  assert.ok(held.speed>5,'full reverse speed is still available')
 }
})
test('a fresh hold after cancellation must re-enter the brake dwell and start gently again',()=>{
 const pedals=new Pedals(),pad={right:0,forward:0,down:(...codes)=>codes.includes(key)}
 const seq=()=>Array.from({length:22},()=>pedals.command(pad,0,1/60,true))
 const first=seq()
 for(let n=0;n<170;n++)pedals.command(pad,-1,1/60,true)
 pedals.reset()
 assert.deepEqual(seq(),first)
 assert.ok(first.at(-1).forward<0&&first.at(-1).forward>-.8)
 assert.deepEqual(pedals.command({...pad,down:(...codes)=>codes.includes('Reverse')},0,1/60,true).forward,-1)
})
