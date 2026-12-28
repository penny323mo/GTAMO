/** Original curtain wall, lettering and display. One small colour atlas with a
 * second UV set sampling the unlit patch or the room's own emission mask. */
import {CanvasTexture,DataTexture,Float32BufferAttribute,SRGBColorSpace,type Texture} from 'three'
import {Form,type V} from './furnish-form.ts'

const height=768
// A low-contrast, original city silhouette in the curtain coating. Panes
// share its skyline; the scene environment still supplies moving highlights.
function sheen(c:CanvasRenderingContext2D){
  c.save();c.translate(0,516);c.beginPath();c.rect(0,0,1024,248);c.clip()
  const wash=c.createLinearGradient(0,0,0,248)
  wash.addColorStop(0,'#e2ecf4');wash.addColorStop(.44,'#fff4de');wash.addColorStop(.78,'#fff9ec');wash.addColorStop(1,'#a89e93')
  c.fillStyle=wash;c.fillRect(0,0,1024,248)
  for(let j=0;j<2;j++)for(let i=0,x=-8;x<1024;i++){
    const w=13+(i*149+j*23)%49
    const h=(j===0?32:19)+(j===0?112:44)*Math.sin((i+1)*2.184+j)**6
    const y=225-h
    c.fillStyle=j===0?'#9a9aa3':'#6b6b71';c.fillRect(x,y,w,250-y)
    c.fillStyle=j===0?'#7b7c82':'#4f535b';c.fillRect(x,y,w*.27,250-y)
    c.fillStyle='#f8ece0';c.fillRect(x+w-1,y,2,250-y)
    for(let b=1;b<w-4;b+=5){
      c.fillStyle='rgba(251,245,232,.24)';c.fillRect(x+b,y,1,250-y)
      for(let r=0;r<h;r+=6){
        c.fillStyle=(b*37+r*13+i*43)%7===0?'#fff3d9':'rgba(44,49,60,.21)'
        c.fillRect(x+b,y+r,3.3,2.4)
      }
    }
    x+=w+2+(i*37)%14
  }
  const veil=c.createLinearGradient(0,0,0,248)
  veil.addColorStop(0,'rgba(192,218,235,.25)');veil.addColorStop(.34,'rgba(240,235,216,.6)')
  veil.addColorStop(.81,'rgba(218,216,199,.42)');veil.addColorStop(1,'rgba(107,125,142,.28)')
  c.fillStyle=veil;c.fillRect(0,0,1024,248)
  for(let k=0;k<12;k++){
    c.fillStyle='rgba(91,75,56,.20)';c.fillRect(0,k*20,1024,.86)
    c.fillStyle='rgba(255,248,224,.32)';c.fillRect(0,k*20+1.2,1024,.83)
  }
  c.restore()
}
/** Only three different curtain patterns occur in the room row. Reuse the
 * duplicate area for the interior finish and a fine field of pin lights. */
