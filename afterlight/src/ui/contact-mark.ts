import {Vector3,type Camera} from 'three'
import type {StreetPlay} from '../life/street-play.ts'
import {el} from './input.ts'

const point=new Vector3()

// Project after the camera matrix is committed. The marker never takes input.
export function updateContact(play:StreetPlay,camera:Camera){
  const node=el('contactMark'),n=play.target
  if(!n){node.hidden=true;return}
  const hud=play.encounters.hud,aim=play.aim
  const hit=hud.impact?.id===n.id?hud.impact:undefined
  const down=play.encounters.npcPose(n.id)?.action==='down'
  point.set(n.x,n.y+(aim?1.12:down?.82:1.99),n.z).project(camera)
  node.hidden=point.z>1||point.z< -1||Math.abs(point.x)>.91||Math.abs(point.y)>.86
  if(node.hidden)return
  node.style.left=(point.x+1)*50+'%'
  node.style.top=(1-point.y)*50+'%'
  const mode=aim?'aim':down?'down':hud.canCounter?'counter':'fight'
  if(node.dataset.kind!==mode)node.dataset.kind=mode
  const value=aim?'':down?'倒地':hud.canCounter?'反擊':hit?
    (hit.chain>1?hit.chain+' 連擊  ':'')+'−'+hit.damage:''
  const caption=node.firstElementChild!
  if(caption.textContent!==value)caption.textContent=value
  node.style.setProperty('--remaining',String(Math.max(0,Math.min(1,(hud.targetHp??60)/60))))
  node.classList.toggle('impact',!!hit&&hit.frames>(hit.down?44:29))
}
