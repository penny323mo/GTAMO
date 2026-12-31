/** A place opens on its best picture, which may look up from knee height. That
 * is for standing still: once the walk begins the lens rises behind the hero,
 * unless the player has already chosen a view of their own. */
export const walking=.1
export class WalkLevel{
  private posed=false
  /** The walk was started here, with this look. */
  open(pitch:number){this.posed=pitch<walking-.05}
  /** Change of pitch for this step. */
  step(dt:number,speed:number,pitch:number,touched:boolean){
    if(touched)this.posed=false
    if(!this.posed||speed<.4)return 0
    const left=walking-pitch
    if(left<.004){this.posed=false;return 0}
    return Math.min(left,(.06+left*1.5)*dt)
  }
}
