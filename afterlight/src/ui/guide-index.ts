import {distance,type Point} from '../world/types.ts'
import {entryPoint,regions,walks,type Walk} from '../world/walks.ts'

// Guide membership and persistence are independent. The twelve shared
// destinations retain the last saved walk even after a guide visit.
type Group={name:string;stops:Walk[]}
const group=(name:string,...ids:string[]):Group=>({name,stops:ids.map(id=>entryPoint(id)!)})
export const guidePages:Group[][]=[
 regions.map(name=>({name,stops:walks.filter(s=>s.region===name)})),
 [
  group('新口岸','presidente','wynn-lake','sun-yat-sen','science'),
  group('南灣','lisboa','grand-lisboa','ferreira','court'),
  group('旅遊塔','forum','nam-van','macau-tower','tower-venue'),
 ],
]
const destinations=guidePages.flatMap(page=>page.flatMap(g=>g.stops))
export const numberOfStop=(stop:Walk)=>String(destinations.indexOf(stop)+1).padStart(2,'0')
export const closestGuide=(p:Point,candidates=destinations)=>
 candidates.reduce((a,b)=>distance(b.point,p)<distance(a.point,p)?b:a)
