import {BufferGeometry,Color,Float32BufferAttribute,InstancedMesh,Matrix4,MeshStandardMaterial,Vector3,type Bone,type Object3D} from 'three'

/** What people carry. Drawn from plain shapes, three batches for everybody. */
export type Bag='pack'|'sling'|'shopper'
const kinds:readonly Bag[]=['pack','sling','shopper']
const room=48
/** The body the bags are cut for, in metres: where its back and chest lie and how high its shoulder is. */
const cut={back:-.12,front:.12,shoulder:1.46}
export type Fit={back:number;front:number;shoulder:number}
/** Takes the measurements of a figure at rest, facing +z. */
export function measure(position:ArrayLike<number>,height:number):Fit{
  const zs:number[]=[];let shoulder=0
  for(let i=0;i<position.length;i+=3){
    const x=Math.abs(position[i]!),y=position[i+1]!,z=position[i+2]!
    if(x<.1&&y>height*.68&&y<height*.76)zs.push(z)
    if(x>.085&&x<.115&&y<height*.87)shoulder=Math.max(shoulder,y)
  }
  if(zs.length<8||shoulder<height*.6)return {back:cut.back*height/1.75,front:cut.front*height/1.75,shoulder:cut.shoulder*height/1.75}
  zs.sort((a,b)=>a-b)
  return {back:zs[Math.floor(zs.length*.03)]!,front:zs[Math.floor(zs.length*.97)]!,shoulder}
}
const roll=(n:number,k:number)=>((Math.imul((n|0)^k*0x9e3779b1,0x85ebca6b)>>>9)%1000)/1000
const cloth=[0x22262c,0x31465e,0x4b5440,0x6a3f35,0x7c7468,0x1f2a3a,0x8a3a33],leather=[0x3a2a22,0x6e4a30,0x1f1d1e,0x8d6b4c,0x7a2f33,0x30443f,0xb59a78],paper=[0xe9e4d8,0xd8d2c4,0xc4473c,0xf0efe9,0xcfe0d8,0xd9b25a,0xa8c4d8]
/** Who carries what. The same person always has the same bag, and half have none. */
export function bagOf(seed:number|undefined,sex:'m'|'f'):{kind:Bag;colour:number}|undefined{
  if(!seed)return
  const r=roll(seed,3),pick=(l:readonly number[])=>l[Math.floor(roll(seed,8)*l.length)]!
  const [pack,sling]=sex==='m'?[.24,.34]:[.12,.38]
  return r<pack?{kind:'pack',colour:pick(cloth)}:r<sling?{kind:'sling',colour:pick(leather)}:r<sling+.19?{kind:'shopper',colour:pick(paper)}:undefined
}

class Cut{
  private p:number[]=[];private c:number[]=[];private ix:number[]=[]
  private grid(rows:number[][][],shade:number){
    const first=this.p.length/3,w=rows[0]!.length
    for(const row of rows)for(const v of row){this.p.push(v[0]!,v[1]!,v[2]!);this.c.push(shade,shade,shade)}
    for(let j=1;j<rows.length;j++)for(let i=1;i<w;i++){const a=first+(j-1)*w+i-1;this.ix.push(a,a+w,a+1,a+1,a+w,a+w+1)}
  }
  /** A soft box: a squared-off outline swelling and closing from bottom to top. */
  pouch(x:number,y:number,z:number,w:number,h:number,d:number,shade=1,taper=.9,square=3.4){
    const rows:number[][][]=[],m=20,k=9,edge=Math.min(.5,Math.min(w,d)*.34/h)
    for(let j=0;j<=k;j++){
      // Rows lie close together over the rounded edges and far apart down the side: full at once, not pointed.
      const low=j<=k/2,a0=Math.min(1,(low?j:k-j)/3.5)*Math.PI/2,on=edge*(1-Math.cos(a0)),t=low?on:1-on
      const inset=Math.min(w,d)*.3*(1-Math.sin(a0)),lid=j===0||j===k?0:1,f=1+(taper-1)*t,W=lid*Math.max(0,w*f-2*inset),D=lid*Math.max(0,d*f-2*inset),row:number[][]=[]
      for(let i=0;i<=m;i++){const a=-i/m*Math.PI*2,c=Math.cos(a),s=Math.sin(a),e=2/square
        row.push([x+Math.sign(c)*Math.abs(c)**e*W/2,y+h*t,z+Math.sign(s)*Math.abs(s)**e*D/2])}
      rows.push(row)
    }
    this.grid(rows,shade)
  }
  /** A flat strap through the given points, its width along one direction, seen from both sides. */
  strap(points:number[][],width:number,across:readonly [number,number,number],shade=.6){
    this.grid(points.map(([x,y,z])=>[-1,1].map(s=>[x!+across[0]*s*width/2,y!+across[1]*s*width/2,z!+across[2]*s*width/2])),shade)
  }
  done(){
    const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(this.p,3));g.setAttribute('color',new Float32BufferAttribute(this.c,3))
    g.setIndex(this.ix);g.computeVertexNormals();return g
  }
}
export function bagForm(kind:Bag){
  const f=new Cut()
  if(kind==='pack'){
    f.pouch(0,1.0,-.186,.29,.45,.165,1,.88);f.pouch(0,1.025,-.272,.225,.2,.06,.82,.94)
    // The flap over the zip, the zip of the pocket, and a bottle pocket at each side.
    f.pouch(0,1.265,-.266,.235,.05,.03,.72,1);f.pouch(0,1.175,-.301,.17,.008,.006,.3,1)
    for(const s of [-1,1])f.pouch(s*.15,1.02,-.19,.045,.15,.11,.74,1.05)
    f.pouch(.152,1.13,-.19,.052,.13,.056,.5,.8,2)
    for(const s of [-1,1]){const x=s*.105
      f.strap([[x,1.41,-.155],[x,1.472,-.112],[x,1.494,-.03],[x,1.478,.06],[x,1.4,.128],[x*1.05,1.28,.15],[x*1.3,1.17,.138],[x*1.72,1.08,.06],[x*1.7,1.05,-.08],[x*1.2,1.05,-.15]],.052,[1,0,0],.72)}
    f.strap([[-.03,1.43,-.19],[-.025,1.475,-.19],[.025,1.475,-.19],[.03,1.43,-.19]],.016,[0,0,1],.6)
  }else if(kind==='sling'){
    f.pouch(.205,.86,.03,.09,.19,.25,1,.94);f.pouch(.245,.93,.03,.03,.115,.235,.82,1)
    const over=[[-.095,1.478,.0]],front=[[-.08,1.448,.066],[-.03,1.35,.116],[.045,1.23,.124],[.12,1.11,.104],[.178,1.03,.06]],back=[[-.08,1.448,-.07],[-.03,1.35,-.114],[.045,1.23,-.108],[.12,1.11,-.092],[.178,1.03,-.055]]
    f.strap([...back.reverse(),...over,...front],.03,[.62,.5,0],.62)
  }else{
    f.pouch(0,-.50,0,.10,.32,.27,1,1.04,5)
    for(const s of [-1,1])f.strap([[s*.04,-.19,-.07],[s*.012,-.05,-.03],[s*.008,-.012,0],[s*.012,-.05,.03],[s*.04,-.19,.07]],.012,[1,0,0],.8)
  }
  return f.done()
}

