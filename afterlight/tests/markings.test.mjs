import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,Vector3,Raycaster} from 'three'
import {romaBays} from '../src/roma/parked-layout.ts'
import {romaCurb,furnishingPlan} from '../src/roma/furnish-layout.ts'
import {markingLayout} from '../src/roma/marking-layout.ts'
import {createMarkings} from '../src/roma/markings.ts'

const bays=romaBays(romaCurb)
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const road=city.roads.find(r=>r.id===170528195)
const data=markingLayout(),items=data.paint
const subset=kind=>items.filter(p=>p.kind===kind)
const close=(a,b,eps=.00001)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)

test('both zebra crossings and forward stop line use projected map coordinates, with one STOP facing +X',()=>{
  assert.ok(road.oneway)
  const x=id=>road.points[road.nodes.indexOf(id)][0]
  const axes=[x(14055962200),x(14055995805)]
  assert.deepEqual(axes,[9.17,123.41])
  for(const axis of axes){
    const bars=subset('zebra').filter(p=>Math.abs(p.points[0][0]-axis)<2)
    assert.ok(bars.length>=8&&bars.length<=13)
    for(const bar of bars){
      const xs=bar.points.map(p=>p[0])
      close((Math.max(...xs)+Math.min(...xs))*.5,axis)
      assert.ok(Math.max(...xs)-Math.min(...xs)>2.5)
    }
  }
  const line=subset('stop-line')
  assert.equal(line.length,1)
  const xs=line[0].points.map(p=>p[0])
  close((Math.max(...xs)+Math.min(...xs))*.5,x(14055995806))
  assert.equal(x(14055995806),129.72)
  const g=subset('letter')
  assert.deepEqual(g.map(p=>p.id),['S','T','O','P'])
  const centres=g.map(p=>p.points.reduce((v,q)=>v+q[1],0)/p.points.length)
  for(let k=1;k<4;k++)assert.ok(centres[k]>centres[k-1])
  assert.equal(g[2].holes.length,1)
  assert.equal(g[3].holes.length,1)
  for(const l of g){
    const v=l.points.map(p=>p[0])
    close((Math.max(...v)+Math.min(...v))*.5,127)
  }
  assert.ok(subset('edge').length>=4)
  assert.ok(subset('guide').length>=8)
})

test('all 63 bays including vacancies keep their own centres, shared dividers and correct inclinations',()=>{
  assert.equal(bays.length,63)
  assert.equal(bays.filter(b=>b.kind==='scooter').length,32)
  assert.equal(bays.filter(b=>b.vacant).length,10)
  assert.deepEqual(data.rows.flatMap(r=>r.ids),bays.map(b=>b.id))
  assert.equal(data.rows.length,6)
  assert.equal(subset('divider').length,bays.length-data.rows.length)
  for(const row of data.rows){
    const cells=row.ids.map(id=>bays.find(b=>b.id===id))
    const t=Math.atan(Math.tan(cells[0].yaw))
    const lateral=([x,z])=>x*Math.cos(t)-z*Math.sin(t)
    for(let i=1;i<cells.length;i++){
      const left=cells[i-1],right=cells[i]
      const q=subset('divider').find(a=>a.id===left.id+'/'+right.id)
      assert.ok(q)
      const u=q.points.map(lateral)
      const a=lateral([left.x,left.z]),b=lateral([right.x,right.z])
      close((Math.min(...u)+Math.max(...u))*.5,(a+b)*.5)
      assert.ok(Math.min(...u)>a+left.width*.42&&Math.max(...u)<b-right.width*.42)
      assert.ok(Math.max(...u)-Math.min(...u)>.045)
    }
  }
})

test('all paint samples remain on asphalt and away from the opposite kerb',()=>{
  for(const a of items){
    for(let k=0;k<a.points.length;k++){
      const [x,z]=a.points[k],[u,v]=a.points[(k+1)%a.points.length]
      for(let p=0;p<=20;p++){
        const x1=x+(u-x)*p/20,z1=z+(v-z)*p/20
        assert.ok(z1>romaCurb(x1,'north')+.008&&z1<romaCurb(x1,'south')-.008,a.kind+' '+a.id+' '+[x1,z1])
      }
    }
  }
  const paint=items.filter(p=>p.kind==='divider'||p.kind==='outline')
  for(const a of paint)for(const [x,z] of a.points){
    assert.ok(z<=-3||z>=.04)
    if(z<0)assert.ok(x<58.1||x>82.4)
    if(z>0)assert.ok(x<48.3||x>54.9)
  }
})

test('street equipment matches the sidewalk side and clears the crossing, post and tree footprints',()=>{
  const fixtures=furnishingPlan(city.buildings)
  assert.equal(data.signs.length,2)
  const sign=data.signs.find(p=>p.kind==='street')
  assert.equal(sign.zh,'羅馬街');assert.equal(sign.pt,'RUA DE ROMA')
  for(const p of data.signs){
    assert.ok(p.z<romaCurb(p.x,'north')-.25)
    assert.ok(Math.abs(p.x-9.17)>1.65&&Math.abs(p.x-123.41)>1.65)
    for(const q of fixtures)assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>.68,JSON.stringify({p,q}))
  }
  assert.ok(data.drainage.some(p=>p.kind==='round'))
  assert.ok(data.drainage.some(p=>p.kind==='grate'&&p.x>125))
  for(const p of data.drainage){
    if(p.y>.1)assert.ok(p.z<romaCurb(p.x,'north')||p.z>romaCurb(p.x,'south'))
    else assert.ok(p.z>romaCurb(p.x,'north')&&p.z<romaCurb(p.x,'south'))
  }
})

