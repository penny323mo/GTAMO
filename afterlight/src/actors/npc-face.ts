import type {Point,Surface} from './mesh.ts'
import {haircut} from './npc-hair.ts'

import {tint,type Wardrobe} from './npc-palette.ts'
const sides=[-1,1] as const
// Jaw taper, cheek width, nose projection, eye height, cant, iris, mouth corners.
const features=[
  [1.035,1.00,.99,.0091,.0018,0x714834,.0010],
  [.81,.97,.79,.0114,.0021,0x733f42,.0023],
  [1.145,1.025,1.12,.0083,-.0006,0x414c5c,.0008],
  [.88,1,.90,.0106,.0023,0x395b53,.0027],
  [.99,.994,1.05,.0094,.0014,0x73462b,.0012],
  [.86,.97,.84,.0108,.0007,0x655046,.0016],
  [1.089,1.012,.96,.0096,-.001,0x544665,.0021],
  [1.118,1.04,1.1,.0092,.0012,0x644233,.0004],
] as const
// Lower jaw, lips, nose, brow and crown are continuous. Allocate more edges
// down the centre of the face than behind the ears.
const angles=[0,4,8.5,14,21,28,36,44,54,65,78,90,115,144,180]
const arc=[...angles,...angles.slice(1,-1).reverse().map(t=>360-t)].map(t=>t*Math.PI/180)
const head=[
  [1.537,.010,.076,.052,0],[1.542,.025,.084,.009,0],[1.553,.041,.089,-.028,0],
  [1.574,.059,.093,-.052,0],[1.591,.069,.095,-.068,0],[1.606,.074,.094,-.079,.0001],
  [1.615,.077,.094,-.084,.0035],[1.621,.079,.094,-.087,.013],
  [1.626,.08,.094,-.089,.0158],[1.639,.082,.094,-.092,.0093],
  [1.653,.083,.093,-.093,.0055],[1.666,.084,.094,-.094,.0024],
  [1.685,.085,.095,-.095,0],[1.711,.084,.092,-.091,0],
  [1.736,.078,.08,-.078,0],[1.756,.055,.055,-.054,0],[1.766,.021,.018,-.022,0],
]

type Front=(x:number,y:number)=>number
function facePlane(rows:Point[][]):Front{
  // Interpolate neighbouring cheek panels at the inlay height.
  const z=(row:Point[],x:number)=>{
    let i=1
    while(i<11&&row[i][0]<x)i++
    const a=row[i-1],b=row[i]
    return a[2]+(b[2]-a[2])*(x-a[0])/(b[0]-a[0])
  }
  return (x,y)=>{
    let j=1
    while(j<rows.length-1&&rows[j][0][1]<y)j++
    const a=rows[j-1],b=rows[j]
    const t=(y-a[0][1])/(b[0][1]-a[0][1])
    return z(a,Math.abs(x))*(1-t)+z(b,Math.abs(x))*t
  }
}

// Short curved inlays follow the cheek tangent. The upper and lower edge
// are independently shaped, unlike a stack of round eyeballs.
function inlay(g:Surface,colour:number,start:number,end:number,n:number,front:Front,
  curve:(u:number)=>[low:number,high:number,relief:number]){
  const edge=(u:number)=>{
    const x=start+u*(end-start),[low,high,d]=curve(u)
    return [[x,low,front(x,low)+d],[x,high,front(x,high)+d]] as const
  }
  let [a,b]=edge(0)
  for(let k=1;k<=n;k++){
    const [c,d]=edge(k/n)
    if(start<end)g.quad(colour,a,c,d,b)
    else g.quad(colour,c,a,b,d)
    a=c;b=d
  }
}
function ellipse(g:Surface,c:number,x:number,y:number,w:number,h:number,depth:number,front:Front,n=7){
  inlay(g,c,x-w,x+w,n,front,u=>{
    const r=h*Math.sqrt(Math.max(.0005,1-(2*u-1)**2))
    return [y-r,y+r,depth]
  })
}
function eyes(g:Surface,s:number,v:Wardrobe,z:Front){
  const [,,,skin,hair,,,style]=v
  const [,,,h,tilt,iris]=features[style]
  const soft=style===1||style===3||style===5||style===6
  const X=.0334,Y=1.655,w=soft?.0198:.0188
  const upper=soft?.0028:.0022
  const kohl=tint(hair,0x1e121a,.67),lower=tint(skin,0x3d1c2a,.58)
  const lid=(u:number,t=2*u-1)=>Y+tilt*t+h*(1-t*t)*.95
  const lash=(u:number,t=2*u-1)=>Y+tilt*t-h*(1-t*t)*.71
  const a=s*(X-w),b=s*(X+w)
  inlay(g,0xfff3df,a,b,10,z,u=>[lash(u)-.00023,lid(u)+.00025,.00135])
  const m=s*(X-.00035),cy=Y+.00085
  ellipse(g,kohl,m,cy,h*.872,h*.94,.00224,z,10)
  ellipse(g,iris,m,cy-.00067,h*.735,h*.76,.00286,z,9)
  ellipse(g,tint(iris,0xedb272,.45),m,cy-h*.48,h*.525,h*.237,.00338,z)
  ellipse(g,0x201923,m,cy+.00075,h*.401,h*.573,.00398,z)
  ellipse(g,0xfffaf1,m-.00247,cy+.00317,.00194,.00197,.00451,z,6)
  ellipse(g,0xf5dcc3,m+.00264,cy-.00353,.0008,.00083,.00464,z,4)
  inlay(g,kohl,a,b,10,z,u=>[lid(u)-.0007,lid(u)+upper*Math.sin(.26+u*2.43),.00435])
  inlay(g,kohl,b-s*.003,b+s*(soft?.0049:.0031),2,z,u=>
    [Y+tilt+.0002+u*.005,Y+tilt+.00412+u*.00122,.0044])
  inlay(g,lower,a+s*.002,b,8,z,u=>{
    const y=lash(.052+u*.948)
    return [y-(.0004+u*.00074),y+.00038,.00345]
  })
  inlay(g,tint(skin,kohl,.34),a+s*.003,b-s*.002,7,z,u=>{
    const y=lid(.085+u*.87)+.0049
    return [y,y+.00072*Math.sin(.12+u*2.92),.0008]
  })
  const brow=tint(hair,0x301920,.32),older=style===2||style===6
  const rise=[.0039,.0021,-.002,.0037,.0043,.0015,-.0011,.0047][style]
  inlay(g,brow,s*.012,s*.059,7,z,u=>{
    const y=1.674+(soft?.0025:0)+Math.sin(u*(older?3.04:2.81))*(older?.0051:.0035)+rise*(u-.31)
    const t=(soft?.0038:.00535)*(.28+.72*Math.sin(.71+u*2.42))
    return [y-t*.45,y+t*.55,.00162]
  })
  if(older)inlay(g,tint(skin,0x754033,.27),s*.027,s*.052,5,z,u=>{
    const y=Y-h-.0034+.0037*u*u
    return [y,y+.00088*Math.sin(.14+u*2.84),.00095]
  })
}

