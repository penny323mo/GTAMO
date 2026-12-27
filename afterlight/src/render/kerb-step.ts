import {walkFloor} from '../world/walks.ts'

// Flat Avenue kerbs are rendered boxes, not collision walls. Store the
// *finished* spans so openings, set-backs and fork cuts stay open to shoes.
export const kerb={half:.07,height:.105,centre:.027}
type Span={x:number;z:number;u:number;v:number;half:number;rx:number;rz:number}
// Heel, ball and toe bounds of the lead trainers in local metres. The
// lateral coordinates mirror with the two feet. Only loaded soles need
// this narrower support polygon; a moving foot has room to clear the lip.
const tread=[[-.023,-.05],[-.006,-.0608],[.002,-.06175],[.014,-.061],[.031,-.056],[.048,.03],[.058,.097],[.049,.146],
  [.032,.181],[.012,.196],[-.009,.197],[-.043,.177],[-.052,.132],[-.041,.086],[-.025,.028],[-.028,-.032]]
export class KerbSteps {
  private spans:Span[]=[]
  add(x:number,z:number,u:number,v:number,length:number){
    const half=length*.5
    this.spans.push({x,z,u,v,half,rx:Math.abs(u)*half+.42,rz:Math.abs(v)*half+.42})
  }
  readonly ground=Object.assign((x:number,z:number)=>walkFloor(x,z),{
    // Rounded sole around the exported heel and toe, in scaled model metres.
    // One height per shoe. A thin upstand must not be fitted as a steep ramp.
    step:(x:number,z:number,yaw:number,size:number,stance:number)=>{
      const a=Math.sin(yaw),b=Math.cos(yaw),cx=x+a*.075*size,cz=z+b*.075*size
      let gap=.065
      for(const k of this.spans){
        const dx=cx-k.x,dz=cz-k.z
        if(Math.abs(dx)>k.rx||Math.abs(dz)>k.rz)continue
        const along=Math.abs(a*k.u+b*k.v),across=Math.abs(a*k.v-b*k.u)
        const du=Math.abs(dx*k.u+dz*k.v)-k.half-.082*size*along
        const dv=Math.abs(dx*k.v-dz*k.u)-kerb.half-.082*size*across
        const shoe=Math.abs(dx*b-dz*a)-k.half*across-kerb.half*along
        const distance=Math.max(du,dv,shoe)-.057*size
        if(!stance){gap=Math.min(gap,distance);continue}
        if(distance>.01)continue
        for(const [l,r] of tread){
          const q=x-k.x+(b*l*stance+a*r)*size,w=z-k.z+(-a*l*stance+b*r)*size
          if(Math.abs(q*k.u+w*k.v)<=k.half&&Math.abs(q*k.v-w*k.u)<=kerb.half)
            return kerb.centre+kerb.height*.5-.006*size
        }
      }
      const t=1-Math.max(0,gap)/.065
      return (kerb.centre+kerb.height*.5)*t*t*(3-2*t)
    }
  })
}
