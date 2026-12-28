import {CanvasTexture,Float32BufferAttribute,Mesh,SRGBColorSpace} from 'three'
import {Form,type V} from './furnish-form.ts'
import {edge,locate,type Batch,type Edge} from './sightline-kit.ts'

const S=[[.98,.89],[.79,1],[.22,1],[.025,.85],[.025,.67],[.17,.54],[.82,.46],[.975,.34],[.975,.15],[.79,0],[.19,0],[0,.11]]
const A=[[0,0],[.44,1],[.56,1],[1,0]],N=[[0,0],[0,1],[1,0],[1,1]],D=[[0,0],[0,1],[.67,1],[.96,.8],[.96,.2],[.67,0],[0,0]]
const sea=edge([349.48,-95.41],[375.42,-225.6])

/** Original block letter channels. Deliberately avoid the operator's script
 * and brand artwork, the replacement billboard is a drawn harbour scene. */
export function signs(b:Batch,trim:Form){
  const tubes=new Form(),panels=new Form(),uv:number[]=[]
  function roof(x:number,y:number,out:number):V{
    const [u,v]=locate(sea,x,out)
    return [u,y,v]
  }
  for(let i=0;i<12;i++){
    const a=15+7.4*i
    trim.pipe(roof(a,46.5,-2.3),roof(a,61.6,-2.3),.19,.19,0x555966,4)
    trim.pipe(roof(a,46.5,-9.1),roof(a,61.1,-2.3),.17,.17,0x6f7073,4)
    if(i<11)trim.pipe(roof(a,46.5,-2.3),roof(a+7.4,60.5,-2.3),.11,.11,0x9b998f,4)
  }
  for(const y of [47.65,53.56,60.96])trim.pipe(roof(15,y,-2.22),roof(96.4,y,-2.22),.24,.24,0x575355,4)
  for(const [j,path] of [S,A,N,D,S,[[.17,.39],[.83,.39]]].entries()){
    const at=(i:number)=>roof(15.7+(j===5?1:j)*16.72+path[i][0]*12.67,48.62+path[i][1]*13.14,-1.34)
    for(let i=1;i<path.length;i++)tubes.pipe(at(i-1),at(i),1.16,1.16,0xff2632,8)
  }
  const channel=b.lib.material('sands','lit',typeof document==='undefined'?0xc62436:0xfffefb)
  const letters=new Mesh(tubes.geometry(),channel)
  letters.name='sands:roof-type';letters.receiveShadow=true;b.group.add(letters)
  if(typeof document==='undefined')return
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const c=canvas.getContext('2d')
  if(!c)return
  c.fillStyle='#151621';c.fillRect(0,0,1024,512)
  const gradient=c.createLinearGradient(0,0,0,472)
  for(const [p,v] of [[0,'#18274a'],[.36,'#ad3142'],[.65,'#faa153'],[.7,'#31394c'],[1,'#102432']] as const)gradient.addColorStop(p,v)
  c.fillStyle=gradient;c.fillRect(0,0,476,476)
  c.fillStyle='#ffe1ac';c.beginPath();c.arc(309,241,72,0,2*Math.PI);c.fill()
  for(let i=0;i<34;i++){
    const h=14+52*Math.sin(i*1.67)**2
    c.fillStyle='#291831';c.fillRect(14*i,338-h,14,h)
    c.fillStyle='#ffc889';c.fillRect(14*i+5,343+13*Math.sin(i*4),4,2)
    c.fillRect(298+42*Math.cos(i*4),348+i*3,9+16*Math.sin(i*20),2)
  }
  c.fillStyle='#302039';c.fillRect(132,109,5,177);c.fillRect(118,198,32,22)
  c.fillRect(124,218,20,12)
  c.textAlign='center';c.textBaseline='middle'
  c.fillStyle='#ffe6c5';c.font='700 42px "GTAmo UI TC", "PingFang TC",sans-serif'
  c.fillText('澳 門 金 沙',238,53,401)
  c.fillStyle='#ff2c41';c.font='700 82px "GTAmo UI TC", "PingFang TC",sans-serif'
  c.fillText('金沙娛樂場',761,58,482)
  c.fillRect(516,113,490,3)
  c.fillStyle='#f7d390';c.font='600 42px "GTAmo UI TC", "PingFang TC",sans-serif'
  c.fillText('澳門金沙酒店',761,175,465)
  c.font='600 23px Georgia,serif';c.fillText('S A N D S    M A C A O   H O T E L',761,220,464)
  c.fillStyle='#fa2132';c.fillRect(640,320,160,160)
  const texels:number[]=[]
  for(let i=0;i<letters.geometry.attributes.position.count;i++)texels.push(720/1024,1-400/512)
  letters.geometry.setAttribute('uv',new Float32BufferAttribute(texels,2))
  const texture=new CanvasTexture(canvas)
  texture.name='澳門金沙 · 海旁';texture.colorSpace=SRGBColorSpace;texture.anisotropy=4
  function panel(f:Edge,a:number,y:number,out:number,w:number,h:number,x0:number,y0:number,x1:number,y1:number){
    const pos=(dx:number,dy:number):V=>{
      const [x,z]=locate(f,a+w*dx,out)
      return [x,y+h*dy,z]
    }
    panels.quad(pos(-.5,-.5),pos(.5,-.5),pos(.5,.5),pos(-.5,.5),0xffffff)
    uv.push(x0/1024,1-y1/512,x1/1024,1-y1/512,x1/1024,1-y0/512,x0/1024,1-y0/512)
  }
  panel(edge([339,-261.7],[279,-260.73]),36.5,17.44,2.74,16.28,14.46,1,1,475,475)
  panel(sea,60,22.67,.95,67,13.88,506,5,1014,122)
  panel(edge([328.89,-5.79],[338.37,-59.33]),24,7.26,10.75,15.81,3.1,506,141,1010,248)
  panel(edge([280.13,-111.79],[278.4,-75.23]),18.8,8.94,11.53,16.1,2.32,506,141,1010,248)
  const panelGeo=panels.geometry()
  panelGeo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  channel.map=channel.emissiveMap=texture
  const type=new Mesh(panelGeo,channel)
  type.name='sands:entry-type';b.group.add(type)
}
