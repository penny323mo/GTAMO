import {groundHeight} from '../roma/road-profile.ts'
import {coastSurface} from '../roma/coast-surface.ts'
import {plazaDeck} from '../roma/plaza-profile.ts'
import type {Point} from './types.ts'

export const walkFloor=(x:number,z:number)=>groundHeight(x,z)??plazaDeck(x,z)??coastSurface(x,z)
export const regions=['皇朝街區','文化海濱','酒店區'] as const
export type Walk={id:string;region:typeof regions[number];zh:string;pt:string;point:Point;yaw:number;pitch:number}
function stop(id:string,area:0|1|2,zh:string,pt:string,point:Point,look:Point,pitch:number):Walk{
  // Quantise headings for stable shared starts across JS math libraries.
  const yaw=Number(Math.atan2(look[0]-point[0],look[1]-point[1]).toFixed(12))
  return {id,region:regions[area],zh,pt,point,yaw,pitch}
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
const shared=[busTrial,sunTrial,...landmarks]
export const entryPoint=(id:string|null)=>findWalk(id)??shared.find(s=>s.id===id)
const names=[...walks,...landmarks]
export const walkAt=(x:number,z:number)=>names.find(({point:[u,v]})=>(u-x)**2+(v-z)**2<196)
