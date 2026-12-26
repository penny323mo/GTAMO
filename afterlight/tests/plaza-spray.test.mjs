import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createPlaza} from '../src/roma/plaza.ts'

test('water from the inner ring returns towards the centre in fine strands, with detached spray on the same draw',()=>{
 const root=createPlaza()
 try{
   const eye=new Vector3(-186,1.67,164)
   root.update(eye,0,0,.31)
   const jet=root.getObjectByName('park · fountain'),g=jet.geometry,p=g.attributes.position
   const uses=new Uint16Array(p.count)
   for(const i of g.index.array)uses[i]++
   let fine=0,drops=0,landings=0
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
     assert.ok(Number.isFinite(x+y+z)&&y>-.13&&y<4.2)
     if(uses[i]===1)drops++
     if(z>=188||y>.084||uses[i]===1)continue
     const r=Math.hypot(x+186.31,z-180.15)
     if(Math.abs(r-3.7)<.037)fine++
     if(r>1.98&&r<2.34)landings++
   }
   assert.ok(landings>=76,'inward tips '+landings)
   assert.ok(fine>=86,'thin nozzles '+fine)
   assert.ok(drops>=58*15*3,'fine drops '+drops)
   const before=p.array.slice()
   root.update(eye,.1,.5,.348)
   let moved=0
   for(let j=0;j<p.count;j++)if(uses[j]===1&&Math.abs(p.getY(j)-before[j*3+1])>.008)moved++
   assert.ok(moved>drops/2)
   assert.equal(g.attributes.position,p)
   assert.equal(jet.material.forceSinglePass,true)
   assert.ok(g.index.count/3<9600)
   assert.ok(root.getObjectByName('park · water').material.metalness<.36)
 }finally{root.dispose()}
})
