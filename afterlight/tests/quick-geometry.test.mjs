import test from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,BufferAttribute,BufferGeometry,Float32BufferAttribute,IcosahedronGeometry,InterleavedBuffer,InterleavedBufferAttribute,TorusKnotGeometry} from 'three'
import {boundingSphere,vertexNormals} from '../src/render/quick-geometry.ts'
import {atOnce} from '../src/render/steps.ts'
import {findRuns,edgeLawns} from '../src/render/lawn-edge.ts'
import {shadeWalls} from '../src/render/wall-shade.ts'

const bent=g=>{const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)*1.7+300,p.getY(i)+Math.sin(p.getX(i)*9)*.3,p.getZ(i)-900);return g}
const same=(a,b,name)=>{assert.equal(a.length,b.length,name);for(let i=0;i<a.length;i++)assert.ok(Math.abs(a[i]-b[i])<2e-6,`${name} ${i}: ${a[i]} ${b[i]}`)}
test('the quick sums give the same normals and spheres as the long ones',()=>{
  const folded=new BufferGeometry();folded.setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,0,0,1,1,1,1],3));folded.setIndex([0,1,2,1,1,3,2,1,3])
  const list={box:new BoxGeometry(3,2,5),ball:new IcosahedronGeometry(2,2),knot:new TorusKnotGeometry(2,.4,60,9),soup:new TorusKnotGeometry(2,.4,40,7).toNonIndexed(),folded}
  for(const [name,g] of Object.entries(list)){
    bent(g);const q=g.clone(),bare=g.clone();bare.deleteAttribute('normal');g.computeVertexNormals();g.computeBoundingSphere();vertexNormals.call(q);boundingSphere.call(q);vertexNormals.call(bare)
    same(q.attributes.normal.array,g.attributes.normal.array,name);same(bare.attributes.normal.array,g.attributes.normal.array,name)
    assert.ok(Math.abs(q.boundingSphere.radius-g.boundingSphere.radius)<1e-5,name);assert.ok(q.boundingSphere.center.distanceTo(g.boundingSphere.center)<1e-5,name)
  }
})
test('unusual geometry goes the long way, and nothing is no error',()=>{
  const g=new BufferGeometry(),b=new InterleavedBuffer(new Float32Array([0,0,0,9,1,0,0,9,0,0,1,9]),4);g.setAttribute('position',new InterleavedBufferAttribute(b,3,0));vertexNormals.call(g);boundingSphere.call(g)
  assert.deepEqual([...g.attributes.normal.array].map(v=>Math.round(v)+0),[0,-1,0,0,-1,0,0,-1,0]);assert.ok(g.boundingSphere.radius>.7)
  const small=new BufferGeometry();small.setAttribute('position',new BufferAttribute(new Int16Array([0,0,0,2,0,0,0,0,2]),3));vertexNormals.call(small);assert.equal(small.attributes.normal.array[1],-1)
  const none=new BufferGeometry();vertexNormals.call(none);none.setAttribute('position',new Float32BufferAttribute([],3));boundingSphere.call(none)
})
test('long ground work stops often enough to let a picture through',()=>{
  const count=w=>{let n=0;for(;;){const s=w.next();if(s.done)return [n,s.value];n++}}
  const lawn=[[0,0],[400,0],[400,300],[0,300]],yes=()=>true,within=(x,z)=>x>0&&x<400&&z>0&&z<300
  const [a,runs]=count(findRuns([lawn],yes,yes,within));assert.ok(a>=4);assert.ok(count(edgeLawns(runs))[0]>=4)
  const blocks=Array.from({length:40},(_,i)=>({points:[[i*30,0],[i*30+20,0],[i*30+20,20],[i*30,20]],height:30,base:0}))
  assert.ok(count(shadeWalls(blocks,()=>0))[0]>=5);assert.ok(atOnce(shadeWalls(blocks,()=>0)).geometry.index.count>0)
})
