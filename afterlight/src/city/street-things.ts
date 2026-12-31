import {BoxGeometry,Color,CylinderGeometry,DodecahedronGeometry,DynamicDrawUsage,Group,InstancedMesh,Matrix4,MeshStandardMaterial,Quaternion,Vector3} from 'three'

/** Everyday fittings along the kerb. Sizes are metres: u along the kerb, v out
 * of the road, h the height that stops a walker. */
export const things={
  hedge:{u:2.3,v:.72,h:.95},rail:{u:2.36,v:.1,h:1.06},quay:{u:2.4,v:.3,h:1.12},bollard:{u:.2,v:.2,h:.86},
  bin:{u:.62,v:.5,h:1.14},mail:{u:.52,v:.44,h:1.42},cabinet:{u:1.24,v:.42,h:1.38},
  hydrant:{u:.36,v:.36,h:.84},meter:{u:.2,v:.2,h:1.45},sign:{u:.16,v:.16,h:2.6},
} as const
export type ThingKind=keyof typeof things
export type Thing={kind:ThingKind;x:number;z:number;yaw:number;seed:number}

const leaves=[0x3f6d36,0x4e7d3c,0x5d8a45,0x37602f],blooms=[0xd9527a,0xe8b23a,0xf0eee4,0xc8413a]
export interface Pen{
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,yaw?:number):void
  pole(x:number,y:number,z:number,r:number,h:number,color:number):void
  leaf(x:number,y:number,z:number,w:number,h:number,d:number,color:number,yaw?:number):void
}
/** Draws one fitting. Yaw follows the road, so +u runs along the kerb and +v
 * points back to the buildings. */
