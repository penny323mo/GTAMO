// node tools/hero/bake-travel.mjs DIRECTORY [--check]
// No source model, skin, textures, armature or root translation enters the game.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {AnimationMixer,Quaternion,Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {BVHLoader} from 'three/examples/jsm/loaders/BVHLoader.js'

const [directory,mode]=process.argv.slice(2)
assert.ok(directory&&(!mode||mode==='--check'))
const dig=b=>createHash('sha256').update(b).digest('hex')
const sources=[
 ['Walk_forwards.glb','24413d093c5affdfd60706282bcfcace7a4aa6446f8d2ccc4513d1e7e2bacc45',[0,20,39]],
 ['Rushed_FW.bvh','c6fd20797c3d75afd99ea9c8588ac89d722912083703ef778012d0c7e1a91758',[424,448,469]],
 ['Run_jog_forwards.glb','f0c256c391a014cac5f88e0eef32d846a238697b66910621824af53c74161d90',[.7,12.8,26.7]],
 ['Run_sprint.glb','26a64e3b949e49565f8d89dee7af78e92e301ee54d526d2a8dc27d0c3501805e',[.7,10.9,19.7]],
 ['Rushed_FR.bvh','b39212990d4ddbaeb5c8f813f246fd8de463a409965ee5be5ea0f0dce31c888f',[471,490,506]]
]
const N=48,up=new Vector3(0,1,0)
const aim=v=>Math.atan2(-v.z,v.x)
const bank=v=>Math.asin(v.y/v.length())
const lean=v=>Math.atan2(v.z,v.y)
const pitch=v=>Math.atan2(-v.z,-v.y)
const width=v=>Math.asin(v.x/v.length())

