import {Float32BufferAttribute,Vector3,type Group,type SkinnedMesh} from 'three'
import type {Look} from './appearance.ts'

/** Preserve heel, cuffs, joint length, fingers and the watch while changing
 * torso and limb volumes in bind space. Every layer samples the same field. */
const smooth=(a:number,b:number,x:number)=>{
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return u*u*(3-2*u)
}
// A relative blend shape expands the belly of the forearm about the actual
// elbow-to-wrist line. Keep the last fifth, the watch and the palm rigid.
function forearmVolume(mesh:SkinnedMesh){
  const g=mesh.geometry,p=g.attributes.position
  const displacement=new Float32BufferAttribute(new Float32Array(3*p.count),3)
  displacement.name='ForearmVolume'
  const elbow=new Vector3(),wrist=elbow.clone(),d=elbow.clone()
  const arm=mesh.skeleton.bones.findIndex(b=>b.name==='LeftForeArm')
  const hand=mesh.skeleton.bones.findIndex(b=>b.name==='LeftHand')
  // Inverse binds, unlike the live pose, never include the last preview turn.
  elbow.setFromMatrixPosition(mesh.skeleton.boneInverses[arm].clone().invert())
  wrist.setFromMatrixPosition(mesh.skeleton.boneInverses[hand].clone().invert())
  const axis=wrist.sub(elbow),dd=axis.lengthSq()
  for(let i=0;i<p.count;i++){
    const side=Math.sign(p.getX(i))
    d.fromBufferAttribute(p,i);d.x*=side;d.sub(elbow)
    const u=d.dot(axis)/dd
    if(u<=.045||u>=.8)continue
    d.addScaledVector(axis,-u)
    if(d.lengthSq()>.058**2)continue
    const k=smooth(.201,.35,u)*(1-smooth(.52,.8,u))
    displacement.setXYZ(i,d.x*side*k,d.y*k,d.z*k)
  }
  g.morphTargetsRelative=true
  g.morphAttributes.position=[displacement]
  mesh.updateMorphTargets()
  return (strength:number)=>{mesh.morphTargetInfluences![0]=strength}
}
// Weight the garment opening to the rib cage, so lifting an arm never
// drags the skin of the throat out through the neck of the shirt.
function collarSupport(mesh:SkinnedMesh){
  const {position:p,normal:n,skinIndex:j,skinWeight:w}=mesh.geometry.attributes
  const names=mesh.skeleton.bones.map(b=>b.name)
  const a=new Vector3(),v=a.clone()
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(y<1.318||y>1.553||Math.abs(x)>.18)continue
    // The rear shoulder blades are covered by the shirt. Give the collar
    // a few millimetres of turning room at the base of the neck.
    const blade=smooth(1.397,1.438,y)*(1-smooth(1.459,1.49,y))*
      (1-smooth(.084,.117,Math.abs(x)))*(1-smooth(-.057,-.028,z))
    // Leave a little ease under the sewn shoulder as it rolls forward.
    // Taper to zero before the collar, the upper arm and the neck seam.
    const cap=smooth(.071,.108,Math.abs(x))*(1-smooth(.158,.18,Math.abs(x)))*
      smooth(1.318,1.408,y)*(1-smooth(1.48,1.504,y))
    p.setY(i,y-.008*cap)
    p.setZ(i,z+.012*blade-.11*z*cap)
    const band=smooth(1.401,1.472,y)*(1-smooth(.074,.126,Math.abs(x)))
    let chest=-1,arm=-1
    for(let k=0;k<4;k++){
      const name=names[j.getComponent(i,k)]
      if(/(Left|Right)Arm/.test(name))arm=k
      if(name==='Spine2')chest=k
    }
    if(chest!==-1&&arm!==-1){
      const values=w.getComponent(i,arm)*.69*band
      w.setComponent(i,arm,w.getComponent(i,arm)-values)
      w.setComponent(i,chest,w.getComponent(i,chest)+values)
    }
    // Smooth the tangent across the two neck rings cut at different resolutions.
    const blend=smooth(1.477,1.497,y)*(1-smooth(1.519,1.544,y))
    if(blend){
      a.set(x,.005,z-.021).normalize()
      v.fromBufferAttribute(n,i).lerp(a,blend*.85).normalize()
      n.setXYZ(i,v.x,v.y,v.z)
    }
  }
  p.needsUpdate=true;w.needsUpdate=true;n.needsUpdate=true
}
export function tailor(root:Group){
  collarSupport(root.getObjectByName('BodySkin') as SkinnedMesh)
  const volume=forearmVolume(root.getObjectByName('BodySkin') as SkinnedMesh)
  // One uniform skull transform for every groom and every layer of ink.
  // The throat and the jaw share Head weights on their joining ring.
  const head=root.getObjectByName('Head')!
  head.scale.setScalar(1.106)
  const arms=['LeftArm','RightArm'].map((name,index)=>{
    const bone=root.getObjectByName(name)!
    return {bone,x:bone.position.x,side:index?-1:1}
  })
  const parts=['BodySkin','Polo','Trousers','CourierCanvas','CourierMetal','CourierInlay','Stitch'].map(name=>{
    const mesh=root.getObjectByName(name) as SkinnedMesh
    const position=mesh.geometry.attributes.position
    const {skinIndex,skinWeight}=mesh.geometry.attributes
    const arm=mesh.skeleton.bones.map(bone=>/(Arm|Hand)/.test(bone.name))
    const weights=new Float32Array(position.count)
    for(let n=0;n<weights.length;n++)for(let j=0;j<4;j++)
      if(arm[skinIndex.getComponent(n,j)])weights[n]+=skinWeight.getComponent(n,j)
    return {name,position,base:position.array.slice(),weights}
  })
  let separation=0
  function align(){
    for(const {bone,x,side} of arms)bone.position.x=x+side*separation
  }
  function fit(look:Look){
    const b=look.build/100,s=look.shoulders/100,m=look.muscle/100
    volume(.07*b+.103*m)
    // Fat and deltoid volume travel across the limb. They should not each
    // translate the entire arm by a second full shoulder adjustment.
    separation=.0009*s+.0007*b+.0001*m
    align()
    for(const {name,position,base,weights} of parts){
      const dst=position.array
      for(let i=0;i<base.length;i+=3){
        const x=base[i],y=base[i+1],z=base[i+2],a=Math.abs(x),side=Math.sign(x)
        // Hands and watch sit at the same height as the waist in the bind pose.
        // Keep them attached to their bones with no translation from the belt.
        if((name==='BodySkin'&&y>1.515)||a>=.416)continue
        let dx=0,dy=0,dz=0
        if(y<1.52&&y>.18){
          const back=name.startsWith('Courier')?smooth(-.067,.015,-z):0
          const sleeve=name==='Trousers'?0:smooth(.106,.287,a)*smooth(1.08,1.221,y)*(1-back)
          // Interpolate the outward joint travel through the yoke, instead of
          // introducing a hard edge at the boundary of the upper-arm weights.
          if(name!=='Trousers'){
            const bridge=smooth(.085,.24,a)*smooth(1.015,1.292,y)
            const correction=(bridge-weights[i/3])*(1-smooth(.237,.306,a))*(1-smooth(1.394,1.515,y))
            dx+=side*separation*correction*.95*smooth(1.06,1.24,y)*(1-back)
          }
          const fit=(1-sleeve)*(1-smooth(1.21,1.31,y))*(1-smooth(.133,.215,a))
          const belt=fit*smooth(1.031,1.121,y)
          const belly=1-smooth(1.055,1.33,y)
          const shoulder=smooth(1.176,1.383,y)
          const middle=1-smooth(1.04,1.372,y)
          dx+=x*belt*(b*(.026+.167*middle)+m*.033*(1-middle)+s*shoulder*.02)
          dz+=belt*((z-.014)*(b*(.099+.195*belly)+m*(.036+.052*(1-middle)))+.018*b*belly)
          const leg=(1-sleeve)*(1-smooth(.642,.82,y))*smooth(.18,.348,y)*
            (.03+.97*smooth(.013,.115,Math.abs(y-.525)))*smooth(.002,.062,a)
          const axis=.1942-(y-.0882)*.094
          const calfZ=.00815+(y-.0882)*.0245
          dx+=side*leg*((a-axis)*(.084*b+.065*m)+.006*b)
          dz+=leg*(z-calfZ)*(.13*b+.105*m)
          if(sleeve>0){
            const u=Math.max(0,Math.min(1,((a-.18959)*.1687-(y-1.40065)*.1928)/.06564))
            const ax=.18959+.1687*u,ay=1.40065-.1928*u
            // Leave ease beneath the sewn underarm, especially when the
            // widening rib cage pushes the fully raised deltoid outward.
            const radial=(a-ax)*.752+(y-ay)*.659
            const pressure=1-smooth(-.049,-.021,radial)
            const ease=name==='BodySkin'?(1-smooth(.552,.86,u))*pressure*Math.max(0,.312*b+.222*m+.059*s+.142*Math.max(0,-s)):0
            const outerLimit=name==='BodySkin' ? 1-smooth(.67,.863,u) : 1-smooth(.32,.404,a)
            const band=name==='BodySkin'?1:smooth(.223,.272,a)
            const width=sleeve*(.087*b+(name==='BodySkin'?.102:.096)*m-ease)*outerLimit*band
            // Shape the deltoid outside its axis, never on the inside seam.
            const lateral=smooth(-.018,.061,radial)
            const outer=lateral*smooth(.218,.266,a)*(name==='BodySkin'?1-smooth(.66,.856,u):1-smooth(.334,.408,a))
            const widen=outer*(.01035*s+.0061*b+.00065*m+.009*Math.min(0,b))*(1-smooth(1.37,1.453,y))
            dx+=side*widen*.798
            dy+=widen*.602
            dx+=side*(a-ax)*width
            dy+=(y-ay)*width
            dz+=(z-.009)*width
          }
          // Treat the bag as a single padded shell. Its shoulder strap fades
          // from the body's fitted surface to the shell's rigid translation.
          if(back){
            const k=back*(1-smooth(1.31,1.487,y))
            dx*=1-k
            dz+=(-.024*b-.01*m-dz)*k
          }
        }
        dst[i]=x+dx;dst[i+1]=y+dy;dst[i+2]=z+dz
      }
      position.needsUpdate=true
    }
  }
  return {fit,align}
}
