import {Box3,BufferAttribute,FrontSide,Group,InstancedMesh,LessEqualDepth,Matrix4,Mesh,MeshStandardMaterial,
  NormalBlending,Vector3,type Frustum} from 'three'

// A single eye-facing quad with two long edges. Work in an east-facing
// pinhole projection. Any actual camera rotation about that eye sees the
// same opaque cover, provided its near plane does not cut through the wall.
type Edge={a:Vector3;b:Vector3;left:number;right:number;lo:number;hi:number}
type Span={bottom:Edge;top:Edge}
function edge(a:Vector3,b:Vector3):Edge{return {a,b,left:0,right:0,lo:0,hi:0}}
function project(e:Edge,p:Vector3){
  const {a,b}=e
  e.left=(a.z-p.z)/(a.x-p.x);e.lo=(a.y-p.y)/(a.x-p.x)
  e.right=(b.z-p.z)/(b.x-p.x);e.hi=(b.y-p.y)/(b.x-p.x)
}
function height(e:Edge,z:number){
  return e.lo+(e.hi-e.lo)*(z-e.left)/(e.right-e.left)
}
// Only the normal, depth-tested static pipeline is covered. A custom shader
// may move vertices, discard fragments or write a different depth.
function standard(t:Mesh['material']):t is MeshStandardMaterial{
  return t instanceof MeshStandardMaterial&&t.type==='MeshStandardMaterial'&&t.depthTest&&
    t.depthFunc===LessEqualDepth&&!t.stencilWrite&&!t.displacementMap&&
    t.onBeforeCompile===MeshStandardMaterial.prototype.onBeforeCompile
}
function opaque(m:Mesh){
  const t=m.material
  return m.constructor===Mesh&&m.intersectsFrustum===Mesh.prototype.intersectsFrustum&&
    standard(t)&&t.visible&&!t.transparent&&t.opacity===1&&t.depthWrite&&t.colorWrite&&
    !t.alphaTest&&!t.alphaHash&&!t.alphaMap&&!t.alphaToCoverage&&!t.wireframe&&!t.clippingPlanes&&
    (!t.polygonOffset||t.polygonOffsetFactor===0&&t.polygonOffsetUnits>=-4&&t.polygonOffsetUnits<=0)&&
    t.side===FrontSide&&t.blending===NormalBlending&&!m.geometry.morphAttributes.position?.length&&
    m.geometry.drawRange.start===0&&m.geometry.drawRange.count===Infinity&&m.layers.mask===1
}
const identity=new Matrix4()
// Only take actual contiguous indexed quads from the west elevation. Never
// infer an opaque wall from the building footprint, physics or a sampled ray.
function panels(star:Group){
  const strips:Span[]=[],box=new Box3()
  const live:((f?:Frustum)=>boolean)[]=[]
  // The finished model is a closed solid. Its west planes are cover while it stands.
  const covers=star.userData.covers as Vector3[][]|undefined
  if(covers){
    for(const v of covers){for(const c of v)box.expandByPoint(c);strips.push({bottom:edge(v[0],v[1]),top:edge(v[3],v[2])})}
    return {star,box,strips,covers,live:[()=>!!star.parent?.getObjectByName('star:model')?.visible]}
  }
  for(const key of ['silhouette:stone','elevation:stone','silhouette:glass']){
    const m=star.getObjectByName('west:star:'+key)
    if(!(m instanceof Mesh)||!opaque(m))return
    const parent=m.parent,index=m.geometry.index,p=m.geometry.attributes.position
    if(!parent||parent.parent!==star||!index||!(p instanceof BufferAttribute))return
    const vi=index.version,vp=p.version
    live.push(f=>m.parent===parent&&parent.parent===star&&parent.visible&&m.visible&&
      m.matrixWorld.equals(identity)&&m.geometry.index===index&&m.geometry.attributes.position===p&&
      index.version===vi&&p.version===vp&&opaque(m)&&(!f||!m.frustumCulled||f.intersectsObject(m)))
    for(let i=0;i+5<index.count;i+=3){
      const k=index.getX(i)
      if(index.getX(i+1)!==k+1||index.getX(i+2)!==k+2||index.getX(i+3)!==k||
        index.getX(i+4)!==k+2||index.getX(i+5)!==k+3)continue
      if(p.getZ(k+1)-p.getZ(k)<70||p.getZ(k+2)-p.getZ(k+3)<70)continue
      const v=[0,1,2,3].map(j=>new Vector3().fromBufferAttribute(p,k+j))
      if(v.some(c=>c.x> -430)||Math.min(...v.map(c=>c.y))>10.68)continue
      for(const c of v)box.expandByPoint(c)
      strips.push({bottom:edge(v[0],v[1]),top:edge(v[3],v[2])})
      i+=3
    }
  }
  if(!strips.length)return
  return {star,box,strips,covers,live}
}

