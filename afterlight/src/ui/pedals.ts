import type {Controls} from './input.ts'
import type {DriverInput} from '../sim/motor.ts'

type Pad=Pick<Controls,'down'|'right'|'forward'>&Partial<Pick<Controls,'take'>>
const reverseHold=.26

/** The stick can drive on its own. While a pedal is held, the left thumb
 * steers independently. Do not inherit a vertical offset on pedal release. */
export class Pedals{
  private stick=false
  private steeringOnly=false
  private stopOnRelease=false
  private stoppedTime=0
  private wait=0
  reset(){this.stick=this.steeringOnly=this.stopOnRelease=false;this.wait=this.stoppedTime=0}
  command(pad:Pad,speed:number,dt:number):DriverInput{
    const right=pad.right,brake=pad.down('Space'),reverse=pad.down('Reverse')
    const up=pad.down('KeyW','ArrowUp','ShiftLeft','ShiftRight'),down=pad.down('KeyS','ArrowDown')
    const forward=reverse||down?-1:up?1:0
    // A release uses the same centring rate as the turn that preceded it.
    const keys=pad.down('KeyA','ArrowLeft','KeyD','ArrowRight')
    if(keys||right)this.stick=!keys
    const stick=this.stick
    const stop={right,stick,forward:0,brake:true}
    if(pad.down('BrakeReverse')){
      this.steeringOnly=this.stopOnRelease=true
      this.wait=0
      // A new contact can arrive between simulation ticks, even after cancel.
      if(pad.take?.('BrakeReverse'))this.stoppedTime=0
      if(brake||reverse||up||down||speed>0){
        this.stoppedTime=0
        return stop
      }
      if(this.stoppedTime<reverseHold){
        this.stoppedTime=speed===0?this.stoppedTime+dt:0
        return stop
      }
      return {right,stick,forward:-1,brake:false}
    }
    this.stoppedTime=0
    if(reverse||up||down||brake)this.steeringOnly=true
    else if(Math.abs(pad.forward)<.05)this.steeringOnly=false
    this.stopOnRelease=reverse||this.stopOnRelease&&speed!==0&&!up&&!down
    if(brake||up&&(reverse||down)||!reverse&&this.stopOnRelease){
      this.wait=0
      return stop
    }
    const axis=forward||(this.steeringOnly?0:pad.forward)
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
