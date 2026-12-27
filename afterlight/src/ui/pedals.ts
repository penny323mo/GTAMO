import type {Controls} from './input.ts'
import type {DriverInput} from '../sim/motor.ts'

type Pad=Pick<Controls,'down'|'right'|'forward'>

/** The stick can drive on its own. While a pedal is held, the left thumb
 * steers independently. Do not inherit a vertical offset on pedal release. */
export class Pedals{
  private steeringOnly=false
  private reversing=false
  private wait=0
  reset(){this.steeringOnly=this.reversing=false;this.wait=0}
  command(pad:Pad,speed:number,dt:number):DriverInput{
    const right=pad.right,brake=pad.down('Space'),reverse=pad.down('Reverse')
    const up=pad.down('KeyW','ArrowUp','ShiftLeft','ShiftRight'),down=pad.down('KeyS','ArrowDown')
    const forward=reverse||down?-1:up?1:0
    const stop={right,forward:0,brake:true}
    if(reverse||up||down||brake)this.steeringOnly=true
    else if(Math.abs(pad.forward)<.05)this.steeringOnly=false
    const wasReversing=this.reversing
    this.reversing=reverse||wasReversing&&speed!==0&&!up&&!down
    if(brake||up&&(reverse||down)||!reverse&&this.reversing){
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
    return {right,forward:axis,brake:false}
  }
}
