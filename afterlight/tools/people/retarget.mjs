/** Put recorded BVH takes on the street figures' skeleton.
 *   node tools/people/retarget.mjs <mocap dir> [catalogue] [output]
 * The catalogue names every take, its source, licence, cut and use. */
import fs from 'node:fs'
import path from 'node:path'
import {BufferGeometry,MeshStandardMaterial,Quaternion,Sphere,Vector3} from 'three'
import {BVHLoader} from 'three/addons/loaders/BVHLoader.js'
import {unpack} from '../../src/actors/figure-pack.ts'
import {buildFigure} from '../../src/actors/figures.ts'
import {readMotions} from '../../src/actors/figure-gait.ts'
import {pack} from './pack.mjs'
import {MeshoptDecoder} from 'meshoptimizer'
const asset=n=>{const b=fs.readFileSync(new URL('../../public/assets/'+n,import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
const stature=.9
const V=()=>new Vector3(),Q=()=>new Quaternion(),up=new Vector3(0,1,0),ahead=new Vector3(0,0,1)
const {meta:ref}=unpack(asset('person-male-10.bin')),shape=new BufferGeometry();shape.boundingSphere=new Sphere()
const figure=buildFigure({id:'male-10',sex:'m',bones:ref.bones,height:ref.height,levels:[shape,shape,shape],material:new MeshStandardMaterial()})
const layout=readMotions(asset('people-motion.bin')),body=layout.body
const slot=new Map(ref.bones.map((b,i)=>[b[0],i])),at=n=>figure.at[slot.get(n)]
const scaleUp=figure.hip/stature
// Source joints differ in name only; each list is tried in order.
const spine={Hips:['Hips'],Spine:['ToSpine','LowerBack','Spine'],Spine1:['Spine1x','Spine'],Spine2:['Spine2','Spine1'],Neck:['Neck'],Head:['Head']}
const limbs=[]
for(const s of ['Left','Right'])limbs.push([s+'UpLeg',s+'Leg'],[s+'Leg',s+'Foot'],[s+'Arm',s+'ForeArm'],[s+'ForeArm',s+'Hand'])
const yawOf=v=>Math.atan2(v.x,v.z)

const joints={pelvis:'Hips',spine_01:'Spine',spine_02:'Spine1',spine_03:'Spine2',neck_01:'Neck',head:'Head'}
for(const [s,S] of [['l','Left'],['r','Right']])Object.assign(joints,{['clavicle_'+s]:S+'Shoulder',['upperarm_'+s]:S+'Arm',['lowerarm_'+s]:S+'ForeArm',['hand_'+s]:S+'Hand',['thigh_'+s]:S+'UpLeg',['calf_'+s]:S+'Leg',['foot_'+s]:S+'Foot',['ball_'+s]:S+'ToeBase'})
await MeshoptDecoder.ready
/** A public-domain GLB take, read as if it were a BVH performer. */
function openGlb(file){
  const b=fs.readFileSync(file),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString()),bin=b.subarray(28+n)
  const views=new Map(),view=i=>{
    if(views.has(i))return views.get(i)
    const v=j.bufferViews[i],m=v.extensions?.EXT_meshopt_compression;let out
    if(m){out=new Uint8Array(m.count*m.byteStride);MeshoptDecoder.decodeGltfBuffer(out,m.count,m.byteStride,bin.subarray(m.byteOffset??0,(m.byteOffset??0)+m.byteLength),m.mode,m.filter)}
    else out=Uint8Array.from(bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength))
    views.set(i,out);return out
  }
  const T={5120:[Int8Array,127],5121:[Uint8Array,255],5122:[Int16Array,32767],5123:[Uint16Array,65535],5126:[Float32Array,1]},W={SCALAR:1,VEC3:3,VEC4:4}
  const acc=i=>{const a=j.accessors[i],[C,k]=T[a.componentType],w=W[a.type],raw=view(a.bufferView),stride=j.bufferViews[a.bufferView].byteStride??j.bufferViews[a.bufferView].extensions?.EXT_meshopt_compression?.byteStride??w*C.BYTES_PER_ELEMENT,out=new Float32Array(a.count*w)
    for(let q=0;q<a.count;q++){const c=new C(raw.buffer.slice(raw.byteOffset+(a.byteOffset??0)+q*stride,raw.byteOffset+(a.byteOffset??0)+q*stride+w*C.BYTES_PER_ELEMENT));for(let e=0;e<w;e++)out[q*w+e]=a.normalized?c[e]/k:c[e]}
    return out}
  const parent=new Map();j.nodes.forEach((d,i)=>d.children?.forEach(c=>parent.set(c,i)))
  const clip=j.animations[0],tracks=new Map();for(const c of clip.channels){const s=clip.samplers[c.sampler];tracks.set(c.target.node+c.target.path,{t:acc(s.input),v:acc(s.output),step:s.interpolation==='STEP'})}
  const seconds=Math.max(...[...tracks.values()].map(t=>t.t.at(-1))),dt=1/30,frames=Math.round(seconds/dt)+1
  const at=(k,time,w,def)=>{const t=tracks.get(k);if(!t)return def;let i=0;while(i<t.t.length-1&&t.t[i+1]<=time)i++;const e=Math.min(i+1,t.t.length-1),u=e===i||t.step?0:Math.min(1,Math.max(0,(time-t.t[i])/(t.t[e]-t.t[i])))
    return w===3?V().fromArray(t.v,i*3).lerp(V().fromArray(t.v,e*3),u):Q().fromArray(t.v,i*4).slerp(Q().fromArray(t.v,e*4),u)}
  const world=(i,time,rest)=>{const d=j.nodes[i],p=parent.get(i),t0=d.translation?V().fromArray(d.translation):V(),r0=d.rotation?Q().fromArray(d.rotation):Q(),s0=d.scale?.[0]??1
    const t=rest?t0:at(i+'translation',time,3,t0),r=rest?r0:at(i+'rotation',time,4,r0);if(p===undefined)return {t:t.clone(),r:r.clone(),s:s0};const P=world(p,time,rest);return {t:t.clone().multiplyScalar(P.s).applyQuaternion(P.r).add(P.t),r:P.r.clone().multiply(r),s:P.s*s0}}
  const names=j.nodes.map((d,i)=>[i,joints[d.name]]).filter(e=>e[1])
  const bind=new Map(names.map(([i,n])=>[n,world(i,0,true)])),origin=bind.get('Hips').t
  const rest=new Map([...bind].map(([n,b])=>[n,b.t.clone().sub(origin)]))
  const pose=f=>{const turn=new Map(),place=new Map();for(const [i,n] of names){const w=world(i,Math.max(0,Math.min(frames-1,f))*dt,false);turn.set(n,w.r.multiply(bind.get(n).r.clone().invert()));place.set(n,w.t)}return {turn,place}}
  const leg=rest.get('LeftUpLeg').distanceTo(rest.get('LeftLeg'))+rest.get('LeftLeg').distanceTo(rest.get('LeftFoot'))
  return {pose,rest,leg,dt,frames,forward:yawOf(rest.get('LeftToeBase').clone().sub(rest.get('LeftFoot'))),has:n=>rest.has(n)}
}
export function open(file){
  if(file.endsWith('.glb'))return openGlb(file)
  const {skeleton,clip}=new BVHLoader().parse(fs.readFileSync(file,'latin1')),bones=skeleton.bones
  const by=n=>bones.find(b=>b.name===n),dt=clip.tracks[0].times[1]
  const kids=new Map(bones.map(b=>[b.name,b]))
  // Rest places: the offsets alone, with every joint unrotated.
  const rest=new Map();for(const b of bones)rest.set(b.name,b.parent?.isBone?b.position.clone().add(rest.get(b.parent.name)):V())
  const tracks=new Map();for(const t of clip.tracks){const m=t.name.match(/\[?([^\].]+)\]?\.(position|quaternion)$/);tracks.set(m[1]+m[2],t)}
  const offset=new Map(bones.map(b=>[b.name,b.position.clone()]))
  function pose(frame){
    const turn=new Map(),place=new Map(),k=Math.min(clip.tracks[0].times.length-1,Math.max(0,frame)),a=Math.floor(k),b=Math.min(a+1,clip.tracks[0].times.length-1)
    for(const j of bones){
      const q=tracks.get(j.name+'quaternion')?.values,l=q?Q().fromArray(q,a*4).slerp(Q().fromArray(q,b*4),k-a):Q()
      const p=j.parent?.isBone?j.parent.name:undefined
      if(p){place.set(j.name,offset.get(j.name).clone().applyQuaternion(turn.get(p)).add(place.get(p)));turn.set(j.name,turn.get(p).clone().multiply(l))}
      else{const v=tracks.get(j.name+'position').values;place.set(j.name,V().fromArray(v,a*3).lerp(V().fromArray(v,b*3),k-a));turn.set(j.name,l)}
    }
    return {turn,place}
  }
  const leg=rest.get('LeftUpLeg').distanceTo(rest.get('LeftLeg'))+rest.get('LeftLeg').distanceTo(rest.get('LeftFoot'))
  const toe=rest.get('LeftToeBase').clone().sub(rest.get('LeftFoot'))
  return {pose,rest,leg,dt,frames:clip.tracks[0].times.length,forward:yawOf(toe),has:n=>kids.has(n)}
}
const cache=new Map(),ends=new Map()
const legLength=at('LeftUpLeg').distanceTo(at('LeftLeg'))+at('LeftLeg').distanceTo(at('LeftFoot'))
/** World turns and places of one source frame in the figure's proportions. */
export function reader(src,stand,calm0=src){
  const face=Q().setFromAxisAngle(up,-src.forward),un=face.clone().invert(),k=legLength/src.leg
  // How the performer holds a joint when standing at ease is "straight".
  const still=calm0.pose(stand),ease=new Map()
  const delta=(p,n)=>face.clone().multiply(p.turn.get(n)).multiply(un)
  const across=still.place.get('LeftUpLeg').clone().sub(still.place.get('RightUpLeg')).applyQuaternion(face)
  const calm=Q().setFromAxisAngle(up,Math.atan2(-across.z,across.x))
  const pick=l=>l.find(src.has)
  for(const [n,l] of Object.entries(spine))ease.set(n,delta(still,pick(l)).invert().multiply(calm))
  for(const s of ['Left','Right']){
    // Shoes lie flat and point where the ankle and toe markers do.
    const toe=still.place.get(s+'ToeBase').clone().sub(still.place.get(s+'Foot')).applyQuaternion(face)
    ease.set(s+'Foot',delta(still,s+'Foot').invert().multiply(Q().setFromAxisAngle(up,yawOf(toe))))
  }
  const align=new Map()
  for(const [a,b] of limbs)align.set(a,Q().setFromUnitVectors(at(b).clone().sub(at(a)).normalize(),src.rest.get(b).clone().sub(src.rest.get(a)).applyQuaternion(face).normalize()))
  return frame=>{
    const p=src.pose(frame),turn=[],place=n=>p.place.get(n).clone().applyQuaternion(face).multiplyScalar(k)
    for(const [n,l] of Object.entries(spine))turn[slot.get(n)]=delta(p,pick(l)).multiply(ease.get(n))
    for(const [a] of limbs)turn[slot.get(a)]=delta(p,a).multiply(align.get(a))
    for(const s of ['Left','Right']){
      turn[slot.get(s+'Foot')]=delta(p,s+'Foot').multiply(ease.get(s+'Foot'))
      turn[slot.get(s+'ToeBase')]=turn[slot.get(s+'Foot')].clone()
      const sh=src.rest.get(s+'Arm').clone().sub(src.rest.get(s+'Shoulder')).applyQuaternion(face).normalize(),mine=at(s+'Arm').clone().sub(at(s+'Shoulder')).normalize()
      turn[slot.get(s+'Shoulder')]=turn[slot.get('Spine2')].clone().slerp(delta(p,s+'Shoulder').multiply(Q().setFromUnitVectors(mine,sh)),.5)
      turn[slot.get(s+'Hand')]=turn[slot.get(s+'ForeArm')].clone()
    }
    return {turn,hips:place('Hips'),ankle:['Left','Right'].map(s=>place(s+'Foot')),wrist:['Left','Right'].map(s=>place(s+'Hand'))}
  }
}
const order=ref.bones.slice(0,body).map(b=>b[0])
function skeletonPlaces(turn,hips){
  const place=[];for(let i=0;i<body;i++){const p=ref.bones[i][1];place[i]=p<0?hips.clone():figure.bones[i].position.clone().applyQuaternion(turn[p]).add(place[p])}
  return place
}
function reachAnkle(turn,hips,side,target){
  const [a,b,c]=['UpLeg','Leg','Foot'].map(n=>slot.get(side+n))
  for(let n=0;n<2;n++){
    const p=skeletonPlaces(turn,hips),l1=figure.bones[b].position.length(),l2=figure.bones[c].position.length()
    const d=target.clone().sub(p[a]),r=Math.min(d.length(),(l1+l2)*.9995),now=p[c].clone().sub(p[a]).length()
    const open=x=>Math.acos(Math.min(1,Math.max(-1,(l1*l1+l2*l2-x*x)/(2*l1*l2))))
    const u=p[b].clone().sub(p[a]),v=p[c].clone().sub(p[b]),axis=u.clone().cross(v)
    if(axis.length()<1e-5)axis.set(1,0,0).applyQuaternion(turn[a]);axis.normalize()
    turn[b].premultiply(Q().setFromAxisAngle(axis,open(now)-open(r)))
    const e=skeletonPlaces(turn,hips)[c].sub(p[a]).normalize(),swing=Q().setFromUnitVectors(e,d.normalize())
    turn[a].premultiply(swing);turn[b].premultiply(swing)
  }
}
/** The markers on this performer's sleeves were put on half a turn round. Keep
 * where the arms point, and roll them as the street's own stride does. */
