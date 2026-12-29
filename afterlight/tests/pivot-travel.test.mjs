import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Walker} from '../src/sim/walk.ts'

function make(){
 const calls=[]
 const p=new Walker({move(_,delta){calls.push(delta);return delta},railAhead(){return null}},0,0)
 p.yaw=0
 return {p,calls}
}
const back={groundResponse:'capture',pivot:true,forward:-1}

test('a standing reversal moves on the first sweep but does not outrun the support exchange',()=>{
 for(const rate of [30,60,120]){
  const dt=1/rate,{p,calls}=make()
  let phase=0
  for(let i=1;i<=Math.round(.5*rate);i++){
   p.step(back,dt)
   assert.equal(calls.length,i)
   assert.equal(p.action,'walk')
   assert.ok(p.z<0&&p.speed>=.14&&p.speed<=2.2+1e-7)
   if(i*dt<.45){
    assert.equal(p.travel.clip,'B1')
    assert.ok(p.travel.phase>phase)
    phase=p.travel.phase
   }
   if(i===.20*rate)assert.ok(-p.z>.036&&-p.z<.060,'support crossed '+(-p.z)+' m')
   if(i===.30*rate)assert.ok(-p.z>.081&&-p.z<.15)
  }
  assert.ok(-p.z>.41&&-p.z<.53&&Math.abs(p.speed-2.2)<1e-6)
 }
})

test('redirect, release, sprint, obstruction, punch and jump can each interrupt a planted start',()=>{
 for(const kind of ['side','release','sprint','collision','fight','jump','fold','place']){
  const {p}=make()
  for(let i=0;i<6;i++)p.step(back,1/60)
  assert.equal(p.travel.pivoting,true)
  if(kind==='fold')p.stopOnSurfaceChange()
  else if(kind==='place')p.place(4,6)
  else{
   if(kind==='collision')p.scene.move=()=>({x:0,y:0,z:0})
   const changes={side:{forward:0,right:1},release:{forward:0},sprint:{run:true},fight:{groundResponse:'combat',forward:0},jump:{jump:true}}
   p.step({...back,...changes[kind]},1/60)
  }
  assert.equal(p.travel.pivoting,false,kind)
  if(kind==='jump')assert.equal(p.action,'jump')
  if(kind==='release'||kind==='collision'||kind==='fight'||kind==='fold')assert.equal(p.speed,0)
  if(kind==='side')assert.ok(p.x<0)
  if(kind==='sprint')assert.equal(p.travel.clip,'C1')
 }
})

test('only a deep standing about-face is paced, including gentle thumb pressure',()=>{
 for(const input of [{yaw:0},{yaw:-Math.PI/2},{yaw:Math.PI/2},{yaw:Math.PI,run:true}]){
  const a=make().p,b=make().p
  for(let i=0;i<40;i++){
   a.step({...back,forward:1,...input},1/60)
   b.step({...back,forward:1,...input,pivot:false},1/60)
   assert.deepEqual([a.x,a.z,a.speed,a.yaw,a.travel.phase],[b.x,b.z,b.speed,b.yaw,b.travel.phase])
  }
 }
 const p=make().p
 for(let i=0;i<36;i++){
  p.step({...back,forward:-.12},1/60)
  assert.ok(p.speed>=.1&&p.speed<=.264001)
 }
})
