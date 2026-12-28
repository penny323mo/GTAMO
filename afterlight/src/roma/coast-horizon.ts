import {cartOutlines} from './coast-carts.ts'
import type {CoastKit,Forms,XYZ} from './coast-kit.ts'
import {court,gateball,roller,play,smallPlay,park} from './coast-survey.ts'
import type {Point} from '../world/types.ts'

/** All intermediate buildings and equipment share one indexed batch. Each slice
 * is displayed only while its matching detailed group is out of view. */
export function horizon(k:CoastKit,lots:Map<number,Point[]>){
  k.zone('shoreline-outline',43,299,590,b=>{
    b.proxy('seawall',()=>b.slab([...park.slice(1,18),[221.02,248.44],[-137.9,248.44]],-.035,.003,0xbeb7ac))
    for(const [id,p] of lots){
      if(id===231068755)continue
      b.proxy(String(id),()=>{
        if(id>=1024726904&&id<=1024726907){
          const x=p.reduce((s,a)=>s+a[0],0)/p.length,z=p.reduce((s,a)=>s+a[1],0)/p.length
          b.rod([x,0,z],[x,4.88,z],.12,0xc3c1be,'stone',4)
          for(let j=0;j<p.length;j++){
            const a=p[j],d=p[(j+1)%p.length]
            b.quad([a[0],3.59,a[1]],[d[0],3.77,d[1]],[x+.06,4.66,z],[x-.06,4.66,z],0xf8f7ed)
          }
        }else{
          const y=id===346900285?8.5:id===376509790?4.26:3.45
          b.slab(p,.01,y-.37,id===1024726900?0xefece2:0x4a6362)
          b.slab(p,y-.37,y,0xece6da)
        }
      })
    }
    b.proxy('slides',()=>{
      b.slab(play,.015,.023,0xb9805c)
      for(const x of [-105,-91,-78,-64,-52]){
        const h=x===-91?6.31:5.44
        for(const s of [-1,1])b.rod([x+s*1.63,0,268],[x+s,h,268],.11,0x447358,'stone',4)
        b.rod([x,h-1.19,268],[x,h+1.16,268],1.4,0xc6945b,'stone',6,1.84)
        b.rod([x,h+1.16,268],[x,h+1.53,268],1.92,0x654239,'stone',6,.035)
        const line:XYZ[]=[[x,h,268.25],[x-1.76,h-.22,270.89],[x-3.86,h*.53,273.82],[x-5.34,.69,275.29]]
        b.line(line,.5,x===-91?0x355b9e:0x97a366,'stone',6)
      }
      b.rod([-105,5.48,268],[-51,5.48,268],.53,0x774835,'stone',6)
      for(const x of [-31,-18,-3.5])b.rod([x,.02,270],[x,4.66,270],2.24,0x9d6951,'stone',7,.11)
    })
    b.proxy('bumper',()=>{
      b.box(47.02,.022,271.71,32.31,.031,17.63,0x96928a)
      b.box(47.02,3.2,260.16,31.93,.21,3.24,0x49423a)
      for(const x of [31,41,52,63])b.rod([x,0,260.16],[x,3.2,260.16],.11,0x3e3833,'stone',4)
    })
    b.proxy('play',()=>{
      b.slab(smallPlay,.01,.028,0x80aa93)
      for(const x of [76,91]){
        b.rod([x-3.23,3,273],[x+3.23,3,273],.105,0x235f68,'stone',5)
        for(const s of [-1,1])b.rod([x+s*3.2,0,271.7],[x+s*3,3,273],.11,0x43937e,'stone',4)
      }
    })
    b.proxy('gateball',()=>b.slab(gateball,.01,.038,0x57935f))
    b.proxy('roller',()=>b.slab(roller,.01,.038,0x80a7b9))
    b.proxy('ball',()=>{
      b.slab(court,.01,.038,0x4c907b)
      for(let i=0;i<4;i++){
        const [x,z]=court[i],[xx,zz]=court[(i+1)%4]
        b.rod([x,.05,z],[x,3.56,z],.067,0x275b59,'stone',4)
        b.rod([x,3.56,z],[xx,3.56,zz],.067,0x275b59,'stone',4)
      }
    })
    b.proxy('pier',()=>b.box(163.8,-.067,276.79,3.57,.194,40.7,0xab8a69))
    b.proxy('tram',()=>{
      b.box(117,.74,252.61,5.4,1.04,2.02,0xf29e22)
      b.box(117,1.87,252.61,5.24,1.24,1.97,0x18363a)
      b.box(117,2.59,252.61,5.47,.27,2.13,0xfbf3da)
    })
    b.proxy('star',()=>{
      b.box(218.89,-.054,372.19,20.67,.125,159.41,0xb7b0a4)
      cartOutlines(b)
      b.box(223.7,1.29,398,2.88,2.45,5.67,0x19555a)
      b.rod([223.7,2.53,395.16],[223.7,2.53,400.84],1.43,0xfbf3da,'stone',9)
      for(const z of [337,347,369,381,415,429]){
        b.rod([223,.03,z],[223,3.89,z],.099,0xa3a6a2,'stone',4)
        b.rod([223,3.08,z],[223,3.95,z],3.19,0xfff4de,'stone',3,.17)
      }
    })
  })
}
