/** Independently typeset place names and ceramic details for Hotel Lisboa.
 * Neither a photo nor a commercial logo enters the game. Geometry, roughness
 * and the dark glass share the existing two glazing batches. */
import {CanvasTexture,DataTexture,Float32BufferAttribute,SRGBColorSpace,Uint16BufferAttribute,type Texture} from 'three'
import {Form,type V} from './furnish-form.ts'

/** Original drapery below the lettering. Each bay has a glazed central
 * pane flanked by two small returns. Keep this strip off the light map. */
function birdcageCurtains(c:CanvasRenderingContext2D){
  c.save();c.shadowColor='transparent'
  for(let k=0;k<8;k++){
    const x=16+102*k
    const sky=c.createLinearGradient(0,457,0,511)
    for(const [h,color] of [[0,'#191b24'],[.14,'#5a625e'],[.22,'#929998'],
      [.32,'#41444b'],[.76,'#30363c'],[1,'#101b28']] as const)sky.addColorStop(h,color)
    c.fillStyle=sky;c.fillRect(x,456,100,56)
    for(let i=0;i<2;i++){
      const width=9+(k*9+(i?7:0))%19
      for(let j=0;j<width;j++){
        c.fillStyle=['#9b9890','#a3abb3','#bbb6aa','#868481'][j%4]
        c.fillRect(x+(i?74-j:25+j),470,1,29)
      }
      c.fillStyle='#99846b';c.fillRect(x+(i?75:21),458,4,51)
      c.fillStyle='#312b29';c.fillRect(x+(i?79:19),458,2,51)
    }
    c.fillStyle='#473329';c.fillRect(x+2,457,96,5);c.fillRect(x+2,499,96,12)
    c.fillStyle='#a77641';c.fillRect(x+21,501,58,8)
    c.fillStyle='#c6bca5';c.fillRect(x+21,465,58,2)
    c.fillStyle='#18191b';c.fillRect(x+24,467,52,2)
    for(const edge of [8,91]){
      c.fillStyle='#323133';c.fillRect(x+edge,461,2,36)
      c.fillStyle='#afa393';c.fillRect(x+edge+2,461,1,36)
    }
  }
  c.restore()
}

export function enamel():Texture{
  if(typeof document==='undefined'){
    const fallback=new DataTexture(new Uint8Array([255,255,255,255]),1,1)
    fallback.needsUpdate=true
    return fallback
  }
  const atlas=document.createElement('canvas')
  atlas.width=1024;atlas.height=512
  const c=atlas.getContext('2d')!
  c.fillStyle='#ffffff';c.fillRect(0,0,1024,512)
  c.fillStyle='#251a12';c.fillRect(860,475,96,35)
  c.textAlign='center';c.textBaseline='middle'
  function plate(x:number,y:number,w:number,h:number,text:string,zh:boolean,clear:boolean){
    const surface=c.createLinearGradient(0,y,0,y+h)
    surface.addColorStop(0,clear?'#4b5c62':'#16483c')
    surface.addColorStop(.48,clear?'#433534':'#205542')
    surface.addColorStop(1,clear?'#251b1a':'#0c2926')
    c.fillStyle=surface;c.fillRect(x,y,w,h)
    c.font=zh?'bold 103px "Songti TC","PingFang TC",serif':'bold 104px Georgia,serif'
    c.shadowColor='#291d13';c.shadowOffsetX=3;c.shadowOffsetY=4;c.shadowBlur=3
    c.fillStyle=clear?'#f9d278':'#fff6dc'
    c.fillText(text,x+w/2,y+h*.507,w-29)
    c.shadowOffsetX=c.shadowOffsetY=c.shadowBlur=0
  }
  plate(16,12,451,138,'CASINO',false,true)
  plate(16,158,451,138,'LISBOA',false,true)
  plate(480,12,531,138,'葡京酒店',true,false)
  plate(480,158,531,138,'L I S B O A',false,false)
  plate(16,305,984,144,'C A S I N O   L I S B O A',false,true)
  birdcageCurtains(c)
  // Small, inset samples in the guard strip between the curtains and
  // existing room mask. Other brass reads the unlit swatch at the end.
  for(const [j,col] of ['#758fec','#f479a9','#ffdbac'].entries()){
    c.fillStyle=col;c.fillRect(834,457+j*18,20,17)
  }
  c.fillStyle='#000';c.fillRect(965,458,52,52)
  const tex=new CanvasTexture(atlas)
  tex.colorSpace=SRGBColorSpace;tex.anisotropy=4
  return tex
}

