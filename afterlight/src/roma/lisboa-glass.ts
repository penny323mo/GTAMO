/** Original lettering and enamel insets. One atlas shared with the glazing.
 * No commercial graphic, photograph or external typeface is distributed. */
import {CanvasTexture,DataTexture,Float32BufferAttribute,SRGBColorSpace,type Texture} from 'three'
import {Form,type V} from './furnish-form.ts'

function enamel():Texture{
  if(typeof document==='undefined'){
    const texture=new DataTexture(new Uint8Array([255,255,255,255]),1,1)
    texture.needsUpdate=true
    return texture
  }
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const c=canvas.getContext('2d')!
  c.fillStyle='#fff';c.fillRect(0,0,1024,512)
  const band=c.createLinearGradient(0,0,0,120)
  band.addColorStop(0,'#bd934a');band.addColorStop(.39,'#ffefb7');band.addColorStop(1,'#d6ae68')
  c.fillStyle=band;c.fillRect(0,0,1024,128)
  c.textAlign='center';c.textBaseline='middle'
  c.shadowColor='#fff0ad';c.shadowOffsetX=1;c.shadowOffsetY=-2
  c.fillStyle='#291e19'
  c.font='bold 72px Georgia, serif'
  c.fillText('G R A N D',207,58,352);c.fillText('L I S B O A',815,58,351)
  c.font='bold 81px "Songti TC", serif';c.fillText('新葡京',512,59,240)
  c.shadowOffsetX=0;c.shadowOffsetY=0
  const field=c.createLinearGradient(0,148,0,448)
  field.addColorStop(0,'#182632');field.addColorStop(.54,'#673849');field.addColorStop(1,'#083a48')
  c.fillStyle=field;c.fillRect(0,144,1024,312)
  c.fillStyle='#fbcc7a';c.beginPath();c.arc(547,318,146,0,Math.PI*2);c.fill()
  for(let j=0;j<44;j++){
    const h=16+90*Math.sin(j*18.22)**10
    c.fillStyle=j%3?'#132e3b':'#23444d'
    c.fillRect(j*24,360-h,24,h+50)
    c.fillStyle='#ecc775'
    for(let y=364-h;y<340;y+=9)if((y+j)%3>1)c.fillRect(j*24+5,y,12,3)
  }
  c.fillStyle='#122a36';c.fillRect(0,363,1024,94)
  for(let i=0;i<7;i++){
    c.strokeStyle=i%2?'#ffce7f':'#6ba6a1';c.lineWidth=3
    c.beginPath();c.moveTo(0,360+11*i)
    c.bezierCurveTo(371,273+9*i,655,463+8*i,1024,342+9*i);c.stroke()
  }
  // A triangular micro-facet pattern below the broad structural scales.
  c.fillStyle='#f8f1de';c.fillRect(135,466,126,45)
  for(let i=0;i<12;i++){
    const x=146+9*i
    c.fillStyle=['#e4e3d1','#d0cdbd','#fff8e2','#b7bab7'][i%4]
    c.beginPath();c.moveTo(x,471);c.lineTo(x+9,471);c.lineTo(x+5,506);c.fill()
  }
  // Neutral gold windows. Thin reflected highlights, a dark shadow gap and
  // three upright panes fit in a strip that the emission mask never samples.
  const mullions=c.createLinearGradient(0,464,0,512)
  for(const [k,v]of [[0,'#93816b'],[.10,'#d3bd92'],[.16,'#fffbee'],[.41,'#fffaed'],
       [.63,'#eee7d6'],[.76,'#f5efe0'],[.92,'#d1c8b1'],[1,'#594e39']] as const)mullions.addColorStop(k,v)
  c.fillStyle=mullions;c.fillRect(277,464,362,48)
  for(let i=0;i<=4;i++){
    const x=282+i*82
    c.fillStyle='#6d6250';c.fillRect(x,464,3,48)
    c.fillStyle='#fff9df';c.fillRect(x+3,464,2,48)
    c.fillStyle=i%2?'rgba(58,78,89,.068)':'rgba(255,236,164,.039)';c.fillRect(x+5,464,77,48)
  }
  // Warm, low-output sample for unlit glass. Keep clear of every illustration.
  c.fillStyle='#53361a';c.fillRect(650,466,137,46)
  const t=new CanvasTexture(canvas)
  t.colorSpace=SRGBColorSpace;t.anisotropy=4
  return t
}

export class LisboaGlass extends Form{
  private inlays:[number,number,number][]=[]
  plate(a:V,b:V,c:V,d:V,left:number,right:number,top:number,bottom:number){
    const p=this.vertex(a,0xffffff),q=this.vertex(b,0xffffff),r=this.vertex(c,0xffffff),s=this.vertex(d,0xffffff)
    this.tri(p,q,r);this.tri(p,r,s)
    this.inlays.push([p,left,bottom],[q,right,bottom],[r,right,top],[s,left,top])
  }
  pane(a:V,b:V,c:V,d:V,hue:number,gain:number,width:number){
    const start=283,end=start+82*Math.min(4,Math.max(1,Math.round(width/2.4)))
    const p=this.vertex(a,hue,gain*.92),q=this.vertex(b,hue,gain*.89),r=this.vertex(c,hue,gain),s=this.vertex(d,hue,gain)
    this.tri(p,q,r);this.tri(p,r,s)
    this.inlays.push([p,start,505],[q,end,505],[r,end,469],[s,start,469])
  }
  scale(a:number,b:number,c:number,k:number){
    const l=145+9*(k%7)
    this.inlays.push([a,l,505],[b,l+42,505],[c,l+20,470])
  }
  geometry(){
    const g=super.geometry()
    const uv=new Float32BufferAttribute(new Float32Array(2*g.getAttribute('position').count),2)
    const light=new Float32BufferAttribute(new Float32Array(uv.count*2),2)
    for(let i=0;i<uv.count;i++)light.setXY(i,718/1024,1-489/512)
    for(const [i,u,v] of this.inlays){
      uv.setXY(i,u/1024,1-v/512)
      if(v<456)light.setXY(i,u/1024,1-v/512)
    }
    g.setAttribute('uv1',light)
    g.setAttribute('uv',uv)
    this.inlays.length=0
    return g
  }
  atlas(){return enamel()}
}
