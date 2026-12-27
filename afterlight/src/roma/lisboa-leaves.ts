import {Float32BufferAttribute,type BufferGeometry} from 'three'
import {foliageMap} from '../city/street-trees.ts'

/** Keep the matte, close-range plasterwork and its adjacent cypress foliage
 * in a single draw. Reserve a small opaque part of the procedural leaf atlas
 * for the inanimate joinery. No billboard planes face the camera. */
export function plantingMap(){
  const texture=foliageMap(),{data,width}=texture.image
  if(!data)throw Error('Missing procedural leaf atlas')
  for(let j=0;j<24;j++)for(let i=0;i<24;i++)data.fill(255,(width*j+i)*4,(width*j+i+1)*4)
  texture.needsUpdate=true
  return texture
}

export function dress(g:BufferGeometry){
  const {position:p,color:c}=g.attributes,uv=new Float32BufferAttribute(new Float32Array(p.count*2),2)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=c.getX(i),green=c.getY(i),b=c.getZ(i)
    if(y<5&&green>r*1.18&&green>b*1.12){
      uv.setXY(i,(x+z*.58)*.44,(z*.7-x*.14+y)*.37)
      c.setXYZ(i,r*1.65,green*1.43,b*1.55)
    }else uv.setXY(i,.043,.043)
  }
  g.setAttribute('uv',uv)
}
