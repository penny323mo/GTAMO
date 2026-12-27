import {at,Sheet} from './west-kit.ts'
import {imprint} from './roma-west-ink.ts'
import {gold} from './roma-west-type.ts'
import type {Row} from './roma-west-garden.ts'

function curve(s:Row,band:Sheet,x:number,y:number,r:number,h:number,z:number,width:number,colour:number){
  const p=(j:number,offset:number,depth:number)=>at(s.f,x+Math.cos(Math.PI*j/16)*(r+offset),y+Math.sin(Math.PI*j/16)*(h+offset),depth)
  for(let i=0;i<16;i++){
    const q=p(i,0,z),a=p(i+1,0,z)
    band.quad(q,p(i,width,z),p(i+1,width,z),a,colour)
    // A narrow luminous inlay follows each upper sign frame through the arch.
    if(y>8)s.b.beam(p(i,width*.5,z+.012),p(i+1,width*.5,z+.012),.067,0xffb733,'lit')
    band.quad(p(i,0,z-.27),q,a,p(i+1,0,z-.27),0x6a4d28)
    band.quad(p(i,width,z),p(i,width,z-.27),p(i+1,width,z-.27),p(i+1,width,z),0xa78144)
  }
}

function condensers({b,f,metal,trim}:Row,a:number,n:number){
  const w=n*1.027
  b.panel(f,a,10.331,.636,w+.24,.147,1.079,0x716559)
  for(let j=0;j<n;j++){
    const x=a+(j-(n-1)/2)*1.027,y=10.803
    b.panel(f,x,y,.662,.963,.736,.544,j%2?0xbab5a7:0xb4b5ab,'alloy')
    const p=(i:number)=>at(f,x-.092+Math.cos(i*Math.PI/6)*.271,y+Math.sin(i*Math.PI/6)*.271,.949)
    for(let i=0;i<12;i+=2)metal.quad(p(i),p(i+1),p(i+2),at(f,x-.092,y,.949),0x3e4546)
    for(let k=-3;k<=3;k++)trim.face(f,x-.383,x+.175,y+.069*k,y+.069*k+.019,.964,0xb9b4a6)
    trim.face(f,x+.261,x+.402,y+.197,y+.274,.95,0x52717a)
    trim.trim(f,x-.396,y-.691,.886,.074,.431,.588,0x756f67)
  }
}

export function goldArcade(s:Row,a:number,w:number){
  const {f,b,metal,trim,finish}=s
  const band=new Sheet(),pitch=w/7
  b.panel(f,a,4.999,.176,w,9.521,.391,0x866b50)
  for(let i=0;i<7;i++){
    const x=a+(i-3)*pitch
    b.panel(f,x,1.657,.438,pitch-.19,2.855,.108,0x25292e,'window')
    b.panel(f,x,2.856,.493,pitch-.165,1.033,.137,0x382525,'window')
    curve(s,band,x,2.765,pitch*.417,.639,.816,.128,0xc19551)
    for(const sign of [-1,1])metal.trim(f,x+sign*pitch*.455,1.469,.825,.133,2.604,.421,0xa47544)
    metal.trim(f,x,.277,.834,pitch,.194,.634,0x7b6144)
    trim.trim(f,x,1.54,.537,.037,2.377,.072,0x917043)
  }
  b.panel(f,a,3.872,.628,w+.149,.745,.694,0x44271e)
  for(const h of [3.531,4.218])b.panel(f,a,h,.981,w+.265,.068,.138,0xffbd4e,'lit')
  const side=w*.296
  for(const k of [-1,0,1]){
    const x=a+k*(w-side)*.5,width=k?side:w-2*side
    const radius=width*.476,head=k?8.133:8.596
    b.panel(f,x,6.277,.524,width-.144,4.187,.194,0x392525,'window')
    curve(s,band,x,head,radius-.138,k?.939:1.024,.966,.195,0xf2b44e)
    for(const p of [-1,1])b.panel(f,x+p*(radius-.04),(4.25+head)/2,.849,.17,head-4.247,.264,0xfdbc47,'lit')
    b.panel(f,x,head,.835,width-.046,.199,.259,0xf7b13e,'lit')
    if(k){
      for(let j=-2;j<=2;j++){
        const u=x+j*.428
        const p=at(f,x,head+.108,.734)
        const q=at(f,u-.211,head+.724-Math.abs(j)*.113,.734),r=at(f,u+.211,head+.724-Math.abs(j)*.113,.734)
        band.quad(p,r,q,at(f,x-.021,head+.11,.734),[0x6aaba1,0xb67079,0xe4c783][Math.abs(j)])
      }
    }else{
      for(let i=0;i<20;i++){
        const p=(j:number,r:number)=>at(f,x+Math.cos(j*Math.PI/10)*r,head+.586+Math.sin(j*Math.PI/10)*r,.849)
        band.quad(p(i,.04),p(i,.426),p(i+1,.426),p(i+1,.04),0xf3db95)
      }
      imprint(s,x,6.578,.621,1.874,3.142,{zh:'金帆',ink:gold,style:'vertical'})
      imprint(s,x,4.772,.621,3.652,.382,{zh:'VELA DOURADA',ink:gold,style:'latin'})
    }
  }
  imprint(s,a,3.874,.975,6.484,.562,{zh:'金帆海鮮酒樓',ink:gold,style:'row'})
  for(const k of [-1,1]){
    const text=k<0?'茶點':'小菜'
    imprint(s,a+k*4.421,3.874,.975,1.586,.514,{zh:text,ink:gold,style:'row'})
  }
  condensers(s,a-8.121,4)
  condensers(s,a+8.687,5)
  finish(band,'arches')
}
