import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Resident,Traffic,nooks} from '../src/life/traffic.ts'
import {linger} from '../src/life/standing.ts'
import {hides} from '../src/life/street-life.ts'

const plan=o=>({id:9,kind:'walk',x:0,z:0,ux:0,uz:1,length:60,min:-1.2,max:1.2,score:0,...o})
const away={x:500,y:0,z:500,yaw:0,speed:0,driving:false}
test('friends keep abreast the whole way, turn round together and leave a gap between them',()=>{
 const way=plan(),a=new Resident(way,1001,.5),b=new Resident(way,2002,.1)
 assert.ok(b.join(a))
 for(let i=0;i<60*90;i++){
  for(const p of [a,b])p.advance(1/60,i/60,away,[],[a,b],[])
  assert.ok(Math.abs(a.z-b.z)<.35,'out of step by '+Math.abs(a.z-b.z)+' at '+i/60)
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.7)
 }
 const lane=plan({min:-.3,max:.3})
 assert.equal(new Resident(lane,3,.2).join(new Resident(lane,4,.2)),false,'no room for two')
})
const n=(i,j)=>i*5+j+1,roads=[]
for(let j=0;j<5;j++)for(const across of [true,false])roads.push({id:100+j*2+(across?0:1),kind:'residential',zh:'',pt:'',width:9,widthSource:'mapped',lanes:2,
 points:[0,1,2,3,4].map(i=>across?[i*60,j*60]:[j*60,i*60]),nodes:[0,1,2,3,4].map(i=>across?n(i,j):n(j,i)),oneway:false,bridge:false,tunnel:false,layer:0,access:'',maxspeed:50})
