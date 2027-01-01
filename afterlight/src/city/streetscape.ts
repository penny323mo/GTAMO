import {drain} from '../world/steps.ts';
import {Group,Mesh,MeshStandardMaterial} from 'three';
import {StreetInstances} from './street-instances.ts';
import {publicWorks} from './street-hardware.ts';
import type {View} from '../world/stream.ts';
import type {Obstacle} from '../sim/physics.ts';
import {KerbFittings,type Thing} from './street-things.ts';
import {StreetPlan,type Light,type Plant} from './street-placement.ts';

export class Streetscape extends Group {
  private view:View;
  private plan:StreetPlan;
  private plants:Plant[]=[];
  private lights:Light[]=[];
  private guards:Obstacle[]=[];
  private fittings:Thing[]=[];
  private kerbside?:KerbFittings;
  private built=false;
  private instances?:StreetInstances;
  private hardware:Mesh<import('three').BufferGeometry,MeshStandardMaterial>[]=[];
  constructor(view:View) {
    super();
    this.name='Streetscape';
    this.view=view;
    this.plan=new StreetPlan(view);
  }
  get obstacles(){return this.plan.obstacles;}
  get lamps(){return this.plan.lamps;}
  get stops(){return this.plan.stops;}
  get plaques(){return this.plan.plaques;}
  get counts(){return {trees:this.plan.trees.length,lamps:this.plan.poles.length,
    plaques:this.plaques.length,rails:this.plan.rails.length,stops:this.stops.length,
    shelters:this.stops.filter(s=>s.kind==='shelter').length};}
  lamp(x:number,z:number,yaw:number,road:Light['road']){this.lights.push({x,z,yaw,road});}
  tree(x:number,z:number,yaw:number,seed:number){this.plants.push({x,z,yaw,seed});}
  thing(item:Thing){this.fittings.push(item);}
  get placed():readonly Thing[]{return this.fittings;}
  /** All that stands on the pavements, once it is built. */
  get laid():readonly Thing[]{return this.plan.things;}
  rail(item:Obstacle){this.guards.push(item);}
  finish(){drain(this.steps());}
  *steps():Generator<void,void>{
    if(this.built)return;
    this.built=true;
    this.plan.collect(this.view,this.lights,this.plants,this.guards,this.fittings);
    if(this.plan.things.length){const made=yield* KerbFittings.making(this.plan.things);this.add(this.kerbside=made)}
    yield;
    this.instances=new StreetInstances(this.plan);this.add(this.instances);
    yield;
    const works=publicWorks(this.plan);
    if(!works.body.empty){
      const m=new Mesh(works.body.geometry(),new MeshStandardMaterial({vertexColors:true,roughness:.51,metalness:.38}));
      m.castShadow=m.receiveShadow=true;
      m.name='Street · railings';
      this.hardware.push(m);this.add(m);
    }
    this.update(this.view,0,0);
    this.plants.length=0;this.lights.length=0;this.guards.length=0;this.fittings.length=0;
  }
  /** A lamp post goes over and its light goes out. */
  fell(at:Light,yaw:number){
    this.instances?.fell(at,yaw);
    const i=this.lamps.findIndex(l=>Math.hypot(l.x-at.x,l.z-at.z)<1.6);
    if(i>=0)return this.lamps.splice(i,1)[0];
  }
  /** A bollard, a sign or a bin is sent flying. */
  knock(thing:Thing,yaw:number,speed:number){this.kerbside?.knock(thing,yaw,speed);}
  update(camera:{x:number;z:number;y?:number},night:number,wet:number){
    this.instances?.update(camera,night,wet);
    this.kerbside?.update(camera.x,camera.z);
  }
  dispose(){
    this.instances?.dispose();
    this.kerbside?.dispose();this.kerbside=undefined;
    for(const mesh of this.hardware){mesh.material.dispose();mesh.geometry.dispose();}
    this.hardware.length=0;
    this.removeFromParent();
    this.clear();
  }
}
