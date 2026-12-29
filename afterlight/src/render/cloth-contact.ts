import {
  BufferAttribute,BufferGeometry,DataTexture,DoubleSide,DynamicDrawUsage,LinearFilter,
  Matrix4,Mesh,MeshStandardMaterial,Ray,Triangle,Vector3,type Object3D,type SkinnedMesh
} from 'three'
import type {Body} from '../actors/encounter-pose-ik.ts'
import type {DamageImpact} from '../life/encounters.ts'

const capacity=6,triangles=96,limit=capacity*triangles*3
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const up=new Vector3(0,1,0)
const excluded=/^(Iris|Sclera|Glint|Cornea|Hair|Brows|Eyelashes|Corner|Contour|Courier|Stitch|Trainers|RunnerTrim)/

// Four small, different wicking patterns. Colour values are linear.
// A darker rim pools around the wet core. Isolated fibres and secondary
// specks use the same depth-tested, lit surface as the rest of the mark.
function pigment(){
  const side=64,size=side*2,data=new Uint8Array(size*size*4)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const k=(i>=side?1:0)+(j>=side?2:0)
    const x=(i%side+.5)/32-1,y=(j%side+.5)/32-1
    const u=x+.10*Math.sin(3*y+2*k),v=(y-.12)*1.1
    const a=Math.atan2(v,u),fibre=Math.sin(128*x+3*y)*Math.cos(97*y+11*x)
    const r=.515+.108*Math.sin(3*a+k*4)+.076*Math.sin(8*a-3*k)+.043*Math.sin(14*a+2*k)
    const pool=r-Math.hypot(u,v)
    const wick=.091+.035*Math.cos(6*y+k)-Math.hypot(u-.13*Math.sin(k+2*y),Math.max(0,-y-.68,y+.13))
    const bead=.082-Math.hypot(x-.64*Math.cos(3*k),y+.41)
    const edge=Math.max(pool,wick,bead)+.033*fibre+.018*Math.sin(33*x+59*y)
    const alpha=clamp((edge+.105)/.155)*clamp((.99-Math.max(Math.abs(x),Math.abs(y)))*12)
    const at=(j*size+i)*4
    data[at]=Math.round(26+34*clamp(edge*4)+5*fibre)
    data[at+1]=1;data[at+2]=2;data[at+3]=Math.round(alpha*236)
  }
  const map=new DataTexture(data,size,size)
  map.magFilter=map.minFilter=LinearFilter;map.needsUpdate=true
  return map
}

type Corner={a:number;b:number;u:number;v:number}
type Face={i:number;j:number;k:number;flip:boolean;vertices:Corner[]}
type Binding={
  body:Body;mesh:SkinnedMesh;shape:BufferGeometry;id:number;hero:boolean;age:number;life:number
  cell:number;indices:number[];points:Vector3[];faces:Face[]
}

// Clip in the impact tangent plane. Keep barycentrics through every cut.
// No output triangle can bridge a crease, a sleeve gap or two different bones.
function clip(poly:Corner[],field:'u'|'v',edge:0|1){
  const out:Corner[]=[]
  let p=poly.at(-1)!
  for(const q of poly){
    const a=edge?1-p[field]:p[field],b=edge?1-q[field]:q[field]
    if((a<0)!==(b<0)){
      const t=a/(a-b)
      out.push({a:p.a+(q.a-p.a)*t,b:p.b+(q.b-p.b)*t,u:p.u+(q.u-p.u)*t,v:p.v+(q.v-p.v)*t})
    }
    if(b>=0)out.push(q)
    p=q
  }
  return out
}
function alive(o:Object3D,root:Object3D,host:Object3D){
  while(host.parent)host=host.parent
  let found=false
  for(let p:Object3D|null=o;p;p=p.parent){
    if(!p.visible)return false
    if(p===root)found=true
    if(p===host)return found
  }
  return false
}
// At contact only, fold each bind transform into its bone matrix once.
// In attached mode the final inverse bind and world transforms cancel.
// Keep Three's morph evaluation and fall back to its full detached path.
function skin(mesh:SkinnedMesh,v:Vector3[],palette:Matrix4[]){
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes
  const {bones,boneInverses}=mesh.skeleton
  if(mesh.bindMode!=='attached'){
    for(let i=0;i<position.count;i++)mesh.getVertexPosition(i,v[i]??=new Vector3()).applyMatrix4(mesh.matrixWorld)
    return
  }
  for(let i=0;i<bones.length;i++){
    const m=palette[i]??=new Matrix4()
    m.multiplyMatrices(bones[i].matrixWorld,boneInverses[i]).multiply(mesh.bindMatrix)
  }
  for(let i=0;i<position.count;i++){
    const p=v[i]??=new Vector3()
    Mesh.prototype.getVertexAttribute.call(mesh,'position',i,p)
    const {x,y,z}=p
    p.set(0,0,0)
    for(let j=0;j<4;j++){
      const w=skinWeight.getComponent(i,j)
      if(!w)continue
      const m=palette[skinIndex.getComponent(i,j)].elements
      p.x+=w*(m[0]*x+m[4]*y+m[8]*z+m[12])
      p.y+=w*(m[1]*x+m[5]*y+m[9]*z+m[13])
      p.z+=w*(m[2]*x+m[6]*y+m[10]*z+m[14])
    }
  }
}
const attribute=(n:number)=>new BufferAttribute(new Float32Array(limit*n),n).setUsage(DynamicDrawUsage)

