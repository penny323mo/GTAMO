import test from 'node:test'
import assert from 'node:assert/strict'
import {LinearFilter,LinearMipmapLinearFilter,MeshStandardMaterial,NoColorSpace,RepeatWrapping,SRGBColorSpace} from 'three'
import {brickPaving} from '../src/roma/paving.ts'

const maps=['map','normalMap','roughnessMap','aoMap']
function at(t,x,z,c=1){
  const {data,width:w,height:h}=t.image
  const u=Math.floor((x*t.repeat.x%1+1)%1*w),v=Math.floor((z*t.repeat.y%1+1)%1*h)
  return data[4*(w*v+u)+c]
}
const displacement=.1/Math.SQRT2
// Independent probes in the two directions 45° to the street, in 10 cm units.
const sample=(t,u,v,c)=>at(t,(u-v)*displacement,(u+v)*displacement,c)

test('one ordinary PBR material uses metre UVs, correct colour spaces, mipmaps and a bounded texture budget',()=>{
  const m=brickPaving()
  try{
    assert.ok(m instanceof MeshStandardMaterial)
    assert.equal(m.metalness,0)
    assert.equal(m.transparent,false)
    assert.equal(m.depthWrite,true)
    assert.equal(m.roughness,1)
    let total=0
    for(const name of maps){
      const t=m[name]
      assert.ok(t.isDataTexture)
      assert.equal(t.colorSpace,name==='map'?SRGBColorSpace:NoColorSpace)
      assert.equal(t.channel,0)
      assert.equal(t.wrapS,RepeatWrapping);assert.equal(t.wrapT,RepeatWrapping)
      assert.equal(t.minFilter,LinearMipmapLinearFilter)
      assert.equal(t.magFilter,LinearFilter);assert.ok(t.anisotropy>=4)
      assert.ok(t.generateMipmaps&&t.version>0)
      assert.ok(t.image.data instanceof Uint8Array)
      assert.equal(t.image.data.byteLength,4*t.image.width*t.image.height)
      assert.equal(t.repeat.x,t.repeat.y)
      total+=t.image.data.byteLength
    }
    assert.ok(total<4*1024*1024)
    assert.ok(1/m.aoMap.repeat.x>10)
    assert.ok(m.map.repeat.equals(m.normalMap.repeat)&&m.map.repeat.equals(m.roughnessMap.repeat))
    assert.ok(Math.abs(1/m.map.repeat.x-.1*16*Math.SQRT2)<1e-10)
  }finally{m.dispose()}
})

test('true herringbone bonds span 20 × 10 cm, with no false grout halfway along either orientation',()=>{
  const m=brickPaving()
  try{
    const g=m.map
    let inside=0,join=0,checks=0,stable=0
    for(let u=-8;u<8;u++)for(let v=-8;v<8;v++){
      const k=(u-v+32)%4
      // A horizontal pair joins along +u. A perpendicular pair joins along +v.
      const horizontal=k===0
      if(!horizontal&&k!==3)continue
      const a=horizontal?1:.5,b=horizontal?.5:1
      const centre=sample(g,u+a,v+b)
      const outer=sample(g,u+2*a,v+b)
      const side=sample(g,u+a,v+2*b)
      const l=sample(g,u+.5,v+.5)
      const r=sample(g,u+2*a-.5,v+2*b-.5)
      if(Math.abs(l-r)<18)stable++
      inside+=centre;join+=(outer+side)/2;checks++
    }
    assert.equal(checks,128)
    assert.ok(inside/checks>132&&inside/checks<189)
    assert.ok((inside-join)/checks>30,JSON.stringify({inside,join,checks}))
    assert.ok(stable/checks>.91)
  }finally{m.dispose()}
})

test('warm variegated bricks, worn recesses, tangent-space normals and low-frequency dirt survive across seams',()=>{
  const m=brickPaving()
  try{
    const base=m.map.image.data,n=m.normalMap.image.data,r=m.roughnessMap.image.data,a=m.aoMap.image.data
    const size=m.map.image.width
    let warm=0,slope=0,edges=0,joins=0,field=0,low=255,high=0
    const colours=new Set(),rough=new Set()
    for(let k=0;k<base.length;k+=4){
      if(base[k]>base[k+1]&&base[k+1]>base[k+2])warm++
      colours.add(base[k+1]);rough.add(r[k+1])
      const length=Math.hypot(n[k]/127.5-1,n[k+1]/127.5-1,n[k+2]/127.5-1)
      assert.ok(length>.987&&length<1.013&&n[k+2]>215)
      if(Math.abs(n[k]-128)+Math.abs(n[k+1]-128)>21)slope++
      if(base[k+1]<116) {edges++;joins+=r[k+1]} else field+=r[k+1]
    }
    const pixels=base.length/4
    assert.ok(warm/pixels>.95)
    assert.ok(slope/pixels>.045&&slope/pixels<.31)
    assert.ok(edges/pixels>.015&&edges/pixels<.19)
    assert.ok(joins/edges>field/(pixels-edges)+7)
    assert.ok(colours.size>80&&rough.size>36)
    for(let k=0;k<a.length;k+=4){low=Math.min(low,a[k]);high=Math.max(high,a[k])}
    assert.ok(high-low>32)
    // Both wrap boundaries should look like an ordinary internal edge.
    for(const data of [base,n,r]){
      for(const vertical of [false,true]){
        const index=(x,y)=>(vertical?x*size+y:y*size+x)*4+1
        let wrap=0,ordinary=0
        for(let t=0;t<size;t++){
          wrap+=Math.abs(data[index(size-1,t)]-data[index(0,t)])
          for(let p=0;p<13;p++)ordinary+=Math.abs(data[index(p*31+35,t)]-data[index(p*31+36,t)])/13
        }
        assert.ok(wrap/ordinary>.60&&wrap/ordinary<1.5,JSON.stringify({wrap,ordinary,vertical}))
      }
    }
  }finally{m.dispose()}
})

test('independent material instances stay byte-identical, and disposal releases only the owned maps once',()=>{
  const a=brickPaving(),b=brickPaving()
  const counts=[],other=[]
  for(const key of maps){
    assert.notEqual(a[key],b[key])
    assert.notEqual(a[key].image.data.buffer,b[key].image.data.buffer)
    assert.deepEqual(a[key].image.data,b[key].image.data)
    a[key].addEventListener('dispose',()=>counts.push(key))
    b[key].addEventListener('dispose',()=>other.push(key))
  }
  a.dispose();a.dispose()
  assert.deepEqual(counts.sort(),[...maps].sort())
  assert.deepEqual(other,[])
  b.dispose()
  assert.deepEqual(other.sort(),[...maps].sort())
})
