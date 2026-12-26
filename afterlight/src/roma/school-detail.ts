/** Angled airfoils, projecting ventilation racks and individually divided windows. */
import {Face,localGrade} from './hang-kei-kit.ts'
import {sample,tint} from './hang-kei-surfaces.ts'

export const terra=0xe49360
export const joints=0x9f5936
export const silver=0xbbc4c4
export const warm=0xebe9e1
export const graphite=0x5b5958
export const slate=0x838079
export const bronze=0x938e80
export const slot=0x282e2f
const half=Math.PI/2
const hues=[0x91aca7,0x9eb8ae,0x739f9c,0xb0bfb0,0x709997,0x8da99f,0x849e8c]
const glass=[0x5d8283,0x65847c,0x5f7981,0x608484,0x5c7c7e,0x728681]
const blue=[0x64add0,0x6babc4,0x4f8ea4,0x72aabd,0x638ca7,0x8dbac6]
export function nameplate(f:Face,u:number,y:number,d:number,w:number,h:number,zh:string,pt:string,ink:number){
  f.glyph(u+.012,y-.017,d+.024,w,h,{zh,pt,ink:0x252726})
  f.glyph(u,y,d+.058,w,h,{zh,pt,ink})
}
export function clay(f:Face,a:number,b:number,lo:number,hi:number,d=0,tone=terra){
  if(b-a<.0001||hi-lo<.0001)return
  const g=f.owner.sheet('tile')
  // The orange ceramic mosaic is roughly half the pitch of the estate's porcelain.
  const x=f.point((a+b)/2,0,0)[0]
  const pitch=x>44.3&&x<65.6&&hi<=6.44?1.223:.912
  // The grout stays continuous across cuts. The slower change in reflected
  // light belongs to the elevation, so it must not repeat with the tile map.
  const stops=[lo,...[.34,.68,1.38,2.68,4.88,8.9,14.5,20.1].filter(y=>y>lo+.01&&y<hi-.01),hi]
  const columns=Math.ceil((b-a)/1.47)
  const exposure=(u:number,y:number)=>{
    const side=Math.sin(.674*u+f.x)*.033+Math.cos(.241*u+f.z)*.028
    const splash=.261+.105*sample(Math.round(u*17))
    return .967+side-.247*Math.exp(-y/4.81)-splash*Math.exp(-y/.54)
  }
  for(let i=0;i<columns;i++){
    const p=a+(b-a)*i/columns,q=a+(b-a)*(i+1)/columns
    for(let j=1;j<stops.length;j++){
      const bottom=stops[j-1],top=stops[j]
      g.add(f.point(p,bottom,d),f.point(q,bottom,d),f.point(q,top,d),f.point(p,top,d),
        tone,[p/pitch,bottom/pitch,q/pitch,top/pitch],
        [exposure(p,bottom),exposure(q,bottom),exposure(q,top),exposure(p,top)])
    }
  }
}
export function block(f:Face,a:number,b:number,lo:number,hi:number,front:number,depth:number,color:number){
  if(b-a<.0001||hi-lo<.0001)return
  f.part('stone',(a+b)/2,(lo+hi)/2,front-depth/2,b-a,hi-lo,depth,color)
}
export function slab(f:Face,a:number,b:number,lo:number,hi:number,d=0,tone=slate,course=1.01){
  if(b-a<.02||hi-lo<.02)return
  f.plane('trim',a,b,lo,hi,d-.019,tint(tone,.43))
  const m=Math.max(1,Math.round((b-a)/(course*1.16))),n=Math.max(1,Math.round((hi-lo)/course))
  const w=(b-a)/m,h=(hi-lo)/n
  for(let i=0;i<m;i++)for(let j=0;j<n;j++){
    const u=a+(i+.5)*w,y=lo+(j+.5)*h,id=Math.floor(739*u+777*y)
    const fade=(lo<.21&&j===0?.89:1)*(.949+.105*sample(id))
    f.part('stone',u,y,d-.041+.001*sample(id+22),w-.013,h-.013,.082,tint(tone,fade))
  }
}
export function rail(f:Face,a:number,b:number,y:number,d:number,h:number,depth:number,col:number,range=0){
  f.part('sash',(a+b)/2,y,d,h,b-a,depth,col,range,half)
}
export function fins(f:Face,a:number,b:number,lo:number,hi:number,d:number,pitch=.155,depth=.188,caged=true,range=0){
  const w=b-a,h=hi-lo,u=(a+b)/2,y=(lo+hi)/2,n=Math.max(2,Math.round(h/pitch))
  if(caged){
    f.part('metal',u,y,d-depth*.5-.041,w,h,.058,0x42484a,range)
    for(const x of [a,b])f.part('metal',x,y,d,.053,h+.058,depth+.069,0x858c90,range)
    for(const t of [lo,hi])f.part('metal',u,t,d,w+.06,.042,depth+.043,0xa1a6a6,range)
  }
  for(let j=1;j<Math.ceil(w/1.38);j++){
    const t=a+w*j/Math.ceil(w/1.38)
    f.part('metal',t,y,d-depth*.38,.035,h,.063,0x707678,range)
  }
  for(let i=0;i<n;i++){
    const k=lo+h*(i+.48)/n
    f.part('metal',u,k,d,w-.017,.034,depth,tint(silver,.88+sample(931+i)*.2),range,0,.206)
  }
}
export function grate(f:Face,a:number,b:number,lo:number,hi:number,d:number){
  f.reveal(a,b,lo,hi,d,d-.23,0x9c9b93)
  fins(f,a+.03,b-.03,lo+.035,hi-.035,d-.080,.085,.119)
  for(const x of [a+.073,b-.073])for(const y of [lo+.061,hi-.061]){
    f.part('pipe',x,y,d-.006,.016,.016,.016,slot,10,0,half)
  }
}
type Kind='class'|'corner'|'blue'|'slot'|'loft'|'back'
export function windows(f:Face,a:number,b:number,lo:number,hi:number,d:number,n:number,key:number,kind:Kind='class'){
  const u=(a+b)/2,y=(lo+hi)/2,w=b-a,h=hi-lo
  const small=kind==='slot',back=kind==='back'
  const main=kind==='blue'
  const pale=kind==='corner'
  const color=main?0xd1d5d2:small?0xb9c1b8:pale?0x998d78:0xb1b7ae
  const framing=small?.039:main?.046:.049
  const palette=main?blue:pale||kind==='loft'?hues:glass
  const cell=w/n
  const head=hi-Math.min(.47,h*.33),low=lo+Math.min(h*.275,.64)
  // Separate the reflective outer glass from the room beyond. The return
  // stays visible at grazing angles and the shades sit behind the glass.
  // A projecting box on the western return has a shallow
  // return. Its backing must still stand proud of the orange wall.
  const depth=back?0:small?.227:pale&&d>0?.103:pale?.294:.397
  if(!back)f.reveal(a,b,lo,hi,d-.009,d-depth-.015,small?0x52615c:0x4b5859)
  let glint=false
  for(let i=0;i<n;i++){
    const id=key*37+i
    const x=a+(i+.5)*cell
    const glow=!small&&sample(13*key+77)>.895
    glint||=glow
    const closed=!small&&sample(id+102)>.69
    const tinted=palette[Math.floor(sample(id+9)*palette.length)]
    const dye=tint(tinted,closed?1.24:small?.77:.78+.31*sample(id+299))
    f.part(glow?'life':'pane',x,y,d-depth-.012,cell+.001,h,.012,dye)
    if(small&&(i===0||i===n-1)&&sample(id+71)>.38){
      const from=x-cell*.5+.047,to=x+cell*.5-.047
      fins(f,from,to,lo+.038,hi-.038,d-.111,.078,.079,true,33)
    }
    if(!back&&!small){
      if(closed){
        const width=cell*(.41+sample(id+93)*.5),edge=(i%2===0?1:-1)
        const mid=x+edge*.5*(cell-width)
        const folds=Math.max(4,Math.round(width*7))
        for(let j=0;j<folds;j++){
          const t=mid+width*((j+.5)/folds-.5)
          const v=tint(0xb5c8bb,.47+.16*sample(j+824)+Math.sin(j*2.95)*.103)
          f.part('curtain',t,y,d-.127+.019*Math.cos(3.13*j),width/folds+.003,h-.036,.035,v,36,0,.002)
        }
      }
      if(!pale&&sample(773+id)>.697){
        const angle=.175+.246*sample(id+31)
        const height=hi-head
        f.part('pane',x,(hi+head)/2,d+.018+Math.sin(angle)*height*.5,cell-.061,height*.91,.013,0x536f75,44,0,-angle)
        rail(f,x-cell*.5+.019,x+cell*.5-.019,head+.025,d+.024+Math.sin(angle)*height,.038,.041,0xa6adaa,44)
      }
      if((main||pale)&&(i===0||i===n-1)&&sample(key+295)>.34){
        const size=Math.min(cell*.78,.356)
        f.part('metal',x,hi-.239,d+.013,size+.057,size+.031,.072,0xb6b3a7,46)
        f.part('fan',x,hi-.239,d+.054,size,size,.012,0xd1d0c7,46)
      }
    }
  }
  if(!back)f.pane(u,y,d+.024,w-.014,h-.025,glint?0xc1bec0:main?0x94ccf1:pale?0x9bbab7:0x83bac6)
  for(let i=0;i<=n;i++){
    const x=a+i*cell
    f.part('sash',x,y,d+.055,i===0||i===n?framing*1.35:framing,h+.037,.095,color)
    if(!back&&!small)f.part('sash',x+.03,y,d+.033,.016,h,.055,0x484e4f,38)
  }
  for(const k of [lo,hi])rail(f,a-.031,b+.031,k,d+.049,framing*1.18,.1,color)
  if(!back&&!small){
    rail(f,a,b,head,d+.052,.046,.102,color)
    if(pale||main||kind==='loft'||sample(key*5)>.57)rail(f,a,b,low,d+.049,.04,.095,color)
  }else if(small&&h>.55)rail(f,a,b,y+.048,d+.045,.036,.074,color)
  if(!back){
    // Model the backing gasket separately from brushed aluminium. Broad
    // heads keep their occlusion when the sun turns away from this facade.
    rail(f,a,b,hi-.052,d+.064,.028,.061,0x343c3d,46)
    f.wash(a,b,Math.max(lo,hi-(small?.274:.643)),hi,d+.037,'shadow',.66)
    if(pale||small)f.wash(a,b,lo,hi,d+.041,'edge',.58)
  }
}
export function sill(f:Face,a:number,b:number,y:number,d:number,cap:number,h=.079){
  f.part('stone',(a+b)/2,y,d-.067,b-a,h,.29,cap)
  rail(f,a,b,y-h*.5,d+.061,.021,.027,tint(cap,.48),45)
}
export function drain(f:Face,x:number,lo:number,hi:number,d:number,col=0x9c9e9a){
  f.part('pipe',x,(lo+hi)/2,d,.076,hi-lo,.076,col)
  for(let y=lo+.33;y<hi;y+=2.26){
    f.part('pipe',x,y,d,.091,.065,.091,0x666b69,40)
    f.part('metal',x,y,d-.064,.042,.057,.083,col,40)
  }
}
export function dampCourse(f:Face,a:number,b:number,d=0){
  const low=localGrade+.03,hi=low+.91
  // Rain splash darkens the base of the wall, fading upward without a hard, horizontal cutoff.
  const n=Math.max(1,Math.round((b-a)/3.87))
  for(let i=0;i<n;i++){
    const p=a+i*(b-a)/n,q=a+(i+1)*(b-a)/n
    const y=hi-.266*sample(Math.floor(171*p+12))
    f.owner.sheet('shade').add(f.point(p,low,d+.009),f.point(q,low,d+.009),
      f.point(q,y,d+.009),f.point(p,y,d+.009),0x423425,
      [.008,.943,.492,.505],[.44,.49,.89,.96])
  }
  f.contact(a,b,localGrade+.003,d-.029,d+.405)
  // Recess the toe behind split granite blocks and shed rain across a
  // continuous bevel. Keep the toe clear of pavement and entrance openings.
  const plinth=localGrade+.056,shoulder=localGrade+.172,top=localGrade+.204
  const pieces=Math.max(1,Math.round((b-a)/1.367)),step=(b-a)/pieces
  f.plane('trim',a,b,localGrade,shoulder,d+.015,0x423d37)
  for(let i=0;i<pieces;i++){
    const x=a+step*i
    block(f,x+.004,x+step-.004,plinth,shoulder,d+.052,.073,
      tint(0x807a71,.81+.21*sample(Math.floor(x*79))))
  }
  f.owner.sheet('trim').add(f.point(a,shoulder,d+.052),f.point(b,shoulder,d+.052),
    f.point(b,top,d+.005),f.point(a,top,d+.005),0x978e7e,undefined,[1,.95,.69,.74])
}
