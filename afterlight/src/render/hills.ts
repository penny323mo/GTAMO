import {BufferGeometry,Color,DoubleSide,Float32BufferAttribute,Group,IcosahedronGeometry,InstancedMesh,Matrix4,Mesh,MeshStandardMaterial} from 'three'
import {hillHeight,hillPieces,hillScrub,hillTrees,inWood,trodden,woodPieces} from '../world/hills.ts'
import type {Point} from '../world/types.ts'
import {Tufts} from './tufts.ts'
import {turf,wooded} from './weathering.ts'
import {barkMap,foliageMap,streetTree} from '../city/street-trees.ts'
import {sharedSprays,sprays,type Bough} from '../city/leaf-sprays.ts'

/** How far single trees, rounded crowns and the finer ground reach. */
export const hillReach={tree:62,clump:140,crown:300,ground:620}
const canopy=5.2,most=150,clumps=640,crowns=2600
const shade=(x:number,z:number)=>{const n=Math.sin(x*.071)*Math.cos(z*.063)+.6*Math.sin(x*.19+z*.13);return .82+.11*n}
/** One heap of a wood after another, the same wherever it is asked for. */
const heap=(x:number,z:number)=>{const n=Math.sin(x*12.9898+z*78.233)*43758.5453;return n-Math.floor(n)}
/** A square of hillside. `lift` raises it to the top of the trees where none are drawn. */
function ground(x:number,z:number,size:number,step:number,lift:number){
  const n=size/step,at:number[]=[],tint:number[]=[],index:number[]=[],top=(a:number,b:number)=>{const h=hillHeight(a,b);return h>.9?h+lift*Math.min(1,h/9):lift&&inWood(a,b)?lift:h>0?h+lift*Math.min(1,h/9):0}
  let any=false
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const a=x+i*step,b=z+j*step,u=lift?heap(a,b):.5,h0=top(a,b),h=h0>0&&lift?Math.max(.05,h0+(u-.6)*4.6*Math.min(1,h0/12)):h0,k=shade(a,b)*(lift?.62+.72*u:1);any||=h0>0
    at.push(a,h0>0?h:-.3,b)
    if(lift)tint.push(.068*k,.102*k,.036*k);else tint.push(.15*k,.235*k,.10*k)
  }
  if(!any)return
  const w=n+1;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*w+i;if(Math.max(at[a*3+1]!,at[a*3+4]!,at[(a+w)*3+1]!,at[(a+w)*3+4]!)<=0)continue;index.push(a,a+w,a+1,a+1,a+w,a+w+1)}
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(at,3));g.setAttribute('color',new Float32BufferAttribute(tint,3));g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();return g
}
type Range={mesh:Mesh;wanted:boolean}
function joined(list:readonly BufferGeometry[]){
  const g=new BufferGeometry(),index:number[]=[];let n=0
  for(const p of list){for(const i of p.index!.array)index.push(i+n);n+=p.getAttribute('position').count}
  for(const name of ['position','normal','color']){const all=new Float32Array(n*3);let o=0;for(const p of list){const a=p.getAttribute(name).array as Float32Array;all.set(a,o);o+=a.length}g.setAttribute(name,new Float32BufferAttribute(all,3))}
  g.setIndex(index);g.computeBoundingSphere();return g
}
const send=(list:InstancedMesh[])=>{for(const i of list){i.visible=i.count>0;i.instanceMatrix.clearUpdateRanges();i.instanceMatrix.addUpdateRange(0,i.count*16);i.instanceMatrix.needsUpdate=true;if(i.instanceColor){i.instanceColor.clearUpdateRanges();i.instanceColor.addUpdateRange(0,i.count*3);i.instanceColor.needsUpdate=true}}}
/** The hills of Macau: ground to walk on, trees around whoever is there, and the
 * green ridge that shows over the roofs from everywhere else. */
