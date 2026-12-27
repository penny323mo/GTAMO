import type {Point} from '../world/types.ts'
import {at,tone,type Site} from './west-kit.ts'
import {cornice,recess,stroke,vestibule} from './west-portals.ts'
import type {Edge} from './sightline-kit.ts'

const gold=0xe3b26a,cream=0xffefcf,black=0x261d20,stone=0xe7cda5

/** Freestanding light boxes are avoided on the footway. These offset glass
 * lanterns hang from the paired piers, each with a bronze hood and a chase. */
function lamp(s:Site,f:Edge,x:number,y:number,d:number){
  const b=s.near.body
  b.trim(f,x,y+.42,d-.2,.13,1.74,.56,black)
  b.trim(f,x,y+.78,d+.034,.3,.17,.45,0x48352a)
  b.trim(f,x,y,d+.125,.36,1.18,.23,0xffecb8,3)
  for(const i of [-1,1]){
    b.trim(f,x+.181*i,y,d+.158,.045,1.2,.28,black)
    b.trim(f,x,y+i*.645,d+.19,.47,.105,.36,0x392b25)
    stroke(b,f,x,y+i*.92,x+.219,y+i*.679,d+.197,.065,black)
    stroke(b,f,x,y+i*.92,x-.219,y+i*.679,d+.197,.065,black)
  }
}

/** Original geometric strokes for the two location characters. */
function seal(s:Site,f:Edge,x:number,y:number,d:number){
  const b=s.mid.body
  const atR=(i:number,r:number,z:number)=>{
    const a=i*Math.PI/16
    return at(f,x+1.86*r*Math.cos(a),y+1.08*r*Math.sin(a),d+z)
  }
  for(let i=0;i<32;i++){
    b.quad(atR(i,1,-.37),atR(i+1,1,-.37),atR(i+1,1,0),atR(i,1,0),0x926230)
    b.quad(atR(i,1,0),atR(i+1,1,0),atR(i+1,.925,.065),atR(i,.925,.065),gold,2)
    b.quad(atR(i,.925,.065),atR(i+1,.925,.065),atR(i+1,.925,-.04),atR(i,.925,-.04),cream,9)
  }
  for(let j=0;j<32;j++)b.quad(atR(j,.928,-.04),atR(j+1,.928,-.04),atR(j+1,.003,-.04),atR(j,.003,-.04),0x1a171c)
  const ink=[
    [-.81,.648,-.581,.545],[-.916,.317,-.607,.341],[-.604,.358,-.626,-.529],[-.624,-.522,-.79,-.42],
    [-1.23,.092,-.868,.103],[-.862,.132,-1.031,-.212],[-1.03,-.211,-1.32,-.389],[-.196,.305,-.56,.033],
    [-.588,.184,-.466,-.113],[-.466,-.109,-.11,-.395],
    [.143,.43,.759,.555],[.445,.505,.45,-.526],[.104,.16,.823,.186],
    [.447,.126,.116,-.365],[.446,.04,.742,-.214],[.908,.352,.897,-.227],
    [1.187,.559,1.189,-.51],[1.189,-.51,.993,-.428],
  ]
  for(const [a,h,r,k] of ink)stroke(b,f,x+a,y+h,x+r,y+k,d+.051,.082,0xffdc91,3)
}

/** The photographed southern corner is separate from both the lake drive and
 * Rua Cidade de Sintra. The pleats taper into a waist then open at the head. */