const district={id:'grid',roads,paths:[],buildings:[],land:[],water:[],parks:[],crossings:[],signals:[],lights:[],lines:[],labels:[],restrictions:[]}
test('the pavements around the player fill up, and nobody appears where the player is looking',()=>{
 const t=new Traffic(district,[],new Map(),[],{x:120,z:120},{cars:0,people:56,crossing:0})
 const me={x:120,y:0,z:124,yaw:0,speed:1.4,driving:false}
 // A block of flats hides everything west of the player.
 t.inSight=x=>x>112
 const near=()=>t.people.filter(p=>Math.hypot(p.x-me.x,p.z-me.z)<56).length
 let known=new Set(t.people.map(p=>p.id)),sudden=0
 for(let i=0;i<60*40;i++){
  me.z=124+i/60*1.1
  t.step(1/60,me)
  for(const p of t.people)if(!known.has(p.id)){known.add(p.id);const d=Math.hypot(p.x-me.x,p.z-me.z);if(p.x>112&&p.z>me.z&&d<40)sudden++}
 }
 assert.ok(near()>=14,near()+' people nearby');assert.equal(sudden,0)
})
test('a wide street in a busy town carries more than a car at a time, and none pop up in view',()=>{
 const wide=roads.map(r=>r.id===104?{...r,width:14,lanes:4,kind:'primary'}:r)
 const t=new Traffic({...district,roads:wide},[],new Map(),[],{x:120,z:120},{cars:14,people:56,crossing:0})
 // Only the street itself can be seen along; blocks hide the rest.
 const seen=(x,z)=>Math.abs(z-120)<8||Math.abs(x-120)<8
 t.inSight=seen
 const me={x:120,y:0,z:126,yaw:0,speed:0,driving:false},known=new Set(t.cars.map(c=>c.id));let near=0,n=0
 for(let i=0;i<60*120;i++){
  t.step(1/60,me)
  for(const c of t.cars)if(!known.has(c.id)){known.add(c.id);assert.ok(Math.hypot(c.x-me.x,c.z-me.z)>=58);assert.ok(!seen(c.x,c.z)||Math.hypot(c.x-me.x,c.z-me.z)>=118,'appeared in view')}
  if(i>1200){n++;near+=t.cars.filter(c=>Math.abs(c.z-120)<8&&Math.abs(c.x-120)<70).length}
 }
 assert.ok(near/n>=.4,'only '+near/n)
})
test('only a bystander close to the lens and across the hero is taken out of the picture',()=>{
 const lens={x:0,z:0},hero={x:0,z:3.6},at=(x,z)=>hides(lens,hero,{x,z})
 assert.ok(at(0,1.6));assert.ok(at(.45,1.4));assert.ok(at(.3,.4))
 assert.ok(!at(0,2.9),'a friend at the hero\'s shoulder stays')
 assert.ok(!at(1.3,1.6),'so does whoever walks past at the side')
 assert.ok(!at(0,5));assert.ok(!hides(lens,undefined,{x:0,z:1}))
 assert.ok(hides(lens,hero,{x:.5,z:.8},.12)&&!hides(lens,hero,{x:.55,z:.5}),'eases back in a little later')
})
test('people walk on round the corner instead of pacing one stretch, and keep off the road',()=>{
 const t=new Traffic(district,[],new Map(),[],{x:120,z:120},{cars:0,people:56,crossing:0}),me={x:120,y:0,z:120,yaw:0,speed:0,driving:false}
 const seen=new Map(),last=new Map(),turns=new Map();let walked=0,back=0
 for(let i=0;i<60*150;i++){
  t.step(1/60,me)
  for(const p of t.people){
   const before=last.get(p);last.set(p,{x:p.x,z:p.z})
   if(before)assert.ok(Math.hypot(p.x-before.x,p.z-before.z)<.12,'jumped')
   const road=Math.min(...[0,1,2,3,4].map(k=>Math.min(Math.abs(p.x-k*60),Math.abs(p.z-k*60))));assert.ok(road>4.5,'on the carriageway at '+road)
   let s=seen.get(p);if(!s)seen.set(p,s={ways:new Set(),x:p.x,z:p.z,far:0});s.ways.add(p.plan.id);s.far=Math.max(s.far,Math.hypot(p.x-s.x,p.z-s.z))
  }
 }
 const long=[...seen.values()].filter(s=>s.ways.size>2).length
 assert.ok(long>=seen.size*.5,long+' of '+seen.size+' walked on')
 assert.equal(new Set(t.people.map(p=>p.id)).size,t.people.length,'one of each')
})
test('friends stay together round a corner',()=>{
 const r=plan(),next=plan({id:10,x:-4,z:64,ux:-1,uz:0,length:40}),a=new Resident(r,1001,.5),b=new Resident(r,2002,.1)
 a.onward=b.onward=(p,d,paired)=>{assert.ok(paired);return p===r&&d>0?{plan:next,direction:1}:undefined}
 assert.ok(b.join(a));let round=0
 for(let i=0;i<60*120;i++){
  for(const p of [a,b])p.advance(1/60,i/60,away,[],[a,b],[])
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<2.2,'lost each other')
  if(a.plan===next&&b.plan===next)round++
 }
 assert.ok(round>600)
})
test('a driver standing on the bumper backs off for a shut in player, and asks the next one to as well',()=>{
 const make=()=>{const t=new Traffic(district,[],new Map(),[],{x:120,z:120},{cars:14,people:56,crossing:0});t.openAt=()=>true
  const far={x:120,y:0,z:500,yaw:0,speed:0,driving:false};let car
  for(let i=0;i<60*60&&!car;i++){t.step(1/60,far);car=t.cars.find(c=>c.kind==='car'&&c.speed>5&&c.offset>40&&c.lane.metres-c.offset>60&&Math.abs(Math.sin(c.yaw)*Math.cos(c.yaw))<.01)}
  const s=Math.sin(car.yaw),c=Math.cos(car.yaw),me={x:car.x+s*22,y:0,z:car.z+c*22,yaw:car.yaw,speed:0,driving:true,kind:'car'}
  for(let i=0;i<60*8;i++)t.step(1/60,me)
  return {t,car,me,gap:()=>(me.x-car.x)*s+(me.z-car.z)*c}}
 const {t,car,me,gap}=make(),before=gap()
 assert.ok(before<7&&car.speed===0,'waits behind at '+before)
 for(let i=0;i<60*4;i++)t.step(1/60,me)
 assert.ok(Math.abs(gap()-before)<.05,'a car merely waiting in front is left alone')
 t.nudge=1;for(let i=0;i<60*4;i++)t.step(1/60,me)
 assert.ok(Math.abs(gap()-before)<.05,'driving off needs no room behind')
 t.nudge=-1;let last=car.offset
 for(let i=0;i<60*5;i++){t.step(1/60,me);assert.ok(Math.abs(car.offset-last)<.05);last=car.offset}
 assert.ok(gap()>before+4,'backed only '+(gap()-before))
})
test('traffic stops short of somebody fighting in the road, and is not held up for good',()=>{
 const t=new Traffic(district,[],new Map(),[],{x:120,z:120},{cars:14,people:56,crossing:0});t.openAt=()=>true
 const far={x:120,y:0,z:500,yaw:0,speed:0,driving:false};let car
 for(let i=0;i<60*60&&!car;i++){t.step(1/60,far);car=t.cars.find(c=>c.kind==='car'&&c.speed>5&&c.offset>40&&c.lane.metres-c.offset>60&&Math.abs(Math.sin(c.yaw)*Math.cos(c.yaw))<.01)}
 const s=Math.sin(car.yaw),c=Math.cos(car.yaw),at={x:car.x+s*22,z:car.z+c*22}
 const who={id:9e9,x:at.x,y:0,z:at.z,yaw:0,speed:0,visible:true,activity:'idle',action:'idle',advance(){},dodge(){return false}}
 t.actors.push(who)
 const me={x:at.x+4,y:0,z:at.z+4,yaw:0,speed:0,driving:false},gap=()=>(at.x-car.x)*s+(at.z-car.z)*c
 for(let i=0;i<60*12;i++){t.step(1/60,me);assert.ok(gap()>2.4,'drove into them, '+gap())}
 assert.ok(car.speed===0&&gap()<5,'stopped at '+gap())
 for(let i=0;i<60*30&&gap()>-6;i++)t.step(1/60,far)
 assert.ok(gap()<-6||!t.cars.includes(car),'still held up at '+gap())
})
test('somebody standing against a creeping car steps clear of it and does not walk straight back',()=>{
 const t=new Traffic(district,[],new Map(),[],{x:120,z:120},{cars:0,people:56,crossing:0});t.openAt=()=>true
 const far={x:120,y:0,z:500,yaw:0,speed:0,driving:false};t.step(1/60,far)
 const p=t.residents.find(p=>p.visible&&p.plan.kind==='walk')
 for(const yaw of [0,1.1,2.4,-2]){
  const car={x:p.x-Math.cos(yaw)*1.1,y:p.y,z:p.z+Math.sin(yaw)*1.1,yaw,speed:-.1}
  const side=()=>Math.abs((p.x-car.x)*Math.cos(yaw)-(p.z-car.z)*Math.sin(yaw)),before=side()
  for(let i=0;i<20;i++)assert.ok(p.makeRoom(car,.035,()=>true))
  assert.ok(side()>before+.6,'moved '+(side()-before))
 }
 assert.equal(p.makeRoom({x:p.x-1,y:p.y,z:p.z,yaw:0},.035,()=>false),false,'boxed in')
})
test('on arrival people are where the player can see them, not shared out behind the houses',()=>{
 const seen=(x,z)=>Math.abs(z-120)<9
 const t=new Traffic(district,[],new Map(),[],{x:120,z:120},{cars:0,people:56,crossing:0,standing:true})
 t.inSight=seen
 const count=me=>{t.step(1/60,me);return t.people.filter(p=>seen(p.x,p.z)&&Math.hypot(p.x-me.x,p.z-me.z)<40).length}
 const here=count({x:120,y:0,z:120,yaw:Math.PI/2,speed:0,driving:false})
 assert.ok(here>=16,here+' in view')
 assert.equal(new Set(t.people.map(p=>p.id)).size,t.people.length)
})
test('drivers stop short of a fight in the road and drive on when it is over',()=>{
 const run=fight=>{
  const wide=roads.map(r=>r.id===104?{...r,width:14,lanes:4,kind:'primary'}:r)
  const t=new Traffic({...district,roads:wide},[],new Map(),[],{x:150,z:120},{cars:14,people:56,crossing:0});t.openAt=()=>true;t.inSight=(x,z)=>Math.abs(z-120)<8||Math.abs(x-120)<8
  const me={x:150,y:0,z:131,yaw:0,speed:0,driving:false},ring={x:150,z:120,r:10};let entered=0,after=0
  const inside=c=>Math.hypot(c.x-ring.x,c.z-ring.z)<ring.r-1,were=new Set()
  for(let i=0;i<60*150;i++){
   t.cordon=fight&&i<60*90?ring:undefined;t.step(1/60,me)
   for(const c of t.cars){
    if(inside(c)){if(!were.has(c)){were.add(c);if(i<60*90&&i>60*3)entered++;else if(i>=60*90)after++}}else were.delete(c)
   }
  }
  return {entered,after}
 }
 const calm=run(false),brawl=run(true)
 assert.ok(calm.entered>=2,'the street carries traffic: '+calm.entered)
 assert.equal(brawl.entered,0,'cars drove into the fight');assert.ok(brawl.after>=1,'nobody drove on afterwards')
})
test('people walk a narrow pavement whose houses stand at an angle to the kerb',()=>{
 // From 2.6 m of pavement at one end of the block to 1.3 m at the other.
 const wall=x=>124.5+2.6-(x-120)/60*1.3
 const house={id:7,base:0,height:20,points:[[122,wall(122)],[178,wall(178)],[178,150],[122,150]]}
 const t=new Traffic({...district,buildings:[house]},[],new Map(),[],{x:150,z:118},{cars:0,people:56,crossing:0,standing:true})
 const on=t.footways.filter(p=>[p.x,p.x+p.ux*p.length].every(x=>x>121&&x<179)&&p.z>124.5&&p.z<128&&Math.abs(p.ux)>.9)
 const metres=on.reduce((n,p)=>n+p.length,0)
 assert.ok(metres>38,'only '+metres.toFixed(0)+' m of the block is walked')
 for(const p of on)for(let s=0;s<=p.length;s+=.5){
  const x=p.x+p.ux*s,z=p.z+p.uz*s
  assert.ok(z>124.5+.3&&z<wall(x)-.3,`in the road or the wall at ${x.toFixed(1)}`)
 }
})

