import type {EncounterPose} from './encounters-pose.ts'

type Walker={x:number;z:number;id:number;yaw?:number}
type Player={x:number;z:number;yaw:number}

// Single 60 Hz simulation tick. Rendering a repeated pose must not turn twice.
function pivot(yaw:number,goal:number){
  const a=goal-yaw,d=Math.atan2(Math.sin(a),Math.cos(a))
  return Math.abs(d)<.181?goal:yaw+Math.sign(d)*.181
}

/** The combatants turn toward each other before contact. Never write the
 * walking direction, route, free camera, hit cone, or movement controller. */
export class DuelTurns{
  hero?:number
  private nearby=new Map<Walker,number>()
  other(n:Walker){return this.nearby.get(n)}
  clear(){this.hero=undefined;this.nearby.clear()}
  step(p:Player,action:EncounterPose|undefined,focus:Walker|undefined,
      residents:Map<number,EncounterPose>,people:readonly Walker[]){
    if(action?.action==='talk')this.hero=undefined
    else if(action||this.hero!==undefined){
      const aim=action?.yaw??p.yaw
      this.hero=pivot(this.hero??p.yaw,aim)
      if(!action&&this.hero===p.yaw)this.hero=undefined
    }
    for(const n of this.nearby.keys())if(!people.includes(n))this.nearby.delete(n)
    if(!residents.size&&!this.nearby.size&&!focus)return
    for(const n of people){
      const response=residents.get(n.id),facing=n.yaw
      if(facing===undefined||response?.action==='talk'){this.nearby.delete(n);continue}
      const look=n===focus&&action?.contact&&action.stage==='windup'&&action.stagePhase>=.27
      const aim=response?.yaw??(look?Math.atan2(p.x-n.x,p.z-n.z):undefined)
      const prev=this.nearby.get(n)
      if(aim===undefined&&prev===undefined)continue
      const heading=pivot(prev??facing,aim??facing)
      if(aim===undefined&&heading===facing)this.nearby.delete(n)
      else this.nearby.set(n,heading)
    }
  }
}
