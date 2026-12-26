import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {Texture,Vector3} from 'three'
import {fitLead} from '../src/actors/lead.ts'
import {baseLook} from '../src/actors/appearance.ts'
import {createParked} from '../src/roma/parked.ts'

// Decode the real bones, skin weights, morphs and cuts, leaving image decoding to browser checks.
const loader=new GLTFLoader()
loader.register(()=>({name:'untexturedFit',loadTexture:()=>Promise.resolve(new Texture())}))
async function load(name){
 const b=readFileSync(new URL('../public/assets/'+name+'.glb',import.meta.url))
 return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
test('actual lead fits front cabin or scooter for three heights and both steering locks',async()=>{
 const [model,cuts]=await Promise.all([load('long'),load('cuts')])
 const hero=fitLead(model.scene,cuts.scenes)
 const p=new Vector3(),hand=new Vector3()
 let clock=0,smallest=Infinity,clearance=Infinity,grip=0,overlap=0,total=0
 try{
  for(const kind of ['car','van','scooter'])for(const style of [0,1]){
   const bike=kind==='scooter',vehicle={x:0,y:0,z:0,yaw:0,seed:12,style,kind}
   const fleet=createParked([vehicle]),drive=fleet.take(vehicle.seed)
   const control=drive.root.getObjectByName('driver-control')
   try{
    drive.seat.add(hero.root)
    for(const height of [155,179,198]){
     hero.dress({...baseLook,height})
     for(const steer of [-.55,0,.55]){
      hero.pose({action:'drive',time:clock++,speed:3,vehicle:drive.target.motorKind,steer})
      drive.sync({...vehicle,steer,distance:1.3})
      drive.root.updateMatrixWorld(true)
      let top=0,bottom=Infinity
      hero.root.traverseVisible(n=>{
       if(!n.isSkinnedMesh)return
       for(let j=0;j<n.geometry.attributes.position.count;j++){
        n.getVertexPosition(j,p).applyMatrix4(n.matrixWorld)
        bottom=Math.min(bottom,p.y);top=Math.max(top,p.y)
       }
      })
      const limit=bike?2.02:kind==='van'?(style?1.61:1.81):1.38
      if(!bike)clearance=Math.min(clearance,limit-top)
      assert.ok(top<limit,JSON.stringify([kind,style,height,steer,'head',top]))
      assert.ok(bottom>.185,JSON.stringify([kind,style,height,steer,'feet',bottom]))
      smallest=Math.min(smallest,bottom)
      for(const sign of [-1,1]){
       // Match the wrist to the driven rim or bar in vehicle local space.
       hero.joints[sign>0?'hand.L':'hand.R'].getWorldPosition(hand)
       p.set(sign*(bike?.305:.168),bike?1.013:0,bike?-.183:0)
       control.localToWorld(p)
       const offset=hand.distanceTo(p)
       grip=Math.max(grip,offset)
       assert.ok(offset<.157,JSON.stringify([kind,style,height,steer,'wrist',offset]))
      }
      if(!bike){
       const opening=drive.root.children.find(o=>o.isMesh&&o.name.endsWith('.trim')).geometry.getAttribute('position')
       for(let i=0;i<opening.count;i++){
        p.fromBufferAttribute(opening,i)
        if(p.x<-.22&&p.x>-.57&&p.y>.80&&p.y<.95&&p.z>.36&&p.z<.675)overlap++
       }
      }
      total++
     }
    }
   }finally{hero.root.removeFromParent();fleet.dispose()}
  }
  assert.equal(overlap,0)
  assert.equal(total,54)
  console.log({total,smallest,clearance,grip})
 }finally{hero.dispose()}
})
