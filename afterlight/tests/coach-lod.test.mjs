import assert from 'node:assert/strict'
import test from 'node:test'
import {Color,Group,Vector3} from 'three'
import {parkCoaches} from '../src/roma/parked-coaches.ts'
import {freeGroup} from '../src/render/geometry.ts'

function stage(){
 const group=new Group()
 const coach={x:0,y:0,z:0,yaw:0,seed:23,color:0x287777,active:false,damage:0,public:true}
 const render=parkCoaches(group,[coach])
 render(new Vector3(0,2,26),0,0)
 const get=key=>group.getObjectByName('Zona B · coach '+key)
 return {group,get,render}
}
test('the approach keeps the five original route letters, windscreen gradient and the curved coach trim',()=>{
 const {group,get}=stage()
 try{
   const g=get('middle').geometry
   const p=g.getAttribute('position'),c=g.getAttribute('color')
   const colours=new Set(),strokes=new Set(),stripe=new Set()
   const colour=new Color()
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
     const hex=colour.fromBufferAttribute(c,i).getHex()
     if(z>4.51&&y>2.41&&y<2.703&&Math.abs(x)<.9&&colour.r>.7&&colour.g>.28&&colour.b<.21){
       strokes.add(Math.round(x*100))
     }
     if(z>4.52&&y>1.2&&y<2.42&&colour.b>colour.r*1.6)colours.add(hex)
     if(x>1.182&&Math.abs(z)<2&&y>.48&&y<1.15&&hex===0xf0e6cb)stripe.add(Math.round(y*10))
   }
   assert.ok(strokes.size>=10,'route reduced to rectangles')
   assert.ok(colours.size>=2,'windscreen lost the sky gradient')
   assert.ok(stripe.size>=4,'lost painted tide line at 26 m')
   for(const attribute of ['normal','position','color'])assert.ok(g.attributes[attribute].array.every(Number.isFinite))
 }finally{freeGroup(group)}
})
test('coach changes tier without a duplicate, a lost shadow or a paint change',()=>{
 const {group,get,render}=stage()
 const tint=new Color()
 try{
   for(const [z,key,paint] of [[108,'distance','far enamel'],[61,'middle','skirt'],[9,'close','enamel'],[10.5,'close','enamel'],[11,'middle','skirt'],[68,'distance','far enamel']]){
     render(new Vector3(0,1.38,z),.4,.2)
     assert.deepEqual(['distance','middle','close'].filter(k=>get(k).visible),[key])
     get(paint).getColorAt(0,tint)
     assert.equal(tint.getHex(),0x287777)
     assert.equal(group.getObjectByName('Zona B · parked shade').count,1)
   }
 }finally{freeGroup(group)}
})