async function bake([name,sha,[start,right,end]]){
 const bytes=readFileSync(join(directory,name))
 assert.equal(dig(bytes),sha,name)
 const bvh=name.endsWith('.bvh')
 let clip,scene
 if(bvh){
  const animation=new BVHLoader().parse(bytes.toString())
  clip=animation.clip;scene=animation.skeleton.bones[0]
  const cuts=readFileSync(join(directory,'Frame_Cuts.csv'))
  assert.equal(dig(cuts),'e3c1d2beab6486e083622cef6a5402fe9b20edc75a9963ea30675c67ec29ee82')
  const csv=cuts.toString().split(/[\r\n]+/).map(row=>row.split(','))
  const col=csv[0].indexOf(name.slice(-6,-4)+'_START'),limits=csv.find(row=>row[0]==='Rushed')
  assert.ok(col>=1&&start>=+limits[col]&&end<=+limits[col+1])
 }else{
  const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')
  scene=gltf.scene
  assert.equal(gltf.animations.length,1)
  clip=gltf.animations[0]
  assert.equal(clip.tracks.length,67)
  assert.equal(clip.name+'.glb',name)
 }
 const mixer=new AnimationMixer(scene),step=bvh?.016667:clip.duration/Math.round(clip.duration*30)
 mixer.clipAction(clip).play()
 const origin=new Vector3(),inplace=new Quaternion()
 const nodes=new Map()
 const seek=frame=>{mixer.setTime(frame*step);scene.updateMatrixWorld(true)}
 const point=(a,b)=>{
  const id=bvh?b:a
  if(!nodes.has(id))nodes.set(id,scene.getObjectByName(id))
  const p=nodes.get(id).getWorldPosition(new Vector3())
  return p.multiplyScalar(bvh?.01:1).applyQuaternion(inplace)
 }
 const pelvis=()=>point('pelvis','Hips')
 if(bvh){
  // Remove the heading of this straight, preserving pelvis twist and lateral load.
  seek(start)
  const p=pelvis()
  seek(end)
  const v=pelvis().sub(p)
  inplace.setFromAxisAngle(up,-Math.atan2(v.x,v.z))
 }
 seek(start);origin.copy(pelvis())
 const rows=[]
 for(let i=0;i<N;i++){
  const t=i*2/N
  seek(t<1?start+(right-start)*t:right+(end-right)*(t-1))
  const hips=pelvis(),neck=point('neck_01','Neck'),head=point('Head','Head')
  const hipLine=point('thigh_l','LeftHip').sub(point('thigh_r','RightHip'))
  const shoulders=point('upperarm_l','LeftShoulder').sub(point('upperarm_r','RightShoulder'))
  const lower=point('spine_02','Chest2').sub(hips)
  const row=[aim(hipLine),bank(hipLine),hips.y,hips.x-origin.x,lean(neck.clone().sub(hips)),
   aim(shoulders),bank(shoulders),lean(head.sub(neck)),lean(lower)]
  for(const s of [1,-1]){
   const at=(a,b)=>point(a+(s>0?'_l':'_r'),(s>0?'Left':'Right')+b)
   const shoulder=at('upperarm','Shoulder'),elbow=at('lowerarm','Elbow'),hand=at('hand','Wrist')
   const upper=elbow.clone().sub(shoulder),fore=hand.sub(elbow),strap=shoulder.sub(at('clavicle','Collar'))
   const h=at('thigh','Hip'),k=at('calf','Knee'),foot=at('foot','Ankle'),toe=at('ball','Toe')
   const thigh=k.clone().sub(h),shin=foot.clone().sub(k),shoe=toe.sub(foot)
   row.push(pitch(upper),s*width(upper),upper.angleTo(fore),s*width(fore),
    Math.atan2(-strap.z,s*strap.x),bank(strap),foot.z-hips.z,foot.y,(foot.x-hips.x)*s,
    pitch(thigh),thigh.angleTo(shin),Math.atan2(-shoe.y,shoe.z))
  }
  assert.ok(row.length===33&&row.every(x=>Number.isFinite(x)&&Math.abs(x)<3.25))
  rows.push(row)
 }
 mixer.stopAllAction();mixer.uncacheRoot(scene)
 // The two human takes have a small residual posture difference at
 // the two ends. Distribute it over the join rather than popping at phase 0.
 const first=rows[0],last=rows[N-1]
 const loop=bvh?rows.map((r,i)=>r.map((x,j)=>{
  const a=Math.max(0,1-Math.min(i,N-i-1)/9)
  return x+(i<N/2?.5:-.5)*a*a*(last[j]-first[j])
 })):rows
 const smooth=loop.map((row,i)=>row.map((_,j)=>{
  const value=n=>loop[(i+n+N)%N][j]
  return (value(-2)+4*value(-1)+6*value(0)+4*value(1)+value(2))/16
 }))
 // The two walking takes trail behind the courier's faster foot transfer.
 // Register the arm pass at the load over the supporting leg. Root and
 // shoe contacts keep their own time and both sides retain their offsets.
 const lag=name==='Walk_forwards.glb'||name==='Rushed_FW.bvh'?3:0
 if(lag)for(const start of [9,21]){
  const arm=smooth.map(r=>r.slice(start,start+6))
  for(let i=0;i<N;i++)smooth[i].splice(start,6,...arm[(i+lag)%N])
 }
 const mid=first.map((_,j)=>smooth.reduce((sum,row)=>sum+row[j],0)/N)
 for(const row of smooth)row[3]-=mid[3]
 return smooth.map(row=>row.map(x=>Math.round(x*10000)))
}
const tables=[]
for(const source of sources)tables.push(await bake(source))
const content=[
 '// Generated by tools/hero/bake-travel.mjs. Directions in radians, lengths in metres, scaled by 10000.',
 '// Quaternius / KinemIQ (CC0) and the 100STYLE Dataset by Ian Mason (CC BY 4.0). See THIRD-PARTY.txt.',
 'export const travelClips='+JSON.stringify(sources)+' as const',
 'export const travelKeys=[',
 ...tables.map(rows=>' new Int16Array([\n'+rows.map(r=>'  '+r.join(',')+',').join('\n')+'\n ]),'),
 '] as const',''
].join('\n')
const file='src/actors/travel-keys.ts'
if(mode)assert.equal(dig(readFileSync(file)),dig(content))
else writeFileSync(file,content,{flag:'wx'})
console.log(mode?'verified':'baked',dig(content),tables.length,N,33)
