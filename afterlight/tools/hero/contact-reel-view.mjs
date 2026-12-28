// Runs at each selected checkout root with action-reel/view.mjs. Keep the
// original studio, wardrobe, camera bounds, fonts and skinned shoe probes.
export async function contactSequence(api,{width,height,label},load){
 const {T,GLTFLoader,fitLead,baseLook,proportions,Walker,Physics,createEncounters,
  createEncounterPose,createNpcEncounterPose,createPerson,strikeProbe,stage,shoeTrace,projection,round}=api
 const loader=new GLTFLoader()
 const get=name=>load?load(name,loader):loader.loadAsync('/assets/'+name)
 const [model,hair]=await Promise.all([get('long.glb'),get('cuts.glb'),Physics.init()])
 const rig=fitLead(model.scene,hair.scenes,baseLook),size=proportions(baseLook)
 const other=createPerson({variant:5,lod:'high'}),physics=new Physics()
 physics.sizePerson(size.height,size.radius);physics.replace([])
 const player=new Walker(physics,0,0)
 player.place(0,0);player.yaw=0
 const n={x:0,y:0,z:2.32,yaw:Math.PI,id:1181122989,variant:5,visible:true}
 other.root.position.set(n.x,n.y,n.z)
 const overlay=createEncounterPose(rig),react=createNpcEncounterPose(other)
 const game=createEncounters({physics,kickScale:()=>rig.root.scale.y})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,width/(height-2*Math.round(height*.07)),.05,90)
 const display=load?null:stage(scene,width,height,label)
 const ring=new T.Mesh(new T.RingGeometry(.043,.054,40),new T.MeshBasicMaterial({
  color:0xffca51,depthTest:false,depthWrite:false,transparent:true,toneMapped:false}))
 ring.renderOrder=20
 scene.add(rig.root,other.root,ring)
 const left=shoeTrace(rig,'L'),right=shoeTrace(rig,'R')
 const at=k=>rig.joints[k].getWorldPosition(new T.Vector3()).toArray().map(round)
 const rows=[],dt=1/60
 let impactPoint
 // Locate the nearest *actual* outsole vertex and torso triangle independently
 // of strikeProbe. Do not draw a marker at a bone, aim point or invented hit.
 function closestPair(){
  const shoe=rig.root.getObjectByName('Trainers'),body=other.joints.pelvis.parent
  const attr=shoe.geometry.attributes.position,skin=body.geometry.attributes.skinIndex
  const index=body.geometry.index,sole=[],vertices=[]
  for(let i=0;i<attr.count;i++)if(attr.getX(i)<0&&attr.getY(i)<.018)
   sole.push([i,shoe.getVertexPosition(i,new T.Vector3()).applyMatrix4(shoe.matrixWorld)])
  for(let i=0;i<skin.count;i++)if(/^(chest|spine|pelvis)$/.test(body.skeleton.bones[skin.getX(i)].name))
   vertices[i]=body.getVertexPosition(i,new T.Vector3()).applyMatrix4(body.matrixWorld)
  const triangle=new T.Triangle(),bounds=new T.Box3(),point=new T.Vector3()
  let match,gap=Infinity
  for(let i=0;i<index.count;i+=3){
   const a=vertices[index.getX(i)],b=vertices[index.getX(i+1)],c=vertices[index.getX(i+2)]
   if(!a||!b||!c)continue
   triangle.set(a,b,c);bounds.setFromPoints([a,b,c])
   for(const [id,v] of sole){
    if(bounds.distanceToPoint(v)>gap)continue
    const d=triangle.closestPointToPoint(v,point).distanceTo(v)
    if(d<gap){
     gap=d
     match={vertex:id,face:i/3,gap,sole:v.toArray(),torso:point.toArray()}
    }
   }
  }
  return match
 }
 try{
  // A single uninterrupted encounter. Both players stay visible throughout,
  // including the out-of-range kick and the subsequent approach on foot.
  for(let i=-60;i<300;i++){
   const keys={yaw:0,forward:i>=64&&i<88?1:0,kick:i===15||i===103,guard:i>=149&&i<184,dodge:i===245}
   player.step(keys,dt);game.step(dt,player,[n],keys)
   const {x,y,z,speed}=player,p=game.playerPose,q=game.npcPose(n.id),time=(i+61)*dt
   rig.root.position.set(x,y,z);rig.root.rotation.y=game.turns.hero??player.yaw
   other.root.rotation.y=game.turns.other(n)??n.yaw
   rig.pose({time,speed,action:player.action,ground:()=>0})
   other.pose({time:time+n.id%223*.042,speed:0,action:'idle'})
   overlay.apply(dt,p);react.apply(dt,q)
   rig.root.updateMatrixWorld(true);other.root.updateMatrixWorld(true)
   const L=left(),R=right()
   if(i<0)continue
   const kick=p?.action==='kick'&&p.stage==='active'
   const incoming=q?.action==='strike'&&q.stage==='active'
   const probe=(kick||incoming)?strikeProbe(rig,other,p,q):undefined
   const pair=kick?closestPair():undefined
   const step=T.MathUtils.smootherstep(i,58,102),block=T.MathUtils.smootherstep(i,132,171)
   const slip=T.MathUtils.smootherstep(i,186,236)
   const angle=Math.PI*(-.355-.135*step+.085*block+.085*slip)
   const distance=5.20-1.02*step+.12*slip,centre=(z+n.z)/2
   camera.position.set(distance*Math.sin(angle),1.40+.26*slip,centre+distance*Math.cos(angle))
   camera.lookAt(0,.967,centre);camera.updateMatrixWorld()
   if(pair&&game.impactFrame&&pair.gap<=.025)impactPoint={i,...pair}
   // Fade at the original impact location. This annotation never follows
   // the withdrawing shoe or claims a second contact during recovery.
   ring.visible=!!impactPoint&&i-impactPoint.i<14
   if(ring.visible){
    ring.position.fromArray(impactPoint.sole);ring.quaternion.copy(camera.quaternion)
    ring.material.opacity=1-(i-impactPoint.i)/14
   }
   const margin=projection(rig,camera),opponent=projection(other,camera)
   const action=p?.action??player.action,impact=game.impactFrame
   const row={i,keys,x:round(x),y:round(y),z:round(z),yaw:round(rig.root.rotation.y),speed:round(speed),
    npc:other.root.position.toArray(),npcYaw:round(other.root.rotation.y),action,stage:p?.stage,phase:round(p?.phase??0),
    reply:q?.action,replyStage:q?.stage,aimed:!!p?.contact,impact,canCounter:game.hud.canCounter,
    hp:game.hud.hp,targetHp:game.hud.targetHp,damage:impact?game.hud.impact?.damage:undefined,
    L,R,head:at('head'),chest:at('chest'),wrists:[...at('hand.L'),...at('hand.R')],ankle:at('foot.R'),
    camera:camera.matrixWorld.toArray().map(round),margin,opponent,
    kick:probe?.kick,replySurface:probe?.reply,pair,marked:ring.visible}
   rows.push(row)
   if(!display)continue
   const title=i<62?'原地前踢':i<99?'步行接近':i<147?'踏前踢擊':i<213?'擋住來拳':'側身閃避'
   const move={kick:'右腳前踢',guard:'雙臂格擋',dodge:'向左閃避',idle:'預備',walk:'步行'}[action]
   const info=kick&&!p.contact?'踢空 '+pair.gap.toFixed(2)+' m':ring.visible?'命中時 '+(impactPoint.gap*1000).toFixed(1)+' mm':
    incoming&&game.hud.canCounter?(p?.action==='guard'?'擋住':'避開'):
    q?.action==='strike'&&q.stage==='windup'?'對方出拳':
    p?.stage==='recovery'?'收勢':p?.stage==='windup'?'起勢':'相距 '+(n.z-z).toFixed(2)+' m'
   await display.draw(i,camera,rig.root.position,title,move,info)
  }
  return {rows,backend:display?.backend??'geometry',look:rig.look,shape:[rig.jointCount,rig.partCount,rig.visibleCuts]}
 }finally{
  ring.geometry.dispose();ring.material.dispose()
  other.dispose();physics.dispose();rig.dispose();display?.dispose()
 }
}