/** Night enamel strips share the hotel's existing metal batch and the
 * glass light map. No per-frame geometry or texture updates are needed. */
export class EnamelTrim extends Form{
  private accents:[number,number][]=[]
  strip(a:V,b:V,c:V,d:V,tint:number,swatch:0|1|2){
    const i=this.vertex(a,tint)
    this.vertex(b,tint);this.vertex(c,tint);this.vertex(d,tint)
    this.tri(i,i+1,i+2);this.tri(i,i+2,i+3)
    this.accents.push([i,swatch])
  }
  geometry(){
    const g=super.geometry(),n=g.attributes.position.count
    const mask=new Uint16BufferAttribute(new Uint16Array(2*n),2,true)
    for(let i=0;i<n;i++)mask.setXY(i,990/1024,28/512)
    for(const [i,j] of this.accents)for(let k=0;k<4;k++)mask.setXY(i+k,844/1024,(47-j*18)/512)
    g.setAttribute('uv1',mask)
    this.accents.length=0
    return g
  }
}

export class HotelGlass extends Form{
  private lettering:[number,number,number][]=[]
  private curtains:[number,number][]=[]
  room(a:V,b:V,c:V,d:V,variant:number){
    const i=this.vertex(a,0xffffff,.84)
    this.vertex(b,0xffffff,.84);this.vertex(c,0xffffff);this.vertex(d,0xffffff)
    this.tri(i,i+1,i+2);this.tri(i,i+2,i+3)
    this.curtains.push([i,16+(variant&7)*102])
  }
  sign(a:V,b:V,c:V,d:V,part:'hotel'|'portuguese'|'casino'|'lisboa'|'gallery'){
    const p=this.vertex(a,0xffffff),q=this.vertex(b,0xffffff),r=this.vertex(c,0xffffff),s=this.vertex(d,0xffffff)
    const [u,v,l,h]={hotel:[484,1006,16,145],portuguese:[484,1006,162,291],
      casino:[20,462,16,145],lisboa:[20,462,162,291],gallery:[20,996,310,444]}[part]
    if(part==='casino'||part==='lisboa'){
      // The long enamel sheet breaks into two folded faces. Carry the
      // shoulder through the middle of both rows, with continuous lettering.
      const bend=(m:V,n:V):V=>[(m[0]+n[0])*.5-.27,(m[1]+n[1])*.5,(m[2]+n[2])*.5+.06]
      const e=this.vertex(bend(a,b),0xffffff),f=this.vertex(bend(d,c),0xffffff)
      this.tri(p,e,f);this.tri(p,f,s);this.tri(e,q,r);this.tri(e,r,f)
      this.lettering.push([e,(u+v)*.5,h],[f,(u+v)*.5,l])
    }else{
      this.tri(p,q,r);this.tri(p,r,s)
    }
    this.lettering.push([p,u,h],[q,v,h],[r,v,l],[s,u,l])
  }
  geometry(){
    const g=super.geometry(),n=g.attributes.position.count
    const uv=new Float32BufferAttribute(new Float32Array(n*2),2)
    const light=new Float32BufferAttribute(new Float32Array(n*2),2)
    for(let i=0;i<n;i++)light.setXY(i,.89,.042)
    for(const [id,x,y]of this.lettering){
      uv.setXY(id,x/1024,1-y/512)
      light.setXY(id,x/1024,1-y/512)
    }
    for(const [i,x] of this.curtains){
      const left=(x+3)/1024,right=(x+97)/1024
      uv.setXY(i,left,4/512);uv.setXY(i+1,right,4/512)
      uv.setXY(i+2,right,53/512);uv.setXY(i+3,left,53/512)
    }
    this.curtains.length=0
    g.setAttribute('uv',uv);g.setAttribute('uv1',light)
    this.lettering.length=0
    return g
  }
}