/** The contact event owns a small set of material coordinates, never the
 * actor's geometry or shader. One draw for the entire street, none at rest. */
export class ClothContact {
  readonly stats={hits:0,active:0,triangles:0,vertices:0,point:[0,0,0],correction:0}
  private readonly pos=attribute(3)
  private readonly uv=attribute(2)
  private readonly rgb=attribute(4)
  private readonly normal=attribute(3)
  private readonly map=pigment()
  readonly mesh=new Mesh(new BufferGeometry(),new MeshStandardMaterial({
    map:this.map,vertexColors:true,transparent:true,depthWrite:false,depthTest:true,
    roughness:.42,metalness:0,polygonOffset:true,polygonOffsetFactor:-.65,polygonOffsetUnits:-1
  }))
  private readonly resident:(id:number)=>Body|undefined
  private readonly marks:Binding[]=[]
  private readonly palette:Matrix4[]=[]
  private scratch:Vector3[]=[]
  private chosen:Vector3[]=[]
  private readonly current=new Set<Body>()
  private readonly face=new Triangle()
  private readonly n=new Vector3()
  private readonly p=new Vector3()
  private readonly inverse=new Matrix4()
  private disposed=false
  constructor(group:Object3D,resident:(id:number)=>Body|undefined){
    this.resident=resident
    const m=this.mesh,g=m.geometry
    g.setAttribute('position',this.pos);g.setAttribute('uv',this.uv)
    g.setAttribute('normal',this.normal);g.setAttribute('color',this.rgb)
    g.setDrawRange(0,0)
    m.name='combat:cloth-contact';m.visible=false;m.frustumCulled=false
    group.add(m)
  }
  prepare(draw:()=>void){
    const m=this.mesh,g=m.geometry
    if(this.disposed||!m.parent||m.visible||this.marks.length)return draw()
    this.pos.setXYZ(0,0,0,0);this.pos.setXYZ(1,.001,0,0);this.pos.setXYZ(2,0,.001,0)
    for(let i=0;i<3;i++){this.normal.setXYZ(i,0,0,1);this.uv.setXY(i,.25,.25);this.rgb.setXYZW(i,1,1,1,1)}
    this.upload(3)
    try{draw()}finally{m.visible=false;g.setDrawRange(0,0)}
  }
  private upload(count:number){
    this.mesh.geometry.setDrawRange(0,count);this.mesh.visible=count>0
    if(!count)return
    for(const a of [this.pos,this.normal,this.rgb,this.uv]){
      a.clearUpdateRanges();a.addUpdateRange(0,count*a.itemSize);a.needsUpdate=true
    }
  }

