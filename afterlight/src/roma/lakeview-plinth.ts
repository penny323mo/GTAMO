import {Form,type V} from './furnish-form.ts'
import {plinth} from './lakeview-profile.ts'

const graphite=0x36383a,limestone=0xb8afa3,pewter=0x716b68,slate=0x364e60
const {edges,at,cap}=plinth
const base=11.92,top=15.24
export function arcade(shell:Form,glass:Form,metal:Form,fine:Form){
  for(let i=0;i<edges.length;i++){
    const {n}=edges[i],next=(i+1)%edges.length
    const corner=i===0||i>=22||i===13||i===14||i===15||i===16
    const rear=i>=1&&i<11
    function p(t:number,y:number,d:number):V{
      const [x,,z]=at(i,y,d),[a,,b]=at(next,y,d)
      return [x+(a-x)*t,y,z+(b-z)*t]
    }
    function panel(f:Form,l:number,r:number,b:number,h:number,d:number,c:number,gain=1){
      f.quad(p(l,b,d),p(r,b,d),p(r,h,d),p(l,h,d),c,gain)
    }
    function pier(f:Form,l:number,r:number,b:number,h:number,d:number,k:number,c:number){
      panel(f,l,r,b,h,d,c)
      f.quad(p(l,b,k),p(l,b,d),p(l,h,d),p(l,h,k),c,.62)
      f.quad(p(r,b,d),p(r,b,k),p(r,h,k),p(r,h,d),c,.72)
      f.quad(p(l,h,d),p(r,h,d),p(r,h,k),p(l,h,k),c,1.04)
      if(b>0)f.quad(p(l,b,k),p(r,b,k),p(r,b,d),p(l,b,d),c,.62)
    }
    // The shadow below the horizontal ceramic fascia is continuous.
    panel(shell,0,1,base,top,.18,0x48667b)
    shell.quad(p(0,base,1.24),p(1,base,1.24),p(1,base,.18),p(0,base,.18),0x594c40)
    for(let j=0;j<5;j++){
      const y=base+j*(top-base)/5
      panel(shell,0,1,y,y+.084,.046,0x172332)
      metal.quad(p(0,y,.18),p(1,y,.18),p(1,y,.046),p(0,y,.046),slate)
      panel(metal,0,1,y+.084,y+.127,.062,0x7e94a2)
    }
    const count=Math.max(1,Math.round(n/(corner?3.07:rear?4.86:2.68)))
    const w=(corner?.214:rear?.42:.46)/n
    for(let j=0;j<count;j++){
      const l=j/count,r=(j+1)/count,a=l+w,b=r-w,m=(a+b)*.5
      const door=corner&&(i===14||i===22)&&j===Math.floor(count/2)
      const vent=!corner&&(i===18||i===19||i===20||i===11&&(j<4||j>12)||rear&&j%3===1)
      const frame=corner?limestone:pewter
      pier(shell,l,a,0,base,.076,.94,frame)
      pier(shell,b,r,0,base,.076,.94,frame)
      panel(metal,l,l+.066/n,0,base,.056,graphite)
      if(corner){
        const s=door?.98:.71
        panel(glass,a,b,.04,3.66,s,door?0x627783:0x3c464c)
        panel(glass,a,b,3.66,5.86,s,0x91bcbb)
        panel(glass,a,b,5.86,base,s,j%3===2?0x657e80:0x617478)
        panel(metal,a,b,3.53,3.71,s-.092,graphite)
        panel(metal,a,b,5.84,5.91,s-.084,0xa3a4a2)
        for(const t of [a,m,b])pier(metal,t-.034/n,t+.034/n,.02,base,s-.11,s,graphite)
        // Opaque slatted privacy screens behind the unbranded ground bays.
        // Slender brass reveals catch the light at walking distance.
        const pitch=(b-a)/16
        for(let f=1;f<16;f++){
          const x=a+pitch*f
          panel(fine,x,x+.033/n,6.14,11.7,s-.025,f%4?0x859492:0x40494b)
          if(!door)panel(fine,x,x+.059/n,.27,3.39,s-.027,f%5?0x272c33:0x596364)
        }
        for(const h of [3.32,5.88,8.67,11.62]){
          panel(fine,a,b,h,h+.046,s-.14,0xb7b2a4)
          panel(fine,a,b,h-.064,h,s-.12,graphite)
        }
        for(const t of [a,b])panel(fine,t-.016/n,t+.016/n,.39,base-.2,.052,0xd1c9b8)
        if(!door&&j%2===0){
          // A narrow return and sill above the frosted mezzanine glass.
          pier(fine,a,b,6,6.06,s-.18,s,0x969487)
          for(const sign of [-1,1]){
            const x=m+sign*.16/n
            fine.pipe(p(x,7.28,s-.18),p(x,8.68,s-.18),.008,.008,0x756650,4,false)
            fine.pipe(p(x,7.16,s-.18),p(x,7.31,s-.18),.104,.054,0xffdfac,6)
          }
        }
        if(door){
          for(const side of [-1,1]){
            const t=m+side*.17/n
            fine.pipe(p(t,.78,s-.26),p(t,1.76,s-.26),.026,.026,0xb5ac93,6)
            for(const h of [.88,1.67])fine.pipe(p(t,h,s-.26),p(t,h,s-.1),.023,.023,0xafa68f,6,false)
          }
          // Separate paired leaves and the threshold inside the stone portal.
          for(const x of [a,m,b])pier(fine,x-.031/n,x+.031/n,.1,3.36,s-.19,s-.1,0x99876b)
          for(const y of [.12,1.26,3.28])panel(fine,a,b,y,y+.048,s-.202,0xbdaf95)
          pier(metal,a,b,3.34,3.51,.22,s,0x554f48)
          panel(fine,a,b,3.36,3.395,.209,0xe3ceac)
          fine.quad(p(a,.042,.11),p(b,.042,.11),p(b,.042,s),p(a,.042,s),0x807b70)
        }
      }else{
        // The side facing the bus stop alternates stone bays and dark
        // grilles. Leave the unsurveyed court free of invented retail.
        panel(shell,a,b,0,base,.41,vent?0x1a262b:0x534c49)
        if(vent){
          for(let k=1;k<8;k++){
            const t=a+(b-a)*k/8
            pier(fine,t-.026/n,t+.026/n,.14,base,.32,.41,0x393d40)
          }
        }else{
          for(const h of [1.52,3.12,4.73,6.34,7.95,9.56,11.17]){
            panel(fine,a,b,h,h+.034,.38,graphite)
            if(rear)panel(fine,a,b,h+.034,h+.062,.39,0x7a746d)
          }
          if(rear){
            pier(metal,a,b,3.14,3.32,.14,.4,0x736e68)
            panel(metal,a,b,3.32,4.72,.32,0x2f3738)
            for(let k=0;k<9;k++)panel(fine,a,b,3.39+k*.145,3.43+k*.145,.29,0x676e6e)
          }
        }
      }
      if(!door)pier(metal,a,b,0,.28,.095,corner?.72:.42,graphite)
      else panel(shell,a,b,0,.04,.78,pewter)
      for(const h of [.36,3.18,6,8.82,11.64])panel(fine,l,a,h,h+.023,.055,0x554d46)
      for(let k=0;k<2;k++){
        const x=l+(r-l)*(.28+.5*k)
        panel(fine,x,x+.029/n,base+.04,top,.151,slate)
      }
    }
  }
  cap(shell,top,()=>.18,0x788793,true)
}
