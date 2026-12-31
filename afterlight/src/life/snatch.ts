import type {Position} from '../world/types.ts'
import type {Actor} from './actor.ts'

type Room=(x:number,y:number,z:number)=>boolean
/** Metres after which there is no getting somebody back. */
export const farGone=22
const stretch=.8,least=9

/** One of a gang takes hold of somebody and walks them off. A blow makes him
 * let go. Out of reach, the person is lost. */
export class Snatch{
  who?:Actor
  friend?:Actor
  /** Nobody tries it twice. */
  tried=false
  /** Times the player has lost them already: he pulls more slowly each time. */
  lost=0
  /** Has hold of them, rather than still on his way. */
  held=false
  private from:Position={x:0,z:0}
  private way:Position={x:0,z:1}
  private limit=farGone
  private side=1
  begin(list:readonly Actor[],friend:Actor,player:Position,room:Room){
    if(this.tried)return false
    const who=[...list].filter(g=>!g.beaten).sort((a,b)=>Math.hypot(a.x-friend.x,a.z-friend.z)-Math.hypot(b.x-friend.x,b.z-friend.z))[0]
    if(!who)return false
    this.tried=true
    // The longest open way, sooner away from the player than past them.
    let best=0,run=0
    for(let k=0;k<24;k++){
      const a=k*Math.PI/12,s=Math.sin(a),c=Math.cos(a)
      let d=stretch
      while(d<=farGone+1&&room(friend.x+s*d,friend.y,friend.z+c*d)&&room(friend.x+s*d+c*.5,friend.y,friend.z+c*d-s*.5))d+=stretch
      d-=stretch
      const off=Math.hypot(friend.x-player.x,friend.z-player.z)||1,score=d+4*(s*(friend.x-player.x)+c*(friend.z-player.z))/off
      if(d>=least&&score>best){best=score;run=d;this.way={x:s,z:c}}
    }
    if(!run)return false
    this.limit=run-.6;this.from={x:friend.x,z:friend.z}
    this.who=who;this.friend=friend;who.errand='go';who.haste=3.4;who.goal={x:friend.x,z:friend.z}
    return true
  }
  /** True once they are too far away to be fetched back. */
  step(){
    const {who,friend}=this
    if(!who||!friend)return false
    if(who.beaten){this.release();return false}
    const gap=Math.hypot(who.x-friend.x,who.z-friend.z)
    if(!this.held){
      who.goal={x:friend.x,z:friend.z}
      if(gap>1.15)return false
      this.held=true;who.haste=.85*.8**Math.min(3,this.lost);friend.errand='go';friend.haste=1.15;friend.arrive=.08;friend.partner=who;who.partner=friend
      // Whichever side of him they are on already.
      this.side=Math.sign((friend.x-who.x)*this.way.z-(friend.z-who.z)*this.way.x)||1
    }
    const {x,z}=this.way,far=(friend.x-this.from.x)*x+(friend.z-this.from.z)*z
    // He never gets ahead of the person he is pulling along.
    who.goal=gap>1.5?{x:who.x,z:who.z}:{x:this.from.x+x*(far+3),z:this.from.z+z*(far+3)}
    friend.goal={x:who.x+z*this.side*.56-x*.12,z:who.z-x*this.side*.56-z*.12}
    if(far<this.limit)return false
    this.lost++
    return true
  }
  release(){
    const {who,friend}=this
    if(who){who.goal=who.partner=undefined;who.haste=4.1;if(!who.beaten)who.errand='hunt'}
    if(friend){friend.errand='wait';friend.goal=undefined;friend.haste=4.1;friend.arrive=.5;friend.partner=undefined}
    this.who=this.friend=undefined;this.held=false
  }
  reset(){
    const {friend}=this
    this.release();this.tried=false
    if(friend)Object.assign(friend,friend.post)
  }
}