export function drawThing(p:Pen,t:Thing){
  const c=Math.cos(t.yaw),s=Math.sin(t.yaw),n=t.seed>>>0,r=(k:number)=>((Math.imul(n+k*7919,0x45d9f3b)>>>8)%1000)/1000
  const X=(u:number,v:number)=>t.x+u*c+v*s,Z=(u:number,v:number)=>t.z-u*s+v*c
  const box=(u:number,y:number,v:number,w:number,h:number,d:number,color:number)=>p.box(X(u,v),y,Z(u,v),w,h,d,color,t.yaw)
  const pole=(u:number,y:number,v:number,radius:number,h:number,color:number)=>p.pole(X(u,v),y,Z(u,v),radius,h,color)
  const g=.0
  switch(t.kind){
    case 'hedge':{
      // Granite trough, clipped hedge and a few flowers.
      const stone=[0xa59d92,0x8d8780,0xb3a48f][n%3]!
      box(0,g+.24,0,2.3,.48,.72,stone);box(0,g+.5,0,2.36,.07,.78,0xc3bbae);box(0,g+.05,0,2.34,.1,.76,0x6d6862)
      box(0,g+.69,0,2.12,.36,.54,0x33552d)
      // Clipped but not solid: small tufts break up every edge.
      for(let i=0;i<26;i++){const u=-1.04+(i%13)*.173+(r(i)-.5)*.1,v=(i<13?-.2:.2)+(r(i+30)-.5)*.16;p.leaf(X(u,v),g+.76+r(i+9)*.12,Z(u,v),.11+r(i+4)*.05,.09+r(i+3)*.07,.12+r(i+6)*.04,leaves[(n+i*7)%4]!,i*1.3)}
      if(n%2)for(let i=0;i<7;i++)p.leaf(X(-.95+i*.31,-.24+r(i)*.1),g+.75+r(i+5)*.18,Z(-.95+i*.31,-.24+r(i)*.1),.055,.055,.055,blooms[(n>>>2)%4]!,i)
      break
    }
    case 'rail':{
      const green=0x2f6b50
      for(const u of [-1.16,0,1.16])box(u,g+.53,0,.06,1.06,.06,green)
      box(0,g+1.04,0,2.36,.05,.07,green);box(0,g+.16,0,2.36,.04,.04,green)
      for(let i=0;i<14;i++)if(i!==0)box(-1.16+i*.166,g+.6,0,.018,.84,.018,0x37775a)
      break
    }
    case 'quay':{
      // Granite curb at the water's edge, painted posts and three rails.
      const steel=0x8f9ca0
      box(0,g+.09,0,2.42,.18,.3,0xaaa399);box(0,g+.185,0,2.42,.02,.24,0xc0b9ad)
      for(const u of [-1.14,.06]){box(u,g+.65,0,.07,.94,.09,0x55656b);box(u,g+1.13,0,.1,.03,.12,0x3f4c51)}
      box(0,g+1.07,0,2.42,.055,.075,steel);for(const y of [.42,.63,.84])box(0,g+y,0,2.42,.028,.028,steel)
      break
    }
    case 'bollard':
      pole(0,g+.4,0,.085,.8,0x2f3b3d);pole(0,g+.62,0,.09,.16,0xe9e4d4);pole(0,g+.83,0,.1,.07,0x2f3b3d);pole(0,g+.04,0,.12,.08,0x4b5253)
      break
    case 'bin':
      box(0,g+.5,0,.6,.92,.46,[0x2f7a4b,0x47555c,0x2c6f8f][n%3]!);box(0,g+1.03,0,.66,.12,.52,0x263034);box(0,g+.84,-.235,.36,.13,.02,0x15191b)
      box(0,g+.52,-.235,.26,.26,.012,0xe7ebe4);for(const u of [-.24,.24])box(u,g+.03,0,.06,.06,.36,0x22282a)
      break
    case 'mail':
      box(0,g+.72,0,.5,1.16,.42,0xb7241f);box(0,g+1.34,0,.56,.09,.48,0x8f1915);box(0,g+1.1,-.215,.32,.05,.02,0x17100f)
      box(0,g+.86,-.215,.28,.2,.012,0xf2ead2);box(0,g+.07,0,.4,.14,.34,0x34302e)
      break
    case 'cabinet':
      box(0,g+.74,0,1.2,1.24,.38,[0x8f9b8d,0x9aa0a2,0xa59f8d][n%3]!);box(0,g+1.38,0,1.28,.05,.46,0x6e7571);box(0,g+.06,0,1.24,.12,.42,0x77726a)
      box(0,g+.74,-.195,.02,1.14,.012,0x555c58);for(const u of [-.3,.3])for(let i=0;i<3;i++)box(u,g+1.1+i*.05,-.195,.34,.018,.012,0x555c58)
      if(n%2)box(.3,g+.7,-.197,.26,.36,.008,[0xf0e8cf,0xe9b7c4,0xf0cf3e][(n>>>3)%3]!);box(-.08,g+.8,-.2,.03,.14,.02,0x3d4240)
      break
    case 'hydrant':
      pole(0,g+.32,0,.105,.64,0xc9302a);pole(0,g+.69,0,.13,.08,0xa62019);pole(0,g+.78,0,.07,.12,0xd9b23a);pole(0,g+.03,0,.16,.06,0x7e1a15)
      box(0,g+.5,0,.36,.11,.11,0xd9b23a);break
    case 'meter':
      pole(0,g+.55,0,.03,1.1,0x6b7276);box(0,g+1.25,0,.18,.34,.13,0x3b5f79);box(0,g+1.31,-.068,.12,.09,.01,0xc6d3c9);break
    case 'sign':{
      pole(0,g+1.3,0,.032,2.6,0x858b8d)
      const blue=n%3>0
      box(0,g+2.36,-.045,.48,.48,.03,blue?0x1f4fa0:0xf2f0e8);box(0,g+2.36,-.063,.3,.07,.012,blue?0xffffff:0xc4302a);if(blue)box(.09,g+2.4,-.063,.07,.22,.012,0xffffff)
      if(n%2)box(0,g+1.92,-.045,.46,.2,.02,0xf2f0e8)
    }
  }
}
/** What stands where along one clear stretch of pavement, kept off the corners. */
export function kerbPattern(start:number,end:number,seed:number,corners:readonly [boolean,boolean],put:(along:number,setback:number,kind:ThingKind,seed:number)=>void){
  const room=end-start,mix=(k:number)=>(Math.imul(seed+k*131,0x2c1b3c6d)>>>10)
  if(room<9)return
  // Railings guard the corner where people would step out.
  const rails=room>26?3:1,front=corners[0]&&mix(1)%4<3?rails:0,back=corners[1]&&mix(2)%4<3?rails:0
  for(let i=0;i<front;i++)put(start+1.7+i*2.4,.34,'rail',i)
  for(let i=0;i<back;i++)put(end-1.7-i*2.4,.34,'rail',i)
  const from=start+1.7+front*2.4,to=end-1.7-back*2.4,scheme=mix(3)%3
  const set=(a:number,b:number,k:ThingKind,n:number)=>{const u=things[k].u/2;if(a-u>=from&&a+u<=to)put(a,b,k,n)}
  for(let a=from+1;a<to;a+=10.5){
    const n=mix(Math.round(a)+9),pick=(n>>>3)%10
    if(scheme===0||pick<2)set(a+1.6,.66,'hedge',n)
    else if(scheme===1)for(let i=0;i<4;i++)set(a+i*1.55,.32,'bollard',n+i)
    else set(a+.6,.4,pick<5?'sign':'meter',n)
    if(pick===3)set(a+5.2,.62,'mail',n);else if(pick===4||pick===8)set(a+5.4,.62,'cabinet',n);else if(pick===5)set(a+5,.46,'hydrant',n);else if(pick>5)set(a+5.2,.6,'bin',n)
  }
}