// Project a conservative box, including the space between individual
// instances. At both ends of its horizontal interval we need the SAME
// unbroken chain of opaque quads. Linear edges then cover the interior.
// Each pair of projected edges bounds a convex, front-facing trapezoid.
function blocked(box:Box3,eye:Vector3,wall:Span[]){
  const {min:a,max:b}=box,x0=a.x-eye.x,x1=b.x-eye.x
  const l=(a.z-eye.z)/(a.z<eye.z?x0:x1),r=(b.z-eye.z)/(b.z>eye.z?x0:x1)
  const y0=(a.y-eye.y)/(a.y<eye.y?x0:x1),y1=(b.y-eye.y)/(b.y>eye.y?x0:x1)
  let left=y0,right=y0
  for(let attempt=0;attempt<wall.length;attempt++){
    const old=left
    for(const {bottom:q,top:t} of wall){
      if(l<=Math.max(q.left,t.left)||r>=Math.min(q.right,t.right))continue
      const ql=height(q,l),qr=height(q,r),tl=height(t,l),tr=height(t,r)
      if(!(ql<=left&&qr<=right&&tl>left&&tr>right))continue
      // Both triangles must face the eye. Reject a side edge folded into
      // the middle of the projected quad.
      if(!(q.left<q.right&&t.left<t.right&&t.hi>height(q,t.right)&&q.lo<height(t,q.left)))continue
      left=tl;right=tr
      if(left>y1&&right>y1)return true
    }
    if(old===left)break
  }
  return false
}

// A shadow frustum (or second camera) must not inherit player visibility.
// A perspective eye lies on all four side planes. Require the entire
// blocker to be in front of this pass's near plane as well.
function matches(f:Frustum,eye:Vector3,wall:Span[]){
  const planes=f.planes
  if(!planes||planes.length!==6)return false
  for(let i=0;i<4;i++)if(!(Math.abs(planes[i].distanceToPoint(eye))<1e-6))return false
  const near=planes[5]
  for(const {bottom:q,top:t} of wall)if(!(near.distanceToPoint(q.a)>=.05&&near.distanceToPoint(q.b)>=.05&&
    near.distanceToPoint(t.a)>=.05&&near.distanceToPoint(t.b)>=.05))return false
  return true
}

function extent(m:Mesh){
  let previous:BufferAttribute|undefined,instances:BufferAttribute|undefined,revision=-1,version=-1,count=-1
  const bounds=new Box3()
  return ()=>{
    const p=m.geometry.attributes.position,inst=m instanceof InstancedMesh?m:undefined
    if(!(p instanceof BufferAttribute)||m.geometry.morphAttributes.position?.length||inst?.morphTexture)return
    const n=inst?.count??0,v=inst?.instanceMatrix.version??0
    if(inst&&(n<1||n>inst.instanceMatrix.count))return
    if(p!==previous||revision!==p.version||instances!==inst?.instanceMatrix||version!==v||count!==n){
      previous=p;instances=inst?.instanceMatrix;revision=p.version;version=v;count=n
      bounds.setFromBufferAttribute(p)
      if(inst){
        const local=bounds.clone(),piece=new Box3(),mat=new Matrix4()
        bounds.makeEmpty()
        for(let i=0;i<n;i++){
          inst.getMatrixAt(i,mat)
          bounds.union(piece.copy(local).applyMatrix4(mat))
        }
      }
      bounds.expandByScalar(.08)
    }
    return bounds
  }
}

export function romaOcclusion(owner:Group,parts:Group[]){
  const eye=new Vector3(),restore:(()=>void)[]=[]
  let cache:ReturnType<typeof panels>,active=false
  for(const part of parts)part.traverse(m=>{
    if(!(m instanceof Mesh)||(m.constructor!==Mesh&&m.constructor!==InstancedMesh))return
    const original=m.intersectsFrustum,box=extent(m)
    const check:typeof original=f=>{
      if(!original.call(m,f))return false
      if(!active||!cache||m.layers.mask!==1||!m.matrixWorld.equals(identity)||!standard(m.material)||
         m.material.polygonOffset||!('planes' in f)||!matches(f,eye,cache.strips))return true
      const star=cache.star,west=star.parent
      if(!star.visible||!west?.visible||west.parent!==owner.parent||!owner.parent||
         !cache.live.every(live=>live(f)))return true
      const b=box()
      return !b||b.isEmpty()||!(b.min.x>cache.box.max.x+30)||!blocked(b,eye,cache.strips)
    }
    m.intersectsFrustum=check
    restore.push(()=>{if(m.intersectsFrustum===check)m.intersectsFrustum=original})
  })
  return {
    update(pos:Vector3){
      active=false
      if(!(pos.x< -450)||!Number.isFinite(pos.x+pos.y+pos.z)||!owner.parent)return
      const west=owner.parent.children.find(o=>o.name==='west:district')
      const star=west?.children.find(o=>o.name==='west:star')
      if(!(star instanceof Group)||!star.visible||!west?.visible)return
      if(cache?.star!==star||cache.covers!==star.userData.covers)cache=panels(star)
      if(!cache||pos.x>=cache.box.min.x-4||!cache.live.every(live=>live()))return
      eye.copy(pos)
      for(const s of cache.strips){project(s.bottom,eye);project(s.top,eye)}
      active=true
    },
    dispose(){
      active=false;cache=undefined
      for(const release of restore)release()
      restore.length=0
    },
  }
}
