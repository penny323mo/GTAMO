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

/** Preserve the existing metric grout relief. Separate low-contrast clay colour
 * from kiln gloss so indirect light reveals individual pieces without making
 * distant masonry look like a grid of dark and luminous squares. */
function saltFired(map:DataTexture){
  const {width,height,data}=map.image
  const bytes=data as Uint8Array,finish=new Uint8Array(width*height*4)
  const pitch=width/24
  for(let y=0;y<24;y++)for(let x=0;x<24;x++){
    const swatch=sample(983*x+127*y+1993),warm=sample(x*281+173*y+226)
    const oxide=swatch<.035?17:0
    const red=230+19*swatch-oxide,green=red-11+14*warm,blue=red-17+23*warm
    const glaze=151+51*sample(118*x+y*763+38)
    for(let v=0;v<pitch;v++)for(let u=0;u<pitch;u++){
      const ix=((y*pitch+v)*width+x*pitch+u)*4
      const seam=Math.min(u,v,pitch-u,pitch-v)
      const light=bytes[ix]/244
      bytes[ix]=Math.min(255,light*(seam?red:225))
      bytes[ix+1]=Math.min(255,light*(seam?green:237))
      bytes[ix+2]=Math.min(255,light*(seam?blue:249))
      // Green is the linear roughness channel used by both Three backends.
      finish[ix+1]=seam===0?252:seam===1?222:glaze+8*sample(ix)
      finish[ix+3]=255
    }
  }
  const roughness=new DataTexture(finish,width,height)
  roughness.name='Kao Yip · ceramic firing and grout'
  roughness.wrapS=map.wrapS;roughness.wrapT=map.wrapT
  roughness.minFilter=map.minFilter;roughness.magFilter=map.magFilter
  roughness.generateMipmaps=true;roughness.anisotropy=map.anisotropy
  map.needsUpdate=roughness.needsUpdate=true
  return roughness
}
export class Campus extends Assembly {
  override readonly shopText=new Labels()
  // Created after Assembly has inventoried the shared kit's original textures.
  private glaze?:DataTexture
  override dispose(){
    this.glaze?.dispose();this.glaze=undefined
    super.dispose()
  }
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
        this.glaze=saltFired(material.map)
        material.roughnessMap=this.glaze
        material.normalScale.set(.54,.54)
      }
      if(child.name==='school-pane'&&material.envMap instanceof DataTexture){
        oppositeBank(material.envMap)
        material.metalness=.642;material.roughness=.061
        material.color.setHex(0x9bafad)
      }
      // The punched metal sunshades need to shadow the reveals below.
      if(child.name==='school-metal')child.castShadow=true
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
