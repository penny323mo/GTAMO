import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3} from 'three'
import {residentWalls} from '../src/city/footprint.ts'
import {createWestParcel} from '../src/roma/ep6.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const lot=data.buildings.find(r=>r.id===544119838)
test('unlabelled parcel cannot become a second pumping station, fictitious store or tower',async t=>{
  const {manifest}=await import('../tools/gis/landmarks.mjs')
  assert.deepEqual(manifest.modules.westParcel,[lot.id])
  const g=createWestParcel(data.buildings)
  t.after(()=>g.dispose())
  const old=residentWalls([lot],new Set([lot.id]))[0].walls
  assert.deepEqual([...g.claimed],[lot.id])
  assert.equal(g.colliders.length,old.length)
  const visible=[]
  g.update(new Vector3(-1008,1.6,-230),0,0)
  g.updateMatrixWorld(true)
  g.traverseVisible(q=>{
    if(!q.isMesh)return
    const p=q.geometry.attributes.position
    for(let i=0;i<p.count;i++)visible.push(new Vector3().fromBufferAttribute(p,i).applyMatrix4(q.matrixWorld))
  })
  const height=Math.max(...visible.map(v=>v.y))
  assert.ok(height>2.5&&height<4.2)
  for(const [i,c] of g.colliders.entries()){
    for(const key of ['x','z','yaw','width','depth','base'])assert.equal(c[key],old[i][key])
    assert.ok(Math.abs(c.height-height)<.002)
    assert.equal(c.heightSource,'estimated')
  }
  for(const v of visible)for(let j=0;j<lot.points.length;j++){
    const [x,z]=lot.points[j],[xx,zz]=lot.points[(j+1)%4]
    assert.ok((v.z-z)*(xx-x)-(v.x-x)*(zz-z)>-.003)
  }
  for(const patch of [{height:2.75},{zh:'新增名稱'},{pt:'Nova'},{levels:1},{kind:'house'}, {points:lot.points.toReversed()}]){
    const n=createWestParcel([{...lot,...patch}])
    assert.equal(n.claimed.size,0)
    n.dispose()
  }
})
