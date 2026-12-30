// Runs in Chromium: FBXLoader needs a DOM and the canvas resamples the textures.
import * as T from 'three'
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js'
import {TGALoader} from 'three/addons/loaders/TGALoader.js'
const fbx=new FBXLoader(),tga=new TGALoader(),files=await(await fetch('/files.json')).json()
// Biped joint, game joint, parent. The source hangs both thighs from the
// spine and both clavicles from the neck; the pose code needs a plain tree.
const tree=[['Pelvis','Hips',''],['Spine','Spine','Hips'],['Spine1','Spine1','Spine'],['Spine2','Spine2','Spine1'],['Neck','Neck','Spine2'],['Head','Head','Neck']]
for(const [s,side] of [['L','Left'],['R','Right']]){
  tree.push([s+'_Thigh',side+'UpLeg','Hips'],[s+'_Calf',side+'Leg',side+'UpLeg'],[s+'_Foot',side+'Foot',side+'Leg'],[s+'_Toe0',side+'ToeBase',side+'Foot'],
    [s+'_Clavicle',side+'Shoulder','Spine2'],[s+'_UpperArm',side+'Arm',side+'Shoulder'],[s+'_Forearm',side+'ForeArm',side+'Arm'],[s+'_Hand',side+'Hand',side+'ForeArm'])
}
const body=tree.length
for(const [s,side] of [['L','Left'],['R','Right']])['Thumb','Index','Middle','Ring','Pinky'].forEach((f,n)=>{for(let i=0;i<3;i++)
  tree.push([s+'_Finger'+n+(i||''),side+'Hand'+f+(i+1),i?side+'Hand'+f+i:side+'Hand'])})
const slot=new Map(tree.map((b,i)=>['Bip01_'+b[0],i])),parent=tree.map(b=>tree.findIndex(o=>o[1]===b[2]))
const base64=b=>{const u=new Uint8Array(b);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)}
function skeletonOf(root){
  root.updateMatrixWorld(true);const found=[];root.traverse(n=>{const i=slot.get(n.name);if(i!==undefined&&!found[i])found[i]=n})
  const q=[],at=[];for(let i=0;i<tree.length;i++){const b=found[i];q[i]=b?b.getWorldQuaternion(new T.Quaternion()):undefined;at[i]=b?.getWorldPosition(new T.Vector3()).multiplyScalar(.01)}
  return {q,at,found}
}
const local=(k,i)=>parent[i]<0?k.q[i].clone():k.q[parent[i]].clone().invert().multiply(k.q[i])
async function canvas(name,end){
  const f=files.find(f=>f.startsWith(name+'__')&&f.endsWith(end+'.tga'));if(!f)return
  const t=await tga.loadAsync('/av/'+f),m=t.image,c=new OffscreenCanvas(m.width,m.height)
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(m.data.buffer,m.data.byteOffset,m.data.length),m.width,m.height),0,0)
  return {c,flip:t.flipY}
}
// Body fills the top 2/3, head and hair cards share the bottom third.
const cell={body:[0,0,1,2/3],head:[0,2/3,.5,1/3],opacity:[.5,2/3,.5,1/3]}
async function load(name){
  const root=await fbx.loadAsync('/av/'+name+'__'+name+'.fbx');let mesh;root.traverse(n=>{if(n.isSkinnedMesh)mesh=n})
  return {root,mesh}
}
/** Every pixel of a sheet as [r,g,b,a] rows, and back. */
const pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height)
/** Mean colour of the face, taken where the sheet is plainly skin. */
function complexion({c}){
  const d=pixels(c).data,sum=[0,0,0];let n=0
  for(let i=0;i<d.length;i+=64)if(skin(d[i],d[i+1],d[i+2])){for(let k=0;k<3;k++)sum[k]+=d[i+k];n++}
  return sum.map(v=>v/Math.max(1,n))
}
const skin=(r,g,b)=>r>95&&r>g*1.08&&g>b*1.02&&r-b>28&&r-b<130&&g>r*.55
/** name is the clothed body. With `head`, face and hair come from another
 * person of the same skeleton; bare arms and legs take that person's colour. */
