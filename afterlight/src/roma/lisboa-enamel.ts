/** Independently typeset place names and ceramic details for Hotel Lisboa.
 * Neither a photo nor a commercial logo enters the game. Geometry, roughness
 * and the dark glass share the existing two glazing batches. */
import {CanvasTexture,DataTexture,Float32BufferAttribute,SRGBColorSpace,type Texture} from 'three'
import {Form,type V} from './furnish-form.ts'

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
  const tex=new CanvasTexture(atlas)
  tex.colorSpace=SRGBColorSpace;tex.anisotropy=4
  return tex
}

export class HotelGlass extends Form{
  private lettering:[number,number,number][]=[]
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
    g.setAttribute('uv',uv);g.setAttribute('uv1',light)
    this.lettering.length=0
    return g
  }
}
