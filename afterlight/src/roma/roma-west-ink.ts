/** The two blocks share one canvas. Only the lettering and its edging are
 * printed. Each underlying lintel, side blade, frame and ceiling is a solid. */
import {
  BufferGeometry,CanvasTexture,Float32BufferAttribute,Mesh,SRGBColorSpace,
} from 'three'
import type {Batch,Edge,Library} from './sightline-kit.ts'
import {at} from './west-kit.ts'
import {paintMark,type Mark} from './roma-west-type.ts'

type Face={b:Batch;f:Edge}
type Cell={x:number;y:number;w:number;h:number;mark:Mark;ratio:number;vertical:boolean}
const width=304,height=80,columns=6,rows=14,gutter=4
const presses=new WeakMap<Library,Press>()

class Press{
  readonly canvas=document.createElement('canvas')
  readonly ctx:CanvasRenderingContext2D|null
  readonly cells=new Map<string,Cell>()
  readonly positions:number[]=[]
  readonly uv:number[]=[]
  readonly indices:number[]=[]
  private used=new Set<number>()
  private closed=false
  constructor(){
    this.canvas.width=width*columns;this.canvas.height=height*rows
    this.ctx=this.canvas.getContext('2d')
  }
  allocate(mark:Mark,aspect:number){
    const vertical=aspect<.82,ratio=vertical?1/aspect:aspect
    const key=JSON.stringify([mark,Math.round(Math.log2(aspect)*2)])
    const cached=this.cells.get(key)
    if(cached)return cached
    const double=mark.style==='menu'||mark.style==='office'||(ratio<1.8&&mark.pt!==undefined)
    // Wide fascias fill from the top. Reserve adjacent rows for the few
    // taller menu/side panels from the bottom, independent of ring winding.
    let i=double?columns*(rows-1)-1:0
    while(this.used.has(i)||double&&this.used.has(i+columns))i+=double?-1:1
    // A shop without its name is a small loss. A game that will not start is not.
    if(i<0||i>=columns*rows)return
    this.used.add(i);if(double)this.used.add(i+columns)
    const cell={mark,ratio:aspect,vertical,x:i%columns*width+gutter,y:Math.floor(i/columns)*height+gutter,
      w:width-2*gutter,h:(double?2:1)*height-2*gutter}
    this.cells.set(key,cell);this.paint(cell)
    return cell
  }
  private paint({mark,ratio,vertical,x,y,w,h}:Cell){
    const c=this.ctx
    if(!c)return
    c.save();c.translate(x,y)
    if(vertical){c.translate(w,0);c.rotate(Math.PI*.5)}
    const u=vertical?h:w,v=vertical?w:h
    c.beginPath();c.rect(0,0,u,v);c.clip()
    c.scale(u/(100*ratio),v/100)
    paintMark(c,mark,100*ratio)
    c.restore()
  }
  compile(b:Batch){
    if(!this.indices.length||!this.ctx)return
    const material=b.lib.material('residences','lit',0xfffafa)
    if(!material.map){
      const tex=new CanvasTexture(this.canvas)
      tex.name='roma:west:lettering';tex.colorSpace=SRGBColorSpace;tex.anisotropy=8
      const library=b.lib
      tex.addEventListener('dispose',()=>{this.closed=true;presses.delete(library)})
      material.map=material.emissiveMap=tex
      material.alphaTest=.24;material.alphaToCoverage=true
      // The library controls the lamps’ intensity. A neutral emitter preserves
      // the red, amber and turquoise inks in a single material.
      material.onBeforeRender=()=>{material.emissive.setRGB(1,.96,.91)}
      material.polygonOffset=true;material.polygonOffsetUnits=-1
      // Reprint after a cold font load. A scene disposed during the load
      // must never upload an atlas again.
      const fonts=document.fonts,font='700 42px "GTAmo UI TC"'
      if(fonts?.check&&fonts.load&&!fonts.check(font,'澳門')){
        fonts.load(font,'澳門').then(faces=>{
          if(this.closed||!faces.length)return
          this.ctx!.clearRect(0,0,this.canvas.width,this.canvas.height)
          for(const cell of this.cells.values())this.paint(cell)
          tex.needsUpdate=true
        }).catch(()=>{/* Platform TC faces remain usable if the local face fails. */})
      }
    }
    material.map.needsUpdate=true
    const geometry=new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(this.positions,3))
    geometry.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    geometry.setIndex(this.indices.slice());geometry.computeVertexNormals();geometry.computeBoundingSphere()
    const mesh=new Mesh(geometry,material)
    mesh.name=b.group.name+':ink'
    b.group.add(mesh)
    this.positions.length=0;this.uv.length=0;this.indices.length=0
  }
}

/** A depth is the outer face of the backing. The ink is a few millimetres
 * proud of it. Reverse the local reading direction on the far side of a flag. */
export function imprint(s:Face,x:number,y:number,z:number,w:number,h:number,mark:Mark,side=0){
  if(typeof document==='undefined')return
  let press=presses.get(s.b.lib)
  if(!press){press=new Press();presses.set(s.b.lib,press)}
  if(!press.ctx)return
  const cell=press.allocate(mark,w/h),i=press.positions.length/3
  if(!cell)return
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
    const dx=(u-.5)*w
    press.positions.push(...at(s.f,x+(side?side*.013:dx),y+(v-.5)*h,z+(side?-side*dx:.013)))
    press.uv.push((cell.x+cell.w*(cell.vertical?v:u))/press.canvas.width,
      1-(cell.y+cell.h*(cell.vertical?u:1-v))/press.canvas.height)
  }
  press.indices.push(i,i+1,i+2,i,i+2,i+3)
}

export function bladeText(s:Face,x:number,y:number,z:number,thickness:number,w:number,h:number,mark:Mark){
  for(const side of [-1,1])imprint(s,x+side*thickness*.5,y,z,w,h,mark,side)
}

export function finishInk(b:Batch){presses.get(b.lib)?.compile(b)}
