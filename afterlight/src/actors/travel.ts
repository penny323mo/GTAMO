import {AnimationMixer,Bone,Group} from 'three'
import {channels,count,sources,travelAnimations} from './travel-animations.ts'

const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const ease=(x:number)=>x*x*(3-2*x)
export function travelPlayer(legRatio=1,clips=travelAnimations){
 const root=Object.assign(new Group(),{landmarks:new Array<number>(channels).fill(0)})
 const bones:Record<string,Bone>={}
 for(const side of ['L','R'])for(const name of ['upper','lower','palm']){
  const joint=new Bone()
  joint.name=name+side
  bones[joint.name]=joint
  root.add(joint)
 }
 const mixer=new AnimationMixer(root)
 const actions=clips.map(clip=>mixer.clipAction(clip).play())
 return {legRatio,pose:root.landmarks,weight:new Float64Array(5),actions,mixer,bones,
  dispose(){mixer.stopAllAction();mixer.uncacheRoot(root)}}
}

export function travelAt(player:ReturnType<typeof travelPlayer>,phase:number,speed:number,run:number){
 const {actions,weight,mixer}=player
 const brisk=ease(clamp((speed-1.36)/.84)),sprint=ease(clamp((speed-3.1)/2.3))
 // Use the same 48-key phase clock as the shoe solver. update(0)
 // samples the requested instant even on replay or a repeated render tick.
 const time=(phase-Math.floor(phase))*count
 actions[0].setEffectiveWeight((1-run)*(1-brisk))
 actions[1].setEffectiveWeight((1-run)*brisk)
 actions[2].setEffectiveWeight(run*(1-sprint))
 actions[3].setEffectiveWeight(run*sprint)
 weight.fill(0)
 for(let i=0;i<actions.length;i++){
  const action=actions[i],fraction=action.getEffectiveWeight()
  action.time=time
  if(fraction>0)for(let j=0;j<weight.length;j++)weight[j]+=fraction*sources[i].weight[j]
 }
 mixer.update(0)
 return player.pose
}