export type Carrier={root:Object3D;bones:readonly Bone[];at:readonly Vector3[];bag:{kind:Bag;colour:number};fit:Fit}
const bone:Record<Bag,string>={pack:'Spine2',sling:'Spine1',shopper:'RightHandMiddle1'}
const m=new Matrix4(),n=new Matrix4(),tint=new Color(),palm=new Vector3()
/** Where a bag hangs in the world. Packs and slings are worn; a shopper hangs straight down from the hand. */
export function hang(c:Carrier,out=new Matrix4()){
  const i=c.bones.findIndex(b=>b.name===bone[c.bag.kind]),b=c.bones[i]
  if(!b)return
  b.updateWorldMatrix(true,false)
  if(c.bag.kind==='shopper'){
    const e=c.root.matrixWorld.elements;palm.setFromMatrixPosition(b.matrixWorld)
    return out.makeRotationY(Math.atan2(e[8]!,e[10]!)).setPosition(palm)
  }
  const rest=c.at[i]!,{back,front,shoulder}=c.fit,deep=(front-back)/(cut.front-cut.back),tall=shoulder/cut.shoulder
  n.makeScale(1,tall,deep).setPosition(-rest.x,-rest.y,(back+front)/2-rest.z)
  return out.multiplyMatrices(b.matrixWorld,n)
}
export class Bags{
  private readonly meshes=new Map<Bag,InstancedMesh>()
  constructor(finish?:(m:MeshStandardMaterial)=>void){
    for(const k of kinds){
      const material=new MeshStandardMaterial({vertexColors:true,roughness:k==='sling'?.5:.82,side:2});finish?.(material)
      const mesh=new InstancedMesh(bagForm(k),material,room);mesh.name='carried '+k
      mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;mesh.count=0;mesh.visible=false
      mesh.setColorAt(0,tint.set(0xffffff));this.meshes.set(k,mesh)
    }
  }
  begin(){for(const g of this.meshes.values())g.count=0}
  add(c:Carrier){
    const mesh=this.meshes.get(c.bag.kind)!
    if(mesh.count>=room||!hang(c,m))return
    mesh.setMatrixAt(mesh.count,m);mesh.setColorAt(mesh.count++,tint.set(c.bag.colour))
  }
  end(scene:Object3D){
    for(const g of this.meshes.values()){
      if(g.parent!==scene)scene.add(g)
      g.visible=g.count>0;g.instanceMatrix.needsUpdate=true;if(g.instanceColor)g.instanceColor.needsUpdate=true
    }
  }
  dispose(){for(const g of this.meshes.values()){g.removeFromParent();g.geometry.dispose();(g.material as MeshStandardMaterial).dispose();g.dispose()}}
}