window.convert=async(name,{head='',grey=0,cloth}={})=>{
  const {root,mesh}=await load(name),face=head?await load(head):undefined
  const k=skeletonOf(root),g=mesh.geometry;g.applyMatrix4(mesh.matrixWorld)
  const slots=mesh=>mesh.skeleton.bones.map(b=>{for(let c=b;c;c=c.parent){const i=slot.get(c.name);if(i!==undefined)return i}return 0})
  const out={position:[],normal:[],uv:[],joint:[],weight:[],index:[]},seen=new Map(),neck=slot.get('Bip01_Neck')
  const parts=[{mesh,g,shift:new T.Vector3(),keep:head?['body']:['body','head','opacity']}]
  if(face){const f=skeletonOf(face.root),fg=face.mesh.geometry;fg.applyMatrix4(face.mesh.matrixWorld)
    parts.push({mesh:face.mesh,g:fg,shift:k.at[neck].clone().sub(f.at[neck]),keep:['head','opacity']})}
  const ground=k.at[slot.get('Bip01_L_Toe0')]
  for(const {mesh,g,shift,keep} of parts){
  const {position:P,normal:N,uv:U,skinIndex:J,skinWeight:W}=g.attributes,mats=[mesh.material].flat(),map=slots(mesh)
  for(const r of g.groups.length?g.groups:[{start:0,count:(g.index??P).count,materialIndex:0}]){const role=/head/i.test(mats[r.materialIndex].name)?'head':/opacity/i.test(mats[r.materialIndex].name)?'opacity':'body',c=cell[role]
    if(!keep.includes(role))continue
    for(let q=r.start;q<r.start+r.count;q++){const i=g.index?g.index.getX(q):q
      const p=[P.getX(i)/100+shift.x,P.getY(i)/100+shift.y,P.getZ(i)/100+shift.z],n=[N.getX(i),N.getY(i),N.getZ(i)]
      const u=[c[0]+Math.min(1,Math.max(0,U.getX(i)))*c[2],c[1]+(1-Math.min(1,Math.max(0,U.getY(i))))*c[3]]
      const key=[...p,...n.map(v=>v/50),...u].map(v=>Math.round(v*2e4)).join();let v=seen.get(key)
      if(v===undefined){v=out.position.length/3;seen.set(key,v)
        const acc=new Map();for(let a=0;a<4;a++){const w=W.getComponent(i,a);if(w>0){const b=map[J.getComponent(i,a)];acc.set(b,(acc.get(b)||0)+w)}}
        const top=[...acc].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((a,b)=>a+b[1],0),w=top.map(t=>Math.round(t[1]/sum*255));w[0]+=255-w.reduce((a,b)=>a+b,0)
        for(let a=0;a<4;a++){out.joint.push(top[a]?.[0]??0);out.weight.push(w[a]??0)}
        out.position.push(...p);out.normal.push(...n.map(x=>Math.round(x*127)));out.uv.push(...u)}
      out.index.push(v)}}}
  const colour=async(t,role)=>{
    const gain=[1,1,1]
    if(role==='body'&&head){const a=complexion(await canvas(name,'head_color')),b=complexion(await canvas(head,'head_color'));for(let i=0;i<3;i++)gain[i]=Math.min(1.35,Math.max(.6,b[i]/a[i]))}
    if(role==='body'&&!head&&!cloth||role!=='body'&&!grey)return
    const m=pixels(t.c),d=m.data
    for(let i=0;i<d.length;i+=4){
      const r=d[i],g=d[i+1],b=d[i+2],flesh=skin(r,g,b)
      if(role==='body'){
        if(flesh)for(let k=0;k<3;k++)d[i+k]*=gain[k]
        else if(cloth&&Math.max(r,g,b)>38){const l=(r+g+b)/3;for(let k=0;k<3;k++)d[i+k]=d[i+k]*(1-cloth[3])+l*cloth[k]*cloth[3]}
      }else if(!flesh){
        // Hair is the dark, unsaturated part of the head sheet.
        const l=Math.max(r,g,b);if(l<95){const v=grey*(1-l/140)*(.55+.45*Math.sin(i*.37)**2);d[i]=r+118*v;d[i+1]=g+118*v;d[i+2]=b+120*v}
      }
    }
    t.c.getContext('2d').putImageData(m,0,0)
  }
  const atlas=async kind=>{const wide=kind==='color'?1024:512,c=new OffscreenCanvas(wide,wide*1.5),d=c.getContext('2d');d.imageSmoothingQuality='high'
    d.fillStyle=kind==='color'?'#30281f':'#8080ff';d.fillRect(0,0,wide,wide*1.5)
    for(const [role,[x,y,w,h]] of Object.entries(cell)){const from=head&&role!=='body'?head:name,t=await canvas(from,role+'_'+kind)??await canvas(from,role+'_'+kind+'_a');if(!t)continue
      if(kind==='color')await colour(t,role)
      const X=x*wide,Y=y*wide*1.5,A=w*wide,B=h*wide*1.5
      if(role==='opacity')d.clearRect(X,Y,A,B)
      let src=t.c;while(src.width>A*2){const z=new OffscreenCanvas(src.width/2,src.height/2),e=z.getContext('2d');e.imageSmoothingQuality='high';e.drawImage(src,0,0,z.width,z.height);src=z}
      d.save();if(!t.flip){d.translate(X,Y+B);d.scale(1,-1);d.drawImage(src,0,0,A,B)}else d.drawImage(src,X,Y,A,B);d.restore()}
    return base64(await(await c.convertToBlob({type:'image/png'})).arrayBuffer())}
  let height=0;for(let i=1;i<out.position.length;i+=3)height=Math.max(height,out.position[i])
  const bones=tree.map((b,i)=>{const pi=parent[i],q=k.q[i]?local(k,i):new T.Quaternion(),at=(k.at[i]??k.at[pi]).clone()
    if(!k.q[i])k.q[i]=k.q[pi].clone(),k.at[i]=at.clone()
    if(pi>=0)at.sub(k.at[pi]).applyQuaternion(k.q[pi].clone().invert())
    return [b[1],pi,...at.toArray(),...q.toArray()].map(v=>typeof v==='number'?+v.toFixed(6):v)})
  return {...out,bones,height,colorMap:await atlas('color'),normalMap:await atlas('normal')}
}
window.layout=()=>({bones:tree.map(b=>b[1]),body,hip:.9})
/** 30 Hz. Each frame: hips x,y,z then one local quaternion per body joint.
 * A loop starts at the left heel's furthest reach so gaits can be blended. */
