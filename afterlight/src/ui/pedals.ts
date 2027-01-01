import type {Controls} from './input.ts'
import type {DriverInput} from '../sim/motor.ts'

type Pad=Pick<Controls,'down'|'right'|'forward'>&Partial<Pick<Controls,'take'>>
const reverseHold=.26

// A horizontal gesture on the small street pad becomes full lock in
// roughly 39 CSS px. Make lane corrections take less lateral space as
// speed rises, without extending the neutral band or delaying a turn.
function laneInput(right:number,speed:number){
  const x=Math.abs(right)
  if(x<=.06||x>=.74||speed<=6.4)return right
  const v=Math.min(1,(speed-6.4)/2.4)
  const t=(.74-x)/.68
  return right-Math.sign(right)*(x-.06)*.625*t*t*v*v*(3-2*v)
}

/** A thumb swung to the side strays below the middle. That is a turn, not the brake. */
export const sidewaysThumb=(pad:Pad):Pad=>({right:pad.right,forward:pad.forward<0&&pad.forward>-.5&&Math.abs(pad.right)>.3&&!pad.down('KeyS','ArrowDown')?0:pad.forward,
  down:(...codes)=>pad.down(...codes),take:code=>pad.take?.(code)??false})

/** The stick can drive on its own. While a pedal is held, the left thumb
 * steers independently. Do not inherit a vertical offset on pedal release. */
export class Pedals{
  private readonly laneAssist:boolean
  constructor(laneAssist=false){this.laneAssist=laneAssist}
  private stick=false
  private steeringOnly=false
  /** A pedal has been used and the stick not centred since: it only steers. */
  get steers(){return this.steeringOnly}
  private stopOnRelease=false
  private stoppedTime=0
  private backingTime=0
  private wait=0
  reset(){this.stick=this.steeringOnly=this.stopOnRelease=false;this.wait=this.stoppedTime=this.backingTime=0}
  command(pad:Pad,speed:number,dt:number,parking=false):DriverInput{
    const axisX=pad.right,brake=pad.down('Space'),reverse=pad.down('Reverse')
    const up=pad.down('KeyW','ArrowUp','ShiftLeft','ShiftRight'),down=pad.down('KeyS','ArrowDown')
    const forward=reverse||down?-1:up?1:0
    // A release uses the same centring rate as the turn that preceded it.
    const keys=pad.down('KeyA','ArrowLeft','KeyD','ArrowRight')
    if(keys||axisX)this.stick=!keys
    const stick=this.stick
    const right=this.laneAssist&&stick&&parking?laneInput(axisX,speed):axisX
    const stop={right,stick,forward:0,brake:true}
    if(pad.down('BrakeReverse')){
      this.steeringOnly=this.stopOnRelease=true
      this.wait=0
      // A new contact can arrive between simulation ticks, even after cancel.
      if(pad.take?.('BrakeReverse'))this.stoppedTime=this.backingTime=0
      if(brake||reverse||up||down||speed>0){
        this.stoppedTime=this.backingTime=0
        return stop
      }
      if(this.stoppedTime<reverseHold){
        this.stoppedTime=speed===0?this.stoppedTime+dt:0
        return stop
      }
      // A combined touch brake has no analogue travel. Engage reverse
      // without a second delay, at parking torque. A deliberate longer
      // hold has full authority, including when the bumper is wedged.
      const t=Math.min(1,Math.max(0,(this.backingTime-1)/1.25))
      this.backingTime+=dt
      return {right,stick,forward:parking?-(.58+.42*t*t*(3-2*t)):-1,brake:false}
    }
    this.stoppedTime=this.backingTime=0
    if(reverse||up||down||brake)this.steeringOnly=true
    else if(Math.abs(pad.forward)<.05)this.steeringOnly=false
    this.stopOnRelease=reverse||this.stopOnRelease&&speed!==0&&!up&&!down
    if(brake||up&&(reverse||down)||!reverse&&this.stopOnRelease){
      this.wait=0
      return stop
    }
    // Returning to centre releases steering-only mode. The same touch
    // sample must not also become a fresh accelerator or reverse command.
    const axis=forward||(this.steeringOnly||Math.abs(pad.forward)<.05?0:pad.forward)
    if(!axis)this.wait=0
    if(speed*axis<0){
      this.wait=.14
      return stop
    }
    if(this.wait>0){
      this.wait=Math.max(0,this.wait-dt)
      return stop
    }
    return {right,stick,forward:axis,brake:false}
  }
}
