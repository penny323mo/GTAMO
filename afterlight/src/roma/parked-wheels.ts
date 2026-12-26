import type {Axles} from './curb-axles.ts'
import {type Point,type Rail,Loft,pi,tau,tyre,dark,seal,metal,satin,chrome,alloy,silver,under,rubber} from './parked-geometry.ts'

/** A section through the tread, bead and two lips of a pressed rim. */
export function wheel(g:Loft,x:number,z:number,r:number,width:number,variant:number,motor=false,rig?:Axles){
 let jaw=g
 if(rig){
   g=new Loft(2);jaw=new Loft(2)
   rig.wheels.push({x,r,z,tyre:g,jaw})
 }
 const n=g.count(10,16,32),half=width*.5
 const upper=r-.0002
 const ring=(ink:number,profile:[number,number][],close=false,segments=n)=>{
   const rails:Rail[]=profile.map(([o,rad])=>[x+o*half,rad*r,rad*r,upper,z])
   g.shell(ink,'x',rails,segments,1,close)
 }
 const inner=motor?.64:.665
 if(g.fine)ring(tyre,[[-.92,inner],[-1,.78],[-1.015,.865],[-.946,.95],[-.81,.995],[-.63,1],[.63,1],[.81,.995],[.946,.95],[1.015,.865],[1,.78],[.92,inner]])
 else if(g.mid)ring(tyre,[[-.98,inner],[-1,.91],[-.73,1],[.73,1],[1,.91],[.98,inner]])
 else ring(tyre,[[-1,inner],[-.85,1],[.85,1],[1,inner]])
 if(g.fine){
   for(const a of [-.42,-.1,.18,.46])ring(rubber(0x0a0d12),[[a-.031,1.001],[a+.031,1.001]])
 }
 const count=motor?5:variant?7:5
 const ink=variant?satin(0x71808b):metal(0xcdd3d6)
 for(const s of motor?[-1,1]:[Math.sign(x)]){
   const d=(t:number)=>x+half*s*t
   const spoke=(u:number,t:number,offset=0):Point=>[d(.924+.066*t+.035*Math.sin(pi*t)),upper+Math.sin(u+offset)*t*r,z+Math.cos(u+offset)*t*r]
   if(!g.mid){
     ring(alloy,[[s,inner],[s*1.005,.455]])
     ring(dark,[[s*1.005,.455],[s*1.018,.215]])
     ring(silver,[[s*1.018,.215],[s*1.026,.006]])
     continue
   }
   if(!motor||s>0)ring(under,[[motor?-.985:-s*.68,inner],[s*.985,inner]])
   ring(silver,[[s*.964,inner+.025],[s*1.007,inner],[s*1.019,inner-.035],[s*.976,inner-.058]])
   // Contiguous annular faces. Solid caps hidden behind the hub and caliper
   // never contribute to the exposed disc, even when the wheel is backlit.
   if(!motor)ring(dark,[[s*.41,inner],[s*.411,.437]])
   ring(satin(0x5a6268),[[s*.68,.482],[s*.75,.482],[s*.75,.25]],false,g.count(10,14,24))
   ring(satin(0x343c45),[[s*.755,.258],[s*.764,.165]],false,12)
   if(g.fine){
    ring(rubber(0x252931),[[s*1.016,.803],[s*1.019,.813]])
    ring(rubber(0x20242b),[[s*1.014,.9],[s*1.003,.914]])
    ring(metal(0x959fa9),[[s*.753,.453],[s*.756,.468]],false,24)
    jaw.pad(satin(variant?0x9d3627:0x696d71),[d(.789),upper+.023,z+.367*r],[.045,r*.455,r*.196],.26,9)
    for(let j=0;j<12;j++){
      const a=j*tau/12
      const cy=upper+Math.cos(a)*.394*r,cz=z+Math.sin(a)*.394*r
      g.grid(0x282e34,5,1,(u,v)=>{
        const r=.004-v*.00392
        return [d(.772-v*.008),cy+r*Math.cos(tau*u),cz+r*Math.sin(tau*u)]
      },true)
    }
   }
   for(let i=0;i<count;i++){
     const a=tau*i/count+(s>0?0:.08)
     const k=motor?.24:variant?-.098:.086
     const r0=motor?.11:.138,r1=inner-.044
     // A bevelled, twisted fan with open spaces for the disc and calliper.
     g.grid(ink,g.fine?3:2,g.fine?3:1,(u,v)=>{
       const rad=r0+(r1-r0)*v
       const width=(.227-v*.134)*(motor?.78:variant?.81:1)
       const p=spoke(a,rad,k*v+(u-.5)*width*2)
       p[0]+=s*half*(.026+.053*Math.sin(pi*u))
       return p
     })
     if(g.fine){
       g.rod(chrome,spoke(a,.194,-.078),spoke(a,r1,k-.066),.007,.004,5)
       if(!motor && !variant)g.rod(silver,spoke(a,.25,.052),spoke(a,r1,k+.255),.011,.007,6)
       const p=spoke(a,.12);p[0]=d(1.104)
       g.shell(satin(0xe5e6e3),'x',[[d(1.067),.008,.008,p[1],p[2]],[d(1.125),.006,.006,p[1],p[2]]],6,1,true)
     }
   }
   ring(ink,[[s*.722,.204],[s*1.057,.19],[s*1.093,.14]],true,g.count(8,10,16))
   ring(seal,[[s*1.1,.095],[s*1.113,.092],[s*1.113,.001]],false,12)
   if(g.fine)ring(chrome,[[s*1.116,.092],[s*1.121,.08]],false,14)
 }
}
