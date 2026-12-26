import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Color,Mesh,Raycaster,Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
const cast=[0,1,2,3,4,5,6,7]
const point=new Vector3(),ray=new Raycaster(),direction=new Vector3(0,0,-1),paint=new Color()
function model(variant){
  const person=createPerson({variant}),body=person.root.children[0],g=body.geometry
  const bind=new Mesh(g,body.material)
  const {position:p,color:c,skinIndex:j,skinWeight:w}=g.attributes
  const index=name=>body.skeleton.bones.findIndex(b=>b.name===name)
  const weight=(i,bone)=>(j.getX(i)===bone?w.getX(i):0)+(j.getY(i)===bone?w.getY(i):0)
  const sample=(x,y)=>{
    ray.set(point.set(x,y,.45),direction)
    const h=ray.intersectObject(bind,false)[0]
    assert.ok(h,'surface behind '+x+','+y)
    return {z:h.point.z,colour:paint.fromBufferAttribute(c,h.face.a).getHex()}
  }
  return {person,body,g,p,c,j,w,index,weight,sample}
}

test('each high-detail resident has four distinct articulated fingers per grip and a connected palm',()=>{
  for(const v of cast){
    const {person,p,weight,index,body}=model(v)
    try{
      for(const s of ['L','R']){
        const grip=index('grip.'+s),hand=index('hand.'+s)
        const zone=[false,false,false,false]
        const tips=[]
        let junction=0
        for(let i=0;i<p.count;i++){
          const g=weight(i,grip),h=weight(i,hand)
          if(g>.05&&h>.05)junction++
          if(g<.8||p.getY(i)>.773)continue
          const z=p.getZ(i)
          const band=Math.round((z-.035)/.02)
          if(band>=0&&band<4)zone[band]=true
          tips.push(i)
        }
        assert.ok(tips.length>=32,'unweighted fingertips on '+v+'/'+s)
        assert.ok(zone.every(Boolean),'missing finger '+v+'/'+s)
        assert.ok(junction>=12,'no palm transition '+v+'/'+s)
        const tip=tips.reduce((a,b)=>p.getY(a)<p.getY(b)?a:b)
        const bone=body.skeleton.bones[grip]
        person.root.updateMatrixWorld(true)
        const open=body.getVertexPosition(tip,new Vector3())
        bone.rotation.z=s==='L'?-1.36:1.36
        person.root.updateMatrixWorld(true)
        const closed=body.getVertexPosition(tip,new Vector3())
        assert.ok(open.distanceTo(closed)>.043&&Math.abs(closed.x)<Math.abs(open.x),v+' grip closes inward')
      }
    }finally{person.dispose()}
  }
})

test('faces have a continuous bridge and chin, visible iris depth cues and different proportions',()=>{
  const profiles=new Set()
  for(const v of cast){
    const {person,sample}=model(v)
    try{
      const profile=[]
      for(let k=0;k<=46;k++){
        const y=1.602+k*.001,z=sample(0,y).z
        if(k)assert.ok(Math.abs(z-profile[k-1])<.0045,'projecting nose edge '+v+' at '+y)
        profile.push(z)
      }
      const protrusion=Math.max(...profile)-profile[0]
      assert.ok(protrusion>.008&&protrusion<.024,'nose relief '+v)
      profiles.add(profile.map(z=>Math.round(z*2000)).join(','))
      const chin=sample(0,1.551).z,lip=sample(0,1.592).z
      assert.ok(lip>chin&&lip-chin<.023,'jaw contour '+v)
      for(const s of [-1,1]){
        const cues=new Set()
        for(let i=0;i<11;i++)for(let k=0;k<7;k++){
          const z=sample(s*(.02+.0025*i),1.65+.002*k)
          cues.add(z.colour)
        }
        assert.ok(cues.size>=6,'flat or missing iris on '+v+'/'+s)
      }
    }finally{person.dispose()}
  }
  assert.ok(profiles.size>=5,'repeated face profiles')
})

test('shoe upper, heel, outsole and fastenings are distinct while both toes stay grounded',()=>{
  for(const v of cast){
    const {person,p,c,weight,index}=model(v)
    try{
      for(const s of ['L','R']){
        const styles=new Set(),foot=index('foot.'+s)
        let ankle=0,sole=Infinity,tip=-Infinity
        for(let k=0;k<p.count;k++)if(weight(k,foot)>.8){
          styles.add(paint.fromBufferAttribute(c,k).getHex())
          sole=Math.min(sole,p.getY(k));tip=Math.max(tip,p.getZ(k))
          if(p.getY(k)>.1&&p.getZ(k)<.055)ankle++
        }
        assert.ok(styles.size>=4,'missing shoe panels '+v)
        assert.ok(ankle>8&&Math.abs(sole)<.0001&&tip>.16&&tip<.209)
      }
    }finally{person.dispose()}
  }
})

