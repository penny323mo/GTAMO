import {BoxGeometry,BufferAttribute,BufferGeometry,Group,Mesh,MeshStandardMaterial} from 'three'

// Half-spaces in saloon coordinates. The upper two edges follow the rake of
// the front pillar and the rear window stile. Cut through paint, clear glass,
// handle and mirror. Keep inside trim, roof, dashboard and sill stationary.
const planes=[
 [-1,0,0,-.625],[0,1,0,-.272],[0,-1,0,1.376],
 [0,0,1,.069],[0,0,-1,1.052],
 [0,-1.37,-1,2.35],[0,.276,1,-.184],[-1,.35,0,-1.091],
] as const

// Build one extra shell only for the active vehicle. Keep lamp group ids,
// vertex colours, UVs and both absolute dent targets on clipped edges.
// The immutable parked geometry may be shared with other cars.
export function splitSaloon(g:BufferGeometry,mirror=1){
 const source=g.getAttribute('position')
 const attributes=Object.entries(g.attributes)
 const channels=[...attributes.map(([,a])=>a),...(g.morphAttributes.position??[]),...(g.morphAttributes.normal??[])]
 const created:{a:number;b:number;t:number}[]=[]
 const base=source.count
 const codes=new Uint8Array(base),values=new Float64Array(base*planes.length)
 for(let i=0;i<base;i++){
   const x=source.getX(i)*mirror,y=source.getY(i),z=source.getZ(i)
   for(let k=0;k<planes.length;k++){
     const p=planes[k],v=p[0]*x+p[1]*y+p[2]*z+p[3]
     values[i*planes.length+k]=v
     if(v<0)codes[i]|=1<<k
   }
 }
 const extra:number[]=[]
 const side=(i:number,k:number)=>i<base?values[i*planes.length+k]:extra[(i-base)*planes.length+k]
 function crossing(a:number,b:number,t:number){
   const index=base+created.length
   for(let k=0;k<planes.length;k++)extra.push(side(a,k)*(1-t)+side(b,k)*t)
   created.push({a,b,t})
   return index
 }
 const still:number[]=[],moving:number[]=[]
 const fan=(polygon:number[],dest:number[])=>{
   for(let k=2;k<polygon.length;k++)dest.push(polygon[0],polygon[k-1],polygon[k])
 }
 const triangles=g.index!.array
 const fixed=new BufferGeometry(),leaf=new BufferGeometry()
 for(const group of g.groups.length?g.groups:[{start:0,count:triangles.length,materialIndex:0}]){
   const i0=still.length,i1=moving.length
   for(let t=group.start;t<group.start+group.count;t+=3){
     const x=triangles[t],y=triangles[t+1],z=triangles[t+2]
     if(codes[x]&codes[y]&codes[z]){still.push(x,y,z);continue}
     if(!(codes[x]|codes[y]|codes[z])){moving.push(x,y,z);continue}
     let polygon=[x,y,z]
     for(let k=0;k<planes.length&&polygon.length;k++){
       const outer:number[]=[],inner:number[]=[]
       let a=polygon.at(-1)!,u=side(a,k)
       for(const b of polygon){
         const v=side(b,k)
         if((u<0)!==(v<0)){
           const id=crossing(a,b,u/(u-v))
           inner.push(id);outer.push(id)
         }
         if(v>=0)inner.push(b);else outer.push(b)
         a=b;u=v
       }
       fan(outer,still)
       polygon=inner
     }
     fan(polygon,moving)
   }
   if(g.groups.length){
     if(still.length>i0)fixed.addGroup(i0,still.length-i0,group.materialIndex)
     if(moving.length>i1)leaf.addGroup(i1,moving.length-i1,group.materialIndex)
   }
 }
 const vertex=channels.map(channel=>{
   const n=channel.itemSize
   const values=channel.array instanceof Uint16Array?new Uint16Array((base+created.length)*n):new Float32Array((base+created.length)*n)
   values.set(channel.array)
   for(let j=0;j<created.length;j++){
     const {a,b,t}=created[j]
     for(let k=0;k<n;k++)values[(base+j)*n+k]=values[a*n+k]*(1-t)+values[b*n+k]*t
   }
   return new BufferAttribute(values,n,channel.normalized)
 })
 for(const section of [fixed,leaf]){
   attributes.forEach(([k],i)=>section.setAttribute(k,vertex[i]))
   if(g.morphAttributes.position)section.morphAttributes.position=[vertex[attributes.length]]
   if(g.morphAttributes.normal)section.morphAttributes.normal=[vertex[attributes.length+1]]
   section.morphTargetsRelative=g.morphTargetsRelative
   section.setIndex(section===leaf?moving:still)
   section.boundingBox=g.boundingBox?.clone()??null
   section.boundingSphere=g.boundingSphere?.clone()??null
 }
 return {fixed,leaf}
}
// Only the immutable buffers belong to the arrival model. Materials for
// coloured panels, the live skeleton and all dent weights stay per ride.
export type DoorBuffers={
  surfaces:{original:BufferGeometry;fixed:BufferGeometry;leaf:BufferGeometry}[]
  lining:MeshStandardMaterial;inset:MeshStandardMaterial;trim:BufferGeometry[]
}
export function saloonDoor(root:Group,bodies:Mesh[],prepared?:DoorBuffers,mirror=1){
 const hinge=new Group(),pivot=[-.863*mirror,.69,1.04] as const
 hinge.name='curb-door';hinge.position.set(...pivot)
 const reuse=mirror===1&&prepared&&prepared.surfaces.length===bodies.length&&
    prepared.surfaces.every((p,i)=>p.original===bodies[i].geometry)
 const buffers:DoorBuffers=reuse?prepared:{
   surfaces:bodies.map(({geometry})=>({original:geometry,...splitSaloon(geometry,mirror)})),
   lining:new MeshStandardMaterial({color:0x24272d,roughness:.77}),
   inset:new MeshStandardMaterial({color:0x525560,roughness:.63}),trim:[]
 }
 const components=bodies.map((body,i)=>{
   const {original,fixed,leaf}=buffers.surfaces[i]
   const part=new Mesh(leaf,body.material)
   part.name='door.'+body.name;part.castShadow=body.castShadow;part.receiveShadow=body.receiveShadow
   part.position.copy(hinge.position).negate()
   part.morphTargetInfluences=body.morphTargetInfluences
   hinge.add(part)
   return {body,original,fixed}
 })
 const extras:Mesh[]=[]
 let slot=0
 function slab(x:number,y:number,z:number,w:number,h:number,d:number,trim=false){
   const geometry=buffers.trim[slot++]??=new BoxGeometry(w,h,d)
   const mesh=new Mesh(geometry,trim?buffers.inset:buffers.lining)
   mesh.position.set(x*mirror,y,z).sub(hinge.position)
   mesh.castShadow=mesh.receiveShadow=true
   hinge.add(mesh)
 }
 slab(-.813,.583,.474,.091,.606,1.078)
 slab(-.756,.625,.437,.044,.173,.89,true)
 slab(-.723,.604,.415,.061,.046,.468)
 slab(-.765,.825,.714,.026,.039,.157,true)
 slab(-.815,.909,.495,.082,.042,1.092)
 hinge.visible=false
 root.add(hinge)
 return {
   buffers,
   // During the scissored arrival pass, draw the intact shell as well so
   // closing the door doesn't upload its original vertex and index buffers.
   prime(){
     if(extras.length)return
     for(const {body,original} of components){
       const intact=new Mesh(original,body.material)
       intact.castShadow=body.castShadow;intact.receiveShadow=body.receiveShadow
       extras.push(intact);root.add(intact)
     }
   },
   set(angle:number){
     const show=angle>1e-5
     if(show!==hinge.visible){
       for(const {body,original,fixed} of components)body.geometry=show?fixed:original
       hinge.visible=show
     }
     hinge.rotation.y=mirror*1.052*Math.min(1,Math.max(0,angle))
   },
   dispose(){
     for(const c of hinge.children as Mesh[])c.dispose()
     for(const c of extras){c.removeFromParent();c.dispose()}
     if(!reuse){
       for(const {leaf,fixed} of buffers.surfaces){leaf.dispose();fixed.dispose()}
       for(const g of buffers.trim)g.dispose()
       buffers.lining.dispose();buffers.inset.dispose()
     }
     // Release per-mesh bindings against the buffers that were drawn.
     for(const {body,original} of components)body.geometry=original
     hinge.removeFromParent()
   }
 }
}
