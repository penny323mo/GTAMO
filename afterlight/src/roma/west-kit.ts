import type {Rooms} from '../city/rooms.ts'
import {
  BufferGeometry,Color,DataTexture,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,
  LinearFilter,ShapeUtils,Uint8BufferAttribute,Vector2,type Vector3,
} from 'three'
import type {WestSurfaces} from './west-surfaces.ts'
import type {Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {edges,locate,type Edge} from './sightline-kit.ts'

export type Vertex=[number,number,number]
export const at=(f:Edge,x:number,y:number,d:number):Vertex=>[f.x+x*f.u-d*f.v,y,f.z+x*f.v+d*f.u]
export function rnd(i:number){
  let t=Math.imul(i^0x6038d9,0x27d4eb2d)
  t=Math.imul(t^(t>>>15),0x45d9f3b)
  return ((t^(t>>>16))>>>0)/4294967296
}
const ink=new Color()
export const tone=(hex:number,amount:number)=>ink.setHex(hex).multiplyScalar(amount).getHex()
const accents=[0x000000,0xf4af62,0xf99f39,0xf2e5b8,0x2453ff,0x39b481,0x95c9ef,0xc54018,
  0x201a14,0x60472c,0x352215,0xd99b58,0x272321,0xb4b79f,0x102030,0x478990,
].map(h=>new Color(h))
// A pair addresses adjacent texels, so warm washes never interpolate through the blue lamps.
type Light=number|[number,number]
const clamp=(v:number)=>Math.max(0,Math.min(1,v))

/** Each merged sheet uses one PBR material. U addresses the illumination palette,
 * so a lit reveal and a shaded return share a draw without sharing their response at night. */
export class Sheet{
  private p:number[]=[]
  private c:number[]=[]
  private uv:number[]=[]
  private ix:number[]=[]
  private add(q:Vertex[],hex:number,lamp:Light){
    const i=this.p.length/3
    const rgb=ink.setHex(hex)
    const r=Math.round(rgb.r*255),g=Math.round(rgb.g*255),b=Math.round(rgb.b*255)
    for(let j=0;j<q.length;j++){
      const slot=typeof lamp==='number'?lamp:lamp[j<2?0:1]
      this.p.push(...q[j]);this.c.push(r,g,b);this.uv.push((slot+.5)/accents.length,.5)
    }
    this.ix.push(i,i+1,i+2)
    if(q.length===4)this.ix.push(i,i+2,i+3)
  }
  quad(a:Vertex,b:Vertex,c:Vertex,d:Vertex,hex:number,lamp:Light=0){this.add([a,b,c,d],hex,lamp)}
  face(f:Edge,left:number,right:number,low:number,high:number,d:number,hex:number,lamp:Light=0){
    this.quad(at(f,left,low,d),at(f,right,low,d),at(f,right,high,d),at(f,left,high,d),hex,lamp)
  }
  /** Three-dimensional trim against a supporting surface, including the soffit and two ends. */
  trim(f:Edge,x:number,y:number,d:number,w:number,h:number,t:number,hex:number,lamp:Light=0){
    const a=x-w*.5,b=x+w*.5,lo=y-h*.5,hi=y+h*.5
    const q=(z:number)=>[at(f,a,lo,z),at(f,b,lo,z),at(f,b,hi,z),at(f,a,hi,z)]
    const front=q(d),back=q(d-t)
    this.quad(front[0],front[1],front[2],front[3],hex,lamp)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      this.quad(back[i],back[j],front[j],front[i],tone(hex,i===0?.44:i===2?1.06:.74))
    }
  }
  /** Cap an arbitrary podium, preserving a genuine courtyard cutout and its interior walls. */
  solid(p:Point[],lo:number,hi:number,hex:number,hole?:Point[]){
    for(const f of edges(p))this.face(f,0,f.l,lo,hi,0,hex)
    if(hole)for(const f of edges(hole))this.face(f,f.l,0,lo,hi,0,tone(hex,.59))
    this.roof(p,hi,tone(hex,.81),hole)
  }
  roof(p:Point[],hi:number,hex:number,hole?:Point[]){
    const vec=(ring:Point[])=>ring.map(([x,z])=>new Vector2(x,z))
    const all=hole?p.concat(hole):p
    const pt=(i:number):Vertex=>[all[i][0],hi,all[i][1]]
    for(const [i,j,k] of ShapeUtils.triangulateShape(vec(p),hole?[vec(hole)]:[])){
      const [a,b,c]=[pt(i),pt(j),pt(k)]
      const ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])
      if(Math.abs(ny)>1e-7)this.add(ny>0?[a,b,c]:[a,c,b],hex,0)
    }
  }
  bake(parent:Group,mat:MeshStandardMaterial,shadow:boolean){
    if(!this.ix.length)return
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(this.p,3))
    geo.setAttribute('color',new Uint8BufferAttribute(this.c,3,true))
    geo.setAttribute('uv1',new Float32BufferAttribute(this.uv,2))
    geo.setIndex(this.ix);geo.computeVertexNormals();geo.computeBoundingSphere()
    const normal=geo.getAttribute('normal'),uv=new Float32Array(normal.count*2)
    const street=parent.name.endsWith(':portals')||parent.name.endsWith(':elevation')
    const polished=street&&!parent.name.startsWith('west:arc:')
    const scale=mat.name==='stone'?(polished?10.4:4.8):11.4
    for(let i=0;i<normal.count;i++){
      const high=Math.abs(normal.getY(i))>.72
      const side=Math.abs(normal.getX(i))>Math.abs(normal.getZ(i))
      uv[i*2]=this.p[3*i+(side&&!high?2:0)]/scale
      uv[i*2+1]=this.p[3*i+(high?2:1)]/scale
    }
    geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
    const m=new Mesh(geo,mat)
    m.name=parent.name+':'+mat.name
    m.castShadow=shadow;m.receiveShadow=shadow
    parent.add(m)
    this.p=[];this.c=[];this.uv=[];this.ix=[]
  }
}

