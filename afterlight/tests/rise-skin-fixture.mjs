import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {pose} from '../src/life/encounters-pose.ts'

// Same resident build and intake direction as the shutter-side kick on Rua
// de Roma. Read the rendered surface all the way through the second step.
export function replay(floorRise,{variant=6,lod='high',wall=0,skip=1,floorSupport=true,riseTicks=60}={}){
  const a=createPerson({variant,lod}),mesh=a.joints.pelvis.parent,yaw=.59092
  const {skinIndex:ids}=mesh.geometry.attributes,bones=mesh.skeleton.bones
  const v=new Vector3(),prior=new Float64Array(3*ids.count),rows=[],frames=[]
  const o=createNpcEncounterPose(a,{floorTake:true,floorRise,floorSupport,
    floorObstacles:()=>wall?[{x:0,z:-wall,width:6,depth:.18,base:0,height:3,yaw:0}]:[],
    onSample:(name,f)=>{if(name==='Move_get_up_from_the_ground')frames.push(f)}})
  a.root.rotation.y=yaw
  try{
    for(let i=0;i<=110+riseTicks;i+=skip){
      a.pose({time:i/60,action:'idle',speed:0,reacting:true})
      o.apply(skip/60,pose('down',yaw,i,0,110,riseTicks))
      if(i<90)continue
      a.root.updateMatrixWorld(true)
      const r={i,low:{},drag:{},gap:Infinity,wall:Infinity,points:{},span:0}
      for(const b of bones)r.points[b.name]=b.getWorldPosition(new Vector3())
      for(let j=0;j<ids.count;j++){
        mesh.getVertexPosition(j,v)
        assert.ok(v.distanceTo(mesh.boundingSphere.center)<mesh.boundingSphere.radius+.0001,'outside culling sphere '+i)
        v.applyMatrix4(mesh.matrixWorld)
        const name=bones[ids.getX(j)].name,k=j*3
        r.low[name]=Math.min(r.low[name]??Infinity,v.y)
        r.gap=Math.min(r.gap,v.y)
        if(wall)r.wall=Math.min(r.wall,v.z+wall-.09)
        if(name==='hand.L'&&v.y<.011){
          r.pad??=v.clone()
          r.span=Math.max(r.span,v.distanceTo(r.pad))
        }
        if(rows.length&&v.y<.008&&prior[k+1]<.008)
          r.drag[name]=Math.max(r.drag[name]??0,Math.hypot(v.x-prior[k],v.z-prior[k+2]))
        prior[k]=v.x;prior[k+1]=v.y;prior[k+2]=v.z
      }
      rows.push(r)
    }
    return {rows,frames}
  }finally{o.dispose();a.dispose()}
}

export function measure({rows}){
  // A bag lifts the pelvis even when supine. Require a raised torso and
  // measure the span of the palm patch independently of mesh tessellation.
  const last=rows.at(-1).points.pelvis.y
  const push=rows.filter(r=>r.points.head.y>last*.6&&r.low.pelvis>.04&&r.points.pelvis.y<last*.38)
  const brace=rows.filter(r=>r.span>.04&&r.low.pelvis>.015)
  const loaded=push.filter(r=>r.low['hand.L']>.012)
  const steps=rows.slice(1).map((r,i)=>({
    hip:r.points.pelvis.y-rows[i].points.pelvis.y,head:r.points.head.y-rows[i].points.head.y,
    point:Math.max(...Object.keys(r.points).map(k=>r.points[k].distanceTo(rows[i].points[k])))
  }))
  return {hip:Math.max(...steps.map(s=>s.hip)),head:Math.max(...steps.map(s=>s.head)),
    step:Math.max(...steps.map(s=>s.point)),extension:rows.filter(r=>r.points.pelvis.y>last*.45&&r.points.pelvis.y<last*.9).length,
    brace:brace.length,loaded:loaded.length,unbraced:loaded.filter(r=>r.low['foot.R']>.009||r.low['foot.L']>.009).length,
    drag:loaded.reduce((n,r)=>n+(r.drag['foot.R']??0)+(r.drag['foot.L']??0),0),
    gap:Math.max(...rows.map(r=>r.gap)),min:Math.min(...rows.map(r=>r.gap)),wall:Math.min(...rows.map(r=>r.wall))}
}
