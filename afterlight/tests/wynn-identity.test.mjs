import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,Raycaster,Vector3} from 'three'
import {westFootprints,wynnPodium} from '../src/roma/west-anchors.ts'
import {edges,locate} from '../src/roma/sightline-kit.ts'
import {createWestDistrict} from '../src/roma/west-district.ts'
import {addWynnLake} from '../src/roma/wynn-lake.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const main=edges(westFootprints[192179929].points),encore=edges(westFootprints[192179934].points)
function view(t,far=false){
  const g=createWestDistrict(data.buildings)
  t.after(()=>g.dispose())
  g.update(new Vector3(...(far?[452,1.73,-218]:[-563,1.73,-191])),1,.08)
  g.updateMatrixWorld(true)
  const meshes=[]
  g.getObjectByName('west:wynn').traverseVisible(m=>{if(m.isMesh)meshes.push(m)})
  function ray([x,y,z],dir,limit=28){
    return new Raycaster(new Vector3(x,y,z),new Vector3(...dir),0,limit).intersectObjects(meshes,false)[0]
  }
  function face(f,u,h){
    const [x,z]=locate(f,u,13)
    const hit=ray([x,h,z],[f.v,0,-f.u],23)
    return hit&&{depth:13-hit.distance,material:hit.object.material.name,normal:hit.face.normal}
  }
  return {face,ray,meshes}
}
const slot=(m,i)=>Math.round(m.geometry.attributes.uv1.getX(i)*16-.5)
function vertices(meshes,select){
  const rows=[]
  for(const m of meshes){
    const {position:p,color:c}=m.geometry.attributes
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      if(select(x,y,z,m,i))rows.push([x,y,z,c.getX(i),c.getY(i),c.getZ(i)])
    }
  }
  return rows
}
test('the lake frontage rises towards the west tip, with continuous unbroken arching glass at both distances',t=>{
  for(const far of [true,false]){
    const {face}=view(t,far)
    const low=main[8],high=main[14]
    assert.equal(face(low,4,92),undefined,'the short end of the sweep must fall away before the crest')
    assert.ok(face(high,high.l-2,93.1),'the tip must keep the 94.5 m datum')
    const normals=new Set()
    for(const f of main.slice(8)){
      for(let i=1;i<=8;i++){
        const hit=face(f,f.l*i/9,52.37)
        assert.ok(hit&&Math.abs(hit.depth)<1.3,'the interpolated curtain stays on its survey arc')
        normals.add(hit.normal.x.toFixed(3))
      }
    }
    assert.ok(normals.size>=13,'old faceted ring still visible '+normals.size)
  }
})
test('the Wynn ribbons stop at the return, Encore has a pale raised crown and no stack of lit gold bands',t=>{
  const {meshes}=view(t,true)
  const lights=(left,right,h,top)=>vertices(meshes,(x,y,z,m,i)=>x>left&&x<right&&y>h&&y<top&&slot(m,i)===2)
  const bands=lights(-735,-610,24,84)
  assert.ok(bands.length>190)
  assert.equal(lights(-545,-485,26,157).length,0,'Encore has no repeated light bars')
  const crown=vertices(meshes,(x,y,z)=>x>-545&&x< -485&&y>174.5)
  const width=Math.max(...crown.map(p=>p[2]))-Math.min(...crown.map(p=>p[2]))
  assert.ok(width>14&&width<38,'narrow cap, not a full flat roof '+width)
  assert.ok(crown.some(p=>p[3]>.57&&p[4]>.54&&p[5]>.44),'pale sign housing')
})
test('both west-facing signatures and the green podium remain legible at skyline distance',t=>{
  const {meshes,ray}=view(t,true)
  for(const [x0,x1,lo,hi] of [[-731,-684,77,94.5],[-539,-516,168,177.6]]){
    const ink=vertices(meshes,(x,y,z,m,i)=>x>x0&&x<x1&&y>lo&&y<hi&&slot(m,i)===3)
    assert.ok(ink.length>145,'missing independent script strokes '+x0)
    assert.ok(new Set(ink.map(a=>a[1].toFixed(1))).size>20)
  }
  const tops=[[-711,-40],[-614,-42],[-561,-178]]
  for(const [x,z] of tops){
    const hit=ray([x,51,z],[0,-1,0],34)
    assert.ok(hit&&hit.point.y>=23.1&&hit.point.y<29)
    const c=hit.object.geometry.attributes.color,i=hit.face.a
    assert.ok(c.getY(i)>1.28*c.getX(i),'verdigris deck at '+[x,z])
  }
})
test('the May street photo looks into a set-back door below a flared, waisted canopy at the Encore end',t=>{
  const {face}=view(t),f=edges(wynnPodium)[1],u=f.l*.5
  const door=face(f,u+.48,1.86)
  assert.ok(door?.material==='glass'&&door.depth< -1.1,'the corner was a blank wall')
  const low=face(f,u,5.54),middle=face(f,u,9.17),top=face(f,u,13.22)
  assert.ok(low.depth>middle.depth+.63&&top.depth>middle.depth+.51&&middle.depth>1.1,JSON.stringify([low,middle,top]))
})
test('the two measured rear blocks have individual sloped roofs and retain their distant silhouette',t=>{
  const {ray}=view(t,true)
  for(const [id,x,z] of [[1418312718,-540,-184],[1418312719,-508,-188]]){
    const b=data.buildings.find(b=>b.id===id)
    const hit=ray([x,50,z],[0,-1,0],30)
    assert.ok(hit&&hit.point.y>b.height&&hit.point.y<b.height+.6,'missing covered volume '+id)
    const c=hit.object.geometry.attributes.color,i=hit.face.a
    assert.ok(c.getY(i)>c.getX(i)*1.25,'weathered copper cap '+id)
  }
})
test('the fountain now has coordinated upright rises before opening into an outward fan',()=>{
  const scene=new Group(),lake=addWynnLake(scene,{buildings:[],ground:{water:data.water}},[])
  const cols=scene.getObjectByName('水簾 · columns').geometry.attributes.position
  const eye=new Vector3(-713,1.7,-222)
  let max=0,tall=0,spread=0
  for(let j=0;j<200;j++){
    lake.update(eye,1,0,j*.1)
    let inColumn=0,opening=0
    for(let i=0;i<12;i++){
      const a=52*i,m=a+24,e=a+48
      const peak=cols.getY(m),reach=Math.hypot(cols.getX(e)-cols.getX(a),cols.getZ(e)-cols.getZ(a))
      max=Math.max(peak,max)
      if(peak>15.7&&reach<1.75)inColumn++
      if(reach>3.05)opening++
    }
    tall=Math.max(tall,inColumn);spread=Math.max(spread,opening)
  }
  assert.ok(max>17&&max<22&&tall>=8&&spread>=8,JSON.stringify({max,tall,spread}))
})
test('the two flanking lobby windows have their own projected vaults above clear driving height',t=>{
  const {face,ray}=view(t),f=edges(wynnPodium)[18]
  for(const offset of [-11.61,11.61]){
    const u=f.l*.5+offset
    const pane=face(f,u+.36,10.43)
    assert.ok(pane?.material==='glass'&&pane.depth>.85,'side bays are still solid panels')
    const [x,z]=locate(f,u,1.63)
    const hood=ray([x,9.14,z],[0,1,0],7)
    assert.ok(hood&&hood.point.y>11&&hood.point.y<15,'missing flanking awning')
  }
})
