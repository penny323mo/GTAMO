import {BufferGeometry,CanvasTexture,Float32BufferAttribute,Mesh,MeshStandardMaterial,SRGBColorSpace} from 'three'
import {faces,inset,type Site} from './nape-offices-frame.ts'

// One small, original bilingual sign sheet. No construction photograph,
// contractor identity, public authority insignia or external font is used.
export function noticeSheet(){
 if(typeof document==='undefined')return
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=512
 const g=canvas.getContext('2d')
 if(!g)return
 const white='#f8f7ea',ink='#182e33',teal='#135355',gold='#ffd044',red='#aa3228'
 const rect=(x:number,y:number,w:number,h:number,c:string)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
 const text=(value:string,x:number,y:number,size:number,c:string)=>{
  g.font='bold '+size+'px system-ui, sans-serif';g.fillStyle=c;g.fillText(value,x,y)
 }
 rect(0,0,1024,512,white)
 for(const [lot,y] of [[12,0],[25,128]]){
  rect(0,y,1024,128,lot===12?teal:ink)
  rect(5,y+5,244,118,gold)
  text('LOTE '+lot,16,y+84,52,ink)
  text('工 程 出 入 口',299,y+71,60,white)
  text('ACESSO À OBRA',303,y+111,30,white)
  for(let j=0;j<4;j++){
   const x=788+j*57
   g.beginPath();g.moveTo(x,y+99);g.lineTo(x+29,y+27);g.lineTo(x+53,y+27);g.lineTo(x+24,y+99)
   g.closePath();g.fillStyle=gold;g.fill()
  }
 }
 rect(0,256,512,256,gold);rect(512,256,512,256,white)
 g.beginPath();g.moveTo(85,280);g.lineTo(157,417);g.lineTo(15,417)
 g.closePath();g.lineWidth=13;g.strokeStyle=ink;g.stroke()
 rect(77,329,16,46,ink);rect(77,387,16,16,ink)
 text('小心車輛',175,394,76,ink);text('CUIDADO · VEÍCULOS',25,480,40,ink)
 g.beginPath();g.arc(603,360,73,0,Math.PI*2);g.fillStyle=red;g.fill()
 rect(547,346,112,27,white)
 text('禁止進入',689,388,73,red);text('ENTRADA PROIBIDA',548,480,41,ink)
 const texture=new CanvasTexture(canvas)
 texture.colorSpace=SRGBColorSpace
 return new MeshStandardMaterial({map:texture,roughness:.68,metalness:.055})
}

export function notices(site:Site,material:MeshStandardMaterial){
 const xyz:number[]=[],uv:number[]=[],indices:number[]=[]
 for(const {length,nz,point} of faces({x:0,z:0,w:site.w-2*inset,d:site.d-2*inset})){
  const u=nz?0:-length*.18
  const board=(a:number,y:number,out:number,w:number,h:number,i:number,j:number,di:number,dj:number)=>{
   const base=xyz.length/3
   xyz.push(...point(a-w/2,y-h/2,out),...point(a+w/2,y-h/2,out),...point(a+w/2,y+h/2,out),...point(a-w/2,y+h/2,out))
   const l=(i+2)/1024,r=(i+di-2)/1024,top=1-(j+2)/512,bottom=1-(j+dj-2)/512
   uv.push(l,bottom,r,bottom,r,top,l,top)
   indices.push(base,base+1,base+2,base,base+2,base+3)
  }
  board(u,2.645,.338,6.46,.812,0,site.id===12?0:128,1024,128)
  board(u+6.22,1.55,.174,2.27,1.08,0,256,512,256)
  board(u+8.84,1.55,.174,2.27,1.08,512,256,512,256)
 }
 const g=new BufferGeometry()
 g.setAttribute('position',new Float32BufferAttribute(xyz,3));g.setAttribute('uv',new Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
 const obj=new Mesh(g,material)
 obj.name='NAPE · '+site.id+' · gate signs'
 return obj
}