class Tier extends Group{
  readonly body=new Sheet()
  readonly glass=new Sheet()
  constructor(id:string){super();this.name=id}
}

export class Site extends Group{
  readonly far:Tier
  readonly mid:Tier
  readonly near:Tier
  readonly walls:Obstacle[]=[]
  /** Where given, street-level glass opens into rooms. */
  rooms?:Rooms
  private rgba=new Uint8Array(accents.length*4)
  private palette=new DataTexture(this.rgba,accents.length,1)
  private stone=new MeshStandardMaterial({vertexColors:true,metalness:.13,roughness:.59})
  private pane=new MeshStandardMaterial({vertexColors:true,metalness:.61,roughness:.137})
  private x:number
  private z:number
  private reach:number
  private last=-1
  /** A finished model stands here instead. The walls stay. */
  replaced=false
  private finishes:MeshStandardMaterial[]=[]
  constructor(id:string,x:number,z:number,reach:number){
    super()
    this.name='west:'+id
    this.x=x;this.z=z;this.reach=reach
    this.far=new Tier(this.name+':silhouette')
    this.mid=new Tier(this.name+':elevation')
    this.near=new Tier(this.name+':portals')
    this.add(this.far,this.mid,this.near)
    this.palette.minFilter=this.palette.magFilter=LinearFilter
    this.palette.name=this.name+':night'
    this.palette.channel=1
    this.stone.name='stone';this.pane.name='glass'
    for(const mat of [this.stone,this.pane]){
      mat.emissiveMap=this.palette;mat.emissive.set(0xffffff)
    }
  }
  boundary(p:Point[],height:number,inside=false){
    for(const f of edges(p)){
      const [x,z]=locate(f,f.l*.5,inside?.22:-.22)
      this.walls.push({x,z,width:f.l+.05,depth:.44,yaw:f.yaw,height})
    }
  }
  /** Stone or metal that leans out over the pavement. Nothing at street level touches it,
   * but a raised camera must not end up inside. `reach` gives its depth at -1 to 1 across. */
  overhang(f:Edge,x:number,half:number,reach:(t:number)=>number,base:number,top:number){
    const n=6
    for(let i=0;i<n;i++){
      const a=i/n*2-1,b=(i+1)/n*2-1,depth=Math.max(reach(a),reach((a+b)/2),reach(b))
      if(depth<.3)continue
      const [cx,cz]=locate(f,x+half*(a+b)/2,depth/2)
      this.walls.push({x:cx,z:cz,width:half*2/n+.02,depth,yaw:f.yaw,base,height:top-base})
    }
  }
  compile(maps:WestSurfaces){
    this.stone.map=maps.stone;this.pane.map=maps.glass
    this.stone.bumpMap=maps.packed;this.stone.bumpScale=.0047;this.stone.roughnessMap=maps.packed
    for(const layer of [this.far,this.mid,this.near]){
      const offset=layer===this.far?0:layer===this.mid?3:6
      // Bias only co-located ornament layers. Every surface keeps normal depth tests and writes.
      const stone=offset?this.stone.clone():this.stone,glass=offset?this.pane.clone():this.pane
      if(offset){
        stone.polygonOffset=glass.polygonOffset=true
        stone.polygonOffsetUnits=-offset-.85;glass.polygonOffsetUnits=-offset
      }else{
        glass.polygonOffset=true;glass.polygonOffsetUnits=-1
      }
      this.finishes.push(stone,glass)
      layer.body.bake(layer,stone,layer===this.near)
      layer.glass.bake(layer,glass,false)
    }
    this.weather({x:0,z:0},0,0)
  }
  weather(pos:Pick<Vector3,'x'|'z'>,night:number,wet:number){
    const radius=Math.hypot(pos.x-this.x,pos.z-this.z)
    const gap=Math.max(0,radius-this.reach)
    this.visible=gap<1690
    this.mid.visible=gap<392
    this.near.visible=gap<114
    if(this.replaced){this.far.visible=this.mid.visible=this.near.visible=false;return}
    if(!this.visible)return
    const n=Math.round(clamp(night)*127),w=Math.round(clamp(wet)*127)
    // Both street and skyline use the scene's per-pixel atmospheric depth.
    // The palette only contains room light. Travelling no longer rewrites it.
    const state=n*128+w
    if(this.last===state)return
    this.last=state
    const blend=n/127,rain=w/127
    for(const mat of this.finishes){
      const isGlass=mat.name==='glass'
      mat.roughness=isGlass?.137-.068*rain:.62-.22*rain
      mat.envMapIntensity=isGlass?1.82-.92*blend:1
    }
    for(let i=0;i<accents.length;i++){
      const k=i*4,lamp=accents[i]
      const glow=.014+blend*(i===1?.55:1.1)
      this.rgba[k]=Math.round(255*clamp(lamp.r*glow))
      this.rgba[k+1]=Math.round(255*clamp(lamp.g*glow))
      this.rgba[k+2]=Math.round(255*clamp(lamp.b*glow))
      this.rgba[k+3]=255
    }
    this.palette.needsUpdate=true
  }
  release(){
    this.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose()})
    this.palette.dispose()
    for(const m of this.finishes)m.dispose()
    this.finishes.length=0
    this.clear()
  }
}
