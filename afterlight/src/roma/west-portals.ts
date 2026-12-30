import {edge,locate,type Edge} from './sightline-kit.ts'
import {at,tone,type Sheet,type Site} from './west-kit.ts'
import {door} from './west-fronts.ts'

export const offset=(f:Edge,d:number)=>edge(locate(f,0,d),locate(f,f.l,d))

/** Ordered sections of the fascia, from the back of the soffit out and up to the roof.
 * The ends of every strip share coordinates, including the horizontal undersides. */
export function cornice(b:Sheet,f:Edge,a:number,z:number,section:number[][],prev?:Edge,next?:Edge){
  // The sum of the two unit normals gives each shared bisector. Project it
  // back onto this tangent so all lips meet, even on a concave corner.
  const slope=(v?:Edge)=>v?(v.u*f.v-v.v*f.u)/(1+v.u*f.u+v.v*f.v):0
  const left=slope(prev),right=slope(next)
  for(let i=1;i<section.length;i++){
    const [h,d]=section[i-1],[y,out,colour,lamp]=section[i]
    b.quad(at(f,a+left*d,h,d),at(f,z+right*d,h,d),at(f,z+right*out,y,out),at(f,a+left*out,y,out),colour,lamp)
  }
}

/** Slender diagonal inlay in the local facade plane. */
export function stroke(b:Sheet,f:Edge,x:number,y:number,u:number,v:number,d:number,w:number,col:number,light=0){
  const q=w*.5/Math.hypot(u-x,v-y),a=(v-y)*q,c=(x-u)*q
  b.quad(at(f,x+a,y+c,d),at(f,u+a,v+c,d),at(f,u-a,v-c,d),at(f,x-a,y-c,d),col,light)
}

/** Cover a doorway with side and ceiling returns. The permanent top and base stay
 * watertight when only the coarse wall and its inset are visible. */
export function recess(s:Site,f:Edge,a:number,b:number,h:number,depth:number){
  const stone=s.far.body
  stone.face(f,a,b,0,h,-depth,0x161a1d)
  for(const [left,right] of [[a,b],[b,a]]){
    const lo=left===a?0:h,hi=left===a?h:0
    stone.quad(at(f,left,lo,-depth),at(f,left,hi,-depth),at(f,left,hi,0),at(f,left,lo,0),0x625342)
    const col=left===a?0x4a3931:0x938272
    stone.quad(at(f,left,hi,-depth),at(f,right,hi,-depth),at(f,right,hi,0),at(f,left,hi,0),col)
  }
}

/** Chamfered metal support and contrasting foot. Support centres stay on the building line. */
export function shaft(b:Sheet,f:Edge,x:number,d:number,r:number,lo:number,hi:number,col:number,n=10){
  const p=(k:number,y:number)=>at(f,x+r*Math.cos(k*Math.PI*2/n),y,d+r*Math.sin(k*Math.PI*2/n))
  for(let i=0;i<n;i++){
    b.quad(p(i+1,lo),p(i,lo),p(i,hi),p(i+1,hi),tone(col,.79+.19*Math.sin((i+.5)*Math.PI*2/n)))
  }
}

/** Full-height setback glass, ground-floor leaves and shaded transoms below a shared canopy. */
export function vestibule(s:Site,f:Edge,x:number,w:number,h:number,depth:number,modern=false){
  const frame=modern?0x7e908f:0xaa854b
  s.mid.glass.face(f,x-w*.5,x+w*.5,.06,h,-depth+.035,0x2c3840,modern?[14,15]:[8,9])
  door(s,offset(f,-depth+.053),x,w-.88,modern?'linear':'round',2,true)
  const b=s.near.body
  b.trim(f,x,4.58,-depth+.38,w,.16,.43,frame)
  b.face(f,x-w*.49,x+w*.49,4.68,4.77,-depth+.214,0xf2cd8d,3)
  for(const i of [-1,0,1]){
    const u=x+w*i*.32
    b.face(f,u-.063,u+.063,4.67,h,-depth+.13,frame)
  }
}

/** A bowed drive-through hood. The underside runs all the way to the support wall,
 * then the fascia turns over under the top cap. Shorter edge spans clear side bays. */
export function hood(s:Site,f:Edge,x:number,h:number,r:number,depth:number,ivory=false){
  const n=24,side=ivory?0xebe1cc:0x583638,soffit=ivory?0x8e785d:0x483637
  const p=(i:number,y:number,v:number)=>{
    const t=i/n*2-1,d=.82+(depth-.82)*Math.sqrt(Math.max(0,1-t*t))
    return at(f,x+r*t,h+y,v< -1?-.16:d+v)
  }
  const section=[[-.14,-2],[-.14,-.26,soffit],[0,.04,0xd4ad70],[.12,.11,0xffefc1,3],
    [.24,.05,0x664c36],[.39,.19,0xf4e4ca],[.76,.12,side],[1.04,-.06,side],[1.19,-.42,side],[1.23,-2,0x453d38]]
  for(let i=0;i<n;i++){
    for(let j=1;j<section.length;j++){
      const [y,d]=section[j-1],[top,z,hex,light]=section[j]
      const tint=j===6||j===7?tone(hex,.86+.14*(i%2)):hex
      s.mid.body.quad(p(i,y,d),p(i+1,y,d),p(i+1,top,z),p(i,top,z),tint,light)
    }
    const t=(i+.5)/n*2-1
    const reach=.82+(depth-.82)*Math.sqrt(1-t*t)
    const u=x+t*r
    if(i%2)s.near.body.trim(f,u,h-.182,reach-.78,.26,.081,.25,0xffe1ae,3)
    if(i!==0&&i!==n-1)s.near.body.trim(f,u,h-.197,reach-.51,.057,.104,reach-.49,0x99774d)
  }
  s.overhang(f,x,r,t=>.92+(depth-.82)*Math.sqrt(Math.max(0,1-t*t)),h-.3,h+1.24)
  for(const k of [0,n]){
    const u=x+(k?1:-1)*r
    s.mid.body.trim(f,u,h+.45,.84,.17,1.16,1,side)
  }
}