export class Hills extends Group{
  private readonly earth=wooded(new MeshStandardMaterial({vertexColors:true,roughness:1}),hillReach.crown-6)
  private readonly floor=turf(new MeshStandardMaterial({vertexColors:true,roughness:1}))
  private readonly path=new MeshStandardMaterial({vertexColors:true,roughness:.95,side:DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4})
  private readonly grass=new Tufts((x,z)=>hillHeight(x,z)>.05&&!trodden(x,z),hillHeight)
  private walk?:Mesh;private readonly bush:InstancedMesh;private readonly clump:InstancedMesh;private readonly rock:InstancedMesh
  private readonly blocks=new Map<string,{x:number;z:number;far:Range;near?:Mesh|null}>()
  private readonly ranges:Range[]=[]
  private readonly wood:InstancedMesh;private readonly leaf:InstancedMesh;private readonly crown:InstancedMesh
  private x=Infinity;private z=Infinity
  private sx=Infinity;private sz=Infinity
  static readonly size=256
  constructor(){
    super();this.name='Hills'
    const pieces=new Map<string,{key:string;x:number;z:number;g:BufferGeometry}[]>()
    const size=Hills.size,seen=new Set<string>(),lay=(a:number,b:number)=>{
      const k=a+','+b;if(seen.has(k))return;seen.add(k)
      const g=ground(a*size,b*size,size,size/24,canopy);if(!g)return
      const at=Math.floor(a/4)+','+Math.floor(b/4),list=pieces.get(at);if(list)list.push({key:k,x:a*size,z:b*size,g});else pieces.set(at,[{key:k,x:a*size,z:b*size,g}])
    }
    for(const k of woodPieces(size)){const [a,b]=k.split(',').map(Number);lay(a!,b!)}
    for(const p of hillPieces()){
      const i=Math.floor(p.x/size),j=Math.floor(p.z/size)
      for(const [a,b] of [[i,j],[i+1,j],[i,j+1],[i+1,j+1]] as const){
        lay(a,b)
      }
    }
    // A kilometre of hills goes to the screen in one piece. In squares of 256 m they took
    // a third of all drawing orders of a street in town, for a green line over the roofs.
    for(const list of pieces.values()){
      const g=joined(list.map(p=>p.g)),far=new Mesh(g,this.earth);far.name='Hill · far';far.receiveShadow=true;far.matrixAutoUpdate=false
      const range:Range={mesh:far,wanted:true};this.ranges.push(range);this.add(far)
      for(const p of list){this.blocks.set(p.key,{x:p.x,z:p.z,far:range});p.g.dispose()}
    }
    const drawn=typeof document!=='undefined',boughs:Bough[]=[],tree=streetTree(false,0,boughs)
    if(drawn){tree.leaves.dispose();tree.leaves=sprays(boughs,false,7219)}
    const mask=drawn?sharedSprays():foliageMap()
    this.wood=new InstancedMesh(tree.trunk,new MeshStandardMaterial({vertexColors:true,map:drawn?barkMap():null,roughness:.95,color:drawn?0xb9d0e2:0xffffff}),most)
    this.leaf=new InstancedMesh(tree.leaves,new MeshStandardMaterial({vertexColors:true,map:mask,roughness:.95,color:0xa6b08e,alphaTest:.4,side:DoubleSide,alphaToCoverage:true,emissive:0x2c491d,emissiveIntensity:.3,emissiveMap:mask}),most)
    const ball=new IcosahedronGeometry(1,1),q=ball.getAttribute('position');ball.deleteAttribute('uv')
    for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),z=q.getZ(i),r=.84+.2*Math.sin(x*5.1+z*3.3)*Math.cos(y*4.7+x*2.1);q.setXYZ(i,x*r,y*r,z*r)}
    // Round, not cut like a gem, and darker below where no sky reaches.
    const round:number[]=[],light:number[]=[];for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),z=q.getZ(i),l=Math.hypot(x,y,z),k=.5+.5*Math.min(1,Math.max(0,.5+y*.8))+.12*Math.sin(x*7+z*5);round.push(x/l,y/l,z/l);light.push(k,k,k)}
    ball.setAttribute('normal',new Float32BufferAttribute(round,3));ball.setAttribute('color',new Float32BufferAttribute(light,3))
    // Further out two heaps do, each of them in leaf: a smooth ball costs as much and looks like one.
    const tops:Bough[]=[{at:[-.24,0,.1],size:[.82,.8,.74],light:1,minor:true},{at:[.36,.08,-.16],size:[.7,.78,.8],light:1.03,minor:true}]
    this.crown=new InstancedMesh(drawn?sprays(tops,false,533):ball.clone(),this.leaf.material,crowns)
    // In the middle distance a tree is three heaps of the same leaves that the near ones carry.
    const heaps:Bough[]=[{at:[-.38,.02,.16],size:[.66,.72,.62],light:1,minor:false},{at:[.42,-.06,.1],size:[.6,.66,.64],light:.95,minor:false},{at:[.02,.24,-.34],size:[.68,.74,.6],light:1.04,minor:false}]
    this.clump=new InstancedMesh(drawn?sprays(heaps,false,1741):ball.clone(),this.leaf.material,clumps);this.clump.name='Hill · clumps'
    const low:Bough[]=[{at:[0,.42,0],size:[.95,.62,.85],light:1,minor:false},{at:[.8,.25,.25],size:[.62,.45,.55],light:.9,minor:true},{at:[-.7,.22,-.1],size:[.6,.4,.6],light:.95,minor:true}]
    this.bush=new InstancedMesh(drawn?sprays(low,false,907):new BufferGeometry(),this.leaf.material,420);this.bush.name='Hill · shrubs'
    this.rock=new InstancedMesh(ball.clone(),new MeshStandardMaterial({roughness:.97,color:0x8a857a}),90);this.rock.name='Hill · rocks';this.rock.castShadow=true
    this.grass.material.color.setRGB(.6,.72,.6);this.add(this.grass)
    for(const m of [this.wood,this.leaf,this.clump,this.crown,this.bush,this.rock]){m.count=0;m.frustumCulled=false;this.add(m)}
    this.wood.name='Hill · trunks';this.leaf.name='Hill · leaves';this.crown.name='Hill · crowns';this.leaf.castShadow=true;this.leaf.receiveShadow=this.wood.receiveShadow=true
  }
  /** Once a picture. Lays at most one piece of finer ground at a time. */
  update(x:number,z:number,night=0){
    this.grass.look(x,z)
    ;(this.leaf.material as MeshStandardMaterial).emissiveIntensity=.3*(1-night)+.04*night
    let laid=false
    for(const f of this.ranges)f.wanted=false
    for(const b of this.blocks.values()){
      const s=Hills.size,d=Math.hypot(Math.max(0,b.x-x,x-b.x-s),Math.max(0,b.z-z,z-b.z-s)),close=d<hillReach.crown
      if(close&&b.near===undefined&&!laid){const g=ground(b.x,b.z,s,8,0);laid=true;if(g){const m=b.near=new Mesh(g,this.floor);m.name='Hill · ground';m.receiveShadow=true;m.matrixAutoUpdate=false;this.add(m)}else b.near=null}
      else if(d>hillReach.ground&&b.near){b.near.removeFromParent();b.near.geometry.dispose();b.near=undefined}
      const fine=close&&b.near!==undefined
      if(b.near)b.near.visible=fine
      // The coat over the tree tops goes down by itself where trees stand; no need to send it there.
      b.far.wanted||=!fine||Math.max(...[[0,0],[s,0],[0,s],[s,s]].map(([u,v])=>Math.hypot(b.x+u!-x,b.z+v!-z)))>hillReach.crown-40
    }
    for(const f of this.ranges)f.mesh.visible=f.wanted
    if(Math.hypot(x-this.sx,z-this.sz)>1.2)this.scrub(x,z)
    if(Math.hypot(x-this.x,z-this.z)<7)return
    this.x=x;this.z=z
    const m=new Matrix4(),c=new Color(),{wood,leaf,clump,crown}=this
    let n=0;for(const t of hillTrees(x,z,hillReach.tree)){
      if(n>=most)break
      m.makeRotationY(t.turn);const e=m.elements;for(const k of [0,2,8,10])e[k]!*=t.size*1.15;e[5]=t.size;m.setPosition(t.x,t.y-.15,t.z)
      wood.setMatrixAt(n,m);leaf.setMatrixAt(n,m);leaf.setColorAt(n++,c.setRGB(.6+t.tone*.3,.72+t.tone*.2,.52+t.tone*.2))
    }
    wood.count=leaf.count=n;n=0
    for(const t of hillTrees(x,z,hillReach.clump,hillReach.tree)){
      if(n>=clumps)break
      m.makeRotationY(t.turn);const e=m.elements,w=5*t.size;for(const k of [0,2,8,10])e[k]!*=w;e[5]=2.9*t.size;m.setPosition(t.x,t.y+3.4*t.size,t.z)
      clump.setMatrixAt(n,m);clump.setColorAt(n++,c.setRGB(.6+t.tone*.3,.72+t.tone*.2,.52+t.tone*.2))
    }
    clump.count=n;n=0
    const all=hillTrees(x,z,hillReach.crown,hillReach.clump)
    if(all.length>crowns)all.sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))
    for(const t of all){
      if(n>=crowns)break
      m.makeRotationY(t.turn);const e=m.elements,w=5*t.size;for(const k of [0,2,8,10])e[k]!*=w;e[5]=2.7*t.size;m.setPosition(t.x,t.y+3.3*t.size,t.z)
      crown.setMatrixAt(n,m);crown.setColorAt(n++,c.setRGB(.72+t.tone*.34,.86+t.tone*.24,.6+t.tone*.22))
    }
    crown.count=n
    send([wood,leaf,clump,crown])
  }
  /** Shrubs and stones. None stands right in front of the eye. */
  private scrub(x:number,z:number){
    this.sx=x;this.sz=z
    const m=new Matrix4(),c=new Color()
    const {bush,rock}=this;let u=0,v=0
    for(const t of hillScrub(x,z,38)){
      if(Math.hypot(t.x-x,t.z-z)<2.6)continue
      m.makeRotationY(t.turn);const e=m.elements,w=t.rock?.35+t.size*.55:.3+t.size*.5;for(const k of [0,2,8,10])e[k]!*=w;e[5]=w*(t.rock?.6:.9);m.setPosition(t.x,t.y-(t.rock?.1:.06),t.z)
      if(t.rock){if(v<90){rock.setMatrixAt(v,m);rock.setColorAt(v++,c.setScalar(.75+.35*t.tone))}}
      else if(u<420){bush.setMatrixAt(u,m);bush.setColorAt(u++,c.setRGB(.55+t.tone*.35,.7+t.tone*.25,.45+t.tone*.2))}
    }
    bush.count=u;rock.count=v;send([bush,rock])
  }
  /** Footpaths over the hills: a concrete walk with a low kerb each side. */
  trails(paths:readonly {id?:number;points:readonly Point[]}[]){
    this.walk?.removeFromParent();this.walk?.geometry.dispose();this.walk=undefined
    const at:number[]=[],tint:number[]=[],index:number[]=[],bands=[[-.95,-.15,.12],[-.95,.1,.15],[-.8,.1,.15],[-.8,.04,.185],[0,.04,.2],[.8,.04,.185],[.8,.1,.15],[.95,.1,.15],[.95,-.15,.12]] as const
    for(const p of paths){
      // Steps of ours lie there already, up to the fort on Mong Ha hill.
      if(p.id===815608030)continue
      let open=false
      for(let i=1;i<p.points.length;i++){
        const [a,b]=p.points[i-1]!,[c,d]=p.points[i]!,l=Math.hypot(c-a,d-b)||1,n=Math.max(1,Math.ceil(l/1.5)),side=(u:Point,v:Point):Point=>{const m=Math.hypot(v[0]-u[0],v[1]-u[1])||1;return [-(v[1]-u[1])/m,(v[0]-u[0])/m]},here=side(p.points[i-1]!,p.points[i]!)
        // At a bend both lengths end on the same line across, so the walk never breaks.
        const bend=(j:number):Point=>{if(j<1||j>p.points.length-2)return here;const u=side(p.points[j-1]!,p.points[j]!),v=side(p.points[j]!,p.points[j+1]!),k=1/Math.max(.55,1+u[0]*v[0]+u[1]*v[1]);return [(u[0]+v[0])*k,(u[1]+v[1])*k]},from=bend(i-1),to=bend(i)
        for(let k=i===1?0:1;k<=n;k++){
          const x=a+(c-a)*k/n,z=b+(d-b)*k/n,near=k*l/n<1,last=(n-k)*l/n<1,[nx,nz]=near?from:last?to:here;if(hillHeight(x,z)<.15){open=false;continue}
          const s=at.length/3;for(const [o,y,t] of bands){const q=x+nx*o,w=z+nz*o,j=t*(.86+.3*(shade(q*7,w*7)-.82)+(Math.round(x/1.5+z/1.5)%3?0:.05));at.push(q,hillHeight(q,w)+y,w);tint.push(j,j*.97,j*.9)}
          if(open)for(let e=0;e<bands.length-1;e++){const f=s-bands.length+e;index.push(f,f+1,s+e,s+e,f+1,s+e+1)}
          open=true
        }
      }
    }
    if(!index.length)return
    const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(at,3));g.setAttribute('color',new Float32BufferAttribute(tint,3));g.setIndex(index)
    g.setAttribute('normal',new Float32BufferAttribute(Array.from({length:at.length},(_,i)=>i%3===1?1:0),3))
    this.walk=new Mesh(g,this.path);this.walk.name='Hill · footpaths';this.walk.receiveShadow=true;this.add(this.walk)
  }
  dispose(){
    this.walk?.geometry.dispose();this.path.dispose();this.floor.dispose();this.grass.geometry.dispose();this.grass.material.dispose();this.grass.dispose()
    this.bush.geometry.dispose();this.bush.dispose();this.rock.geometry.dispose();(this.rock.material as MeshStandardMaterial).dispose();this.rock.dispose()
    for(const f of this.ranges)f.mesh.geometry.dispose()
    for(const b of this.blocks.values())b.near?.geometry.dispose()
    for(const m of [this.wood,this.leaf,this.crown]){m.geometry.dispose();(m.material as MeshStandardMaterial).dispose();m.dispose()}
    this.earth.dispose();this.removeFromParent()
  }
}
