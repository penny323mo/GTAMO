import {
  CanvasTexture,Color,LinearFilter,LinearMipmapLinearFilter,Matrix4,Mesh,MeshStandardMaterial,
  PlaneGeometry,SRGBColorSpace,
} from 'three'
import {Form} from './furnish-form.ts'
import type {Marker} from './marking-layout.ts'

const enamel=0xe1e4df,grey=0x838886
function upright(f:Form){
  f.column(0,0,[[.105,.101],[.119,.101],[.131,.085],[.139,.049],[.485,.046],[.496,.038],[2.615,.038]],grey,12)
  for(const h of [.14,.465,2.048,2.436]){
    f.column(0,0,[[h,.044],[h+.034,.044]],0x676c6a,10)
  }
  f.column(0,0,[[2.615,.04],[2.637,.036],[2.642,.024]],0x656964,12)
  for(const y of [2.06,2.43]){
    f.block(0,y,.059,.47,.034,.043,0x797d79)
    for(const s of [-1,1])f.pipe([s*.19,y,.022],[s*.19,y,.057],.012,.012,grey,6)
  }
  const y=2.279,blue=0x174789
  f.block(0,y,.089,.683,.683,.029,0x888d8e)
  f.block(0,y,.105,.673,.673,.008,enamel)
  f.block(0,y,.109,.651,.651,.006,blue)
  f.quad([-.041,y-.252,.114],[.041,y-.252,.114],[.041,y+.066,.114],[-.041,y+.066,.114],enamel)
  const a=f.vertex([-.157,y+.066,.114],enamel)
  f.vertex([.157,y+.066,.114],enamel)
  f.vertex([0,y+.254,.114],enamel)
  f.tri(a,a+1,a+2)
}
function plaque(f:Form){
  f.casting(0,0,[[.105,.315,.263,.025],[.138,.315,.263,.025],[.155,.275,.237,.017]],0x959691)
  f.casting(0,0,[[.155,.226,.181,.019],[.955,.194,.17,.015],[1.063,.285,.191,.02],[1.104,.405,.186,.019]],0xd5d8d4)
  f.casting(0,0,[[1.071,1.086,.181,.024],[1.09,1.116,.199,.029],[1.612,1.116,.199,.029],[1.63,1.083,.173,.024]],enamel)
  f.block(0,1.351,.1,1.052,.481,.009,0xb4b9b5)
  f.block(0,1.351,.105,1.033,.464,.01,0xefefea)
  for(const s of [-1,1])f.block(s*.534,1.353,0,.011,.468,.201,0xbac0ba)
}
function ceramic(p:Marker){
  // Only the type and decorative border use an atlas. The supporting porcelain is modelled.
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=336
  const ctx=canvas.getContext('2d')
  if(!ctx)throw new Error('Unable to draw Roma street plaque')
  ctx.fillStyle='#edeee9';ctx.fillRect(0,0,768,336)
  ctx.strokeStyle='#193c79'
  ctx.lineWidth=10;ctx.strokeRect(12,12,744,312)
  ctx.lineWidth=2;ctx.strokeRect(24,24,720,288)
  ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(17,168);ctx.lineTo(751,168);ctx.stroke()
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#153667'
  ctx.font='600 88px "Songti TC","PMingLiU","Noto Serif CJK TC",serif'
  Array.from(p.zh).forEach((letter,i)=>ctx.fillText(letter,232+i*152,95,110))
  ctx.font='600 63px Georgia,"Times New Roman",serif'
  ctx.fillText(p.pt,384,244,629)
  for(const x of [192,384,576]){
    ctx.fillStyle='rgba(62,69,80,.23)';ctx.fillRect(x,0,2,336)
    ctx.fillStyle='rgba(255,255,255,.55)';ctx.fillRect(x+2,0,1,336)
  }
  const tex=new CanvasTexture(canvas)
  tex.colorSpace=SRGBColorSpace
  tex.magFilter=LinearFilter;tex.minFilter=LinearMipmapLinearFilter
  tex.anisotropy=4;tex.name='roma:enamel:羅馬街'
  return tex
}

export function roadSigns(signs:Marker[]){
  const body=new Form(),white=new Color(),panels:Mesh<PlaneGeometry,MeshStandardMaterial>[]=[]
  for(const s of signs){
    const board=new Form(),street=s.kind==='street'
    const matrix=new Matrix4().makeRotationY(street?Math.PI-.123:-Math.PI/2).setPosition(s.x,0,s.z)
    if(street)plaque(board)
    else upright(board)
    const g=board.geometry()
    body.place(g,matrix,white)
    g.dispose()
    if(street){
      const plane=new PlaneGeometry(1.018,.448)
      plane.translate(0,1.351,.111).applyMatrix4(matrix)
      const panel=new Mesh(plane,new MeshStandardMaterial({map:ceramic(s),roughness:.46,metalness:0}))
      panel.name='roma:street:羅馬街 · RUA DE ROMA'
      panel.receiveShadow=true
      panels.push(panel)
    }
  }
  const posts=new Mesh(body.geometry(),new MeshStandardMaterial({vertexColors:true,roughness:.63,metalness:.14}))
  posts.name='roma:signs'
  posts.castShadow=posts.receiveShadow=true
  return [posts,...panels]
}
