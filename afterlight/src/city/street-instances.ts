import {captureInstances} from '../render/view-batches.ts';
import {Color,DoubleSide,StaticDrawUsage,Group,InstancedBufferAttribute,InstancedMesh,Matrix4,MeshStandardMaterial,Vector3,type BufferGeometry} from 'three';
import {pavementLift} from '../render/pavement-edge.ts';
import type {Pose,StreetPlan} from './street-placement.ts';
import {barkMap,foliageMap,streetTree} from './street-trees.ts';
import {sprayMap,sprays,type Bough} from './leaf-sprays.ts';
import {lantern,treeWell} from './street-hardware.ts';

function createCatalog(){
  const lists:Bough[][]=[[],[],[],[]],finished=typeof document!=='undefined';
  const [a,b,c,d]=lists.map((l,i)=>streetTree(i<2,i%2,l)) as ReturnType<typeof streetTree>[] & {length:4};
  if(finished)for(const [i,t] of [a,b,c,d].entries()){
    t.leaves.dispose();t.leaves=sprays(lists[i]!,i<2,5113+i%2*977);
    // Once round the trunk, so its plates are a hand wide and not a hair.
    const uv=t.trunk.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*.332);
  }
  const lamp=lantern(true),farLamp=lantern(false);
  farLamp.light.dispose();
  const models={trunkA:a.trunk,trunkB:b.trunk,leavesA:a.leaves,leavesB:b.leaves,
    trunkC:c.trunk,trunkD:d.trunk,leavesC:c.leaves,leavesD:d.leaves,
    lantern:lamp.body,column:farLamp.body,light:lamp.light,grate:treeWell()};
  return {models,bark:barkMap(typeof document!=='undefined'),foliage:finished?sprayMap():foliageMap(),users:0};
}
let shared:ReturnType<typeof createCatalog>|undefined;
type TreePart=keyof ReturnType<typeof createCatalog>['models'];
const matrix=new Matrix4(),color=new Color();
function instance(form:BufferGeometry,finish:MeshStandardMaterial,capacity:number,shadow:boolean,key:string) {
  const batch=new InstancedMesh(form,finish,0);
  batch.instanceMatrix=new InstancedBufferAttribute(new Float32Array(Math.max(1,capacity)*16),16);
  batch.name='Street · '+key;
  batch.count=0;batch.visible=false;
  batch.castShadow=shadow;batch.receiveShadow=true;
  batch.instanceMatrix.setUsage(StaticDrawUsage);
  return batch;
}
type Entry={at:Pose;seed:number;angle:number;w:number;h:number;d:number;near?:boolean;variant:boolean;
  /** How far the pavement it stands on is raised above the road. */
  lift?:number;
  /** Heading it was knocked over in, and since when. */
  down?:{yaw:number;since:number}};
