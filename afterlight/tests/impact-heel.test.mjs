import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {Resident} from '../src/life/traffic.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {createEncounters} from '../src/life/encounters.ts'

// Rua de Roma replay. The closest wall and columns select the actual
// oblique fall heading. Preserve the post on the open side of the fall.
const boxes=[
 [38.7611,-15.1952,3.8844,4.953,-.0135,0,3.95],
 [40.5529,-12.7878,.222,.82,-.0135,0,3.95],
 [39.76,-9.5617,.3993,.3993,0,.105,2.3403],
 [40.7749,-12.7848,.222,.82,-.0135,0,3.95],
 [36.9049,-12.837,.222,.82,-.0135,0,3.95],
 [42.782,-15.211,4.1844,4.953,-.0135,0,3.95],
 [36.4251,-14.5626,.784,4.32,-.0135,0,3.95]
].map(([x,z,width,depth,yaw,base,height])=>({x,z,width,depth,yaw,base,height}))

function replay(hz,sign,floorBrace){
 const id=1414925908,dt=1/60,life=new StreetLife(new Group(),[],[],{floorTake:true,floorObstacles:()=>boxes,response:'brace',floorBrace})
 const n=new Resident({kind:'walk',id,x:38.89,z:-11.5,ux:1,uz:0,length:25.5,min:0,max:0,roma:true})
 const game=createEncounters({physics:{sight:()=>100}}),camera=new PerspectiveCamera(59,1.6,.05,100)
 const hero={x:39.722839304071385,y:n.y,z:n.z+1.241381640797767*sign,speed:0,yaw:Math.atan2(-.832839304071385,-1.241381640797767*sign)}
 life.traffic={people:[n],cars:[]};life.encounters=game
 camera.position.set(n.plan.x+1.2,2,n.z+5);camera.lookAt(n.plan.x,.95,n.z);camera.updateMatrixWorld(true)
 let prev,peak=0,path=0,contacts=0
 const hits=[]
 try{
  for(let k=1;k<=889;k++){
   if(game.holds(id)){n.speed=0;n.action='idle'}
   else n.advance(dt,k*dt,hero,[],[],[])
   game.step(dt,hero,[n],{yaw:hero.yaw,kick:k===660||k===746||k===832})
   if(game.impactFrame&&game.hud.impact)hits.push([k,game.hud.targetHp])
   if(k>=849)assert.equal(game.npcPose(id)?.action,'down')
   if(k<610||hz===30&&k%2)continue
   life.draw(camera,k*dt,0)
   const actor=life.residentModel(id)

   if(k<847)continue
   const foot=actor.joints.pelvis.parent
   actor.root.updateMatrixWorld(true)
   const {position,skinIndex}=foot.geometry.attributes
   const points=[]
   let slip=0
   for(let i=0;i<position.count;i++){
    if(!foot.skeleton.bones[skinIndex.getX(i)].name.startsWith('foot.'))continue
    const p=points[i]=foot.getVertexPosition(i,new Vector3()).applyMatrix4(foot.matrixWorld)
    const last=prev?.[i]
    if(k>=849&&last&&last.y<=n.y+.003&&p.y<=n.y+.003)
     slip=Math.max(slip,Math.hypot(p.x-last.x,p.z-last.z))
   }
   if(slip>0)contacts++
   peak=Math.max(peak,slip)
   path+=slip
   prev=points
  }
  assert.deepEqual(hits,[[677,38],[763,16],[849,0]])
  return {path,peak,contacts}
 }finally{life.dispose()}
}
for(const hz of [30,60])test('rear tread accepts the first impact until lift at '+hz+' Hz',t=>{
 for(const sign of [1,-1]){
  const base=replay(hz,sign,false),held=replay(hz,sign,true)
  t.diagnostic(JSON.stringify({hz,sign,base,held}))
  assert.ok(base.peak>.05&&held.peak<.008)
  assert.ok(held.path<.1*base.path)
  assert.ok(held.contacts>=base.contacts)
 }
})
