import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {BufferGeometry,MeshStandardMaterial,Sphere,Vector3} from 'three'
import {unpack} from '../src/actors/figure-pack.ts'
import {FigureGait,PoseFade,readMotions} from '../src/actors/figure-gait.ts'
import {buildFigure,playable,writeGait} from '../src/actors/figures.ts'

const read=async name=>{const b=await readFile(new URL('../public/assets/'+name,import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
const motions=readMotions(await read('people-motion.bin'))
async function person(id){
  const {meta,arrays}=unpack(await read('person-'+id+'.bin'))
  const g=new BufferGeometry();g.boundingSphere=new Sphere()
  return {meta,arrays,figure:buildFigure({id,sex:id.includes('female')?'f':'m',bones:meta.bones,height:meta.height,levels:[g,g,g],material:new MeshStandardMaterial()})}
}
test('every street figure is complete, bounded and shares one skeleton',async()=>{
  for(const id of playable){
    const {meta,arrays}=await person(id),n=arrays.position.length/3
    assert.deepEqual(meta.bones.map(b=>b[0]),motions.bones,id)
    assert.ok(meta.height>1.55&&meta.height<2,id+' '+meta.height)
    for(const [name,size] of [['normal',3],['uv',2],['joint',4],['weight',4]])assert.equal(arrays[name].length,n*size,id+' '+name)
    for(let i=0;i<n;i++)assert.equal(arrays.weight.subarray(i*4,i*4+4).reduce((a,b)=>a+b,0),255)
    for(const level of ['index','mid','low'])assert.ok(arrays[level].every(i=>i<n),id+' '+level)
    assert.ok(arrays.low.length<arrays.mid.length&&arrays.mid.length<arrays.index.length)
  }
})
test('gait shares are a partition and move in order with pace',()=>{
  for(let v=0;v<8;v+=.05){
    const s=FigureGait.shares(v)
    assert.ok(Math.abs(s.reduce((a,b)=>a+b,0)-1)<1e-9);assert.ok(s.every(w=>w>=0))
  }
  assert.equal(FigureGait.shares(0)[0],1);assert.equal(FigureGait.shares(7)[3],1)
})
function slide(figure,sex,speed){
  const gait=new FigureGait(motions,sex),toe=['LeftToeBase','RightToeBase'].map(n=>figure.root.getObjectByName(n))
  const p=new Vector3();let z=0,prior=[],worst=0,sum=0,count=0,low=9
  for(let i=0;i<240;i++){
    z+=speed/60;gait.update({time:i/60,speed,yaw:0});writeGait(figure,gait);figure.root.position.z=z;figure.root.updateMatrixWorld(true)
    toe.forEach((t,k)=>{t.getWorldPosition(p);low=Math.min(low,p.y)
      if(i>90&&prior[k]&&p.y<.011&&prior[k].y<.011){const v=Math.abs(p.z-prior[k].z)*60;worst=Math.max(worst,v);sum+=v;count++}
      prior[k]=p.clone()})
  }
  return {mean:sum/count,low,count}
}
test('a planted foot stays with the ground through walk, run and sprint',async()=>{
  for(const id of ['male-10','female-05','business-male-06']){
    const {figure}=await person(id)
    for(const speed of [1.2,1.4,2.2,3.1,4.4,5.8]){
      const r=slide(figure,id.includes('female')?'f':'m',speed)
      if(process.env.SHOW)console.log(id,speed,JSON.stringify(r))
      assert.ok(r.count>6,'no contact at '+speed);assert.ok(r.low>-.03,id+' sinks '+r.low)
      assert.ok(r.mean<.2*speed,id+' slides '+r.mean+' at '+speed)
    }
  }
})
test('a change of motion source starts from the displayed pose',async()=>{
  const {figure}=await person('male-10'),bones=figure.bones.slice(0,22),fade=new PoseFade(bones,.2)
  const arm=bones[10];fade.apply('gait',0)
  const before=arm.quaternion.clone();arm.quaternion.set(1,0,0,0);fade.apply('act',1/60)
  assert.ok(before.angleTo(arm.quaternion)<.2)
  for(let i=0;i<14;i++){arm.quaternion.set(1,0,0,0);fade.apply('act',1/60)}
  assert.ok(Math.abs(arm.quaternion.x)>.99999)
})
