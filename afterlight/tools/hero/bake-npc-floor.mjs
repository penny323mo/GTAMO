// KinemIQ v1.0 / Quaternius CC0. Run from afterlight with the unpacked GLB directory.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {AnimationMixer,Matrix4,Quaternion,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {createPerson} from '../../src/actors/person.ts'
import {clamp,mix,smooth} from '../../src/actors/encounter-pose-ik.ts'

const [src,mode]=process.argv.slice(2)
assert.ok(src&&(!mode||mode==='--check'))
const sha=data=>createHash('sha256').update(data).digest('hex')
const clips=[
  {name:'Death_fall_backwards',frames:72,sha256:'92e1a5e1d7d66351b4dc746d5fc6d3e8ad67a70112aabcbedcad2d7744cc5399'},
  {name:'Move_get_up_from_the_ground',frames:46,sha256:'c73f732d845d57bff54ac07bf034310582b37c7ee3ecaaeb63bc6ae4780ec714'}
]
const V=(...v)=>new Vector3(...v),Q=()=>new Quaternion()
const person=createPerson({variant:3}),mesh=person.root.children[0],joints=person.joints
const bones=mesh.skeleton.bones,names=bones.map(b=>b.name)
const parents=bones.map(b=>bones.indexOf(b.parent))
const hip=joints.pelvis
function basis(y,x){
  y.normalize()
  const z=V().crossVectors(x,y)
  assert.ok(z.length()>.001)
  z.normalize()
  return Q().setFromRotationMatrix(new Matrix4().makeBasis(V().crossVectors(y,z),y,z))
}
function segment(key,y,x,secondary=V(1,0,0)){
  const rest=basis(joints[key].position.clone(),secondary)
  return basis(y,x).multiply(rest.invert())
}
async function source({name,frames,sha256}){
  const raw=readFileSync(join(src,name+'.glb'))
  assert.equal(sha(raw),sha256,name)
  const {animations,scene}=await new GLTFLoader().parseAsync(Uint8Array.from(raw).buffer,'')
  assert.equal(animations.length,1)
  const clip=animations[0]
  assert.equal(clip.name,name)
  assert.equal(clip.tracks.length,67)
  const tracks=new Set(clip.tracks.map(k=>k.name))
  assert.equal(tracks.size,67)
  assert.ok(tracks.has('pelvis.position'))
  for(const track of clip.tracks){
    assert.equal(track.times.length,frames)
    assert.ok(track.times.every((t,i)=>Math.abs(t-i/30)<1e-6))
  }
  clip.duration=frames/30
  const mixer=new AnimationMixer(scene)
  mixer.clipAction(clip).play()
  function node(k){
    const bone=scene.getObjectByName(k)
    assert.ok(bone&&tracks.has(k+'.quaternion'),name+' '+k)
    return bone
  }
  const p=k=>node(k).getWorldPosition(V()),q=k=>node(k).getWorldQuaternion(Q())
  const v=(k,b)=>p(k).sub(p(b))
  return frame=>{
    mixer.setTime(frame/30);scene.updateMatrixWorld(true)
    // Collapse the three source spine links and both clavicles into the
    // street rig. Keep each segment's swing AND twist in character space.
    const world={
      pelvis:basis(v('spine_01','pelvis'),v('thigh_l','thigh_r')),
      spine:basis(v('spine_03','spine_01'),V(1,0,0).applyQuaternion(q('spine_02'))),
      chest:basis(v('neck_01','spine_03'),v('upperarm_l','upperarm_r')),
      head:q('Head')
    }
    for(const side of ['L','R']){
      const suffix='_'+side.toLowerCase(),k=part=>part+'.'+side
      const dir=(a,b)=>v(a+suffix,b+suffix),axis=(a,s=1)=>V(s,0,0).applyQuaternion(q(a+suffix))
      world[k('thigh')]=segment(k('knee'),dir('calf','thigh'),axis('thigh'))
      world[k('knee')]=segment(k('foot'),dir('foot','calf'),axis('calf'))
      // The ankle-to-ball vector points down even in a flat stance.
      world[k('foot')]=basis(dir('ball_leaf','ball'),axis('foot'))
        .multiply(basis(V(0,0,1),V(1,0,0)).invert())
      world[k('shoulder')]=segment(k('elbow'),dir('lowerarm','upperarm'),axis('upperarm',-1))
      world[k('elbow')]=segment(k('hand'),dir('hand','lowerarm'),axis('lowerarm',-1))
      const palm=dir('middle_01','hand'),across=dir('index_01','pinky_01')
      world[k('hand')]=segment(k('grip'),palm,across,V(0,0,1))
      const curl=clamp(palm.angleTo(dir('middle_04_leaf','middle_01')),0,1.36)
      world[k('grip')]=world[k('hand')].clone().multiply(Q().setFromAxisAngle(V(0,0,1),side==='L'?-curl:curl))
    }
    const local=bones.map(b=>{
      const value=world[b.name].clone()
      return b===hip?value:value.premultiply(world[b.parent.name].clone().invert())
    })
    return {hip:p('pelvis'),local}
  }
}
const [fall,rise]=await Promise.all(clips.map(source))
const rest=fall(71).hip
function timeline(t){
  // Skip the preparatory squat. Delay the fast impact and release keys
  // enough to keep the captured wrist arc legible at the 60 Hz clock.
  const down=t<=12?mix(22,25,t/12):t<=36?mix(25,32,(t-12)/24):
    t<=66?mix(32,46,(t-36)/30):mix(46,71,clamp((t-66)/24))
  const up=t<112?6*clamp((t-96)/16):t<124?mix(6,14,(t-112)/12):
    t<146?mix(14,25,(t-124)/22):mix(25,45,(t-146)/24)
  const bridge=smooth(75,98,t)
  const a=fall(down),b=rise(up)
  // A confirmed strike has already reached the head. Lead with the
  // spine from the same take, leaving the hips and legs on their clock.
  if(t<22){
    const early=fall(down+3.8*(1-smooth(6,22,t)))
    a.local[1]=a.local[0].clone().invert().multiply(early.local[0]).multiply(early.local[1])
    a.local[2]=early.local[2];a.local[3]=early.local[3]
  }
  // The second take starts with the pelvis at the origin. Keep the same
  // spot on the road until the captured push transfers weight over the feet.
  b.hip.x+=rest.x*(1-smooth(11,38,up))
  b.hip.z+=mix(rest.z,-.08,smooth(13,42,up))
  hip.position.copy(a.hip).lerp(b.hip,bridge)
  for(const [i,bone] of bones.entries())bone.quaternion.copy(a.local[i]).slerp(b.local[i],bridge)
  return {down,up,bridge}
}
const rows=[]
for(let t=0;t<=170;t+=2){
  const {down,up,bridge}=timeline(t)
  const row=[down/100,up/100,bridge,...hip.position.toArray(),...bones.flatMap(b=>b.quaternion.toArray())]
  assert.ok(row.every(n=>Number.isFinite(n)&&Math.abs(n)<3.276))
  rows.push(row.map(n=>Math.round(n*10000)))
}
person.dispose()
const stride=rows[0].length
let check=0
for(const n of rows.flat())check=(Math.imul(check,31)+n)|0
const payload=[
  '// Generated from Quaternius / KinemIQ CC0 by tools/hero/bake-npc-floor.mjs.',
  '// Source frames × 100, bridge, local pelvis (m) and local rotations × 10000 at 30 Hz.',
  'export const floorMeta='+JSON.stringify({clips,names,parents,stride,frames:rows.length,check})+' as const',
  'export const floorKeys=new Int16Array([',
  ...rows.map(r=>'  '+r.join(',')+','),'])',''
].join('\n')
const out='src/actors/npc-floor-keys.ts'
if(mode==='--check')assert.equal(sha(readFileSync(out)),sha(payload))
else writeFileSync(out,payload,{flag:'wx'})
console.log(mode==='--check'?'verified':'baked',sha(payload),{stride,frames:rows.length,check})
