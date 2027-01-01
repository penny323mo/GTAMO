import {xianDeck} from '../roma/xian-waterfront-profile.ts'
import {groundHeight} from '../roma/road-profile.ts'
import {lisboaApron} from '../roma/lisboa-arrival-profile.ts'
import {guiaGround} from '../roma/guia-profile.ts'
import {coastSurface} from '../roma/coast-surface.ts'
import {plazaDeck} from '../roma/plaza-profile.ts'
import {arcadeFloor} from './arcade-floor.ts'
import {projectToSegment,type Point} from './types.ts'

export const walkFloor=(x:number,z:number)=>groundHeight(x,z)??xianDeck(x,z)??plazaDeck(x,z)??coastSurface(x,z)??guiaGround(x,z)??lisboaApron(x,z)??arcadeFloor(x,z)
export const regions=['皇朝街區','文化海濱','酒店區'] as const
export type Walk={id:string;region:typeof regions[number];zh:string;pt:string;point:Point;yaw:number;pitch:number}
// Quantise headings for stable shared starts across JS math libraries.
const heading=(point:Point,look:Point)=>Number(Math.atan2(look[0]-point[0],look[1]-point[1]).toFixed(12))
function stop(id:string,area:0|1|2,zh:string,pt:string,point:Point,look:Point,pitch:number):Walk{
  return {id,region:regions[area],zh,pt,point,yaw:heading(point,look),pitch}
}
export const walks:Walk[]=[
  stop('roma',0,'羅馬街','Rua de Roma',[24,-10.56],[70,-10.56],.087),
  stop('xian',0,'冼星海大馬路','Avenida Xian Xing Hai',[161.5,28.52],[124,105],-.096),
  stop('alameda',0,'宋玉生公園北段','Parque Dr. Carlos d’Assumpção · Norte',[-185.96,-20.1],[-185.89,22],.034),
  stop('garden',0,'宋玉生公園','Parque Dr. Carlos d’Assumpção',[-185.45,145.07],[-185.61,76],.01),
  stop('lotus',1,'觀音蓮花苑','Centro Ecuménico Kun Iam',[-185.54,272],[-185.18,348.89],-.13),
  stop('play',1,'觀音像海濱休憩區','Zona de Lazer da Marginal da Estátua de Kun Iam',[-104,254],[-76,274],.028),
  stop('art',1,'澳門藝術博物館','Museu de Arte de Macau',[132.66,70.657],[182,110],-.15),
  stop('ccm',1,'澳門文化中心','Centro Cultural de Macau',[197.785,75.66],[245,153],-.162),
  stop('star',2,'星際酒店','Hotel Mundo de Estrelas',[-479.15,-287.5],[-451,-196],-.162),
  stop('arc',2,'澳門凱旋門','L’Arc Macau',[-464,-12],[-436,-81],-.19),
  stop('wynn',2,'永利澳門','Wynn Macau',[-713.492,-270.026],[-661,-146],-.165),
  stop('mgm',2,'澳門美高梅','MGM Macau',[-460.334,381.08],[-560.98,219.8],-.164)
]
export const findWalk=(id:string|null)=>walks.find(stop=>stop.id===id)

// New and continued games face the buildings from an unobstructed approach.
// Keep the original guide pins, shared views and bus approach in walks.
function onFoot(id:string,point:Point,look:Point,pitch:number){
  const yaw=heading(point,look)
  const end:Point=[point[0]+6*Math.sin(yaw),point[1]+6*Math.cos(yaw)]
  const walk={...findWalk(id)!,point,yaw,pitch}
  // Looking north from the Zona B side, not standing at the hotel's entrance.
  if(id==='mgm'){walk.zh='澳門美高梅遠眺';walk.pt='Vista do MGM Macau'}
  return {walk,end}
}
const arrivals=[
  // On the garden paving, where the whole hotel front is in view.
  onFoot('star',[-473,-272],[-441,-243],-.3),
  onFoot('art',[127.4,67.05],[177,115],-.175),
  onFoot('mgm',[-464,419],[-554,221],-.177)
]
export const journeyStart=(walk:Walk):Walk=>arrivals.find(a=>a.walk.id===walk.id)?.walk??walk

// Shared starting positions leave the player's saved guide stop intact.
const busTrial=stop('zone-b',2,'新城B區','Zona B dos Novos Aterros Urbanos',[-476.16,399.74],[-478,396],.089)
const sunTrial=stop('sun-yat-sen',2,'孫逸仙大馬路','Avenida Dr. Sun Yat-Sen',[-445.5,255],[-460.2,247.4],.165)
// These shareable views sit on the mapped public walks. Their IDs are
// intentionally outside the saved guide-stop list.
export const landmarks:Walk[]=[
  stop('science',1,'澳門科學館','Centro de Ciência de Macau',[317.59,423.48],[264,481],-0.135),
  stop('grand-lisboa',2,'新葡京','Grand Lisboa',[-836.51,-444.47],[-812,-499],-0.185),
  stop('ferreira',2,'亞馬喇前地','Praça de Ferreira do Amaral',[-859.03,-360.1],[-826,-478],-0.15),
  stop('lisboa',2,'葡京酒店','Hotel Lisboa',[-810.69,-293.15],[-787,-353],-0.153),
  stop('macau-tower',2,'澳門旅遊塔遠眺','Vista da Torre de Macau',[-1258.03,308.28],[-1900.23,366.24],-0.135),
  stop('tower-venue',2,'旅遊塔會展娛樂中心','Centro de Convenções da Torre de Macau',[-1737.26,343.84],[-1770,364],-0.144),
  stop('wynn-lake',2,'永利澳門表演湖','Lago de Espectáculos Wynn',[-670.83,-217.47],[-714,-187],-0.093),
  stop('nam-van',2,'南灣湖','Lago Nam Van',[-1193.18,356.33],[-1468,302.32],-0.086)
]
// On-foot approaches. Court and Forum are game coordinates on their
// forecourts. No mapped footway segment is asserted at either point.
export const approaches:Walk[]=[
  stop('presidente',2,'藝園・總統酒店','Jardim das Artes · Hotel Presidente',[-479.19,-270.94],[-491.3,-305],-.161),
  stop('court',2,'中級法院大樓','Edifício do Tribunal de Segunda Instância',[-1428,222],[-1399.4,214],-.14),
  stop('forum',2,'中葡綜合體','Complexo da Plataforma de Serviços para a Cooperação Comercial entre a China e os Países de Língua Portuguesa',[-1552.3,249],[-1539,245],-.105),
]
const shared=[busTrial,sunTrial,...landmarks,...approaches]
export const entryPoint=(id:string|null)=>findWalk(id)??shared.find(s=>s.id===id)
const names=[...walks,...landmarks,...approaches]
// Limit the extra HUD label to the first six metres, clear of the nearby road.
export const walkAt=(x:number,z:number)=>{
  const near=names.find(({point:[u,v]})=>(u-x)**2+(v-z)**2<196)
  const start=arrivals.find(({walk,end})=>projectToSegment(x,z,walk.point,end).distance<1.5)?.walk
  // Where a journey starts keeps the name it was chosen by, not a neighbour's.
  return start&&start.id!==near?.id?start:near
}
