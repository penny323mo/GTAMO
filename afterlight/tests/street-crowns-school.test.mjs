import test from 'node:test'
import assert from 'node:assert/strict'
import {leafCrown,treeModel} from '../src/roma/furnish-trees.ts'
import {schoolFittings} from '../src/roma/school-wall.ts'

test('the trees of Rua de Roma wear the same leaf sprays as the other streets, clear of the wall and the lens',()=>{
 for(const v of [0,1,2,3]){
  const young=v===3,{boughs,inner}=treeModel(v,young);assert.ok(boughs.length>10&&boughs.length<45,'boughs '+boughs.length)
  const far=leafCrown(boughs,young,false,1),near=leafCrown(boughs,young,true,2),old=inner.index?inner.index.count:inner.getAttribute('position').count
  // Seen from afar it costs about what the loose cards did.
  assert.ok(far.index.count<old*1.7,`${far.index.count} against ${old}`);assert.ok(near.index.count/3<6500)
  for(const g of [far,near]){const b=g.boundingBox;assert.ok(b.min.z>-.64,'through the wall '+b.min.z);assert.ok(b.min.y>(young?2.8:3.2),'in the lens '+b.min.y);assert.ok(b.max.y>(young?4:6))
   // Lit as one mass: a card keeps the crown's normal, not its own.
   const n=g.getAttribute('normal'),p=g.getAttribute('position');let up=0,top=0;for(let i=0;i<p.count;i++)if(p.getY(i)>b.max.y-.8){top++;if(n.getY(i)>0)up++};assert.ok(up>top*.75,`${up} of ${top}`)}
 }
})
for(const mirrored of [false,true])test('the school wall has solid fittings that stand off it and face outwards'+(mirrored?', either way round':''),()=>{
 const point=(u,y,d)=>mirrored?[-u,y,d]:[u,y,d],m=schoolFittings(point,10.7,20),p=m.geometry.getAttribute('position'),n=m.geometry.getAttribute('normal');m.geometry.computeBoundingBox()
 const b=m.geometry.boundingBox;assert.ok(b.min.z>-.05&&b.max.z<.6);assert.ok(Math.max(Math.abs(b.min.x),Math.abs(b.max.x))<10.9&&b.max.y<20.1);assert.ok(p.count/3<9000)
 let out=0,back=0;for(let i=0;i<p.count;i+=3){const z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;if(Math.abs(n.getZ(i))>.9&&z>.3)n.getZ(i)>0?out++:back++}
 assert.ok(out>0&&back<=out,`${out} ${back}`)
 // Nothing is screwed over the banner or the three notice boards.
 for(let i=0;i<p.count;i++){const u=Math.abs(p.getX(i)),y=p.getY(i);assert.ok(!(u>1&&u<8.8&&y>1.05&&y<2.4),`on a notice board ${u} ${y}`);assert.ok(!(u>.8&&u<9.1&&y>4&&y<4.9),`on the banner ${u} ${y}`)}
})