  place(hit:DamageImpact,body:Body|undefined,point:Vector3,projectile?:SkinnedMesh){
    if(this.disposed||!this.mesh.parent||!body?.root.parent||!alive(body.root,body.root,this.mesh.parent)||!(hit.amount>0)||
      !Number.isFinite(hit.amount+hit.dx+hit.dz+point.x+point.y+point.z)||
      Math.hypot(hit.dx,hit.dz)<.5||!hit.toHero&&this.resident(hit.id)!==body)return false
    body.root.parent.updateWorldMatrix(true,false)
    body.root.updateMatrixWorld(true)
    const out=new Vector3(-hit.dx,0,-hit.dz).normalize()
    const ray=new Ray(point.clone().addScaledVector(out,.135),out.clone().negate())
    const normal=new Vector3(),centre=new Vector3(),p=this.p,n=this.n,tri=this.face
    let best=Infinity,contact=-1,reverse=false,target:SkinnedMesh|undefined,ring:number[]=[]
    body.root.traverseVisible(o=>{
      const m=o as SkinnedMesh
      if((projectile&&m!==projectile)||!m.isSkinnedMesh||excluded.test(m.name)||Array.isArray(m.material)||
        !m.material.visible||m.material.transparent)return
      const g=m.geometry,index=g.index,count=g.attributes.position.count
      const end=Math.min(index?.count??count,g.drawRange.start+g.drawRange.count)
      const near:number[]=[],V=this.scratch
      // Only on an actual health loss. Resolve a source vertex just once
      // during the query even if the indexed surface uses it six times.
      skin(m,V,this.palette)
      for(let k=g.drawRange.start;k+2<end;k+=3){
        const a=V[index?index.getX(k):k],b=V[index?index.getX(k+1):k+1],c=V[index?index.getX(k+2):k+2]
        if(Math.min(a.y,b.y,c.y)>point.y+.16||Math.max(a.y,b.y,c.y)<point.y-.16||
          Math.min(a.x,b.x,c.x)>point.x+.2||Math.max(a.x,b.x,c.x)<point.x-.2||
          Math.min(a.z,b.z,c.z)>point.z+.2||Math.max(a.z,b.z,c.z)<point.z-.2)continue
        near.push(k)
        // The ray is horizontal. Once it has hit the garment, only
        // triangles spanning that height can occlude the known face.
        if(!projectile&&best<1&&(Math.min(a.y,b.y,c.y)>point.y||Math.max(a.y,b.y,c.y)<point.y))continue
        tri.set(a,b,c).getNormal(n)
        const facing=n.dot(out)
        if(Math.abs(facing)<.08||facing<0&&m.material.side!==DoubleSide)continue
        const onRay=!projectile&&ray.intersectTriangle(a,b,c,false,p)
        if(!projectile&&!onRay&&best<1)continue
        if(!onRay)tri.closestPointToPoint(point,p)
        const dist=p.distanceToSquared(point)
        // A prop already supplied its winning skin point. Never project
        // through a gap between limbs onto the person behind that point.
        if(dist>(projectile?.002:.135)**2)continue
        // Prefer the entry surface on the attack ray over skin underneath
        // a shirt. A near edge remains valid if the ray just grazed it.
        const score=onRay?p.distanceToSquared(ray.origin):1+dist
        if(score<best){
          best=score;contact=k;reverse=facing<0;target=m;ring=near
          centre.copy(p);normal.copy(n).multiplyScalar(reverse?-1:1)
        }
      }
      // Leave the winning surface intact for clipping. No re-skinning.
      if(target===m){this.scratch=this.chosen;this.chosen=V}
    })
    if(!target)return false
    const mesh:SkinnedMesh=target,shape=mesh.geometry,index=shape.index
    const right=new Vector3().crossVectors(up,normal).normalize()
    const above=new Vector3().crossVectors(normal,right)
    const cell=(this.stats.hits+hit.id)&3
    const force=clamp((hit.amount+(hit.down?4:0))/30)
    const rx=.029+.013*force,ry=.037+.024*force
    const turn=(hit.offhand?-1:1)*(.09+.13*cell)
    const sn=Math.sin(turn),cs=Math.cos(turn)
    const points=this.chosen,faces:Face[]=[]
    const read=(k:number)=>index?index.getX(k):k
    const project=(v:Vector3,a:number,b:number)=>{
      p.subVectors(v,centre)
      const x=p.dot(right),y=p.dot(above)
      return {a,b,u:.5+(cs*x-sn*y)/rx*.5,v:.5+(sn*x+cs*y)/ry*.5}
    }
    const close:{i:number;j:number;k:number;flip:boolean;d:number}[]=[]
    for(const q of ring){
      const i=read(q),j=read(q+1),k=read(q+2)
      const a=points[i],b=points[j],c=points[k]
      if(Math.min(a.y,b.y,c.y)>centre.y+.075||Math.max(a.y,b.y,c.y)<centre.y-.075||
        Math.min(a.x,b.x,c.x)>centre.x+.075||Math.max(a.x,b.x,c.x)<centre.x-.075||
        Math.min(a.z,b.z,c.z)>centre.z+.075||Math.max(a.z,b.z,c.z)<centre.z-.075)continue
      tri.set(a,b,c)
      tri.closestPointToPoint(centre,p)
      const d=p.distanceToSquared(centre)
      if(d>(rx*rx+ry*ry)||Math.abs(p.sub(centre).dot(normal))>.021)continue
      const dot=tri.getNormal(n).dot(normal)
      if((reverse?-dot:dot)<.38)continue
      close.push({i,j,k,d,flip:dot<0})
    }
    // A raised sleeve and the torso may be millimetres apart and merged
    // into one draw. Only walk the local island hit by the impact ray.
    const connected=new Set([read(contact),read(contact+1),read(contact+2)])
    let previous=0
    while(previous!==connected.size){
      previous=connected.size
      for(const {i,j,k} of close){
        if(connected.has(i)||connected.has(j)||connected.has(k))connected.add(i).add(j).add(k)
      }
    }
    close.sort((a,b)=>a.d-b.d)
    // Hold references only to the source vertices touched by this patch.
    const used=new Map<number,number>(),ids:number[]=[],live:Vector3[]=[]
    const keep=(i:number)=>{
      let j=used.get(i)
      if(j===undefined){j=live.length;used.set(i,j);ids.push(i);live.push(points[i].clone())}
      return j
    }
    let left=triangles
    for(const {i,j,k,flip} of close){
      if(!connected.has(i))continue
      let poly=[project(points[i],1,0),project(points[j],0,1),project(points[k],0,0)]
      for(const axis of ['u','v'] as const)for(const edge of [0,1] as const)if(poly.length)poly=clip(poly,axis,edge)
      if(poly.length<3)continue
      if(poly.length-2>left)break
      left-=poly.length-2
      faces.push({i:keep(i),j:keep(j),k:keep(k),flip,vertices:poly})
    }
    if(!faces.length)return false
    if(this.marks.length===capacity)this.marks.shift()
    this.marks.push({body,mesh,shape,id:hit.id,hero:hit.toHero,faces,indices:ids,points:live,
      age:0,life:3.45+force*.75,cell})
    this.stats.hits++;this.stats.active=this.marks.length;this.stats.correction=centre.distanceTo(point)
    centre.toArray(this.stats.point)
    return true
  }

