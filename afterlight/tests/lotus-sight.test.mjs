import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {CoastKit} from '../src/roma/coast-kit.ts'
import {mantle} from '../src/roma/coast-figure.ts'

// Sight lines to the bowed face from the centre and both sides of the approach.
// At the higher elevation the same test guards the close inspection camera.
for(const detail of [true,false])test('scarf clears the landmark face at '+(detail?'near':'far')+' detail',()=>{
 const k=new CoastKit()
 try{
   k.zone('mantle',0,0,1800,b=>mantle(b,0,0,detail))
   k.root.updateMatrixWorld(true)
   const blocked=[]
   for(const x of [-6,0,6])for(const y of [2,26.5]){
     const eye=new Vector3(x,y,-30)
     for(const tx of [-.25,.2,.65])for(const ty of [27.36,27.7,28.08]){
       const direction=new Vector3(tx,ty,-1.27).sub(eye)
       const ray=new Raycaster(eye,direction.clone().normalize(),0,direction.length())
       if(ray.intersectObject(k.root,true).length)blocked.push([x,y,tx,ty])
     }
   }
   assert.equal(blocked.length,0,'scarf covers '+blocked.length+' of 54 sight lines')
 }finally{k.dispose()}
})