function spectacles(g:Surface,z:Front,style:number){
  const wire=style===5?0x664039:style===6?0x503f56:0x29333a
  const sz=style===5?.0145:style===6?.016:.013
  const weight=style===2?.00163:.00121
  for(const s of sides){
    const path:Point[]=[]
    for(let k=0;k<=16;k++){
      const a=k*Math.PI/8,x=s*(.034+.026*Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.77)
      const y=1.6557+sz*Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.79
      path.push([x,y,.1085-.012*(x/.061)**2])
    }
    g.ribbon(wire,path,[0,0,1],weight,.00095)
    g.ribbon(wire,[[s*.059,1.661,.097],[s*.076,1.661,.084],[s*.088,1.657,.055],
      [s*.091,1.653,.02],[s*.092,1.645,-.004]],[0,1,0],weight,.00142)
    g.tube(0xc79b64,[s*.0565,1.66,.098],[s*.061,1.66,.097],.00175,.0016,5)
  }
  const level=Math.max(.108,z(0,1.66)+.006)
  g.ribbon(wire,[[-.0087,1.66,.108],[0,1.662,level],[.0087,1.66,.108]],[0,0,1],.00124,.0011)
}
export function portrait(g:Surface,palette:Wardrobe){
  const [,,,skin,hair,,,style]=palette
  const [jaw,wide,nose,,,,smile]=features[style]
  const rows=head.map(([y,width,front,rear,bridge])=>arc.map(t=>{
    const mature=style===2||style===6
    const taper=Math.max(0,Math.min(1,(1.617-y)/.066))**(mature?.68:1.25)
    const radius=width*(wide+(jaw-wide)*taper)
    const x=radius*Math.sin(t),c=Math.cos(t),origin=(front+rear)/2
    const depth=(front-rear)/2
    const ridge=c>0?bridge*nose*Math.exp(-((x/(y<1.632?.0102:.0074))**2)):0
    const brow=mature?.0029*Math.exp(-(((y-1.679)/.013)**2))*Math.max(0,c):0
    const chin=[.002,.004,-.003,.005,.0007,.003,.002,-.002][style]*taper
    return [x,y+chin,origin+depth*(c>0?c**.715:c)+ridge+brow] as Point
  }))
  g.sweep(skin,rows)
  const z=facePlane(rows)
  for(const s of sides){
    g.oval(skin,[s*.0825*wide,1.627,.001],[.013,.025,.015],8,4)
    g.oval(tint(skin,0x9a3e37,.32),[s*.087*wide,1.627,.008],[.0068,.015,.0102],7,3)
    eyes(g,s,palette,z)
    ellipse(g,tint(skin,0x5b3026,.48),s*.0056,1.6176,.00196,.00069,.00089,z,5)
  }
  const lip=tint(skin,0x993845,.43),rim=tint(skin,0x4d2028,.78)
  const w=style===3?.0215:.0196
  const seam=(u:number)=>1.591+.00028*Math.cos(4*Math.PI*u)+smile*(2*u-1)**2
  inlay(g,lip,-w,w,10,z,u=>[seam(u)-.0036*Math.sin(Math.PI*u),seam(u)+.0009,.00073])
  inlay(g,rim,-w-.001,w+.001,10,z,u=>[seam(u)-.00074,seam(u)+.00055,.0013])
  ellipse(g,tint(skin,0xffddcb,.46),.001,1.5878,.007,.00081,.00159,z)
  haircut(g,palette)
  if(style===2||style===5||style===6)spectacles(g,z,style)
}
