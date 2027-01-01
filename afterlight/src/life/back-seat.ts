import {createPerson} from '../actors/index.ts'
import type {Ride} from './player-fleet.ts'

/** Whoever rides behind the driver, on the other side so that both can be seen. */
export class BackSeat{
  private body?:ReturnType<typeof createPerson>
  private id=0
  show(who:{id:number;variant:number;figure:string}|undefined,cabin:Ride['model']|undefined,time:number){
    if(!who||!cabin){this.dispose();return}
    if(this.id!==who.id){
      this.dispose();this.id=who.id
      this.body=createPerson({variant:who.variant,figure:who.figure,lod:'low',seed:who.id})
      this.body.root.userData.role='passenger'
    }
    const {root}=this.body!
    if(root.parent!==cabin.seat){cabin.seat.add(root);root.position.set(-2*cabin.seat.position.x,0,-.86)}
    this.body!.pose({time,speed:0,action:'drive',vehicle:'car'})
  }
  dispose(){
    this.body?.root.removeFromParent();this.body?.dispose();this.body=undefined;this.id=0
  }
}
