import {Mesh} from 'three'
import {Form,tau,type V} from './furnish-form.ts'
import {edge,locate,type Edge,type Batch} from './sightline-kit.ts'

const alabaster=0xeeeae0,silver=0xc9cace,graphite=0x303644
export function mount(b:Batch,f:Form,name:string,glass=false){
  // Use separate material keys so vertex colours never tint the shared batch.
  const material=b.lib.material('sands',glass?'aurum':'alloy',glass?0xfefdfc:0xfefefe)
  material.vertexColors=true
  const mesh=new Mesh(f.geometry(),material)
  mesh.name='sands:'+name;mesh.receiveShadow=true
  b.group.add(mesh)
}

export function glazing(g:Form,x:number,z:number,r:number,low:number,high:number,n:number,rows:number){
  // Each pane has narrow joints, a dark return and a pale upper bevel.
  for(let i=0;i<n;i++){
    const p=(i:number,y:number,radius:number):V=>[x+Math.cos(tau*i/n)*radius,y,z+Math.sin(tau*i/n)*radius]
    g.quad(p(i,low,r-.08),p(i,high,r-.08),p(i+1,high,r-.08),p(i+1,low,r-.08),0x493822)
    for(let j=0;j<rows;j++){
      const a=low+j*(high-low)/rows+.022,h=low+(j+1)*(high-low)/rows-.022
      const t=.73+.19*j/rows+.141*Math.sin(i*.43)+.092*Math.sin(i*34.19+j*.92)
      const side=.73+.45*Math.sin(i*.23)**2
      const dim=t*side*(j<Math.round(3.2+Math.sin(i*.61)*1.32)?.75:1),bright=dim*1.12
      const v=g.vertex(p(i+.012,a,r),0xe3ad4a,dim)
      g.vertex(p(i+.012,h,r),0xffd575,bright)
      g.vertex(p(i+.988,h,r),0xf8cf75,bright)
      g.vertex(p(i+.988,a,r),0xd6a047,dim)
      g.tri(v,v+1,v+2);g.tri(v,v+2,v+3)
    }
  }
}

export function monteCarlo(glass:Form,trim:Form){
  const x=362.34,z=-252.55
  glazing(glass,x,z,20.8,6.35,51.46,52,16)
  trim.column(x,z,[[5.35,20.65],[5.57,20.82],[6.35,20.82]],alabaster,52)
  trim.column(x,z,[[51.46,20.93],[52.17,21.11],[52.21,21.8],[53.96,26.56],[54.5,26.98]],silver,52)
  trim.column(x,z,[[54.52,26.98],[54.84,26.87]],graphite,52)
  trim.column(x,z,[[54.84,26.87],[55.02,26.32],[55.08,13.6]],alabaster,52)
  for(let i=0;i<16;i++){
    const p=(a:number,h:number):V=>[x+12.2*Math.cos(tau*a/16),h,z+12.2*Math.sin(tau*a/16)]
    trim.pipe(p(i,55),p(i,60.51),.41,.36,silver,6)
    trim.pipe(p(i,55),p(i+.5,58.36),.19,.19,graphite,5)
    trim.pipe(p(i+.5,58.36),p(i+1,55),.19,.19,graphite,5)
    trim.pipe(p(i,58.36),p(i+1,58.36),.42,.42,alabaster,6)
  }
  trim.column(x,z,[[60.25,12.63],[61.17,16.51],[61.53,16.72],[61.8,15.83]],silver,48)
}
// Slightly staggered mullions, glazing stops and two-tone reflections. A
// joint belongs to the wall, so it remains stable when viewed obliquely.
export function curtain(g:Form,near:Batch,f:Edge,bottom:number,top:number,out:number){
  const n=Math.ceil(f.l/2.17),rows=Math.ceil((top-bottom)/2.68)
  const begin=f.l/n
  for(let i=0;i<n;i++){
    const x=i*begin
    const depth=out+.036*Math.sin(i*1.82)
    const p=(along:number,y:number):V=>{
      const [a,b]=locate(f,along,depth)
      return [a,y,b]
    }
    const glint=.79+.24*Math.cos(i*.51)+.119*Math.sin(i*3.62)
    const shade=.29+.07*(i%4)+.09*Math.sin(i*.73)
    for(let j=0;j<rows;j++){
      const low=bottom+(top-bottom)*j/rows+.035,high=bottom+(top-bottom)*(j+1)/rows-.035
      const a=j/rows,h=(j+1)/rows
      const gain=(t:number)=>glint*(.46+.57*t+.365*Math.exp(-45*(t-.44)**2))*(t<shade?.67:1)
      const k=g.vertex(p(x+.035,low),0xeab455,gain(a))
      g.vertex(p(x+begin-.035,low),0xe7b45c,gain(a))
      g.vertex(p(x+begin-.035,high),0xffda7a,gain(h))
      g.vertex(p(x+.035,high),0xfada83,gain(h))
      g.tri(k,k+1,k+2);g.tri(k,k+2,k+3)
    }
    near.panel(f,x,(bottom+top)/2,out+.072,.105,top-bottom,.169,0x624d2b,'alloy')
  }
  for(let i=1;i<rows;i++)near.panel(f,f.l/2,bottom+i*(top-bottom)/rows,out+.04,f.l,.057,.1,0x96713e,'alloy')
}
export function reflectedFronts(glass:Form,near:Batch){
  for(const f of [
    edge([269.82,-205.72],[271.37,-140.44]),
    edge([280.13,-111.79],[278.4,-75.23]),
    edge([278.4,-75.23],[279.49,-63.21]),
    edge([279.49,-63.21],[288.09,-55.03]),
    edge([288.09,-55.03],[306.06,-37.9]),
    edge([279.01,-260.76],[275.29,-228.46]),
  ])curtain(glass,near,f,7.84,29.78,.292)
  curtain(glass,near,edge([339,-261.7],[279,-260.73]),6.67,44.33,.43)
}