test('the stretches of pavement round the player fill before the far ones, also when the new streets load first',()=>{
 for(const first of ['streets','player']){
  const at={x:150,z:120},from={x:60,z:60},room={cars:0,people:60,crossing:0,standing:true}
  const t=new Traffic(district,[],new Map(),[],from,room);t.openAt=()=>true;t.inSight=(x,z)=>Math.abs(z-120)<9||Math.abs(x-150)<9
  const me=p=>({...away,...p,y:0});for(let i=0;i<20;i++)t.step(.05,me(from))
  if(first==='streets')t.updateDistrict(district,new Map(),[],at)
  for(let i=0;i<20;i++)t.step(.05,me(at))
  if(first==='player'){t.updateDistrict(district,new Map(),[],at);for(let i=0;i<20;i++)t.step(.05,me(at))}
  const d=t.people.map(p=>Math.hypot(p.x-at.x,p.z-at.z)),near=d.filter(v=>v<30).length
  assert.ok(near>=24,`${first} first: ${near} of ${d.length} within 30 m`);assert.ok(d.length<=60)
 }
})
test('a few metres of pavement that lead nowhere get people standing about, and nobody pacing them',()=>{
 const stub={...district,roads:[{...roads[0],id:900,points:[[108,120],[132,120]],nodes:[901,902]}]}
 const t=new Traffic(stub,[],new Map(),[],{x:120,z:120},{cars:0,people:56,crossing:0,standing:true}),me={x:120,y:0,z:120,yaw:0,speed:0,driving:false}
 t.inSight=()=>true
 for(let i=0;i<60*12;i++)t.step(1/60,me)
 const close=t.people.filter(p=>Math.hypot(p.x-120,p.z-120)<20),from=close.map(p=>[p.x,p.z])
 assert.ok(close.length>=3,close.length+' people')
 for(let i=0;i<60*6;i++)t.step(1/60,me)
 for(const [i,p] of close.entries())assert.ok(Math.hypot(p.x-from[i][0],p.z-from[i][1])<2.5,'paced')
})
test('a pavement broken up by planters keeps its bits of room, and one or two people stand in them',()=>{
 // Kerb along z=0, houses to the south of it; half a metre of pavement, blocked from 6 to 9 and from 14 on.
 const clear=(x,z)=>z>=-.9&&z<=-.4&&x>=0&&!(x>6&&x<9)&&x<14
 const found=nooks(0,0,1,0,1,40,clear)
 assert.deepEqual(found.map(n=>[n.x,n.length]),[[0,6],[9,4.5]])
 const sizes=new Set
 for(let seed=1;seed<60;seed++){
  const who=linger(found[0],3,seed,clear);sizes.add(who.length)
  for(const p of who)assert.ok(clear(found[0].x+p.along,found[0].z))
  if(who.length===2)assert.ok(who[1].along-who[0].along>.8&&Math.cos(who[0].yaw-who[1].yaw)<-.99,'they face each other')
 }
 assert.deepEqual([...sizes].sort(),[1,2])
 assert.equal(linger(found[0],6,3,clear).length,0)
})
test('somebody told where the player is sets out that way, and stays put when level with them',()=>{
 for(const id of [1001,2002,3003,4004])for(const z of [-40,200]){
  const p=new Resident(plan(),id,.5);p.headFor({x:0,z})
  const from=p.z;for(let i=0;i<60*6;i++)p.advance(1/60,i/60,away,[],[p],[])
  assert.ok((p.z-from)*Math.sign(z-from)>2,'walked '+(p.z-from))
 }
})
test('a menu names each dish once',async()=>{
 const text=(await import('node:fs')).readFileSync(new URL('../src/city/shop-stock.ts',import.meta.url),'utf8'),list=text.match(/const dishes=\[([^\]]+)\]/)[1].split(',')
 assert.equal(new Set(list).size,list.length);assert.ok(list.length>=14,'enough for seven rows of two')
})