type Shape='box'|'pole'|'leaf'
type Stock={x:number;z:number;at:Record<Shape,[from:number,to:number]>}
const shapes:Shape[]=['box','pole','leaf'],reach=75
/** Three meshes for every fitting in a district. Only those near the viewer
 * are in them, chosen again after each few steps. */
export class KerbFittings extends Group{
  private readonly stock:Stock[]=[]
  private readonly matrices:Record<Shape,number[]>={box:[],pole:[],leaf:[]}
  private readonly colors:Record<Shape,number[]>={box:[],pole:[],leaf:[]}
  private readonly meshes={} as Record<Shape,InstancedMesh>
  private lastX=Infinity
  private lastZ=Infinity
  shown=0
  constructor(list:readonly Thing[]){
    super();this.name='Kerbside fittings'
    const m=new Matrix4(),q=new Quaternion(),up=new Vector3(0,1,0),at=new Vector3(),size=new Vector3(),color=new Color()
    const add=(s:Shape,x:number,y:number,z:number,w:number,h:number,d:number,c:number,yaw=0)=>{
      m.compose(at.set(x,y,z),q.setFromAxisAngle(up,yaw),size.set(w,h,d)).toArray(this.matrices[s],this.matrices[s].length)
      color.setHex(c).toArray(this.colors[s],this.colors[s].length)
    }
    const pen:Pen={box:(...a)=>add('box',...a),pole:(x,y,z,r,h,c)=>add('pole',x,y,z,r,h,r,c),leaf:(...a)=>add('leaf',...a)}
    const count=(s:Shape)=>this.matrices[s].length/16
    for(const t of list){
      const from=shapes.map(count);drawThing(pen,t)
      this.stock.push({x:t.x,z:t.z,at:Object.fromEntries(shapes.map((s,i)=>[s,[from[i],count(s)]])) as Stock['at']})
    }
    for(const s of shapes){
      const g=s==='box'?new BoxGeometry():s==='pole'?new CylinderGeometry(1,1,1,8):new DodecahedronGeometry(1,0)
      const mesh=new InstancedMesh(g,new MeshStandardMaterial({roughness:s==='leaf'?.94:.6,metalness:s==='pole'?.25:.05,flatShading:s==='leaf'}),Math.max(1,count(s)))
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);mesh.setColorAt(0,color);mesh.count=0
      // The set follows the viewer, so its bounds would always be out of date.
      mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;mesh.name='kerbside-'+s
      this.meshes[s]=mesh;this.add(mesh)
    }
  }
  update(x:number,z:number){
    if(Math.hypot(x-this.lastX,z-this.lastZ)<8)return
    this.lastX=x;this.lastZ=z;this.shown=0
    const n:Record<Shape,number>={box:0,pole:0,leaf:0}
    for(const t of this.stock){
      if(Math.hypot(t.x-x,t.z-z)>reach)continue
      this.shown++
      for(const s of shapes){
        const m=this.meshes[s],[a,b]=t.at[s],to=m.instanceMatrix.array,tint=m.instanceColor!.array
        for(let i=a*16,o=n[s]*16;i<b*16;)to[o++]=this.matrices[s][i++]!
        for(let i=a*3,o=n[s]*3;i<b*3;)tint[o++]=this.colors[s][i++]!
        n[s]+=b-a
      }
    }
    for(const s of shapes){const m=this.meshes[s];m.count=n[s];m.visible=n[s]>0;m.instanceMatrix.needsUpdate=true;m.instanceColor!.needsUpdate=true}
  }
  dispose(){for(const s of shapes){const m=this.meshes[s];m.geometry.dispose();(m.material as MeshStandardMaterial).dispose();m.dispose()}this.removeFromParent()}
}
