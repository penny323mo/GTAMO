import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createEncounters} from '../src/life/encounters.ts'
import {readMotions} from '../src/actors/figure-gait.ts'

const dt=1/60
const physics={sight:(a,b)=>Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)}
const make=options=>createEncounters({physics,...options})
const person=(x,z,id=1)=>({id,x,y:0,z,yaw:0,visible:true,activity:'walk',speed:0})
const player=()=>({x:0,y:0,z:0,yaw:0,speed:0})

test('every recorded fighting take has a licence, and a blow has a landing moment',async()=>{
 const book=JSON.parse(await readFile('tools/people/motions.json','utf8'))
 const file=await readFile('public/assets/people-action.bin')
 const set=readMotions(file.buffer.slice(file.byteOffset,file.byteOffset+file.length))
 assert.deepEqual([...set.clips.keys()].sort(),book.takes.map(t=>t.id).sort())
 for(const t of book.takes){
  assert.ok(book.sources[t.licence],t.id)
  if(!t.blow)continue
  const c=set.clips.get(t.id)
  assert.ok(c.hit>.1&&c.hit<c.seconds-.2,t.id)
  assert.ok(Math.hypot(c.reach[0],c.reach[2])>.2,t.id)
 }
})
test('a neutral blow turns to the only person near, but prefers the one ahead',()=>{
 for(const kick of [false,true]){
  const all=make({stepIn:.95,allRound:true}),old=make({})
  for(const [x,z] of [[0,1.2],[1.2,0],[-1.2,0],[0,-1.2]])
   assert.ok(all.nearest(player(),[person(x,z)],{yaw:0,kick}))
  assert.equal(old.nearest(player(),[person(0,-1.2)],{yaw:0,kick}),undefined)
  const ahead=person(0,1.3,2)
  assert.equal(all.nearest(player(),[person(0,-.9),ahead],{yaw:0,kick}),ahead)
  assert.equal(all.nearest(player(),[person(0,-2.6)],{yaw:0,kick}),undefined)
 }
})
test('a blow from beyond arm reach lands only if the feet close the gap',()=>{
 const run=step=>{
  const e=make({stepIn:.95}),p=player(),n=person(0,1.9)
  for(let i=0;i<30;i++){
   e.step(dt,p,[n],i?{}:{punch:true})
   if(step&&e.closing)p.z=Math.min(.9,p.z+6.6*dt)
  }
  return e.hud.targetHp
 }
 assert.equal(run(true),46)
 assert.notEqual(run(false),46)
})
test('somebody knocked down keeps a shoe on the ground until the hips have dropped',async()=>{
 const {FigureAction}=await import('../src/actors/figure-action.ts'),{buildFigure}=await import('../src/actors/figures.ts')
 const {unpack}=await import('../src/actors/figure-pack.ts'),{BufferGeometry,MeshStandardMaterial,Sphere,Vector3}=await import('three')
 const open=async n=>{const b=await readFile('public/assets/'+n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
 const {meta}=unpack(await open('person-male-10.bin')),shape=new BufferGeometry();shape.boundingSphere=new Sphere()
 const f=buildFigure({id:'male-10',sex:'m',bones:meta.bones,height:meta.height,levels:[shape,shape,shape],material:new MeshStandardMaterial()})
 const a=new FigureAction(readMotions(await open('people-action.bin')),f),v=new Vector3()
 const at=n=>f.bones[f.rest.findIndex(b=>b[0]===n)].getWorldPosition(v).clone()
 const input=t=>({pose:{action:'down',phase:t/3.77},downSeconds:3.77})
 for(let i=0;i<8;i++)a.apply(1/60,input(0))
 f.root.updateMatrixWorld(true)
 const start=at('RightFoot'),tall=at('Hips').y;let slid=0,high=0,sat=false
 for(let t=0;t<1.2;t+=1/60){
  a.apply(1/60,input(t));f.root.updateMatrixWorld(true)
  if(at('Hips').y<tall*.4){sat=true;break}
  slid=Math.max(slid,Math.abs(at('RightFoot').z-start.z));high=Math.max(high,Math.min(at('LeftFoot').y,at('RightFoot').y))
 }
 assert.ok(sat);assert.ok(slid<.12,`shoe slid ${slid.toFixed(2)} m`);assert.ok(high<.17,`both shoes ${high.toFixed(2)} m up`)
})
test('whoever is beaten stays down until the fight is over, then gets up and leaves',()=>{
 const run=(stayDown,other)=>{
  const e=make({allRound:true,downTicks:226,stayDown}),p=player(),a=person(0,1,1),b=person(-1.5,0,2),all=other?[a,b]:[a]
  if(other)assert.ok(e.provoke(p,b))
  for(let i=0;i<400&&!e.hud.impact?.down;i++){e.hud.hp=100;e.step(dt,p,all,i%34?{yaw:0}:{kick:true,yaw:0})}
  assert.equal(e.poses.get(1)?.action,'down')
  let up=0
  for(let i=1;i<=400&&!up;i++){e.hud.hp=100;if(other)e.provoke(p,b);e.step(dt,p,all,{yaw:Math.PI});if(e.poses.get(1)?.action!=='down')up=i}
  return up
 }
 assert.ok(run(false,true)>0,'old rule: gets up mid-fight')
 assert.equal(run(true,true),0,'still down while the other fights on')
 assert.ok(run(true,false)>0,'gets up once it is over')
})
test('a beaten person lies still for a minute, then keeps away from whoever did it',()=>{
 const e=make({allRound:true,downTicks:300,stayDown:true,layTicks:3600}),p=player(),a=person(0,1,1);let feared=0;a.alarm=(from,s)=>{feared=s}
 for(let i=0;i<400&&!e.hud.impact?.down;i++){e.hud.hp=100;e.step(dt,p,[a],i%34?{yaw:0}:{kick:true,yaw:0})}
 let up=0;for(let i=1;i<=5000&&!up;i++){e.hud.hp=100;e.step(dt,p,[a],{yaw:Math.PI});if(e.poses.get(1)?.action!=='down')up=i}
 assert.ok(up>3600&&up<4200,'up after '+(up/60).toFixed(1)+' s');assert.ok(feared>5)
})
test('the fight view shows the person being hit beside the hero, not behind their back',async()=>{
 const {EncounterFraming}=await import('../src/render/encounter-framing.ts')
 for(const a of [-1.2,-.3,0,.4,1.4]){
  const f=new EncounterFraming();f.steady=true
  const p={x:0,y:0,z:0},look={yaw:0,pitch:.1},other={x:Math.sin(a),y:0,z:Math.cos(a)};let yaw=0
  for(let i=0;i<150;i++)yaw=f.update(dt,p,look,other,844/390).yaw
  assert.ok(Math.abs(Math.sin(yaw-a))>.5,'at '+a+' only '+Math.sin(yaw-a))
 }
})
test('a recorded leap has no height of its own, and a standing landing is absorbed before the gait returns',async()=>{
 const {FigureAction}=await import('../src/actors/figure-action.ts'),{buildFigure}=await import('../src/actors/figures.ts')
 const {unpack}=await import('../src/actors/figure-pack.ts'),{BufferGeometry,MeshStandardMaterial,Sphere,Vector3}=await import('three')
 const open=async n=>{const b=await readFile('public/assets/'+n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
 const {meta}=unpack(await open('person-male-10.bin')),shape=new BufferGeometry();shape.boundingSphere=new Sphere()
 const f=buildFigure({id:'male-10',sex:'m',bones:meta.bones,height:meta.height,levels:[shape,shape,shape],material:new MeshStandardMaterial()})
 const set=readMotions(await open('people-action.bin')),a=new FigureAction(set,f),v=new Vector3()
 const y=n=>f.bones[f.rest.findIndex(b=>b[0]===n)].getWorldPosition(v).y
 for(const speed of [0,4]){
  a.reset()
  for(let i=0;i<=43;i++){
   a.apply(dt,{leap:{phase:i/43,speed}});f.root.updateMatrixWorld(true)
   if(i<8)continue
   assert.ok(y('Hips')>.72&&y('Hips')<1.2,speed+' hips at '+y('Hips'))
   if(!speed)for(const s of ['Left','Right'])assert.ok(y(s+'Hand')<y(s+'Arm')-.15,'arms held out level')
  }
  let low=9,n=0;for(;n<90&&a.weight>0;n++){a.apply(dt,{moving:speed>0});f.root.updateMatrixWorld(true);if(a.weight>.9)low=Math.min(low,y('Hips'))}
  assert.ok(speed?n<14:n>20&&n<45,speed+' took '+n+' ticks')
 }
})
test('a heavy kick keeps the hero off balance for longer than a fist',()=>{
 const e=make({stepIn:.95,allRound:true,replyDamage:9,spacing:76,styles:true}),me=player(),foe=person(0,1.1,3)
 e.provoke(me,foe)
 const spells=[];let run=0,before=100,loss=0
 for(let i=0;i<60*40&&spells.length<6;i++){
  e.hud.hp=Math.max(e.hud.hp,60);before=e.hud.hp
  e.step(dt,me,[foe])
  if(e.hud.hp<before-5)loss=before-e.hud.hp
  if(e.playerPose?.action==='hit')run++
  else if(run){spells.push([loss,run]);run=0}
 }
 const fist=spells.filter(s=>s[0]===9).map(s=>s[1]),boot=spells.filter(s=>s[0]===16).map(s=>s[1])
 assert.ok(fist.length&&boot.length,JSON.stringify(spells))
 assert.ok(Math.min(...boot)>=Math.max(...fist)+9,JSON.stringify(spells))
})
test('on a phone a light blow gives half a second of warning, a heavy one no more than before',()=>{
 // Ticks from the arm going back to the health going down, per blow.
 const waits=warning=>{const e=make({stepIn:.95,allRound:true,replyDamage:9,spacing:76,styles:true,warning}),me=player(),foe=person(0,1.1,3),out={fist:[],boot:[]};e.provoke(me,foe)
  let from=0,hp=e.hud.hp
  for(let i=0;i<60*40;i++){e.hud.hp=hp=Math.max(e.hud.hp,60);e.step(dt,me,[foe])
   if(e.npcPose(3)?.action==='strike'){from++}else from=0
   if(from&&e.hud.hp<hp-5){out[hp-e.hud.hp===9?'fist':'boot'].push(from);from=-999}}
  return {fist:Math.min(...out.fist.filter(n=>n>0)),boot:Math.min(...out.boot.filter(n=>n>0))}}
 const desk=waits(0),phone=waits(8)
 assert.ok(phone.fist>=desk.fist+7&&phone.fist>=30,JSON.stringify([desk,phone]));assert.equal(phone.boot,desk.boot)
})
test('a fist to the head throws the upper body back, the rear hand further, and never over backwards',async()=>{
 const {FigureAction}=await import('../src/actors/figure-action.ts'),{buildFigure}=await import('../src/actors/figures.ts')
 const {unpack}=await import('../src/actors/figure-pack.ts'),{BufferGeometry,MeshStandardMaterial,Sphere,Vector3}=await import('three')
 const open=async n=>{const b=await readFile('public/assets/'+n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
 const {meta}=unpack(await open('person-male-10.bin')),motions=readMotions(await open('people-action.bin'))
 const lean=(recoil,left)=>{
  const shape=new BufferGeometry();shape.boundingSphere=new Sphere()
  const f=buildFigure({id:'male-10',sex:'m',bones:meta.bones,height:meta.height,levels:[shape,shape,shape],material:new MeshStandardMaterial()})
  const a=new FigureAction(motions,f),at=n=>f.bones[f.rest.findIndex(b=>b[0]===n)].getWorldPosition(new Vector3())
  // Degrees the head is behind the hips, away from the opponent.
  const angle=()=>{f.root.updateMatrixWorld(true);const h=at('Hips'),k=at('Head');return -Math.atan2(k.z-h.z,k.y-h.y)*180/Math.PI}
  for(let i=0;i<40;i++)a.apply(dt,{pose:{action:'guard',phase:i/60},foe:true})
  const rest=angle();let most=-99
  for(let i=0;i<60;i++){
   // The same easing the street uses to walk a struck body back.
   const step=left*(1-Math.exp(-dt*7));left-=step
   const pace=left>.004?-step/dt:0
   a.apply(dt,{pose:i<17?{action:'hit',phase:i/17,recoil}:{action:'guard',phase:(i-17)/60},foe:true,pace});most=Math.max(most,angle())
  }
  return {rest,most,end:angle()}
 }
 const jab=lean(1,.5),cross=lean(-1,.85)
 assert.ok(jab.most-jab.rest>9,JSON.stringify(jab));assert.ok(cross.most>jab.most,JSON.stringify({jab,cross}))
 assert.ok(cross.most<34,JSON.stringify(cross));assert.ok(Math.abs(cross.end-cross.rest)<6,JSON.stringify(cross))
})
test('a blow that lands takes down the notice that the last one missed',()=>{
 const e=make({allRound:true}),p=player(),n=person(0,3)
 for(let i=0;i<32;i++)e.step(dt,p,[n],i?{yaw:0}:{punch:true,yaw:0})
 assert.match(e.hud.hint,/打空/)
 n.z=1
 for(let i=0;i<40&&!e.impactFrame;i++)e.step(dt,p,[n],i?{yaw:0}:{punch:true,yaw:0})
 assert.ok(e.impactFrame);assert.doesNotMatch(e.hud.hint,/打空/)
})
test('between blows the fists stay by the jaw and keep moving, standing or stepping',async()=>{
 const {FigureAction}=await import('../src/actors/figure-action.ts'),{buildFigure}=await import('../src/actors/figures.ts')
 const {unpack}=await import('../src/actors/figure-pack.ts'),{BufferGeometry,MeshStandardMaterial,Sphere,Vector3}=await import('three')
 const open=async n=>{const b=await readFile('public/assets/'+n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
 const {meta}=unpack(await open('person-male-10.bin')),shape=new BufferGeometry();shape.boundingSphere=new Sphere()
 const f=buildFigure({id:'male-10',sex:'m',bones:meta.bones,height:meta.height,levels:[shape,shape,shape],material:new MeshStandardMaterial()})
 const set=readMotions(await open('people-action.bin')),v=new Vector3()
 const at=n=>f.bones[f.rest.findIndex(b=>b[0]===n)].getWorldPosition(v).clone()
 for(const pace of [0,.6,-.6]){
  const a=new FigureAction(set,f);let far=0,low=1e9,high=-1e9
  for(let i=0;i<240;i++){
   a.apply(1/60,{foe:true,pace,pose:{action:'guard',phase:0,stagePhase:0,stage:'active'}})
   if(i<40)continue
   f.root.updateMatrixWorld(true)
   const head=at('Head'),l=at('LeftHand').sub(head),r=at('RightHand').sub(head)
   far=Math.max(far,l.z,r.z);low=Math.min(low,l.y);high=Math.max(high,l.y)
  }
  assert.ok(far<.42,`pace ${pace}: hand ${far.toFixed(2)} m ahead of the head`)
  assert.ok(low>-.34,`pace ${pace}: hand hangs ${low.toFixed(2)}`)
  assert.ok(high-low>.02,`pace ${pace}: the guard is frozen`)
 }
})
test('a fist that landed lets the other shoulder through before the guard is back',()=>{
 const run=allRound=>{
  const e=make({allRound}),p=player(),a=person(0,1,1),at=[];
  for(let i=0;i<90&&at.length<3;i++){e.hud.hp=100;const q=e.others?.get?.(1);if(q)q.hp=100;e.step(dt,p,[a],i%8===0?{punch:true,yaw:0}:{yaw:0});if(e.hud.impact&&e.impactFrame)at.push(i)}
  return at}
 const now=run(true);assert.ok(now.length===3&&now[2]-now[0]<=52,'blows on ticks '+now)
})
test('whoever is knocked senseless goes over backwards and does not sit down upright',async()=>{
 const {FigureAction}=await import('../src/actors/figure-action.ts'),{buildFigure}=await import('../src/actors/figures.ts')
 const open=async n=>{const b=await readFile('public/assets/'+n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
 const {unpack}=await import('../src/actors/figure-pack.ts'),{BufferGeometry,MeshStandardMaterial,Sphere,Vector3}=await import('three')
 const {meta}=unpack(await open('person-male-10.bin')),s=new BufferGeometry();s.boundingSphere=new Sphere()
 const f=buildFigure({id:'male-10',sex:'m',bones:meta.bones,height:meta.height,levels:[s,s,s],material:new MeshStandardMaterial()})
 const a=new FigureAction(readMotions(await open('people-action.bin')),f),at=n=>f.bones[f.rest.findIndex(b=>b[0]===n)].getWorldPosition(new Vector3())
 let stand=0,half=0,worst=0
 for(let i=0;i<70;i++){
  a.apply(dt,{pose:{action:'down',phase:i*dt/60},downSeconds:60,foe:true});f.bones[0].updateWorldMatrix(true,true);f.bones[0].updateMatrixWorld(true)
  const h=at('Hips'),n=at('Neck'),d=n.clone().sub(h),back=Math.atan2(-d.z,d.y)*180/Math.PI
  if(!i)stand=h.y
  if(!half&&h.y<stand*.55)half=back
  if(h.y<stand*.4)worst=Math.max(worst,90-back)
 }
 assert.ok(half>45,'leans back '+half.toFixed(0)+' degrees with the hips half way down')
 assert.ok(worst<45,'never sits: '+worst.toFixed(0)+' degrees above the ground with the hips down')
})
test('a kick in the belt bends a body over for a good half second, a fist to the head does not',async()=>{
 const {FigureAction}=await import('../src/actors/figure-action.ts'),{buildFigure}=await import('../src/actors/figures.ts')
 const open=async n=>{const b=await readFile('public/assets/'+n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
 const {unpack}=await import('../src/actors/figure-pack.ts'),{BufferGeometry,MeshStandardMaterial,Sphere,Vector3}=await import('three')
 const {meta}=unpack(await open('person-male-10.bin')),s=new BufferGeometry();s.boundingSphere=new Sphere()
 const run=pose=>{
  const f=buildFigure({id:'male-10',sex:'m',bones:meta.bones,height:meta.height,levels:[s,s,s],material:new MeshStandardMaterial()})
  const a=new FigureAction(readMotions(set),f),at=n=>f.bones[f.rest.findIndex(b=>b[0]===n)].getWorldPosition(new Vector3())
  let bent=0
  for(let i=0;i<30;i++)a.apply(dt,{pose:{action:'guard',phase:0},foe:true})
  f.root.updateMatrixWorld(true);const tall=at('Head').y
  for(let i=0;i<80;i++){a.apply(dt,{pose:i<40?{action:'hit',phase:i/40,...pose}:{action:'guard',phase:0},foe:true});f.root.updateMatrixWorld(true);if(at('Head').y<tall-.2)bent++}
  return [bent,a.bent]
 }
 const set=await open('people-action.bin'),[kick,left]=run({blow:{damage:22,gap:1,yaw:0}}),[fist]=run({blow:{damage:14,gap:1,yaw:0}})
 assert.ok(kick>=27,'bent over for '+kick+' ticks');assert.ok(left<.05,'straightens up again');assert.ok(fist<6,'fist '+fist)
})
test('the knees of somebody out cold sink down, and come up again before he rises',async()=>{
 const {FigureAction}=await import('../src/actors/figure-action.ts'),{buildFigure}=await import('../src/actors/figures.ts')
 const open=async n=>{const b=await readFile('public/assets/'+n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
 const {unpack}=await import('../src/actors/figure-pack.ts'),{BufferGeometry,MeshStandardMaterial,Sphere,Vector3}=await import('three')
 const {meta}=unpack(await open('person-male-10.bin')),s=new BufferGeometry();s.boundingSphere=new Sphere()
 const f=buildFigure({id:'male-10',sex:'m',bones:meta.bones,height:meta.height,levels:[s,s,s],material:new MeshStandardMaterial()})
 const a=new FigureAction(readMotions(await open('people-action.bin')),f),y=n=>f.bones[f.rest.findIndex(b=>b[0]===n)].getWorldPosition(new Vector3()).y
 const at={};let jump=0,last
 for(let i=0;i<600;i++){a.apply(dt,{pose:{action:'down',phase:i/600},downSeconds:10,foe:true});f.root.updateMatrixWorld(true)
  const k=[y('LeftLeg'),y('RightLeg')];if(last&&i>90&&i<480)jump=Math.max(jump,...k.map((v,j)=>Math.abs(v-last[j])));last=k;if(i===300)at.lying=[...k,y('LeftFoot'),y('RightFoot')]}
 assert.ok(Math.max(...at.lying)<.32,'knees and heels down: '+at.lying.map(v=>v.toFixed(2)));assert.ok(Math.min(...at.lying)>.02,'not in the ground');assert.ok(jump<.03,'no jump '+jump.toFixed(3))
})