test('batches have real thickness, valid PBR normals and indices, no collider or duplicate disposal',()=>{
  const g=createMarkings()
  assert.ok(g instanceof Group)
  assert.ok(!g.colliders?.length)
  g.updateMatrixWorld(true)
  assert.ok(g.children.length<=5)
  let faces=0
  const watched=[]
  const seen=new Set()
  const watch=r=>{
    if(!r||seen.has(r))return
    seen.add(r)
    const record={name:r.name,n:0}
    watched.push(record)
    r.addEventListener('dispose',()=>record.n++)
  }
  for(const m of g.children){
    assert.ok(m.isMesh&&m.material.isMeshStandardMaterial)
    assert.ok(m.receiveShadow)
    const geom=m.geometry,p=geom.attributes.position,n=geom.attributes.normal
    assert.ok(geom.index)
    faces+=geom.index.count/3
    for(const i of geom.index.array)assert.ok(i<p.count)
    for(let i=0;i<n.count;i++){
      const l=new Vector3().fromBufferAttribute(n,i).length()
      assert.ok(l>.99&&l<1.01&&Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)),m.name)
    }
    watch(geom);watch(m.material);watch(m.material.map)
  }
  assert.ok(faces<14500)
  const iron=g.getObjectByName('roma:drainage')
  assert.ok(iron.geometry.boundingBox.min.y<-.015&&iron.geometry.boundingBox.max.y>.108)
  const paint=g.getObjectByName('roma:paint')
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  const hit=(x,z)=>{ray.ray.origin.set(x,5,z);return ray.intersectObject(paint,false).length}
  for(const b of bays)assert.equal(hit(b.x,b.z),0,b.id+' centre')
  for(const o of data.drainage)assert.equal(hit(o.x,o.z),0,o.id)
  for(const a of subset('divider')){
    const x=a.points.reduce((s,p)=>s+p[0],0)/a.points.length
    const z=a.points.reduce((s,p)=>s+p[1],0)/a.points.length
    assert.ok(hit(x,z)>0,a.id)
  }
  g.dispose();g.dispose()
  assert.ok(watched.length>=6)
  for(const r of watched)assert.equal(r.n,1,r.name)
})

test('triangulated paint regions share at most an edge and avoid the full grate footprint',()=>{
  const g=createMarkings()
  try{
    const geom=g.getObjectByName('roma:paint').geometry
    const p=geom.attributes.position,index=geom.index.array
    const tri=[]
    for(let i=0;i<index.length;i+=3){
      const piece=Array.from(index.slice(i,i+3),k=>[p.getX(k),p.getZ(k)])
      tri.push(piece)
      for(const k of [index[i],index[i+1],index[i+2]])assert.ok(geom.attributes.normal.getY(k)>.999)
    }
    const bounds=shape=>{
      const x=shape.map(q=>q[0]),z=shape.map(q=>q[1])
      return [Math.min(...x),Math.max(...x),Math.min(...z),Math.max(...z)]
    }
    // Float32 world X has a maximum ULP of ~0.0153 mm on this stretch.
    const eps=.00002
    function overlap(a,b){
      for(const shape of [a,b])for(let k=0;k<shape.length;k++){
        const [x,z]=shape[k],[u,v]=shape[(k+1)%shape.length]
        const length=Math.hypot(u-x,v-z)
        assert.ok(length>eps)
        const project=([w,h])=>((v-z)*w-(u-x)*h)/length
        const first=a.map(project),other=b.map(project)
        if(Math.max(...first)<=Math.min(...other)+eps||Math.max(...other)<=Math.min(...first)+eps)return false
      }
      return true
    }
    const b=tri.map(bounds)
    for(let i=0;i<tri.length;i++)for(let j=i+1;j<tri.length;j++){
      const [x,u,z,v]=b[i],[a,c,d,e]=b[j]
      if(u<=a+eps||c<=x+eps||v<=d+eps||e<=z+eps)continue
      if(overlap(tri[i],tri[j]))assert.fail('overlapping paint '+JSON.stringify([tri[i],tri[j]]))
    }
    for(const part of data.drainage.filter(d=>d.y===0)){
      const c=Math.cos(part.yaw),s=Math.sin(part.yaw)
      const box=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[
        part.x+.5*(i*part.width*c+j*part.depth*s),part.z+.5*(j*part.depth*c-i*part.width*s),
      ])
      for(const pt of box){
        assert.ok(pt[1]>romaCurb(pt[0],'north')+.01&&pt[1]<romaCurb(pt[0],'south')-.01)
      }
      for(const t of tri)if(overlap(t,box))assert.fail('paint crosses '+part.id+' '+JSON.stringify(t))
    }
  }finally{g.dispose()}
})

test('east camera can see crossings and STOP, and the nameplate faces a pedestrian looking towards the street',()=>{
  const g=createMarkings()
  try{
    const from=new Vector3(130.53,1.69,-7.48)
    g.updateMatrixWorld(true)
    const front=g.getObjectByName('roma:street:羅馬街 · RUA DE ROMA')
    const post=data.signs.find(s=>s.kind==='street')
    const ray=new Raycaster()
    const hits=point=>{
      const delta=point.clone().sub(from)
      ray.set(from,delta.clone().normalize());ray.far=delta.length()-.03
      return ray.intersectObjects([front,g.getObjectByName('roma:signs')],false)
    }
    for(const [x,z] of [[123.41,0],[127,0],[129.72,-.12]])assert.equal(hits(new Vector3(x,.02,z)).length,0)
    const visible=hits(new Vector3(post.x,1.351,post.z))
    assert.equal(visible[0]?.object,front)
    assert.ok(visible[0].distance>1)
  }finally{g.dispose()}
})
