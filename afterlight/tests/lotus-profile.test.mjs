import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {createCoastDistrict} from '../src/roma/coast-district.ts'

test('the central crest inclines towards image right; two curved bronze streamers break the outline at different levels',()=>{
 const c=createCoastDistrict([]),x=-185.1,z=348.9
 try{
  for(const d of [34,82,131,172,332,1100]){
    c.update(new Vector3(x,1.7,z-d),.23,.35)
    let crest=0,flare=0,veil=0,lips=0
    const a=new Box3()
    c.traverseVisible(o=>{
      if(!o.isMesh)return
      const m=o.geometry.attributes.position
      for(let i=0;i<m.count;i++){
        const dx=x-m.getX(i),y=m.getY(i),dz=m.getZ(i)-z
        if(y<12||y>32.1||Math.abs(dx)>7||Math.abs(dz)>6)continue
        if(y>31.24)crest=Math.max(crest,dx)
        if(y>13.6&&y<16.6)flare=Math.max(flare,dx)
        if(y>24.2&&y<26.2)veil=Math.max(veil,dx)
        if(y>22.1&&y<26&&dz<-1.36&&Math.abs(dx)<.76)lips++
        a.expandByPoint(new Vector3(dx,y,dz))
      }
    })
    assert.ok(crest>1&&crest<2.25,'crown '+d+' / '+crest)
    assert.ok(flare>4.38&&flare<6.35,'lower hem '+d+' / '+flare)
    assert.ok(veil>3.13&&veil<4.65,'veil '+d+' / '+veil)
    assert.ok(lips>=4,'hands meet at centre '+d)
    assert.ok(a.min.x>-3.9&&a.max.z<4.35,'proportions '+d)
  }
 }finally{c.dispose()}
})
