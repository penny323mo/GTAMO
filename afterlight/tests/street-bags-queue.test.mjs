import test from 'node:test'
import assert from 'node:assert/strict'
import {Bone,Group,Vector3} from 'three'
import {Bags,bagForm,bagOf,hang,measure} from '../src/actors/bags.ts'
import {queue} from '../src/life/standing.ts'

const line={x:0,z:0,ux:1,uz:0,length:60,min:-.6,max:.6}
test('a line outside a shop stands along the wall, clear of the walking way',()=>{
 const wall=2.9,clear=(x,z)=>z>-wall&&z<5;let made=0
 for(let seed=1;seed<60;seed++){
  const q=queue(line,30,seed,clear);if(!q.length)continue
  made++;assert.ok(q.length>=4&&q.length<=7)
  for(const [i,p] of q.entries()){assert.ok(Math.abs(p.side)>line.max+.5,'in the way '+p.side);assert.ok(clear(p.along,-p.side),'in the wall')
   if(i){const d=Math.abs(p.along-q[i-1].along);assert.ok(d>.6&&d<1.1,'gap '+d)}}
  // Everybody looks towards the head of the line.
  const way=Math.sign(q[0].along-q.at(-1).along);for(const p of q)assert.ok(Math.sin(p.yaw)*way>.8)
 }
 assert.ok(made>40,'made '+made)
 assert.deepEqual(queue(line,30,7,()=>true),[],'a line with no shop to wait for')
})
test('about half the people carry something, always the same thing',()=>{
 for(const sex of ['m','f']){let n=0;for(let id=1;id<=2000;id++){const b=bagOf(id,sex);assert.deepEqual(b,bagOf(id,sex));if(b)n++}assert.ok(n>800&&n<1300,sex+n)}
 assert.equal(bagOf(undefined,'m'),undefined)
})
test('a pack sits on the back and turns with the body; shopping hangs straight down',()=>{
 const root=new Group(),spine=new Bone(),hand=new Bone();spine.name='Spine2';hand.name='RightHandMiddle1';root.add(spine,hand)
 const at=[new Vector3(0,1.2,0),new Vector3(-.25,.8,0)];spine.position.copy(at[0]);hand.position.copy(at[1])
 const fit={back:-.14,front:.12,shoulder:1.42},middle=k=>{const g=bagForm(k);g.computeBoundingBox();return g.boundingBox.getCenter(new Vector3())}
 const who=kind=>({root,bones:[spine,hand],at,bag:{kind,colour:1},fit})
 const pack=()=>middle('pack').applyMatrix4(hang(who('pack')))
 assert.ok(pack().z<-.06);root.rotation.y=Math.PI/2;root.updateMatrixWorld(true);assert.ok(pack().x<-.06,'left behind by a turn')
 hand.rotation.x=1;const s=middle('shopper').applyMatrix4(hang(who('shopper')));const h=hand.getWorldPosition(new Vector3());assert.ok(h.y-s.y>.2&&Math.hypot(s.x-h.x,s.z-h.z)<.02)
})
test('a street of bags is three batches',()=>{const b=new Bags(),scene=new Group();b.begin();b.end(scene);assert.equal(scene.children.length,3);assert.ok(scene.children.every(c=>!c.visible));b.dispose();assert.equal(scene.children.length,0)})
test('measurements fall back to an ordinary body',()=>{const f=measure(new Float32Array(9),1.75);assert.ok(f.back<0&&f.front>0&&f.shoulder>1.3)})
test('a bag is full to near its edges, not pointed at the top and the bottom',()=>{
 const p=bagForm('pack').getAttribute('position');let top=-9
 for(let i=0;i<p.count;i++)if(p.getY(i)<1.452&&Math.abs(p.getX(i))<.02&&p.getZ(i)<-.15)top=Math.max(top,p.getY(i))
 let wide=0;for(let i=0;i<p.count;i++)if(p.getY(i)>1.452-.065&&p.getY(i)<1.452)wide=Math.max(wide,Math.abs(p.getX(i)))
 assert.ok(wide>.11,'only '+wide.toFixed(3)+' m wide near the top')
})
