import test from 'node:test'
import assert from 'node:assert/strict'
import {Triangle,Vector3} from 'three'
import {skinGap} from '../src/actors/strike-samples.ts'

const v=(x,y,z)=>new Vector3(x,y,z)
const floor=[v(0,0,0),v(1,0,0),v(0,0,1)],one=[0,1,2]

function exhaustive(samples,points,faces){
  const p=new Vector3(),face=new Triangle()
  let best=Infinity
  for(let i=0;i<faces.length;i+=3){
    face.set(points[faces[i]],points[faces[i+1]],points[faces[i+2]])
    for(const s of samples){
      const gap=face.closestPointToPoint(s,p).distanceTo(s)
      if(gap<best)best=gap
    }
  }
  return best<=.12?best:null
}

test('the 12 cm limit includes its boundary without inflating or rounding it',()=>{
  for(const h of [.12-Number.EPSILON,.12,.12+Number.EPSILON]){
    for(const sign of [-1,1])assert.equal(skinGap([v(.25,sign*h,.25)],floor,one),h<=.12?h:null)
  }
  assert.equal(skinGap([],floor,one),null)
  assert.equal(skinGap([v(0,0,0)],floor,[]),null)
  assert.equal(skinGap([v(-.09,0,-.09)],floor,one),null)
  assert.equal(skinGap([v(.51,0,.51)],floor,one),v(.51,0,.51).distanceTo(v(.5,0,.5)))
})

test('sparse, overlapping and degenerate triangles use actual indexed geometry',()=>{
  const points=[v(400,1,-600),v(-.5,.1,.5),v(.5,.1,-.5),v(-.5,.1,-.5),v(0,0,0)]
  for(const faces of [[4,4,4],[1,1,2,1,2,3],[1,2,3,3,2,1,4,4,4],[2,1,3]]){
    for(const samples of [[v(0,0,0)],[v(.29,.11,-.31),v(-200,-2,300)],[v(399.99,1,-600)]]){
      assert.equal(skinGap(samples,points,faces),exhaustive(samples,points,faces))
    }
  }
})

test('moving a pose in place recomputes the minimum without mutating inputs',()=>{
  const a=v(.2,.05,.2),b=v(-.1,.1,-.1)
  const samples=Object.freeze([a,b]),points=Object.freeze(floor.map(x=>Object.freeze(x.clone())))
  const faces=Object.freeze(one.slice())
  for(const y of [.05,.4,-.08,0]){
    a.y=y
    const before=samples.map(x=>x.clone())
    assert.equal(skinGap(samples,points,faces),exhaustive(samples,points,faces))
    assert.deepEqual(samples,before)
  }
})

test('a translated cloud matches exhaustive Three.js distance across cell boundaries and winding',()=>{
  let seed=5192
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296-.5)
  for(const base of [v(0,0,0),v(27.19,1.34,-10.56),v(-272.1,.83,312.7)]){
    const cloud=(n,spread)=>Array.from({length:n},()=>v(next(),next(),next()).multiplyScalar(spread).add(base))
    const samples=cloud(1568,.22),points=cloud(195,.47)
    const faces=points.map((_,i)=>i)
    for(const shift of [0,.081,.172,.27,.6]){
      const pose=samples.map(s=>s.clone().addScaledVector(v(-.6,1,.8),shift))
      for(const order of [faces,faces.slice().reverse()]){
        assert.equal(skinGap(pose,points,order),exhaustive(pose,points,order))
      }
    }
  }
})
