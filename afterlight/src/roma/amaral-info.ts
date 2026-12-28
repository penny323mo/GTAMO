import type {Road} from '../world/types.ts'
import type {Kit,Frame} from './ferreira-station.ts'

// Six landscape cells rotated to fit portrait cases. The established
// A–F plates keep both their original pixel count and their mesh ordering.
// Keep the original 1024 × 768 UV coordinate system for the platform
// mesh. The shared texture matrix maps the extended strip into the canvas.
export const platformHeight=768
const origin=platformHeight,span=116,pitch=170
export const outerTop=origin+span
export const atlasHeight=outerTop+128

export function poster(k:Kit,f:Frame,bay:number,i:number,l:number,r:number){
 const cell=bay===0?i:i===0?5:4
 const u=(cell*pitch+3)/1024,v=(cell*pitch+pitch-3)/1024
 const low=1-(outerTop-3)/platformHeight,hi=1-(origin+3)/platformHeight
 for(const side of [-1,1]){
  const pt=(x:number,y:number)=>f.at(x,y,-.553+side*.051)
  const a=side>0?l+.031:r-.031,b=l+r-a
  k.signs.quad(pt(a,.427),pt(b,.427),pt(b,1.954),pt(a,1.954),0xffffff)
  k.uv.push(v,low,v,hi,u,hi,u,low)
 }
}

type Ctx=CanvasRenderingContext2D
function localMap(c:Ctx,roads:Road[],x:number,z:number){
 // The rendered road centre lines are in metres. East is right, south down.
 c.save()
 c.fillStyle='#e5e0c9';c.fillRect(10,38,96,83)
 c.beginPath();c.rect(10,38,96,83);c.clip()
 c.lineCap='round';c.lineJoin='round'
 for(const road of roads){
  if(road.tunnel||road.points.length<2)continue
  c.strokeStyle=road.junction==='roundabout'?'#699a99':'#fffdf0'
  c.lineWidth=Math.max(.8,road.width*.43)
  c.beginPath()
  for(const [a,b] of road.points)c.lineTo(58+.43*(a-x),80+.43*(b-z))
  c.stroke()
 }
 c.fillStyle='#223d54';c.font='bold 8px sans-serif';c.fillText('N',98,45)
 c.lineWidth=1.5;c.strokeStyle='#24364b'
 c.beginPath();c.moveTo(98,51);c.lineTo(98,62);c.stroke()
 c.fillStyle='#ba3b2f';c.strokeStyle='#fff';c.lineWidth=2
 c.beginPath();c.arc(58,80,5,0,Math.PI*2);c.fill();c.stroke()
 c.restore()
}

export function paintPosters(c:Ctx,roads:Road[]){
 const blue='#175584',paper='#f8f4db',red='#ad3738',ink='#193246'
 const rect=(color:string,x:number,y:number,w:number,h:number)=>{
  c.fillStyle=color;c.fillRect(x,y,w,h)
 }
 const line=(s:string,y:number,h:number,color:string)=>{
  c.fillStyle=color;c.font='bold '+h+'px sans-serif';c.fillText(s,58,y,97)
 }
 const local=roads.filter(r=>r.points.some(([x,z])=>x>-1080&&x< -703&&z>-506&&z< -178))
 for(let i=0;i<6;i++){
  c.save()
  c.translate(i*pitch,outerTop);c.rotate(-Math.PI/2)
  c.beginPath();c.rect(0,0,span,pitch);c.clip()
  const green=i===1||i===2||i===3
  rect(green?'#b5cb89':paper,0,0,116,170)
  if(i===0||i===5){
   const g=i===0
   rect(blue,0,0,116,31);rect('#e5c14d',0,31,116,4)
   line((g?'G':'H')+'   街區導覽',18,15,paper)
   localMap(c,local,g?-916.16:-859.51,g?-325.75:-315.05)
   line('你在此  •  Aqui',132,11,ink)
   rect('#e3b344',0,143,116,27)
   line(g?'M172/16':'M172/17',154,13,ink)
  }else if(i===2){
   c.beginPath();c.ellipse(58,84,44,39,0,0,Math.PI*2)
   c.fillStyle=paper;c.fill();c.strokeStyle='#4a6144';c.lineWidth=2;c.stroke()
   line('G',88,65,'#527452')
  }else if(i===1){
   rect('#eef0da',15,18,86,60);rect('#2f6453',15,18,86,18)
   line('候車區',28,10,paper);line('亞馬喇前地',49,13,ink)
   line('PRAÇA FERREIRA AMARAL',65,6,ink)
  }else if(i===3){
   rect('#779959',8,12,100,2);rect('#779959',8,156,100,2)
   line('南 灣',68,21,'#486043');line('NAM VAN',93,13,'#486043')
  }else{
   rect(red,0,0,116,37);line('乘車提示',21,17,paper)
   line('先落後上',56,18,ink);line('Deixe sair primeiro',75,9,ink)
   rect('#cab999',13,88,90,1)
   line('有序候車',110,17,ink);line('Aguarde na fila',130,10,ink)
   rect(red,0,145,116,25);line('M172  |  MACAU',155,10,paper)
  }
  c.restore()
 }
}
