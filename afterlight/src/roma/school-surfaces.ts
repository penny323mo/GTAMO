/** Individually glazed clay mosaics and independently typeset identification. */
import {
 CanvasTexture, DataTexture, InstancedMesh, Mesh, SRGBColorSpace, Vector3
} from 'three'
import type {Texture} from 'three'
import {oppositeBank} from './school-glass.ts'
import {Assembly} from './hang-kei-kit.ts'
import {Letterpress, sample} from './hang-kei-surfaces.ts'
import type {Glyph} from './hang-kei-surfaces.ts'

class Labels extends Letterpress {
  private readonly labels:Glyph[]=[]
  override add(mark:Glyph){
    const slot=this.labels.length
    this.labels.push(mark)
    if(slot>=8)throw Error('School plaque atlas full')
    const x=slot%2,y=Math.floor(slot/2)
    return [(x+.008)/2,1-(y+.987)/4,(x+.992)/2,1-(y+.013)/4] as const
  }
  override print():Texture|undefined{
    if(typeof document==='undefined'||!this.labels.length)return
    const sheet=document.createElement('canvas')
    sheet.width=1024;sheet.height=512
    const ctx=sheet.getContext('2d')
    if(!ctx)return
    this.labels.forEach(({zh,pt,ink},i)=>{
      ctx.save()
      ctx.translate(i%2*512,Math.floor(i/2)*128)
      const text=Array.from(zh)
      const step=460/text.length
      ctx.fillStyle='#'+ink.toString(16).padStart(6,'0')
      ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.font=(pt?'bold 68px ':'600 83px ')+'"Songti TC","PingFang TC",serif'
      text.forEach((letter,j)=>ctx.fillText(letter,256+(j+.5-text.length/2)*step,pt?45:68,Math.min(94,.94*step)))
      if(pt){
        ctx.font='600 29px "Avenir Next",Arial,sans-serif'
        ctx.fillText(pt,256,104,462)
      }
      ctx.restore()
    })
    const t=new CanvasTexture(sheet)
    t.colorSpace=SRGBColorSpace;t.anisotropy=8
    return t
  }
}

/** Recolour just this building's texture in-place before the first GPU upload.
 * Re-use the original material's physical grout normal, sRGB, UV pitch and sampler.
 */
function saltFired(map:DataTexture){
  const {width,height,data}=map.image
  const bytes=data as Uint8Array
  const pitch=width/24
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const ix=(j*width+i)*4
    const x=Math.floor(i/pitch),y=Math.floor(j/pitch)
    const swatch=sample(983*x+127*y+1993)
    const warm=sample(x*281+173*y+226)
    const edge=i%pitch===0||j%pitch===0
    const light=bytes[ix]/244
    const red=swatch<.086?188:swatch<.23?207:swatch<.58?226:swatch<.86?239:249
    const green=red-(1-warm)*21+4
    const blue=red-(1-warm)*31+warm*9
    bytes[ix]=Math.min(255,light*(edge?245:red))
    bytes[ix+1]=Math.min(255,light*(edge?255:green))
    bytes[ix+2]=Math.min(255,light*(edge?255:blue))
  }
  map.needsUpdate=true
}
export class Campus extends Assembly {
  override readonly shopText=new Labels()
  override finish(){
    super.finish()
    this.name='教業中學 · Rua de Roma / Av. Xian Xing Hai'
    const centre=new Vector3(69.6,12.3,34.9)
    for(const child of this.children){
      child.name=child.name.replace('hang-kei-','school-')
      if(child instanceof InstancedMesh)child.boundingSphere!.set(centre.clone(),72.6)
      if(!(child instanceof Mesh))continue
      const material=child.material
      material.name=material.name.replace('Hang Kei','Kao Yip')
      if(child.name==='school-tile'&&material.map instanceof DataTexture){
        saltFired(material.map)
        material.normalScale.set(.372,.372)
      }
      if(child.name==='school-pane'&&material.envMap instanceof DataTexture){
        oppositeBank(material.envMap)
        material.metalness=.642;material.roughness=.061
        material.color.setHex(0x9bafad)
      }
      if(child.name==='school-life')material.color.setHex(0xaab6b5)
      if(child.name==='school-clear')material.color.setHex(0xb0bec0)
      if(child.name==='school-stone'){
        material.bumpMap=material.map
        material.bumpScale=.00145
      }
    }
    return this
  }
}
