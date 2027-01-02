import {loadGoods} from '../city/goods-picture.ts'
import {loadSedan} from './sedan.ts'
import type {PersonState} from './person.ts'
import {bindHumanoid} from './humanoid.ts'
import {baseLook,proportions,type Look} from './appearance.ts'
import {FigureGait,PoseFade} from './figure-gait.ts'
import type {Dye} from './dye.ts'
import {buildFigure,dressResidents,openFigures,writeGait,type FigureId} from './figures.ts'
import {Brace} from './brace.ts'
import {FigureShift} from './figure-shift.ts'
import {FigureSwim} from './figure-swim.ts'
import {FootPlant} from './foot-plant.ts'
import {buckle,FootGround,type Ground} from './foot-ground.ts'
import {shiftKey} from './figure-stage.ts'
import type {Shift} from '../sim/stride-shift.ts'
import type {Lead} from './lead.ts'
import {FigureAction,type ActionInput} from './figure-action.ts'

const gaits=new Set(['idle','walk','run'])
/** The player on the recorded street figure. Contacts, seats, doors and
 * fights bind to its skeleton directly; the stride is the recording itself. */
export async function loadStreetLead(renderer:Parameters<typeof openFigures>[0],id:FigureId='male-10'):Promise<Lead>{
  const library=openFigures(renderer)
  const [template,motions]=await Promise.all([library.load(id),library.motion(),loadSedan(),loadGoods()])
  dressResidents(library)
  const figure=buildFigure(template),root=figure.root
  root.userData.person=true
  root.scale.setScalar(proportions(baseLook).scale)
  figure.mesh.frustumCulled=false;figure.mesh.userData.solid=true
  const rig=bindHumanoid(root),gait=new FigureGait(motions,template.sex)
  const fade=new PoseFade(figure.bones.slice(0,motions.body))
  const legs=new Brace(figure.bones)
  const tread=new FootGround(figure),plant=new FootPlant(figure)
  let flight=0,ran=false,absorb=0
  let swim:FigureSwim|undefined
  let action:FigureAction|undefined,shift:FigureShift|undefined,floor:Ground|undefined,passed=0
  library.action().catch(()=>{})
  let last=NaN,look:Look={...baseLook},disposed=false
  function pose(state:PersonState){
    rig.pose(state)
    const act=state.action??'idle',pace=act==='idle'&&Math.abs(state.speed)<.05?0:state.speed
    const walking=gaits.has(act)&&!state.ready&&!state.reacting
    const dt=state.time-last,cut=!(dt>=0&&dt<.5)
    if(walking){
      gait.update({time:state.time,speed:pace,yaw:root.rotation.y})
      if(library.actions)(shift??=new FigureShift(library.actions,figure.hip)).apply(gait,root.userData[shiftKey] as Shift|undefined,root.rotation.y,pace,cut?0:dt)
      writeGait(figure,gait);shift?.settle(figure.bones)
      legs.feel(state.time,pace,root.rotation.y);legs.apply(root,1-(shift?.shown??0)*(/pullup|walkstop/.test((root.userData[shiftKey] as Shift|undefined)?.kind??'')?.4:1))
    }else{gait.reset();legs.reset();shift?.reset()}
    fade.apply(walking?'gait':act==='drive'?'drive':'act',cut?0:dt,cut||act==='drive')
    last=state.time
    // Nobody stands who is off the ground, down or in a seat.
    if((state.swim||swim)&&library.actions)(swim??=new FigureSwim(library.actions,figure)).apply(cut?1:dt,state.swim,(state.swim?.depth??0)/root.scale.y)
    floor=walking&&!state.swim?state.ground:undefined;passed=cut?0:dt
    if(!action?.weight)tread.apply(root,floor,passed)
    // His hair would come through the roof: settle lower and further back.
    const low=act==='drive'&&state.vehicle==='car'?1:0
    sunk=low?Math.min(1,sunk+(cut?1:dt*3)):0
    if(sunk){const hips=figure.bones[0].position;hips.y-=.05*sunk;hips.z-=.05*sunk}
    root.updateMatrixWorld(true)
  }
  let sunk=0
  /** Recorded fighting over the settled pose. False until it has loaded. */
  function fight(dt:number,input:ActionInput){
    if(!action){
      if(!library.actions)return false
      action=new FigureAction(library.actions,figure)
    }
    action.apply(dt,input)
    // Called twice a picture: the second time, without time, is the one that stays.
    // Coming down from a run the front knee takes the weight before the next stride.
    if(input.leap){if(dt){flight=input.leap.phase>0?flight+dt:0;ran=input.leap.speed>1.6}}
    else if(flight){absorb=ran&&flight>.2?.24:0;flight=0}
    if(absorb>0){if(dt)absorb=Math.max(0,absorb-dt);else{const u=1-absorb/.24;buckle(figure.bones,figure.hip*.13*Math.sin(Math.PI*u**.7),[0,0])}}
    if(!dt)plant.apply(root,action.weight>.5&&!!input.pose&&!input.leap&&input.pose.action!=='down',passed)
    if(!dt&&action.weight)tread.apply(root,input.leap||input.pose?.action==='down'?undefined:floor,passed)
    root.updateMatrixWorld(true)
    return true
  }
  const lead={...rig,pose,gait,fight,get acting(){return action},
    feet:[rig.joints['foot.L']!,rig.joints['foot.R']!],jointCount:figure.bones.length,
    editing(){},acceptLook(){},finish:'natural' as const,hasFingers:true,partCount:1,
    /** Jacket and trousers of another colour. */
    wear(dye?:Dye){library.wear(figure.mesh,template,dye)},
    dress(value:Look){look=value},get look(){return look},visibleCuts:0,
    reset(){rig.reset();gait.reset();legs.reset();shift?.reset();swim?.reset();tread.reset();action?.reset();fade.reset();last=NaN},
    dispose(){
      if(disposed)return
      disposed=true
      rig.dispose();figure.dispose();library.dispose()
    }}
  return lead as unknown as Lead
}