const tilt=new Matrix4(),axis=new Vector3();
export class StreetInstances extends Group {
  private catalog=shared??=createCatalog();
  private trees:Entry[];
  private poles:Entry[];
  private batches=new Map<TreePart,InstancedMesh>();
  private metal=new MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.43});
  private wood=new MeshStandardMaterial({vertexColors:true,map:this.catalog.bark,bumpMap:this.catalog.bark,bumpScale:typeof document==='undefined'?.018:1.1,roughness:.94,
    // The wood itself is a warm brown; weathered bark is greyer.
    color:typeof document==='undefined'?0xffffff:0xb9d0e2});
  private crown=new MeshStandardMaterial({vertexColors:true,map:this.catalog.foliage,roughness:.96,color:0xc3c4ac,
    alphaTest:.4,side:DoubleSide,alphaToCoverage:true,emissive:0x2c491d,emissiveIntensity:0,emissiveMap:this.catalog.foliage});
  private led=new MeshStandardMaterial({vertexColors:true,emissive:0xffd7a1,emissiveIntensity:0,roughness:.23,metalness:.14});
  private lastX=Infinity;private lastZ=Infinity;private lastY=Infinity;
  private released=false;
  constructor(plan:StreetPlan) {
    super();
    this.catalog.users++;
    this.trees=plan.trees.map(at=>{
      const seed=Math.imul(at.seed^715978,0x9e3779b1)>>>0;
      return {at,seed,angle:at.yaw+(seed%990)*.00639,w:.85+((seed>>>6)%32)*.0115,
        h:.9+((seed>>>16)%32)*.0135,d:.86+((seed>>>10)%32)*.0108,variant:!!(seed&1)};
    });
    this.poles=plan.poles.map(at=>({at,seed:0,angle:at.yaw,w:1,h:1,d:1,variant:false}));
    for(const [name,model] of Object.entries(this.catalog.models)){
      const key=name as TreePart;
      const lamp=key==='light'||key==='lantern'||key==='column';
      const foliage=key.startsWith('leaves'),bark=key.startsWith('trunk');
      const m=foliage?this.crown:bark?this.wood:key==='light'?this.led:this.metal;
      const shadow=key==='lantern'||((foliage||bark)&&(key.endsWith('A')||key.endsWith('B')));
      const batch=instance(model,m,lamp?this.poles.length:this.trees.length,shadow,key);
      this.batches.set(key,batch);this.add(batch);
    }
  }
  private put(key:TreePart,t:Entry,level=1) {
    const mesh=this.batches.get(key)!;
    const align=key==='grate';
    matrix.makeRotationY(align?t.at.yaw:t.angle);
    if(!align) {
      const m=matrix.elements;
      m[0]*=t.w;m[2]*=t.w;m[5]=t.h;m[8]*=t.d;m[10]*=t.d;
    }
    if(align) {
      // Low, and lying with the fall of the pavement rather than level.
      const m=matrix.elements,c=Math.cos(t.at.yaw)*.5,s=Math.sin(t.at.yaw)*.5,{x,z}=t.at,up=(a:number,b:number)=>pavementLift(x+a,z+b);
      const rise=(a:number,b:number)=>{const p=up(a,b),q=up(-a,-b);return p>0&&q>0?p-q:0;};
      m[5]=.5;m[1]=rise(c,-s);m[9]=rise(s,c);
    }
    if(t.down){
      const f=Math.min(1,(performance.now()-t.down.since)/520);
      matrix.premultiply(tilt.makeRotationAxis(axis.set(Math.cos(t.down.yaw),0,-Math.sin(t.down.yaw)),1.53*f*f));
    }
    matrix.setPosition(t.at.x,(t.lift??0)+(t.down?.1:0),t.at.z);
    mesh.setMatrixAt(mesh.count,matrix);
    if(key.startsWith('leaves')){
      const tone=(t.seed>>>12)%13;
      mesh.setColorAt(mesh.count,color.setRGB(level*(.72+tone*.026),level*(.82+tone*.017),level*(.68+tone*.014)));
    }
    mesh.count++;
  }
  private falling=0;
  fell(at:Pose,yaw:number){
    const t=this.poles.find(p=>p.at===at);
    if(!t||t.down)return;
    t.down={yaw,since:performance.now()};this.falling=t.down.since+650;
  }
  update(camera:{x:number;z:number;y?:number},night:number,wet:number) {
    this.metal.roughness=.55-.267*wet;this.wood.roughness=.94-wet*.24;
    this.led.emissiveIntensity=.008+night*3.12;
    this.crown.roughness=.91-.31*wet;
    // By day the sun comes through the leaves, so the underside is never black.
    this.crown.emissiveIntensity=night*.099+(1-night)*.62;
    const {x,z}=camera,y=camera.y??1.8;
    const moving=this.falling>0;
    if(moving&&performance.now()>this.falling)this.falling=0;
    if(!moving&&Math.abs(this.lastX-x)+Math.abs(this.lastZ-z)+Math.abs(this.lastY-y)<1.7)return;
    this.lastX=x;this.lastZ=z;this.lastY=y;
    let changed=moving;
    for(const list of [this.trees,this.poles])for(const t of list){
      const d2=(x-t.at.x)**2+(z-t.at.z)**2+Math.max(0,y-6)**2;
      const near=d2<(t.near?38*38:34*34);
      if(near!==t.near){t.near=near;changed=true;}
      if(near){const lift=pavementLift(t.at.x,t.at.z);if(Math.abs(lift-(t.lift??0))>.002){t.lift=lift;changed=true;}}
    }
    if(!changed)return;
    for(const mesh of this.batches.values())mesh.count=0;
    for(const t of this.trees){
      if(t.near)this.put('grate',t);
      const suffix=t.near?(t.variant?'B':'A'):(t.variant?'D':'C');
      this.put(`trunk${suffix}`,t);
      this.put(`leaves${suffix}`,t);
    }
    for(const t of this.poles){this.put(t.near?'lantern':'column',t);if(!t.down)this.put('light',t);}
    for(const mesh of this.batches.values()){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
        if(!attr)continue;
        attr.clearUpdateRanges();attr.addUpdateRange(0,mesh.count*attr.itemSize);attr.needsUpdate=true;
      }
      mesh.boundingSphere=null;
      captureInstances(mesh);
    }
  }
  dispose(){
    if(this.released)return;
    this.released=true;
    for(const mesh of this.batches.values())mesh.dispose();
    this.led.dispose();this.metal.dispose();this.wood.dispose();this.crown.dispose();
    if(--this.catalog.users===0){
      for(const g of Object.values(this.catalog.models))g.dispose();
      this.catalog.foliage.dispose();this.catalog.bark.dispose();
      shared=undefined;
    }
    this.clear();this.batches.clear();this.removeFromParent();
  }
}
