import {BufferGeometry,DoubleSide,Float32BufferAttribute,MeshStandardMaterial,Vector3,type DataTexture} from 'three'
import {foliageMap} from './street-trees.ts'

/** Clipped shrub, unit radius: sprays of leaves standing off a rounded core. As
 * many triangles as the plain solid it replaces, so a full bed costs no more. */
export function bushForm(){
  const p:number[]=[],n:number[]=[],uv:number[]=[],rgb:number[]=[],index:number[]=[],count=18
  const out=new Vector3(),side=new Vector3(),rise=new Vector3(),v=new Vector3()
  for(let i=0;i<count;i++){
    const y=1-2*(i+.5)/count,a=i*2.39996,r=Math.sqrt(1-y*y)
    out.set(Math.cos(a)*r,y,Math.sin(a)*r)
    side.set(-Math.sin(a),0,Math.cos(a)).applyAxisAngle(out,i*1.7)
    rise.crossVectors(out,side)
    // Leant off the surface, so that the outline is broken by leaf tips.
    rise.addScaledVector(out,.45).normalize()
    const u=(i*.381)%1,w=(i*.617)%1,k=index.length/6*4
    for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]] as const){
      v.copy(out).multiplyScalar(.52).addScaledVector(side,s*.62).addScaledVector(rise,t*.62)
      p.push(v.x,v.y,v.z);n.push(out.x*.8,out.y*.8+.35,out.z*.8)
      uv.push(u+s*.19,w+t*.19)
      const shade=Math.min(1,.5+.36*(v.y+.6)+.14*v.length());rgb.push(shade,shade,shade)
    }
    index.push(k,k+1,k+2,k,k+2,k+3)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(p,3));g.setAttribute('normal',new Float32BufferAttribute(n,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));g.setAttribute('color',new Float32BufferAttribute(rgb,3))
  g.setIndex(index);g.normalizeNormals()
  return g
}
let sheet:DataTexture|undefined
export function bushMaterial(){
  if(!sheet){sheet=foliageMap();sheet.userData.sharedSurface=true}
  const m=new MeshStandardMaterial({map:sheet,alphaTest:.4,side:DoubleSide,vertexColors:true,roughness:.95})
  // The sheet is already green; the bed's own colour should still decide.
  m.color.setRGB(3.1,1.75,3.1)
  return m
}
/** Fruit, flowers and refuse sacks are drawn with the same rounded lump. */
export const leafy=(c:number)=>{const r=c>>16&255,g=c>>8&255,b=c&255;return g<150&&g>r*1.12&&g>b*1.12}
