import {test} from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'
import {FootClearance} from '../src/actors/foot-clearance.ts'

await Physics.init()
const heights=[1.55,baseHeight,1.98],flat=()=>0
const front=(yaw=0,span=2)=>({x:span*Math.sin(yaw),z:span*Math.cos(yaw),width:16,depth:.4,height:9,base:0,yaw})
function pose(a,w,time,room,ground=flat){
 a.root.position.set(w.x,w.y,w.z);a.root.rotation.y=w.yaw
 a.rig.pose({time,speed:w.speed,action:w.action,ground,clearance:room.at(w)})
 a.root.updateMatrixWorld(true)
}

test('Straight, oblique and corner approaches keep the actual tread clear during an abrupt stop and a pivot away',()=>{
 const worst={depth:-Infinity,anchor:0,at:'',poses:0,air:0,contact:0}
 for(const height of heights){
  const scene=new Physics(),a=actor(height),room=new FootClearance(scene),w=new Walker(scene,0,0)
  try{
   for(const [yaw,slide,corner,hz,run] of [
     [0,0,false,30,true],[Math.PI,0,false,60,true],[-Math.PI/2,.48,false,60,true],
     [1.43,-.43,false,120,true],[-1.14,.6,false,30,false],[.39,-.46,false,60,false],
     [0,Math.PI/4,true,60,true],[-.63,Math.PI/4,true,30,true],[Math.PI/2,0,false,120,false]
   ]){
    const boxes=corner?[front(yaw),front(yaw+Math.PI/2)]:[front(yaw)]
    scene.replace(boxes);a.rig.reset();w.place(0,0);w.yaw=yaw+slide
    const cut=Math.ceil(hz*(run?.48:.98)),turn=cut+Math.ceil(.43*hz)
    let held=0,closest=Infinity
    for(let tick=0;tick<turn+Math.ceil(.7*hz);tick++){
      if(tick===cut)w.stopOnSurfaceChange()
      const command=tick<cut?{forward:1,run,yaw:yaw+slide}:tick<turn?{}:{forward:1,run,yaw:yaw+slide+Math.PI}
      w.step(command,1/hz)
      pose(a,w,.17+tick/hz,room)
      for(const s of ['L','R']){
        const shoe=a.controls[s],f=a.rig.motion[s]
        let floor=Infinity
        const points=shoe.outsole()
        for(const b of boxes){
          const nx=Math.sin(b.yaw),nz=Math.cos(b.yaw)
          closest=Math.min(closest,1.8-w.x*nx-w.z*nz)
          for(const p of points){
            const depth=p.x*nx+p.z*nz-1.8
            floor=Math.min(floor,p.y)
            if(depth>worst.depth){worst.depth=depth;worst.at=[height,yaw,slide,corner,hz,run,tick,s].join('/')}
          }
        }
        if(f.planted){
          const anchor=shoe.sole().distanceTo(f.anchor)
          worst.anchor=Math.max(worst.anchor,anchor)
          worst.contact++
        }
        if(tick>=turn-2&&tick<turn&&Math.abs(floor)<.004&&f.planted)held++
        if(tick>=cut+hz*.085&&tick<turn&&floor>.14)worst.air++
      }
      worst.poses++
    }
    assert.ok(closest<.45&&held===4,JSON.stringify({height,yaw,slide,corner,hz,run,held,closest}))
    assert.equal(room.at(w),undefined,'released after leaving the corner')
   }
  }finally{a.rig.dispose();scene.dispose()}
 }
 console.log('turns',JSON.stringify(worst))
 assert.ok(worst.depth<=0&&worst.anchor<.004&&worst.air===0&&worst.contact>1700,JSON.stringify(worst))
})

test('Kerbs, raised shop thresholds, upper decks and distant walls leave the ground sampler and full gait untouched',()=>{
 const scene=new Physics(),room=new FootClearance(scene),a=actor(1.98),b=actor(1.98)
 const ground=(x,z)=>.028*x+.079*z
 try{
  scene.replace([{...front(0,.56),height:.105},{...front(0,.45),height:.21},
    {...front(0,.76),height:8,base:2.1},{...front(0,.68),base:-7,height:6.9},front(0,25)])
  for(let tick=0;tick<85;tick++){
   const z=tick/100,x=.07,y=ground(x,z),time=tick/60
   const roomHere=room.at({x,y,z})
   assert.equal(roomHere,undefined)
   for(const h of [a,b]){
    h.root.position.set(x,y,z)
    h.rig.pose({time,action:'walk',speed:1.4,ground,clearance:h===a?roomHere:undefined})
    h.root.updateMatrixWorld(true)
   }
   for(const s of ['L','R'])assert.deepEqual(a.controls[s].contact(),b.controls[s].contact())
  }
  scene.replace([front(0,.76)])
  assert.ok(room.at({x:0,z:0,y:0}))
  scene.replace([])
  assert.equal(room.at({x:0,z:0,y:0}),undefined)
 }finally{scene.dispose();a.rig.dispose();b.rig.dispose()}
})
