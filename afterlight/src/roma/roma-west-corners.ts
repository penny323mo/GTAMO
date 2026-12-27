/** West-facing view from the school crossing. Street-side elevations only.
 * OSM © OpenStreetMap contributors, ODbL 1.0. See design/roma-west-corners.md. */
import {BufferAttribute,CanvasTexture,Group,Mesh,RepeatWrapping,SRGBColorSpace} from 'three'
import {locate,type Batch,type Edge} from './sightline-kit.ts'
import {rnd,Sheet} from './west-kit.ts'
import {shopfront} from './roma-west-retail.ts'
import {apartments} from './roma-west-homes.ts'

export type Front={
  b:Batch;f:Edge;pink:boolean;avenue:boolean
  wall:Sheet;metal:Sheet;fine:Sheet
  along:(metres:number)=>number
}

// Fine ceramic joints and the colour differences between kiln batches.
// All daylight, stains, shopfronts and apertures are independent of the grout.
function ceramic(){
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const g=canvas.getContext('2d')
  if(!g)return null
  g.fillStyle='#bebab6';g.fillRect(0,0,512,512)
  for(let i=0;i<32;i++)for(let j=0;j<16;j++){
    const v=230+Math.floor(rnd(7051+j*13+i*183)*25)
    g.fillStyle='rgb('+v+','+v+','+(v-1)+')'
    g.fillRect(j*32,i*16,31.1,15.15)
  }
  const map=new CanvasTexture(canvas)
  map.name='roma:west:ceramic';map.colorSpace=SRGBColorSpace
  map.wrapS=map.wrapT=RepeatWrapping;map.repeat.set(4.75,4.75);map.anisotropy=4
  return map
}

export function westCorners(b:Batch,d:Batch,pink:boolean){
  const wall=new Sheet(),metal=new Sheet(),fine=new Sheet()
  let used=false
  const corner=pink?[-15.25,8.26]:[-13.7,-16.32]
  function front(f:Edge):Front|undefined{
    // Do not assume clockwise input or that the first polygon vertex is the corner.
    const meets=([x,z]:number[])=>Math.hypot(x-corner[0],z-corner[1])<.025
    const first=meets([f.x,f.z])
    if(!first&&!meets(locate(f,f.l,0)))return
    const avenue=f.v<-.98
    if(!(avenue?f.l>25&&f.l<28:f.l>50&&f.l<54&&(pink?-f.u:f.u)>.98))return
    used=true
    return {b,f,pink,avenue,wall,metal,fine,along:u=>first?u:f.l-u}
  }
  return {
    shop(f:Edge){
      const bay=front(f)
      if(!bay)return false
      shopfront(bay)
      return true
    },
    home(f:Edge,id:number,start:number,height:number,rows:number){
      if(id!==(pink?328757044:192179954))return false
      const bay=front(f)
      if(!bay)return false
      apartments(bay,start,height,rows)
      return true
    },
    finish(){
      if(!used)return
      // Reserve separate vertex-tinted PBR finishes. The existing Library owns
      // their distance haze, wetness, lighting and final geometry/map disposal.
      const ceramicMat=b.lib.material('residences','masonry',0xfffefd)
      const alloyMat=b.lib.material('residences','alloy',0xfefeff)
      ceramicMat.vertexColors=alloyMat.vertexColors=true
      if(!ceramicMat.map)ceramicMat.map=ceramic()
      const layer=(batch:Batch,suffix:string)=>{
        const g=new Group()
        g.name=batch.group.name+':'+suffix;batch.group.add(g)
        return g
      }
      const core=layer(b,'returns'),near=layer(d,'joinery')
      wall.bake(core,ceramicMat,true)
      metal.bake(core,alloyMat,false)
      fine.bake(near,alloyMat,false)
      // Sheet also supports the hotels’ room-light lookup. These surfaces
      // have no UV1 lookup. Preserve position precision, pack unit normals.
      for(const tier of [core,near])for(const mesh of tier.children){
        if(!(mesh instanceof Mesh))continue
        mesh.receiveShadow=true
        const g=mesh.geometry,n=g.attributes.normal
        g.deleteAttribute('uv1')
        if(mesh.material===alloyMat)g.deleteAttribute('uv')
        const packed=new Int8Array(n.array.length)
        for(let i=0;i<packed.length;i++)packed[i]=Math.round(n.array[i]*127)
        g.setAttribute('normal',new BufferAttribute(packed,3,true))
      }
    }
  }
}
