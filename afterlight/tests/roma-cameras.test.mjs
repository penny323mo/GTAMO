import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera, Vector3} from 'three'
import {applyRomaCamera, romaCameras, romaCamera, romaAxis} from '../tools/roma-cameras.ts'

const root=process.env.GTAMO_SOURCE_ROOT??fileURLToPath(new URL('../',import.meta.url))
const read=file=>readFileSync(join(root,file))
const load=file=>JSON.parse(read('design/roma/'+file))
const delivery=load('delivery/observations.json')
const followup=load('followup/observations-2026.json')
const geo=load('delivery/geometry.json')
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)

const required={
  'west-wide':'hkphoto',
  'west-in':'west26@498',
  'west-school':'west26@508',
  'lobby-3':'roma26@219',
  'school-gate':'walk24@243',
  'garage-west':'roma26@196',
  'garage-court':'roma26@190',
  'garage-east':'roma26@179',
  'lime-shop':'roma26@168',
  'lobby-2':'roma26@144',
  'east-crossing':'roma26@92',
  'east-in':'roma26@87',
}

test('both approaches, the school, both lobbies and both ramps keep distinct IDs and source frames',()=>{
  assert.deepEqual(romaCameras.map(s=>s.id),Object.keys(required))
  assert.equal(new Set(romaCameras.map(s=>s.eye.join(','))).size,12)
  for(const [id,stamp] of Object.entries(required)){
    const shot=romaCamera(id)
    assert.equal(shot.reference.frameId,stamp)
    assert.equal(shot.releaseCredit,0)
    assert.equal(shot.calibrated,false)
    assert.equal(shot.reference.cameraPosition,null)
    assert.equal(shot.reference.cameraHeadingDeg,null)
    assert.equal(shot.reference.focalMm,null)
    assert.ok(shot.gap.length>6)
    assert.ok(shot.title.length>2)
  }
  assert.throws(()=>romaCamera('constructor'),RangeError)
  assert.throws(()=>romaCamera('east-out'),RangeError)
})

test('source IDs, dates, rights and time links match the checked research, not retrieval times',()=>{
  for(const shot of romaCameras){
    const ref=shot.reference
    const source=ref.study==='delivery'?delivery:followup
    const metadata=source.sources[ref.sourceId]
    assert.ok(metadata)
    const actual=ref.study==='delivery'?source.views[ref.viewKey]:
      source.views.find(v=>v.source===ref.sourceId&&v.time_s===ref.seconds)
    assert.ok(actual,ref.frameId)
    assert.equal(actual.source,ref.sourceId)
    assert.equal(ref.seconds,actual.time_s??null)
    assert.equal(ref.url,actual.url)
    assert.deepEqual(ref.sWindowM,actual.s_window_m??actual.study_s_range_m)
    assert.equal(ref.reviewed,metadata.reviewed_at)
    assert.equal(ref.rights,metadata.rights)
    assert.equal(ref.httpModified,metadata.http_modified??null)
    for(const date of ['captured','published','uploaded','revised'])assert.equal(ref[date],metadata[date])
    assert.equal(actual.release,false)
    assert.equal(actual.measured_camera??actual.calibrated,false)
    const axisM=shot.eye[0]*geo.length_m/romaAxis.lengthM
    assert.ok(axisM>=ref.sWindowM[0]&&axisM<=ref.sWindowM[1],shot.id)
  }
  assert.equal(romaCamera('west-wide').reference.captured,null)
  assert.equal(romaCamera('school-gate').reference.captured,'2024-06')
  assert.equal(romaCameras.filter(s=>s.reference.captured===null).length,11)
})

test('game north and chainage use the actual projected OSM road, separate from the approximate study axis',()=>{
  const city=JSON.parse(gunzipSync(read('public/macao.json.gz')))
  const road=city.roads.find(r=>r.id===170528195)
  assert.deepEqual(city.meta.origin,[geo.start.lon,geo.start.lat])
  assert.equal(road.nodes[0],geo.start.node)
  assert.equal(road.nodes.at(-1),geo.end.node)
  assert.equal(road.points.at(-1)[0],romaAxis.lengthM)
  near(Math.atan2(...city.meta.rotation)*180/Math.PI,romaAxis.headingDeg)
  assert.equal(romaAxis.studyHeadingDeg,geo.bearing_deg)
  assert.equal(romaAxis.studyLengthM,geo.length_m)
  assert.ok(Math.abs(romaCamera('west-in').headingDeg-romaAxis.headingDeg)<10)
  assert.ok(Math.abs(romaCamera('east-in').headingDeg-romaAxis.headingDeg-180)<10)
})

test('replay resets lens shift, view offset and roll, projects every target and retains each intended landmark',()=>{
  const camera=new PerspectiveCamera(20,2,2,8)
  for(const shot of romaCameras){
    camera.up.set(0,0,1)
    camera.setViewOffset(1024,768,95,175,250,250)
    camera.zoom=2;camera.filmOffset=3;camera.filmGauge=54
    assert.equal(applyRomaCamera(camera,shot.id),shot)
    assert.equal(camera.view.enabled,false)
    assert.equal(camera.filmOffset,0)
    assert.equal(camera.zoom,1)
    assert.equal(camera.filmGauge,36)
    near(camera.aspect,shot.width/shot.height)
    near(camera.getFocalLength(),shot.focalMm)
    near(camera.getEffectiveFOV(),shot.vFovDeg)
    assert.equal(camera.near,.055)
    assert.equal(camera.far,650)
    assert.deepEqual(camera.position.toArray(),shot.eye)
    const target=new Vector3(...shot.target).project(camera)
    near(target.x,0);near(target.y,0)
    assert.ok(target.z>0&&target.z<1)
    const view=camera.getWorldDirection(new Vector3())
    near(shot.headingDeg,(360+romaAxis.headingDeg+Math.atan2(view.z,view.x)*180/Math.PI)%360)
    near(shot.pitchDeg,Math.asin(view.y)*180/Math.PI)
    near(shot.hFovDeg,Math.atan(18/shot.focalMm)*360/Math.PI)
    assert.ok(shot.eye[1]>=1.5&&shot.eye[1]<=1.85)
    assert.ok(shot.anchors.length>=2)
    for(const [name,...point] of shot.anchors){
      const p=new Vector3(...point).project(camera)
      assert.ok(Math.abs(p.x)<.99&&Math.abs(p.y)<.99&&p.z>0&&p.z<1,
        shot.id+' / '+name+' clipped '+p.toArray())
    }
  }
})

test('street sides swap on reversal and lobbies stay on the frame right when walking west',()=>{
  const camera=new PerspectiveCamera()
  const at=(id,point)=>{applyRomaCamera(camera,id);return new Vector3(...point).project(camera).x}
  assert.ok(at('west-in',[24,2,-12.7])<0)
  assert.ok(at('west-in',[24,2,6.5])>0)
  assert.ok(at('east-in',[114,2,-11.5])>0)
  assert.ok(at('east-in',[114,2,6.7])<0)
  assert.ok(at('lobby-3',[33.88,2.4,-12.41])>0)
  assert.ok(at('lobby-2',[102.68,2.4,-11.53])>0)
  assert.ok(at('garage-west',[61.47,2.4,-12.1])>0)
  assert.ok(at('garage-east',[78.97,2.4,-11.8])>0)
})