window.clipOf=async(file,kind)=>{
  const root=await fbx.loadAsync('/an/'+file),clip=root.animations[0],mixer=new T.AnimationMixer(root);mixer.clipAction(clip).play()
  const n=Math.max(2,Math.round(clip.duration*30)),loop=kind==='loop',count=loop?n:n+1,frames=[]
  for(let i=0;i<=n;i++){mixer.setTime(Math.min(clip.duration-1e-5,clip.duration*i/n));const k=skeletonOf(root);frames.push(k)}
  const z0=frames[0].at[0].z,travel=frames[n].at[0].z-z0,x0=frames[0].at[0].x
  let first=0
  if(loop){let best=-9;for(let i=0;i<n;i++){const f=frames[i],d=f.at[slot.get('Bip01_L_Foot')].z-f.at[0].z;if(d>best){best=d;first=i}}}
  const data=[];let low=9
  for(let j=0;j<count;j++){const i=loop?(first+j)%n:j,k=frames[i],h=k.at[0]
    for(const s of 'LR')low=Math.min(low,k.at[slot.get('Bip01_'+s+'_Toe0')].y)
    const forward=kind==='still'?h.z-z0:loop?h.z-z0-travel*i/n:h.z-z0
    data.push(Math.round((h.x-(kind==='still'?x0:0))*10000),Math.round(h.y*10000),Math.round(forward*10000))
    for(let b=0;b<body;b++)for(const v of local(k,b).toArray())data.push(Math.round(v*32767))}
  mixer.stopAllAction()
  return {frames:count,seconds:clip.duration,travel,data,note:'low toe '+low.toFixed(3)}
}
window.ready=true