export function encoreEntry(s:Site,f:Edge){
  const x=f.l*.5,b=s.mid.body,a=s.far.body,g=s.mid.glass
  const r=3.83,h=4.78
  recess(s,f,x-r,x+r,h,2.12)
  vestibule(s,f,x,2*r,h,2.12)
  a.face(f,x-r,x+r,h,23.1,-.22,stone)
  for(const side of [-1,1]){
    const left=side===1?x+r:0,right=side===1?f.l:x-r
    a.face(f,left,right,0,23.1,0,stone)
    const u=x+side*5.246
    b.trim(f,u,8.1,.32,1.73,16.2,.39,0xf1dec0,[9,8])
    b.trim(f,u,1.34,.417,1.92,2.67,.51,0xab8760,8)
    for(const off of [-.72,.72])b.trim(f,u+off,8.31,.431,.12,11.13,.331,0xf8e5cd,9)
    for(const y of [2.64,13.78,14.28])b.trim(f,u,y,.59,1.986,.273,.617,cream,9)
    for(const k of [-1,1])lamp(s,f,u+k*.317,4.12,.849)
    for(let i=0;i<6;i++){
      const j=4.17+i*1.61
      s.near.body.face(f,left+.1,right-.1,j,j+.044,.34,0x805f43)
    }
    g.face(f,x+side*2.71-1.23,x+side*2.71+1.23,5.05,14.16,.033,0x855545,9)
  }
  for(const y of [14.08,16.56,20.96]){
    cornice(b,f,0,f.l,[[y,0],[y,.66,0x74573a],[y+.085,.829,0xffe2a1,2],
      [y+.222,.924,0xffedcf,9],[y+.839,.994,cream,9],[y+.946,1.125,0xe9ceac],[y+1.06,0,0xa47d54]])
  }
  // Each section gives height, half-span and projection in metres.
  const sections=[
    [4.69,4.49,3.227],[4.805,4.6,3.314],[5.158,4.617,3.323],[5.37,4.593,3.33],
    [5.75,4.39,3.174],[6.48,3.79,2.799],[7.39,2.91,2.227],[8.29,2.22,1.807],
    [9.12,1.95,1.55],[9.29,2.041,1.638],[9.525,2.102,1.701],[9.71,2.052,1.63],
    [10.639,2.29,1.848],[11.64,2.84,2.154],[12.512,3.54,2.56],[13.54,4.458,3.03],
    [13.726,4.46,3.068],[13.816,4.374,2.874],
  ]
  const count=44
  const p=(j:number,i:number,offset=0)=>{
    const [y,w,d]=sections[j],theta=Math.PI*(i/count-.5),pleat=(i%2?.041:-.04)+offset
    return at(f,x+(w+pleat)*Math.sin(theta),y,.31+(d+pleat)*Math.cos(theta))
  }
  for(let i=0;i<count;i++){
    for(let j=1;j<sections.length;j++){
      const cord=j===1||j===3||j===9||j===11||j===16
      const colour=cord?gold:j===10?0x846446:i%2?0x44262d:0x251c23
      b.quad(p(j-1,i),p(j-1,i+1),p(j,i+1),p(j,i),colour,cord?2:0)
      if(i%2===1&&!cord){
        s.near.body.quad(p(j-1,i-.05,.013),p(j-1,i+.05,.013),
          p(j,i+.05,.013),p(j,i-.05,.013),0x966947,9)
      }
    }
    const a=at(f,x+.016*Math.sin(Math.PI*(i/count-.5)),4.69,.23)
    const c=at(f,x+.016*Math.sin(Math.PI*((i+1)/count-.5)),4.69,.23)
    b.quad(a,c,p(0,i+1),p(0,i),i%2?0x4e3c33:0x7c5b40,9)
  }
  for(let i=0;i<11;i++){
    const u=x-3.4+i*.68
    b.trim(f,u,4.674,2.15,.12,.042,.24,cream,3)
  }
  seal(s,f,x,5.44,3.92)
}

/** Pale weathered copper on the low roofs, not on the hotel glazing. The
 * rectangles sit entirely inside the service wings, away from the open court. */
export function copperDeck(s:Site,ring:Point[],court:Point[]){
  const b=s.far.body,m=s.mid.body
  b.roof(ring,23.173,0x759684,court)
  const wings=[
    [-752,-108,-734,-22,24.57],[-727,-75,-687,-13,25.39],[-677,-69,-550,-2,24.84],
    [-588,-151,-536,-105,26.78],[-599,-202,-552,-163,24.96],[-524,-152,-495,-106,25.41],
  ]
  for(const [a,z,c,end,y] of wings){
    const rect=(d:number):Point[]=>[[a+d,z+d],[a+d,end-d],[c-d,end-d],[c-d,z+d]]
    b.solid(rect(0),23.15,y-.34,0xdec69b)
    b.solid(rect(.17),y-.34,y,0x80a792)
    b.roof(rect(.69),y+.052,0x67917d)
    for(let k=a+1.2;k<c-.81;k+=3.17){
      m.quad([k,y+.071,z+.7],[k,y+.071,end-.7],[k+.086,y+.071,end-.7],[k+.086,y+.071,z+.7],0x415f50)
    }
    for(const r of [a+.34,c-.66]){
      m.quad([r,y+.116,z+.42],[r,y+.116,end-.42],[r+.34,y+.116,end-.42],[r+.34,y+.116,z+.42],0xadd0ae)
    }
    const pitch=Math.min((c-a)*.36,9)
    const deck=Math.min((end-z)*.6,15)
    const u=a+(c-a)*.51,v=(z+end)*.5
    for(const dx of [-.5,.5]){
      const l=u+pitch*dx-1.42,r=l+2.84
      const poly:Point[]=[[l,v-deck*.5],[l,v+deck*.5],[r,v+deck*.5],[r,v-deck*.5]]
      m.solid(poly,y+.044,y+.467,0x9aaa8b)
      for(let j=0;j<9;j++){
        const q=v-deck*.47+deck*.105*j
        m.quad([l+.15,y+.49,q],[l+.15,y+.49,q+.46],[r-.15,y+.49,q+.46],[r-.15,y+.49,q],tone(0x425e58,j%2?.9:1.15))
      }
    }
  }
}

/** Paired glass bays, turned spring lines and a segmented middle awning on the
 * lake side. Projections stop well above the open ground-floor vehicle canopy. */
