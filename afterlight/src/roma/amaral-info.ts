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
// Fit actual ink bounds, not font em size. The same painted cells can otherwise
// lose either the cedilla or the upper strokes of the Chinese place name.
export function lettering(c:Ctx,s:string,x:number,y:number,w:number,h:number,ink:string){
 c.save()
 c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle=ink
 c.font='700 72px "PingFang TC", "Noto Sans CJK TC", Arial, sans-serif'
 const m=c.measureText(s)
 const width=m?.actualBoundingBoxLeft+m?.actualBoundingBoxRight
 const height=m?.actualBoundingBoxAscent+m?.actualBoundingBoxDescent
 if(width>0&&height>0){
  c.translate(x-w/2,y-h/2);c.scale(w/width,h/height)
  c.fillText(s,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent)
 }else{
  c.textAlign='center';c.textBaseline='middle';c.font='bold '+h+'px sans-serif'
  c.fillText(s,x,y,w)
 }
 c.restore()
}

function localMap(c:Ctx,roads:Road[],x:number,z:number){
 // East is right, south down. Keep the actual road alignment and stop marker.
 c.save()
 c.fillStyle='#e5e8d5';c.fillRect(8,73,100,69)
 c.beginPath();c.rect(8,73,100,69);c.clip()
 c.lineCap='round';c.lineJoin='round'
 for(const road of roads){
  if(road.tunnel||road.points.length<2)continue
  c.strokeStyle=road.junction==='roundabout'?'#478d8a':'#fffef3'
  c.lineWidth=Math.max(1,road.width*.39)
  c.beginPath()
  for(const [a,b] of road.points)c.lineTo(58+.39*(a-x),103+.39*(b-z))
  c.stroke()
 }
 const ink='#14283c'
 lettering(c,'N',98,81,7,8,ink)
 c.fillStyle=ink;c.beginPath();c.moveTo(98,87);c.lineTo(94,97);c.lineTo(98,95);c.lineTo(102,97);c.fill()
 c.fillStyle='#bc2e23';c.strokeStyle='#fff';c.lineWidth=2
 c.beginPath();c.arc(58,103,5,0,Math.PI*2);c.fill();c.stroke()
 c.restore()
}

export function paintPosters(c:Ctx,roads:Road[]){
 const blue='#104c80',paper='#fffcee',red='#9b2733',ink='#132335',gold='#f5ca48'
 const rect=(color:string,x:number,y:number,w:number,h:number)=>{
  c.fillStyle=color;c.fillRect(x,y,w,h)
 }
 const line=(s:string,y:number,w:number,h:number,color:string)=>lettering(c,s,58,y,w,h,color)
 const station=()=>{
  line('亞馬喇前地',36,98,17,ink)
  line('PRAÇA FERREIRA',53,94,10,ink)
  line('AMARAL',65,52,9,ink)
 }
 const local=roads.filter(r=>r.points.some(([x,z])=>x>-1080&&x< -703&&z>-506&&z< -178))
 for(let i=0;i<6;i++){
  c.save()
  c.translate(i*pitch,outerTop);c.rotate(-Math.PI/2)
  c.beginPath();c.rect(0,0,span,pitch);c.clip()
  const green=i===1||i===2||i===3
  rect(green?'#b4cc88':paper,0,0,116,170)
  if(i===0||i===5){
   const g=i===0
   rect(blue,0,0,116,23);rect(gold,27,3,89,20)
   lettering(c,g?'G':'H',15,13,13,15,paper)
   lettering(c,g?'M172/16':'M172/17',69,13,71,13,ink)
   station()
   localMap(c,local,g?-916.16:-859.51,g?-325.75:-315.05)
   rect(gold,0,143,116,27)
   line('你在此 · AQUI',155,91,13,ink)
  }else if(i===2){
   c.beginPath();c.ellipse(58,84,47,38,0,0,Math.PI*2)
   c.fillStyle=paper;c.fill();c.strokeStyle='#3f5838';c.lineWidth=2;c.stroke()
   line('G',84,58,58,'#365337')
  }else if(i===1){
   rect('#f8f7e5',6,6,104,69);rect('#215443',6,6,104,17)
   line('候車區',15,47,12,paper)
   station()
  }else if(i===3){
   rect('#79995f',8,12,100,2);rect('#79995f',8,156,100,2)
   line('南 灣',68,56,22,'#364e31');line('NAM VAN',93,72,12,'#364e31')
  }else{
   rect(red,0,0,116,37);line('乘車提示',21,87,18,paper)
   line('先落後上',56,84,18,ink);line('Deixe sair primeiro',75,97,10,ink)
   rect('#cab999',13,88,90,1)
   line('有序候車',110,84,18,ink);line('Aguarde na fila',130,90,11,ink)
   rect(red,0,145,116,25);line('M172  |  MACAU',155,89,10,paper)
  }
  c.restore()
 }
}
