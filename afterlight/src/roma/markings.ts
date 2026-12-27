/** Original road paint and fittings. See design/roma-markings.md for usage and provenance. */
import {
  DataTexture,Float32BufferAttribute,Group,LinearFilter,LinearMipmapLinearFilter,Mesh,MeshStandardMaterial,
  RepeatWrapping,ShapeUtils,SRGBColorSpace,Vector2,
} from 'three'
import {Form,random} from './furnish-form.ts'
import {markingLayout,type Paint} from './marking-layout.ts'
import {drainageGeometry} from './marking-iron.ts'
import {roadSigns} from './marking-signs.ts'

function patina(){
  const n=128,data=new Uint8Array(n*n*4),r=random(36975)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(x+y*n)*4,grain=r(),wear=r()
    const scale=Math.sin((x-2*y)*Math.PI/64)+Math.cos((3*x+y)*Math.PI/64)+Math.sin(x*Math.PI/16)
    const rust=wear<.024?38:Math.max(0,scale-1.32)*13
    const value=Math.max(57,Math.min(255,222+31*grain-(wear<.036?80:0)+5*scale))
    data[i]=value
    data[i+1]=value-rust*.53
    data[i+2]=value-rust
    data[i+3]=255
  }
  const map=new DataTexture(data,n,n)
  map.name='roma:drainage:patina'
  map.wrapS=map.wrapT=RepeatWrapping
  map.colorSpace=SRGBColorSpace
  map.minFilter=LinearMipmapLinearFilter;map.magFilter=LinearFilter
  map.anisotropy=4;map.generateMipmaps=true;map.needsUpdate=true
  return map
}

function scuffs(){
  const n=256,pixels=new Uint8Array(n*n*4),r=random(826113)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(x+y*n)*4,grit=r(),wear=r()
    const track=Math.sin(x*Math.PI/16+Math.sin(y*Math.PI/32)*.69)+Math.cos((x-2*y)*Math.PI/64)
    const value=214+34*grit+3*track-(wear<.046?55:0)
    pixels[i]=pixels[i+1]=pixels[i+2]=value
    pixels[i+3]=wear<.009?0:255
  }
  const tex=new DataTexture(pixels,n,n)
  tex.name='roma:paint:aggregate'
  tex.wrapS=tex.wrapT=RepeatWrapping
  tex.colorSpace=SRGBColorSpace
  tex.minFilter=LinearMipmapLinearFilter;tex.magFilter=LinearFilter
  tex.anisotropy=4;tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}
function surface(paint:Paint[]){
  const f=new Form(),uv:number[]=[]
  for(const {kind,points,holes} of paint){
    const paths=[points,...holes].map(path=>path.map(([x,z])=>new Vector2(x,z)))
    const indices=ShapeUtils.triangulateShape(paths[0],paths.slice(1))
    const colour=kind==='edge'?0xffc929:kind==='guide'||kind==='divider'||kind==='outline'?0xebeae0:0xf9f8ef
    const path=paths.flat()
    const vertices=path.map(({x,y:z})=>{
      uv.push(x*.866,z*.866)
      return f.vertex([x,.0034,z],colour)
    })
    for(const [a,b,c] of indices){
      const u=path[a],v=path[b],w=path[c]
      const facing=(v.y-u.y)*(w.x-u.x)-(v.x-u.x)*(w.y-u.y)
      if(facing>0)f.tri(vertices[a],vertices[b],vertices[c])
      else f.tri(vertices[a],vertices[c],vertices[b])
    }
  }
  const geo=f.geometry()
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  const paintwork=new Mesh(geo,new MeshStandardMaterial({
    vertexColors:true,map:scuffs(),roughness:.86,metalness:.012,alphaTest:.39,
    polygonOffset:true,polygonOffsetFactor:-.55,polygonOffsetUnits:-1,
  }))
  paintwork.name='roma:paint'
  paintwork.receiveShadow=true
  return paintwork
}

export function createMarkings(west=false):Group & {dispose():void}{
  const root=new Group(),{paint,drainage,signs}=markingLayout(west)
  root.name='羅馬街 · 標線與街牌'
  const ironGeometry=drainageGeometry(drainage)
  const p=ironGeometry.getAttribute('position'),uv=new Float32Array(p.count*2)
  for(let i=0;i<p.count;i++){
    uv[i*2]=p.getX(i)*2.48
    uv[i*2+1]=p.getZ(i)*2.48
  }
  ironGeometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
  const iron=new Mesh(ironGeometry,new MeshStandardMaterial({vertexColors:true,map:patina(),metalness:.48,roughness:.73}))
  iron.name='roma:drainage'
  iron.receiveShadow=true
  const meshes=[surface(paint),iron,...roadSigns(signs)]
  root.add(...meshes)
  let released=false
  return Object.assign(root,{dispose(){
    if(released)return
    released=true
    for(const m of meshes){
      m.geometry.dispose()
      m.material.map?.dispose()
      m.material.dispose()
      root.remove(m)
    }
  }})
}