function barrel(s:Site,f:Edge,x:number,width:number,y:number,h:number,reach:number,flat:number){
  const b=s.mid.body,q=s.mid.glass
  const count=16
  const p=(i:number,d:number,dy=0)=>{
    const t=Math.PI*(i/count-.5)
    const u=width*(Math.sin(t)*(1-flat)+flat*(2*i/count-1))
    const rise=Math.cos(t)**(flat?.43:1)
    return at(f,x+u,y+h*rise+dy,d)
  }
  const back=.39
  for(let i=0;i<count;i++){
    q.quad(p(i,back),p(i+1,back),p(i+1,reach),p(i,reach),i%2?0x705149:0x573d3a,8)
    b.quad(p(i,reach,-.151),p(i+1,reach,-.151),p(i+1,reach,.033),p(i,reach,.033),cream,2)
    if(i%2===0){
      b.quad(p(i,back,.02),p(i+.152,back,.02),p(i+.152,reach,.02),p(i,reach,.02),gold,2)
      b.quad(p(i,back,-.11),p(i,reach,-.11),p(i,reach,.026),p(i,back,.026),0x835632,1)
    }
    const a=x-width+i*width/8
    s.near.body.face(f,a,a+.073,y-.18,y-.045,reach+.062,0xffe6ac,3)
  }
  b.trim(f,x,y-.182,reach,2*width,.179,reach-back,0x46322c,9)
  b.face(f,x-width,x+width,y-.216,y-.14,reach+.03,cream,2)
}

export function lakeGallery(s:Site,f:Edge){
  const x=f.l*.5,b=s.mid.body,g=s.mid.glass
  for(const sign of [-1,1]){
    const u=x+sign*11.61
    g.face(f,u-2.386,u+2.386,8.01,12.6,1.087,0x463434,[10,11])
    for(let i=-2;i<=2;i++){
      const z=u+i*1.165
      b.face(f,z-.038,z+.038,8.01,12.64,1.142,0xb5926c,9)
    }
    for(const side of [-1,1])b.trim(f,u+side*2.61,10.375,1.14,.4,4.75,1.2,cream,9)
    barrel(s,f,u,2.53,12.12,1.943,2.64,0)
    lamp(s,f,x+sign*15.82,4.197,.766)
  }
  barrel(s,f,x,6.69,12.13,2.17,2.63,.527)
  for(const y of [7.722,15.647,20.745]){
    const d=y<9?.817:1.211
    b.trim(f,x,y,d,f.l+.041,.141,d+.071,0xffe9ae,2)
    b.face(f,0,f.l,y+.085,y+.634,.123,0xdeb98d,[11,10])
  }
}

export function lakeWing(s:Site,f:Edge){
  const count=Math.max(1,Math.round(f.l/12.46)),pitch=f.l/count
  const b=s.mid.body,g=s.mid.glass
  for(let i=0;i<count;i++){
    const x=(i+.5)*pitch,w=pitch*.315
    g.face(f,x-w,x+w,7.04,12.55,.227,0x463731,[10,9])
    for(let j=-1;j<=1;j++){
      const u=x+w*j*.496
      b.face(f,u-.063,u+.063,7.04,12.54,.259,0xc89556,9)
    }
    barrel(s,f,x,w,12.13,1.915,1.89,.36)
  }
  for(const y of [6.61,14.64,18.93]){
    b.trim(f,f.l/2,y,.689,f.l+.01,.207,.716,0xffdf97,2)
    b.face(f,0,f.l,y+.11,y+.565,.147,0xe3c298,[11,10])
  }
}

/** Shaded verandas face the bay. Keep the two hotel drives and their turning
 * spaces clear, with all pilaster feet inside the podium's original boundary. */
export function bayGallery(s:Site,f:Edge,entry?:number){
  const b=s.mid.body,count=Math.max(1,Math.round(f.l/12.46)),pitch=f.l/count
  const roof=s.far.body
  for(const y of [6.67,14.69,19.02,22.48]){
    const d=y<16?.762:1.06
    b.trim(f,f.l*.5,y,d,f.l,.32,d+.044,cream,9)
    b.face(f,0,f.l,y-.226,y-.131,d+.025,0xffdfa9,2)
    roof.face(f,0,f.l,y+.18,y+.53,.296,0xd8bc8f,9)
  }
  for(let j=0;j<count;j++){
    const x=pitch*(j+.5),width=pitch*.32
    if(entry!==undefined&&Math.abs(x-entry)<14.2)continue
    for(const k of [-1,1]){
      const u=x+k*(width+.84)
      b.trim(f,u,10.41,.616,.592,8.09,.69,0xf7e1bd,[9,8])
      b.face(f,u-.116,u+.116,7.12,14.06,.663,0xdac08d,9)
      const v=x+k*width*.63
      b.trim(f,v,10.74,.216,.093,6.673,.196,0xab8b66,9)
    }
    for(const y of [8.12,11.59,13.29]){
      b.face(f,x-width,x+width,y,y+.117,.214,0xb49365,9)
    }
    s.mid.glass.face(f,x-width,x+width,7.07,13.948,.143,0x4a3a32,[8,9])
    s.near.body.face(f,x-width,x+width,6.97,7.028,.19,0xffcb76,1)
  }
}