  private write(i:number,v:Corner,cell:number,fade:number){
    const {a,b,c}=this.face,n=this.n
    const p=this.p.copy(a).multiplyScalar(v.a).addScaledVector(b,v.b).addScaledVector(c,1-v.a-v.b)
    p.addScaledVector(n,.00042)
    this.pos.setXYZ(i,p.x,p.y,p.z);this.normal.setXYZ(i,n.x,n.y,n.z)
    this.uv.setXY(i,(v.u+(cell&1))*.5,(v.v+(cell>>1))*.5)
    this.rgb.setXYZW(i,.74+fade*.26,.86,1,fade)
  }
  draw(seconds:number){
    if(this.disposed||!this.marks.length)return
    const dt=Number.isFinite(seconds)?Math.max(0,seconds):0
    const stage=this.mesh.parent
    if(!stage)return this.reset()
    stage.updateWorldMatrix(true,false)
    const inverse=this.inverse.copy(stage.matrixWorld).invert()
    let i=0,vertices=0
    for(let at=this.marks.length-1;at>=0;at--){
      const r=this.marks[at],{mesh,body}=r
      r.age+=dt
      if(r.age>=r.life||!body.root.parent||mesh.geometry!==r.shape||!alive(mesh,body.root,stage)||
        !r.hero&&this.resident(r.id)!==body){
        this.marks.splice(at,1);continue
      }
      if(!this.current.has(body)){
        body.root.parent.updateWorldMatrix(true,false);body.root.updateMatrixWorld(true)
        this.current.add(body)
      }
      const fade=clamp((r.life-r.age)/1.55)
      vertices+=r.indices.length
      for(let j=0;j<r.indices.length;j++)mesh.getVertexPosition(r.indices[j],r.points[j]).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse)
      for(const face of r.faces){
        this.face.set(r.points[face.i],r.points[face.j],r.points[face.k]).getNormal(this.n)
        if(face.flip)this.n.negate()
        const poly=face.vertices
        for(let j=2;j<poly.length;j++){
          this.write(i++,poly[0],r.cell,fade)
          this.write(i++,poly[face.flip?j:j-1],r.cell,fade)
          this.write(i++,poly[face.flip?j-1:j],r.cell,fade)
        }
      }
    }
    this.current.clear();this.upload(i)
    this.stats.active=this.marks.length;this.stats.triangles=i/3;this.stats.vertices=vertices
  }
  reset(){
    this.marks.length=0;this.current.clear()
    this.stats.active=this.stats.triangles=this.stats.vertices=0
    this.upload(0)
  }
  dispose(){
    if(this.disposed)return
    this.disposed=true;this.reset();this.palette.length=this.chosen.length=this.scratch.length=0
    this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();this.map.dispose();this.mesh.dispose()
  }
}