function arrivalAtlas(c:CanvasRenderingContext2D){
  // Cut-out glass with edge reflections. Geometry behind the surface, not
  // the front pane, supplies the display wall, desk and lights.
  c.save()
  c.fillStyle='#718895';c.fillRect(179,470,28,41)
  c.clearRect(182,472,22,37)
  c.strokeStyle='rgba(220,240,249,.44)';c.lineWidth=.65
  c.beginPath();c.moveTo(182,495);c.lineTo(186,483);c.lineTo(186,475);c.stroke()
  // Two original, separately mapped surfaces. The cool display is
  // freestanding. The warm glazed arcade sits further back.
  const panel=c.createLinearGradient(384,105,437,236)
  panel.addColorStop(0,'#174568');panel.addColorStop(.41,'#49d9ed');panel.addColorStop(1,'#182d68')
  c.fillStyle=panel;c.fillRect(384,103,58,138)
  c.fillStyle='#f8d5a2';c.beginPath();c.arc(410,157,11,0,Math.PI*2);c.fill()
  for(let k=0;k<13;k++){
    c.strokeStyle=k%3?'rgba(168,234,255,.8)':'#faf3bb';c.lineWidth=.9
    c.beginPath();c.moveTo(385,161+k*4);c.bezierCurveTo(408,179+k*3,429,128+k*5,441,131+k*4);c.stroke()
  }
  c.fillStyle='#f7e1b8'
  for(let j=0;j<3;j++)c.fillRect(398+j*3,211+j*4,29-6*j,1.2)
  const wall=c.createLinearGradient(0,103,0,240)
  for(const [t,col] of [[0,'#ffd99c'],[.18,'#79562f'],[.27,'#1d1938'],[.34,'#786286'],
    [.52,'#284362'],[.73,'#182b3c'],[1,'#635348']] as const)wall.addColorStop(t,col)
  c.fillStyle=wall;c.fillRect(442,103,198,138)
  for(const x of [445,523,606]){
    const tint=c.createLinearGradient(x,0,x+24,0)
    tint.addColorStop(0,'#635445');tint.addColorStop(.38,'#cdb384');tint.addColorStop(1,'#213042')
    c.fillStyle=tint;c.fillRect(x,125,24,112)
  }
  c.fillStyle='#473731';c.fillRect(443,111,197,22)
  for(let k=0;k<37;k++)for(let j=0;j<4;j++){
    c.fillStyle=(k*31+j*7)%5?'#ffe6ae':'#b99c70'
    c.beginPath();c.arc(446+k*5.18,114+5.05*j,1.34,0,Math.PI*2);c.fill()
  }
  for(let i=0;i<7;i++){
    c.lineWidth=i===0?4:1.1;c.strokeStyle=i===0?'#866eb7':i%2?'#d4b998':'#a9c9e3'
    c.beginPath();c.ellipse(504,137+i*14,99,i===0?6:9,.028,0,Math.PI);c.stroke()
  }
  for(const x of [450,474,508,557,582,614]){
    c.fillStyle='#122130a8';c.fillRect(x,148,2,85)
    c.fillStyle='#c4daed92';c.fillRect(x+2,148,.7,85)
  }
  for(let i=0;i<4;i++){
    c.fillStyle='#f7c881';c.fillRect(445+i*53,107,44,1.6)
    c.fillStyle='#9eb9c2';c.fillRect(446+i*54,195,31,17)
    c.fillStyle='#294159';c.fillRect(448+i*54,197,27,13)
  }
  c.fillStyle='#371e14';c.fillRect(640,103,384,138)
  for(let i=0;i<48;i++)for(let j=0;j<16;j++){
    const x=643.5+8*i+1.4*Math.sin(32*i+57*j)
    const y=107+8.3*j+1.45*Math.cos(33*i+72*j)
    const intensity=(i*113+j*29+i*j*41)%17
    c.fillStyle=intensity<7?'#905022':'#c68426';c.fillRect(x-2.6,y-2.9,5.2,5.8)
    c.fillStyle=intensity<4?'#f8a735':intensity<10?'#ffde88':'#fff7c3'
    c.fillRect(x-1.25,y-1.69,2.5,3.38)
    if(intensity>13){c.fillRect(x-.42,y-3.5,.84,7);c.fillRect(x-3.5,y-.42,7,.84)}
  }
  c.restore()
}
function draw(c:CanvasRenderingContext2D){
  c.clearRect(0,0,1024,height);sheen(c)
  c.fillStyle='#fff';c.fillRect(0,472,85,40)
  c.fillStyle='#070809';c.fillRect(91,472,85,40)
  c.fillStyle='#fff5e8';c.textAlign='center';c.textBaseline='middle'
  c.font='500 67px Georgia, serif'
  c.shadowColor='#3b2721';c.shadowOffsetX=1;c.shadowOffsetY=4
  const word='YOHO TREASURE ISLAND'
  for(let i=0;i<word.length;i++)c.fillText(word[i],41+49.4*i,49,48)
  c.shadowOffsetX=0;c.shadowOffsetY=0
  for(let j=0;j<8;j++){
    const x=j*128
    const fade=c.createLinearGradient(0,103,0,241)
    for(const [t,rgb] of [[0,'#9b9291'],[.06,'#d0c7bb'],[.28,'#fffefa'],[.83,'#f3f5f8'],[.87,'#b1aeb0'],[1,'#938e8a']] as const)fade.addColorStop(t,rgb)
    c.fillStyle=fade;c.fillRect(x,103,128,138)
    c.fillStyle='#413a3e';c.fillRect(x+1,103,3,138);c.fillRect(x,235,128,4)
    c.fillStyle='#fff';c.fillRect(x+5,106,1,128)
    if(j!==2){
      for(let i=0;i<(j%3===0?23:9);i++){
        c.fillStyle=i%2?'rgba(55,45,42,.066)':'rgba(255,255,240,.08)'
        c.fillRect(x+7+i*4,114,2,102)
      }
    }
    // Independent warm room interiors, blinds and reveals, kept out of
    // the duct bands. There is no light contribution in the daytime.
    const glow=c.createLinearGradient(0,254,0,357)
    glow.addColorStop(0,'#432618');glow.addColorStop(.22,j%2?'#ffebc6':'#ffbf7e')
    glow.addColorStop(.83,'#97634d');glow.addColorStop(1,'#362927')
    c.fillStyle='#0b0a0e';c.fillRect(x,247,128,121)
    c.fillStyle=glow;c.fillRect(x+7,254,114,100)
    c.fillStyle='rgba(26,19,14,.52)'
    c.fillRect(x+7,257,6+j*8,97);c.fillRect(x+113,257,7,97)
    for(let k=0;k<4;k++)c.fillRect(x+13+k*6,257,2,97)
    if(j===0)c.fillRect(x+7,307,114,4)
  }
  arrivalAtlas(c)
  c.fillStyle='#fff';c.font='700 78px "GTAmo UI TC","PingFang TC",sans-serif'
  Array.from('YOHO金銀島酒店').forEach((v,i)=>c.fillText(v,44+i*89,420,82))
  // A dark backing keeps fine strokes antialiased through alphaTest.
  // The shared masthead shadow would otherwise fill small TC counters.
  c.save();c.shadowColor='transparent'
  c.fillStyle='#0a0f16';c.fillRect(208,465,594,48)
  c.fillStyle='#fff6e7';c.font='400 33px "PingFang TC","GTAmo UI TC",sans-serif'
  Array.from('金銀島湖畔廣場').forEach((v,i)=>c.fillText(v,238+38*i,489,35))
  c.font='400 22px "Helvetica Neue",sans-serif';c.fillText('THE LAKESIDE SHOPPES',650,490,278)
  c.restore()
  // A bespoke lake-at-dusk drawing on the recessed road-facing display.
  c.save();c.translate(814,374)
  const sky=c.createLinearGradient(0,0,0,137)
  sky.addColorStop(0,'#062348');sky.addColorStop(.4,'#ce8467');sky.addColorStop(1,'#114452')
  c.fillStyle=sky;c.fillRect(0,0,210,138)
  c.fillStyle='#ffdfa4';c.beginPath();c.arc(111,48,34,0,2*Math.PI);c.fill()
  for(let i=0;i<3;i++){
    c.fillStyle=['#864949','#4e3441','#123342'][i]
    c.beginPath();c.moveTo(0,108)
    for(let x=0;x<=210;x+=3)c.lineTo(x,54+i*14+8*Math.sin(x*.049+i*2.68)+3*Math.sin(x*.098))
    c.lineTo(210,111);c.lineTo(0,111);c.fill()
  }
  for(let i=0;i<12;i++){
    c.fillStyle=i%2?'#6fbcb9':'#f6ae70'
    c.fillRect(67+23*Math.sin(i*7.2),86+i*4,40+19*Math.sin(i*1.5),2)
  }
  c.restore()
}
export function makeYohoAtlas():Texture{
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=height
    const c=canvas.getContext('2d')
    if(c){
      draw(c)
      const t=new CanvasTexture(canvas)
      t.name='南灣湖 · 客房與燈牆';t.colorSpace=SRGBColorSpace;t.anisotropy=4
      let disposed=false
      t.addEventListener('dispose',()=>{disposed=true})
      const fonts=document.fonts,font='700 78px "GTAmo UI TC"'
      if(fonts?.check&&fonts.load&&!fonts.check(font,'金銀島酒店')){
        fonts.load(font,'金銀島酒店').then(faces=>{
          if(!disposed&&faces.length){draw(c);t.needsUpdate=true}
        }).catch(()=>{/* The platform TC face remains available. */})
      }
      return t
    }
  }
  const t=new DataTexture(new Uint8Array([255,255,255,255]),1,1)
  t.needsUpdate=true
  return t
}
type Tile=[number,number,number,number]
const dark:Tile=[126,489,133,498]
export class YohoGlass extends Form{
  private sheets:number[]=[]
  mirror(a:V,b:V,c:V,d:V,hex:number,gain:number,col:number,row:number,lit=false){
    const x=10+(col%50)*20,y=516+(11-row)*20+Math.sin(1.73*col)*1.21,k=(col&7)*128
    this.inset(a,b,c,d,[x,y+1.7,x+20,y+21.7],lit?[k+2,249,k+126,366]:dark,hex,gain)
  }
  pane(a:V,b:V,c:V,d:V,hex:number,gain:number,seed:number,lit=false){
    const j=seed&7,x=(j===2?2:j%3===0?0:1)*128,k=j*128
    this.inset(a,b,c,d,[x+2,104,x+126,240],lit?[k+2,249,k+126,366]:dark,hex,gain)
  }
  inset(a:V,b:V,c:V,d:V,tile:Tile,light:Tile=tile,hex=0xffffff,gain=1){
    const i=this.vertex(a,hex,gain)
    this.vertex(b,hex,gain);this.vertex(c,hex,gain);this.vertex(d,hex,gain)
    this.tri(i,i+1,i+2);this.tri(i,i+2,i+3)
    this.sheets.push(i,...tile,...light)
  }
  geometry(){
    const g=super.geometry(),n=g.attributes.position.count*2
    const uv=new Float32BufferAttribute(new Float32Array(n),2)
    const mask=new Float32BufferAttribute(new Float32Array(n),2)
    for(let j=0;j<n/2;j++){uv.setXY(j,.039,1-491/height);mask.setXY(j,.128,1-491/height)}
    const put=(buffer:Float32BufferAttribute,i:number,j:number)=>{
      const a=this.sheets[j]/1024,b=1-this.sheets[j+1]/height,c=this.sheets[j+2]/1024,d=1-this.sheets[j+3]/height
      buffer.setXY(i,a,d);buffer.setXY(i+1,c,d);buffer.setXY(i+2,c,b);buffer.setXY(i+3,a,b)
    }
    for(let j=0;j<this.sheets.length;j+=9){
      put(uv,this.sheets[j],j+1);put(mask,this.sheets[j],j+5)
    }
    g.setAttribute('uv',uv);g.setAttribute('uv1',mask)
    this.sheets.length=0
    return g
  }
}
