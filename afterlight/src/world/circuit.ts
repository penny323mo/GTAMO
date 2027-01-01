// © OpenStreetMap contributors · ODbL 1.0 · after relation 8877949, the Guia Circuit.
/** The circuit the way the streets may be driven on any other day of the year:
 * past the Lisboa that is a street further round than in race week. From the line to the line. */
export const course:readonly (readonly [number,number])[]='1000,-719 865,-728 849,-727 827,-720 173,-299 155,-292 135,-288 -148,-289 -222,-289 -230,-286 -248,-267 -267,-252 -282,-245 -300,-241 -311,-241 -325,-244 -353,-258 -369,-263 -443,-268 -451,-266 -482,-243 -493,-239 -503,-238 -798,-238 -805,-239 -812,-244 -817,-250 -819,-256 -820,-266 -817,-275 -811,-282 -802,-286 -680,-291 -674,-293 -669,-297 -666,-303 -665,-309 -679,-421 -681,-443 -679,-451 -676,-456 -664,-468 -650,-483 -546,-557 -433,-599 -408,-610 -390,-620 -334,-656 -268,-702 -239,-710 -198,-712 -159,-719 -152,-722 -148,-725 -143,-732 -131,-771 -106,-797 -94,-797 -45,-769 24,-711 64,-676 78,-669 89,-668 97,-668 111,-673 123,-683 130,-692 187,-781 194,-789 203,-795 213,-798 224,-799 301,-793 314,-794 325,-796 336,-800 346,-806 379,-837 391,-844 401,-846 444,-851 456,-854 544,-882 556,-888 574,-905 579,-913 581,-926 574,-957 575,-974 580,-985 613,-1029 620,-1045 642,-1123 643,-1150 642,-1183 633,-1215 628,-1221 626,-1228 624,-1236 627,-1247 633,-1255 796,-1398 808,-1417 818,-1412 829,-1409 917,-1411 929,-1409 937,-1407 1047,-1364 1182,-1336 1315,-1301 1317,-1304 1324,-1299 1372,-1290 1384,-1291 1395,-1297 1404,-1306 1409,-1317 1410,-1324 1409,-1334 1397,-1381 1397,-1390 1400,-1396 1409,-1402 1416,-1403 1423,-1402 1433,-1395 1437,-1389 1440,-1382 1441,-1366 1426,-1269 1416,-1230 1370,-739 1366,-724 1361,-715 1351,-703 1338,-694 1323,-689 1308,-688 1087,-708 1000,-719'.split(' ').map(p=>{const [x,z]=p.split(',').map(Number);return [x!,z!] as const})
const long=course.reduce<number[]>((l,p,i)=>{l.push(i?l[i-1]!+Math.hypot(p[0]-course[i-1]![0],p[1]-course[i-1]![1]):0);return l},[])
export const lapLength=long.at(-1)!
/** The place so many metres from the line, and the way the road goes there. */
export function along(m:number){
  let i=1;while(i<long.length-1&&long[i]!<m)i++
  const [x,z]=course[i-1]!,[u,v]=course[i]!,l=long[i]!-long[i-1]!,k=Math.max(0,Math.min(1,(m-long[i-1]!)/l))
  return {x:x+(u-x)*k,z:z+(v-z)*k,yaw:Math.atan2(u-x,v-z)}
}
export type Gate={x:number;z:number;yaw:number;at:number;zh:string}
/** Places a lap has to pass, in order; the last is the line. */
export const gates:readonly Gate[]=([[419,'水塘直路'],[860,'友誼大馬路'],[981,'文華彎'],[1317,'友誼西行'],[1547,'仙德麗街'],[2231,'葡京彎'],[2488,'加思欄彎'],[2833,'加思欄馬路'],[2930,'產房彎'],[3135,'東望洋山'],[3689,'松山東坡'],[3847,'水塘山坡'],[4090,'劏狗環'],[4225,'摩囉園'],[4436,'馬交石彎'],[4689,'漁翁街'],[4959,'漁翁彎'],[5644,'水塘東'],[5894,'R 彎'],[lapLength,'終點']] as const).map(([at,zh])=>({...along(at),at,zh}))
/** The line on the map from one distance to another. */
export function stretch(from:number,to:number):[number,number][]{
  const a=along(Math.max(0,from)),b=along(Math.min(lapLength,to))
  return [[a.x,a.z],...course.filter((_,i)=>long[i]!>from&&long[i]!<to).map(([x,z]):[number,number]=>[x,z]),[b.x,b.z]]
}
