import {serviceBay} from '../life/garage.ts'
import type {StreetSession} from '../life/street-session.ts'
import type {Motor} from '../sim/motor.ts'
import {findWalk,journeyStart} from '../world/walks.ts'
import {el} from './input.ts'

type Status=ReturnType<StreetSession['state']>
function put(id:string,text:string){
  const node=el(id)
  if(node.textContent!==text)node.textContent=text
}
export function updateService(s:Status,v:Motor|undefined,yaw:number,local:boolean,shop?:{ready:boolean;price:number;tip:string;act?:string}){
  const available=shop?shop.ready:local&&(s.ready||s.canTow)
  const service=el<HTMLButtonElement>('service')
  service.hidden=!available
  el('routeService').hidden=!v
  const saved=s.save==='conflict'?'另一分頁已更新，今次進度未儲存':
    ['new','loaded','saved','unchanged'].includes(s.save)?'本機進度 · '+journeyStart(findWalk(s.stop)!).zh:'無法儲存今次進度'
  put('localProgress',saved+'　MOP '+s.cash)
  if(!v)return
  const charge=shop?shop.price:s.canTow?s.towFee:s.price
  const request=shop?shop.act??'噴漆':s.canTow?'拖車':'維修'
  if(available){
    put('service',s.confirming?'確定':request)
    service.classList.toggle('confirm',s.confirming)
    const label=shop?.act?shop.tip:(s.confirming?'確認':'查看')+request+' · MOP '+charge
    if(service.getAttribute('aria-label')!==label)service.setAttribute('aria-label',label)
  }
  const arrow=el('repairHeading')
  const dx=serviceBay.x-v.x,dz=serviceBay.z-v.z
  arrow.toggleAttribute('hidden',!!shop||s.inBay||s.confirming||s.status==='unsupported')
  arrow.style.transform='rotate('+(yaw-Math.atan2(dx,dz))+'rad)'
  put('wallet',(s.ownership==='owned'?'自用':'借用')+'  ·  MOP '+s.cash)
  const metres=Math.round(s.distance??0)
  const direction=metres>999?(metres/1000).toFixed(1)+' km':metres+' m'
  let tip='流動維修 · '+direction
  if(s.status==='unsupported')tip=(v.kind==='bus'?'巴士':'車輛')+' · '+(v.stoppedForExit?'可落車':'停定先落車')
  else if(s.inBay)tip=s.status==='moving'?'停定先檢查':s.status==='clean'?'車況良好':
    s.status==='funds'?'維修費不足':'維修 · MOP '+charge
  else if(v.limping&&!(s.canTow&&local))tip='維修 · '+direction
  else if(v.damage>=1)tip=s.canTow&&local?(s.towFee?'拖車 '+s.towFee:'拖車已付')+' · 維修 '+s.price:
    (local&&s.cash<s.price+s.towFee?'拖車費不足':'拖車範圍以外')
  else if(metres<4)tip='對正斜口停車'
  if(s.confirming)tip=s.canTow?(s.towFee?'確認拖車 · MOP '+s.towFee:'確認拖車 · 已付'):'確認報價'
  if(shop)tip=shop.tip
  put('serviceDistance',tip)
  el('serviceKey').hidden=!available
  put('serviceKey',s.confirming?'R 確定':'R '+request)
}