test('near models preserve the low rig, street palette and one indexed draw through movement, encounters and driving',()=>{
  let sum=0,max=0
  for(const v of cast){
    const {person,body,g,c,p,w}=model(v),count=g.index.count/3
    const overlay=createEncounterPose(person)
    const bones=body.skeleton.bones,initial=bones.map(b=>b.uuid)
    try{
      assert.equal(person.root.children.length,1)
      assert.ok(body.isSkinnedMesh&&!Array.isArray(body.material)&&g.groups.length===0)
      assert.ok(count<=6200,'triangles '+v+' '+count);sum+=count;max=Math.max(max,count)
      const colour=new Set()
      for(let k=0;k<p.count;k++){
        assert.ok(Math.abs(w.getX(k)+w.getY(k)-1)<1e-5)
        colour.add(paint.fromBufferAttribute(c,k).getHex())
      }
      const motion=[['idle',0],['walk',1.6],['run',5.4],['jump',0],['vault',0],['guard',0],['counter',0],['drive',0,'car'],['drive',0,'bus'],['drive',0,'bike']]
      for(const [action,speed,vehicle] of motion){
        person.pose({action,speed,vehicle,steer:.26,time:.4,phase:.52})
        if(action==='guard')overlay.apply(1/60,{action:'guard',phase:.46,stage:'active',stagePhase:.46})
        person.root.updateMatrixWorld(true)
        const bounds=new Box3().setFromObject(person.root,true)
        assert.ok(Number.isFinite(bounds.max.length()+bounds.min.length())&&!bounds.isEmpty())
        if(action==='idle'||action==='walk')assert.ok(Math.abs(bounds.min.y)<.014)
      }
      person.setLod('low')
      const low=body.geometry.attributes.color
      const common=new Map()
      for(let k=0;k<low.count;k++){
        const tint=paint.fromBufferAttribute(low,k).getHex()
        common.set(tint,(common.get(tint)??0)+1)
      }
      for(const [tint,n] of common)if(n>60)assert.ok(colour.has(tint),'lost original palette '+v+'/'+tint.toString(16))
      assert.deepEqual(body.skeleton.bones.map(b=>b.uuid),initial)
      person.setLod('high')
      assert.equal(body.geometry.index.count/3,count)
    }finally{person.dispose()}
  }
  console.log(JSON.stringify({nearFaces:sum,mean:sum/8,max}))
})

test('caps fully cover the crown from all sides without exposed dark hair or bare skin',()=>{
  for(const v of [4,7]){
    const {person,body,g,c}=model(v)
    const plain=new Mesh(g,body.material)
    try{
      for(let k=0;k<36;k++)for(const y of [1.714,1.734,1.752,1.764,1.772,1.779,1.786,1.791]){
        const a=2*Math.PI*k/36,dir=new Vector3(Math.sin(a),0,Math.cos(a))
        ray.set(dir.clone().multiplyScalar(.35).setY(y),dir.negate())
        const hit=ray.intersectObject(plain,false)[0]
        assert.ok(hit,'missing cap fabric '+v)
        const ink=paint.fromBufferAttribute(c,hit.face.a)
        const thread=ink.getHex()===0xffdfac
        const cloth=v===4?ink.r>.22&&ink.g>.055:ink.g>ink.r&&ink.b>ink.r
        assert.ok(thread||cloth,'leak '+v+' at '+a.toFixed(3)+'/'+y+' '+ink.getHexString())
      }
    }finally{person.dispose()}
  }
})

test('the trouser top does not cut through the jacket hem on a running or raised guard pose',()=>{
  const v=new Vector3(),dir=new Vector3(0,0,-1)
  const {person,body,g,p,j}=model(2),bones=body.skeleton.bones
  const skin=g.clone(),posed=skin.attributes.position
  const indices=[]
  for(let k=0;k<g.index.count;k+=3){
    const a=g.index.getX(k),h=p.getY(a)
    if(h>.55&&h<1.15)indices.push(a,g.index.getX(k+1),g.index.getX(k+2))
  }
  skin.setIndex(indices)
  const proxy=new Mesh(skin,body.material)
  try{
    for(const action of ['idle','guard','run','counter']){
      person.pose({action,time:.35,phase:.5,speed:action==='run'?5:0})
      person.root.updateMatrixWorld(true)
      const hip=person.joints.pelvis.getWorldPosition(new Vector3())
      for(let k=0;k<p.count;k++){
        body.getVertexPosition(k,v).applyMatrix4(body.matrixWorld)
        posed.setXYZ(k,v.x,v.y,v.z)
      }
      skin.computeBoundingBox();skin.computeBoundingSphere()
      for(const x of [-.085,-.05,-.01,.01,.05,.085]){
        let shirt=false
        for(let k=0;k<51;k++){
          ray.set(v.set(hip.x+x,hip.y-.08+k*.004,1.5),dir)
          const hit=ray.intersectObject(proxy,false)[0]
          assert.ok(hit,'gap at the waist')
          const i=hit.face.a,y=p.getY(i),name=bones[j.getX(i)].name
          const trouser=name.startsWith('knee')||name.startsWith('thigh')||name==='pelvis'&&y<.9
          if(!trouser)shirt=true
          else assert.ok(!shirt,action+' overlapping lower layer, x='+x+' y='+k)
        }
      }
    }
  }finally{skin.dispose();person.dispose()}
})

test('bent bare knees leave the hem once without a strip of skin piercing the shorts',()=>{
  const dir=new Vector3(),start=new Vector3()
  for(const v of [1,6]){
    const {person,body,c}=model(v)
    try{
      for(const action of ['idle','run','jump','drive']){
        person.pose({action,speed:action==='run'?5:0,time:.52,phase:.54,vehicle:'bike'})
        person.root.updateMatrixWorld(true);body.skeleton.update()
        for(const side of ['L','R']){
          const thigh=person.joints['thigh.'+side]
          dir.set(0,0,-1).transformDirection(thigh.matrixWorld)
          let bare=false,cloth=0
          for(let k=0;k<55;k++){
            start.set(0,.609-.004*k-.91,.25).applyMatrix4(thigh.matrixWorld)
            ray.set(start,dir);ray.far=.5
            const hit=ray.intersectObject(body,false)[0]
            if(!hit)continue
            const i=hit.face.a
            if(c.getX(i)>c.getZ(i)*1.5)bare=true
            else{cloth++;assert.ok(!bare,'skin through hem '+v+' '+action+'/'+side+' sample '+k)}
          }
          assert.ok(cloth>12)
          if(action==='idle')assert.ok(bare)
        }
      }
    }finally{person.dispose();ray.far=Infinity}
  }
})
