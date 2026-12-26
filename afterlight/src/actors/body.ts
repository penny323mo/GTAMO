import {type Group,type SkinnedMesh} from 'three'
import type {Look} from './appearance.ts'

/** Preserve heel, cuffs, joint length, fingers and the watch while changing
 * torso and limb volumes in bind space. Every layer samples the same field. */
const smooth=(a:number,b:number,x:number)=>{
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return u*u*(3-2*u)
}
export function tailor(root:Group){
  const arms=['LeftArm','RightArm'].map((name,index)=>{
    const bone=root.getObjectByName(name)!
    return {bone,x:bone.position.x,side:index?-1:1}
  })
  const parts=['BodySkin','Polo','Trousers','CourierCanvas','CourierMetal','CourierInlay','Stitch'].map(name=>{
    const mesh=root.getObjectByName(name) as SkinnedMesh
    const position=mesh.geometry.attributes.position
    return {name,position,base:position.array.slice()}
  })
  let separation=0
  function align(){
    for(const {bone,x,side} of arms)bone.position.x=x+side*separation
  }
  function fit(look:Look){
    const b=look.build/100,s=look.shoulders/100,m=look.muscle/100
    separation=.024*s+.021*b+.014*m
    align()
    for(const {name,position,base} of parts){
      const dst=position.array
      for(let i=0;i<base.length;i+=3){
        const x=base[i],y=base[i+1],z=base[i+2],a=Math.abs(x),side=Math.sign(x)
        // Hands and watch sit at the same height as the waist in the bind pose.
        // Keep them attached to their bones with no translation from the belt.
        if((name==='BodySkin'&&y>1.515)||a>=.416)continue
        let dx=0,dy=0,dz=0
        if(y<1.52&&y>.18){
          const sleeve=name==='Trousers'?0:smooth(.175,.252,a)*smooth(.79,.925,y)
          const fit=(1-sleeve)*(1-smooth(1.404,1.515,y))
          const hips=smooth(.69,.98,y)
          const belt=fit*hips
          const belly=1-smooth(1.055,1.33,y)
          const shoulder=smooth(1.176,1.383,y)
          const middle=1-smooth(1.04,1.372,y)
          dx+=x*belt*(b*(.13+.114*middle)+m*.132*(1-middle)+s*shoulder*.126)
          dz+=belt*((z-.014)*(b*(.142+.166*belly)+m*(.05+.116*(1-middle)))+.018*b*belly)
          const leg=(1-sleeve)*(1-hips)*smooth(.18,.49,y)
          const axis=.1942-(y-.0882)*.094
          const calfZ=.00815+(y-.0882)*.0245
          dx+=side*leg*((a-axis)*(.106*b+.089*m)+.006*b)
          dz+=leg*(z-calfZ)*(.158*b+.147*m)
          if(sleeve>0){
            const u=Math.max(0,Math.min(1,((a-.18959)*.1687-(y-1.40065)*.1928)/.06564))
            const ax=.18959+.1687*u,ay=1.40065-.1928*u
            // Leave ease beneath the sewn underarm, especially when the
            // widening rib cage pushes the fully raised deltoid outward.
            const ease=name==='BodySkin'?(1-smooth(.464,.689,u))*Math.max(0,.13*b+.19*m+.154*s):0
            const width=sleeve*(.118*b+.197*m-ease)*(1-smooth(.33,.402,a))
            dx+=side*(a-ax)*width
            dy+=(y-ay)*width
            dz+=(z-.009)*width
          }
        }
        dst[i]=x+dx;dst[i+1]=y+dy;dst[i+2]=z+dz
      }
      position.needsUpdate=true
    }
  }
  return {fit,align}
}