const still=(id,f)=>{const c=layout.clips.get(id),o=c.at+f*(3+body*4)+3;return j=>Q().set(...[0,1,2,3].map(k=>layout.data[o+j*4+k]/32767)).normalize()}
const hang=still('m_idle_neutral_01',0),pump=[0,.5].map(k=>{const c=layout.clips.get('m_run_neutral');return still('m_run_neutral',Math.round(k*(c.frames-1)))}),along=new Vector3(1,0,0)
function easeArms(own){
  for(const s of ['Left','Right']){
    const a=slot.get(s+'Arm'),b=slot.get(s+'ForeArm'),h=slot.get(s+'Hand'),arm=along.clone().applyQuaternion(own[a]),fore=along.clone().applyQuaternion(own[a].clone().multiply(own[b]))
    const bent=Math.min(1,Math.max(0,(arm.angleTo(fore)-.3)/.9)),model=j=>hang(j).slerp(pump[0](j).slerp(pump[1](j),.5),bent)
    const aim=(q,to)=>q.premultiply(Q().setFromUnitVectors(along.clone().applyQuaternion(q),to))
    own[a]=aim(model(a),arm);own[b]=aim(model(b),fore.applyQuaternion(own[a].clone().invert()));own[h]=model(h)
  }
}
const mirrorName=n=>n.startsWith('Left')?'Right'+n.slice(4):n.startsWith('Right')?'Left'+n.slice(5):n
export function bake(dir,entry){
  const rate=entry.rate??30
  const key=path.join(dir,entry.file),src=cache.get(key)??open(key);cache.set(key,src)
  const calm=entry.standFile??(entry.file.startsWith('accad')?'accad/all/Male2_A1_Stand.bvh':undefined)
  const at0=calm&&path.join(dir,calm),calmer=at0?cache.get(at0)??open(at0):src;if(at0)cache.set(at0,calmer)
  const read=reader(src,entry.stand??(calm?20:0),calmer),fps=1/src.dt,[from,to]=entry.cut??[0,src.frames-1]
  const seconds=(to-from)/fps,n=Math.max(2,Math.round(seconds*rate)),frames=[]
  for(let i=0;i<=n;i++)frames.push(read(from+(to-from)*i/n))
  if(entry.loop){
    // The last strokes lead into the first: ease them over to what came before the cut.
    const k=Math.round(entry.loop/fps*rate)
    for(let i=0;i<=k;i++){
      const u=i/k,w=u*u*(3-2*u),f=frames[n-k+i],b=read(from-(k-i)/rate*fps)
      f.turn.forEach((q,j)=>q.slerp(b.turn[j],w))
      f.hips.lerp(b.hips,w);f.ankle.forEach((v,j)=>v.lerp(b.ankle[j],w));f.wrist.forEach((v,j)=>v.lerp(b.wrist[j],w))
    }
  }
  // Heading: the opponent's direction in the studio, or the performer's own.
  let yaw=(entry.aim??0)*Math.PI/180
  const moment=k=>frames[Math.round(((k??from)-from)/fps*rate)]
  if(entry.look){
    const f=moment(entry.face)
    if(entry.look==='prone'){const p=skeletonPlaces(f.turn,f.hips);yaw=yawOf(p[slot.get('Head')].clone().sub(f.hips))}
    else if(entry.look==='lie'){const p=skeletonPlaces(f.turn,f.hips);yaw=yawOf(f.hips.clone().sub(p[slot.get('Head')]))}
    else yaw=yawOf(ahead.clone().applyQuaternion(f.turn[slot.get(entry.look)]))
  }else yaw-=src.forward
  const square=Q().setFromAxisAngle(up,-yaw),origin=frames[Math.round(((entry.origin??from)-from)/fps*rate)].hips.clone();origin.y=0
  let low=[]
  for(const f of frames){
    for(let i=0;i<body;i++)f.turn[i].premultiply(square)
    for(const v of [f.hips,...f.ankle,...f.wrist])v.sub(origin).applyQuaternion(square)
    low.push(Math.min(f.ankle[0].y,f.ankle[1].y))
  }
  // The recording's floor: the height its lower ankle keeps returning to.
  low.sort((a,b)=>a-b);const floor=(entry.floor??low[Math.floor(low.length*(entry.floorAt??.2))])-at('LeftFoot').y
  if(entry.flat){
    // Markers creep up and down a centimetre or three across the studio. Here a
    // shoe is down at all times but for a few frames: take the floor from it.
    const near=frames.map((_,i)=>Math.min(...frames.slice(Math.max(0,i-7),i+8).map(f=>Math.min(f.ankle[0].y,f.ankle[1].y))))
    const even=near.map((_,i)=>{const w=near.slice(Math.max(0,i-5),i+6);return w.reduce((a,b)=>a+b,0)/w.length-at('LeftFoot').y-floor})
    frames.forEach((f,i)=>{for(const v of [f.hips,...f.ankle])v.y-=even[i]})
  }
  if(entry.settle){
    // Rise where the fall ended and finish on the spot, facing ahead again.
    const start=ends.get(entry.settle)??V(),end=frames[n],turn=yawOf(ahead.clone().applyQuaternion(end.turn[slot.get('Hips')])),stop=end.hips.clone().setY(0)
    frames.forEach((f,i)=>{
      const u=i/n,w=u*u*(3-2*u),q=Q().setFromAxisAngle(up,-turn*w),shift=start.clone().multiplyScalar(1-w).addScaledVector(stop.clone().applyQuaternion(Q().setFromAxisAngle(up,-turn)),-w)
      for(let k=0;k<body;k++)f.turn[k].premultiply(q)
      for(const v of [f.hips,...f.ankle])v.applyQuaternion(q).add(shift)
    })
  }
  if(entry.air){
    // The simulation carries the body through the air. Keep the shape of the
    // jump and take out its height, and for a running one its travel too.
    const at=k=>(k-from)/fps*rate,[a,b]=entry.air.map(at),P=t=>frames[Math.max(0,Math.min(n,Math.round(t)))].hips,ya=P(a).y,yb=P(b).y
    frames.forEach((f,i)=>{
      const u=(i-a)/(b-a),up=u>0&&u<1?f.hips.y-(ya+(yb-ya)*u):0,z=entry.spot?f.hips.z:0
      for(const v of [f.hips,...f.ankle]){v.y-=up;v.z-=z}
    })
  }
  if(entry.plant){
    // The performer's rug is pulled: both shoes shoot forward. Somebody who
    // was struck stays on his feet for a moment. Keep one shoe where it is,
    // let the other catch a step behind, and send the hips back instead.
    const {step=.26,drift=.82}=entry.plant,start=frames[0].ankle.map(v=>v.clone()),ease=u=>{const t=Math.min(1,Math.max(0,u));return t*t*(3-2*t)}
    const flat=floor+at('LeftFoot').y,hipsAt=frames[0].hips.y-floor
    let landed=0
    frames.forEach((f,i)=>{
      const t=i/rate,slid=(f.ankle[0].z+f.ankle[1].z-start[0].z-start[1].z)/2,back=slid*drift
      // Once seated the legs are free to fly up and drop as recorded.
      landed=Math.max(landed,ease((.42-(f.hips.y-floor)/hipsAt)/.3))
      f.hips.z-=back;f.hips.y-=.05*(1-landed)
      f.ankle.forEach((v,k)=>{
        const move=k?0:ease((t-.03)/.24),free=v.clone();free.z-=slid+(k?0:step)
        const held=start[k].clone();held.z-=step*move;held.y=flat+(k?0:.09*Math.sin(Math.PI*move))
        v.copy(held).lerp(free.setZ(held.z+(free.z-start[k].z+(k?0:step))*.5),landed*.75)
      })
    })
  }
  const data=[]
  let last
  for(const f of frames){
    f.hips.y-=floor;f.ankle.forEach(a=>a.y-=floor)
    if(entry.flat){
      // A knee never locks: where the performer stood taller than these legs, sink rather than float.
      const i=f.ankle[0].y<f.ankle[1].y?0:1,s=['Left','Right'][i],top=skeletonPlaces(f.turn,f.hips)[slot.get(s+'UpLeg')],d=f.ankle[i].clone().sub(top),far=legLength*.992
      const flat=d.x*d.x+d.z*d.z,drop=flat<far*far?-d.y-Math.sqrt(far*far-flat):0
      if(drop>0)f.hips.y-=drop
    }
    ;['Left','Right'].forEach((s,i)=>reachAnkle(f.turn,f.hips,s,f.ankle[i]))
    if(entry.mirror){
      const t=f.turn.map(q=>q.clone());order.forEach((name,i)=>{const q=t[slot.get(mirrorName(name))];f.turn[i].set(q.x,-q.y,-q.z,q.w)});f.hips.x*=-1
    }
    // Never leave a shoe under the pavement.
    const p=skeletonPlaces(f.turn,f.hips),sink=Math.min(0,...['Left','Right'].map(s=>p[slot.get(s+'ToeBase')].y-at('LeftToeBase').y+.004))
    f.hips.y-=sink
    data.push(...f.hips.toArray().map(v=>Math.round(v/scaleUp*10000)))
    const own=f.turn.map((t,i)=>{
      const pi=ref.bones[i]?.[1]??-1
      return (pi<0?t.clone():f.turn[pi].clone().invert().multiply(t)).premultiply(figure.into[i].clone().invert()).multiply(figure.out[i].clone().invert()).normalize()
    })
    if(entry.flat)easeArms(own)
    for(let i=0;i<body;i++){
      const q=own[i]
      if(last&&q.dot(last[i])<0)q.set(-q.x,-q.y,-q.z,-q.w);(f.out??=[])[i]=q
      data.push(...q.toArray().map(v=>Math.round(v*32767)))
    }
    last=f.out
  }
  ends.set(entry.id,frames[n].hips.clone().setY(0))
  const hit=entry.hit===undefined?undefined:(entry.hit-from)/fps
  let reach
  if(entry.blow&&hit!==undefined){
    const f=frames[Math.round(hit*rate)],side=entry.mirror?mirrorName(entry.blow.split(/(?=Hand|Foot)/)[0]):entry.blow.split(/(?=Hand|Foot)/)[0]
    reach=skeletonPlaces(f.turn,f.hips)[slot.get(side+(entry.blow.endsWith('Foot')?'Foot':'Hand'))].multiplyScalar(1/scaleUp).toArray().map(v=>+v.toFixed(3))
  }
  return {meta:{id:entry.id,frames:n+1,seconds,travel:frames[n].hips.z-frames[0].hips.z,...hit===undefined?{}:{hit},...entry.air?{air:entry.air.map(k=>(k-from)/fps)}:{},...reach?{reach}:{}},data}
}
/** Where a wrist or shoe reaches furthest from the hips. */
export function peak(dir,file,part){
  const src=open(path.join(dir,file)),read=reader(src,0),w=part[0]==='L'?0:1,foot=/foot/i.test(part);let best=0,frame=0
  for(let i=0;i<src.frames;i++){const f=read(i),e=(foot?f.ankle:f.wrist)[w],r=Math.hypot(e.x-f.hips.x,e.z-f.hips.z)*(foot?Math.max(.2,Math.min(1,e.y/.7)):1);if(r>best){best=r;frame=i}}
  return {frame,reach:best,frames:src.frames}
}
if(process.argv[1]===new URL(import.meta.url).pathname){
  const [dir,list='tools/people/motions.json',out='public/assets/people-action.bin']=process.argv.slice(2)
  const {takes}=JSON.parse(fs.readFileSync(list,'utf8')),meta=[],data=[]
  for(const t of takes){const r=bake(dir,t);meta.push({...r.meta,at:data.length});for(const v of r.data)data.push(v)}
  fs.writeFileSync(out,pack({bones:layout.bones,body,hip:layout.hip,clips:meta},{data:Int16Array.from(data)}))
  console.log(meta.length,'takes',meta.reduce((a,m)=>a+m.seconds,0).toFixed(1)+' s',fs.statSync(out).size/1024|0,'K')
}
