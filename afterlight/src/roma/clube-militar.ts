/** 975 Avenida da Praia Grande. © OpenStreetMap contributors, ODbL 1.0.
 * Survey, measured plan and inferred elevations in design/roma/clube-militar.md. */
import {DoubleSide,Group,Mesh,MeshStandardMaterial,ShapeUtils,Vector2,type Vector3} from 'three'
import {residentWalls} from '../city/footprint.ts'
import {distance,type Building,type Point} from '../world/types.ts'
import {Form,type V} from './furnish-form.ts'

const id=205784457
const plan:Point[]=[
  [-696.97,-574.72],[-683.96,-569.97],[-685.96,-564.44],[-674.79,-560.11],[-677.48,-553.52],
  [-676.13,-552.85],[-681.07,-547.47],[-703.99,-533.95],[-711.06,-536.74],[-703.99,-555.81],
]
function verified(b:Building){
  return b.zh==='陸軍俱樂部'&&b.pt==='Clube militar'&&b.kind==='yes'&&b.base===0&&b.height===null&&
    b.heightSource==='unknown'&&b.levels===null&&b.points.length===plan.length&&
    b.points.every(([x,z],i)=>x===plan[i][0]&&z===plan[i][1])
}

const width=distance(plan[0],plan[8]),mid=width/2,[x,z]=plan[0]
const u=(plan[8][0]-x)/width,v=(plan[8][1]-z)/width
const front=(s:number,y:number,d:number):V=>[x+u*s+v*d,y,z+v*s-u*d]
const north=(s:number,y:number,d:number)=>front(d,y,s)
const south=(s:number,y:number,d:number)=>front(width-d,y,s)
const origin=front(mid,0,0)
const rose=0xac5052,shade=0x833d40,rust=0x8f4545,chalk=0xf3e8d6,sand=0xd2bfa6
const granite=0xa09a92,slate=0x51454a,pane=0x38414a,plaster=0xeee4d5,wood=0xede0ca
const deck=2.1,soffit=6.35,roof=7.43
type Buffers={wall:Form,glass:Form,trim:Form,detail:Form,lamp:Form}
type Frame=typeof front

function box(at:Frame,f:Form,l:number,r:number,b:number,t:number,d:number,e:number,c:number){
  const a=at(l,b,d),j=at(r,b,d),k=at(r,t,d),m=at(l,t,d)
  const p=at(l,b,e),q=at(r,b,e),h=at(r,t,e),o=at(l,t,e)
  f.quad(a,j,k,m,c);f.quad(q,p,o,h,c,.87)
  f.quad(a,m,o,p,c,.87);f.quad(k,j,q,h,c,.91)
  f.quad(m,k,h,o,c,1.04);f.quad(j,a,p,q,c,.72)
}

// Cut the flights into the plinth, preserving the landing and the masonry cheeks.
function plinth({wall,trim,detail}:Buffers){
  for(const [a,b] of [[.06,mid-8.04],[mid-6.24,mid+6.24],[mid+8.04,width-.06]]){
    box(front,wall,a,b,0,deck,.185,3.4,rust)
    box(front,wall,a,b,deck-.17,deck,.055,3.41,chalk)
    box(front,trim,a,b,.01,.18,.126,.2,granite)
    for(let i=0;i<4;i++){
      const y=.18+.43*i
      box(front,trim,a,b,y,y+.038,.151,.193,plaster)
      for(let p=a+.93+(i%2)*.89;p<b-.05;p+=1.78)
        detail.quad(front(p,y+.038,.17),front(p+.038,y+.038,.17),
          front(p+.038,y+.43,.17),front(p,y+.43,.17),plaster)
    }
  }
  for(const sign of [-1,1]){
    const s=mid+sign*7.14
    for(let i=0;i<12;i++){
      const b=i*deck/12,t=(i+1)*deck/12,d=.16+i*.27
      wall.quad(front(s-.9,b,d),front(s+.9,b,d),front(s+.9,t,d),front(s-.9,t,d),slate)
      wall.quad(front(s-.9,t,d),front(s+.9,t,d),front(s+.9,t,d+.27),front(s-.9,t,d+.27),granite)
      box(front,detail,s-.896,s+.896,t-.025,t,d-.021,d+.02,sand)
    }
    for(const offset of [6,8.3,12.09,15.88,19.67]){
      const p=mid+sign*offset
      box(front,wall,p-.35,p+.35,0,deck-.18,.085,.26,rust)
    }
    for(const offset of [2.45,10.18,14,17.8]){
      const p=mid+sign*offset
      box(front,trim,p-.15,p+.15,.96,1.45,.106,.19,plaster)
      box(front,trim,p-.104,p+.104,1.01,1.39,.084,.116,slate)
    }
  }
  box(front,wall,.06,width-.06,0,deck,3.4,4.45,rust)
}

// Segmental arch. Front, back and intrados are separate surfaces so the
// gallery stays hollow when looking across the opening at a grazing angle.
function arch(at:Frame,f:Form,s:number,w:number,spring:number,rise:number,top:number,d:number,e:number,c:number){
  const sample=(i:number):Point=>[s-w*Math.cos(i*Math.PI/12),spring+rise*Math.sin(i*Math.PI/12)]
  for(let i=0;i<12;i++){
    const [a,h]=sample(i),[b,j]=sample(i+1)
    f.quad(at(a,h,d),at(b,j,d),at(b,top,d),at(a,top,d),c)
    f.quad(at(b,j,e),at(a,h,e),at(a,top,e),at(b,top,e),c,.8)
    f.quad(at(a,h,e),at(b,j,e),at(b,j,d),at(a,h,d),c,.66)
  }
}
function colonnade({wall,trim}:Buffers){
  for(const sign of [-1,1]){
    for(const offset of [6,8.3,12.09,15.88,19.67]){
      const s=mid+sign*offset,[a,,b]=front(s,0,.49)
      box(front,wall,s-.35,s+.35,deck,2.24,.14,.84,chalk)
      wall.column(a,b,[[2.24,.32],[2.33,.32],[2.42,.25],[5.94,.2],[6.1,.22],[6.22,.32]],chalk,12)
      box(front,wall,s-.35,s+.35,6.22,soffit,.14,.84,chalk)
      box(front,trim,s-.405,s+.405,6.28,soffit,.085,.895,plaster)
      const [p,,q]=front(s,0,3.58)
      trim.column(p,q,[[deck,.17],[6.08,.13],[6.25,.215],[soffit,.22]],plaster,8)
      box(front,trim,s-.13,s+.13,6.215,soffit,.76,3.93,shade)
    }
    const side=mid+sign*4.52
    arch(front,wall,side,.93,4.87,.87,soffit,.29,.86,rose)
    for(const [a,b] of [[2.01,3.59],[5.45,5.94]]){
      const l=mid+sign*a,r=mid+sign*b
      box(front,wall,Math.min(l,r),Math.max(l,r),deck,soffit,.29,.86,rose)
      box(front,trim,Math.min(l,r)-.04,Math.max(l,r)+.04,4.8,4.91,.18,.945,chalk)
    }
    for(const offset of [2.29,3.32]){
      const p=mid+sign*offset
      box(front,wall,p-.14,p+.14,deck,soffit,.105,.34,plaster)
      for(const h of [deck,6.17])box(front,trim,p-.21,p+.21,h,h+.17,.045,.375,chalk)
    }
  }
  arch(front,wall,mid,2.01,4.83,.97,soffit,.29,.86,rose)
}

// A continuous inner wall punctured by reveals, fanlights, louvres and doors.
// The outer arched loggia and inner windows have distinct depths.
function elevation(k:Buffers,at:Frame,start:number,end:number,d:number,centres:number[]){
  const {wall,glass,trim,detail}=k,main=at===front
  const c=main?shade:rose
  let left=start
  for(const s of centres){
    const door=main&&s===mid,fan=!main||Math.abs(s-mid)<6
    const a=door?1.26:.54,b=door?deck:2.39,h=fan?4.79:5.39
    const l=s-a,r=s+a
    box(at,wall,left,l,deck,soffit,d,d+.28,c)
    if(!door)box(at,wall,l,r,deck,b,d,d+.28,c)
    glass.quad(at(l,b,d+.21),at(r,b,d+.21),at(r,h,d+.21),at(l,h,d+.21),door?0x24242b:pane)
    if(fan){
      const rise=door?.94:.83
      arch(at,wall,s,a,h,rise,soffit,d,d+.28,c)
      const curve=(i:number,t:number,z:number)=>at(s-(a+t)*Math.cos(i*Math.PI/12),h+(rise+t)*Math.sin(i*Math.PI/12),z)
      const hub=glass.vertex(at(s,h,d+.21),pane)
      for(let i=0;i<12;i++){
        glass.tri(hub,glass.vertex(curve(i,0,d+.21),pane),glass.vertex(curve(i+1,0,d+.21),pane))
        trim.quad(curve(i,0,d-.065),curve(i+1,0,d-.065),curve(i+1,.157,d-.065),curve(i,.157,d-.065),plaster,i%2?.94:1)
        trim.quad(curve(i,0,d-.065),curve(i+1,0,d-.065),curve(i+1,0,d+.207),curve(i,0,d+.207),sand)
        if(i===3||i===6||i===9)detail.pipe(at(s,h,d+.123),curve(i,0,d+.123),.022,.022,wood,5,false)
      }
    }else{
      box(at,wall,l,r,h,soffit,d,d+.28,c)
      box(at,trim,l-.24,r+.24,h+.04,h+.19,d-.174,d+.05,plaster)
      box(at,trim,l-.19,r+.19,h+.18,h+.24,d-.206,d+.06,chalk)
    }
    for(const sign of [-1,1]){
      const p=s+sign*a
      box(at,trim,p-.076,p+.076,b,h,d-.072,d+.198,plaster)
      if(!door){
        const q=p+sign*.236
        box(at,trim,q-.153,q+.153,b,h,d-.104,d+.012,wood)
        for(let i=0;i<14;i++){
          const y=b+.085+i*(h-b-.18)/14
          detail.quad(at(q-.118,y,d-.146),at(q+.118,y,d-.146),at(q+.118,y+.065,d-.105),at(q-.118,y+.065,d-.105),sand)
        }
      }
    }
    box(at,trim,l-.09,r+.09,h-.045,h+.049,d-.093,d+.209,chalk)
    box(at,trim,s-.036,s+.036,b,h,d+.095,d+.196,door?slate:wood)
    if(!door)for(let i=1;i<=3;i++){
      const y=b+(h-b)*i/4
      detail.quad(at(l,y,d+.14),at(r,y,d+.14),at(r,y+.035,d+.14),at(l,y+.035,d+.14),wood)
    }
    left=r
  }
  box(at,wall,left,end,deck,soffit,d,d+.28,c)
}

function envelope(k:Buffers){
  const {wall,trim}=k
  elevation(k,front,.29,width-.29,3.9,[-17.78,-13.99,-10.18,-6.9,-4.52,0,4.52,6.9,10.18,13.99,17.78].map(p=>mid+p))
  for(const side of [north,south]){
    const n=side===north,end=n?13.78:7.49
    box(side,wall,3.4,end,0,deck,.245,.59,rust)
    elevation(k,side,3.62,end,.245,n?[4.96,7.39,9.82,12.25]:[4.67,6.6])
    box(side,trim,.2,end,1.91,deck,.044,.3,chalk)
    for(let i=0;i<4;i++){
      const y=.18+.43*i
      box(side,trim,.17,end,y,y+.038,.035,.27,plaster)
    }
    box(side,wall,.15,end,soffit,6.66,.049,.65,rose)
    box(side,wall,.024,end,6.66,6.82,.037,.69,chalk)
    box(side,trim,.04,end,7.12,7.33,.019,.67,chalk)
  }
  // Follow all returns instead of filling the concave plot with a rectangle.
  const tail:Point[]=[[front(.245,0,13.78)[0],front(.245,0,13.78)[2]],...plan.slice(1,8),
      [front(width-.245,0,7.49)[0],front(width-.245,0,7.49)[2]]]
  for(let i=1;i<tail.length;i++){
    const [a,b]=tail[i-1],[c,d]=tail[i]
    for(const [y,h,col] of [[0,deck,rust],[deck,soffit,rose],[soffit,6.75,sand],[6.75,7.15,rust],[7.15,roof,chalk]])
      wall.quad([a,y,b],[c,y,d],[c,h,d],[a,h,b],col)
  }
  for(const [a,b,c] of ShapeUtils.triangulateShape(plan.map(([i,j])=>new Vector2(i,j)),[])){
    const point=(i:number,y:number,color:number)=>wall.vertex([plan[i][0],y,plan[i][1]],color)
    wall.tri(point(a,roof,0x8e7066),point(b,roof,0x8e7066),point(c,roof,0x8e7066))
    wall.tri(point(c,soffit,shade),point(b,soffit,shade),point(a,soffit,shade))
  }
  for(const [y,h,d,c] of [[soffit,6.54,.21,rose],[6.54,6.69,.095,chalk],[6.69,7.12,.145,rust],
      [7.12,7.25,.089,sand],[7.25,roof,.029,chalk]])
    box(front,wall,.02,width-.02,y,h,d,.884,c)
  for(const h of [6.46,6.85,7.14,7.23,7.32])box(front,trim,.034,width-.034,h,h+.034,.012,.19,chalk)
}

function balustrades({wall,trim,detail}:Buffers){
  function run(at:Frame,a:number,b:number,h:number,d:number){
    box(at,wall,a,b,h,h+.105,d-.131,d+.131,plaster)
    box(at,wall,a,b,h+.695,h+.784,d-.17,d+.17,rust)
    box(at,trim,a,b,h+.625,h+.695,d-.135,d+.135,plaster)
    const count=2*Math.floor((b-a)/.72)+1
    for(let i=0;i<count;i++){
      const [x,,z]=at(a+(i+.5)*(b-a)/count,h,d)
      // Both ends are embedded in rails. Keep the curved profile, omit buried caps.
      const profile=[[.1,.109],[.17,.088],[.28,.106],[.48,.054],[.574,.084],[.635,.11]]
      for(let j=1;j<profile.length;j++){
        const [y,r]=profile[j-1],[top,r2]=profile[j]
        detail.pipe([x,h+y,z],[x,h+top,z],r,r2,plaster,6,false)
      }
    }
  }
  run(front,mid-2.02,mid+2.02,deck,.39)
  for(const sign of [-1,1]){
    const span=(a:number,b:number,h:number)=>run(front,mid+(sign>0?a:-b),mid+(sign>0?b:-a),h,.39)
    span(3.54,5.54,deck);span(8.48,19.58,deck)
    span(6.34,19.91,roof)
    for(const p of [6.42,10.78,15.21,19.91]){
      const s=mid+sign*p
      box(front,wall,s-.253,s+.253,roof,roof+.81,.098,.68,rose)
      box(front,trim,s-.164,s+.164,roof+.127,roof+.694,.069,.12,plaster)
      box(front,trim,s-.289,s+.289,roof+.764,roof+.874,.054,.73,chalk)
    }
  }
  for(const side of [north,south]){
    const n=side===north
    run(side,.46,3.83,deck,.388)
    run(side,.45,n?13.72:7.42,roof,.418)
    for(const p of n?[4.7,9,13.48]:[3.87,7.18])
      box(side,wall,p-.212,p+.212,roof,roof+.805,.144,.69,rose)
  }
}

// A low segmental pediment, with a raised date and an original scroll detail.
function pediment({wall,trim,detail}:Buffers){
  const sample=(i:number):Point=>{
    const t=i/14-1
    return [mid+t*6.43,roof+.015+2.29*(1-t*t)]
  }
  for(let i=0;i<28;i++){
    const [a,b]=sample(i),[j,h]=sample(i+1)
    wall.quad(front(a,7.38,.265),front(j,7.38,.265),front(j,h,.265),front(a,b,.265),rose)
    wall.quad(front(a,b,.882),front(j,h,.882),front(j,7.38,.882),front(a,7.38,.882),shade)
    wall.quad(front(a,b-.031,.096),front(j,h-.031,.096),front(j,h+.253,.096),front(a,b+.253,.096),chalk)
    wall.quad(front(a,b+.253,.096),front(j,h+.253,.096),front(j,h+.253,.882),front(a,b+.253,.882),plaster)
    wall.quad(front(a,b-.031,.096),front(j,h-.031,.096),front(j,h-.031,.3),front(a,b-.031,.3),sand)
    trim.quad(front(a,b+.114,.042),front(j,h+.114,.042),front(j,h+.169,.042),front(a,b+.169,.042),sand)
  }
  box(front,wall,mid-6.56,mid+6.56,7.381,7.506,.042,.939,chalk)
  const band=(s:number,h:number,d:number,r:number,c:number)=>{
    const path=Array.from({length:25},(_,i)=>front(s+r*Math.cos(i*Math.PI/12),h+r*Math.sin(i*Math.PI/12),d))
    trim.line(path,.066,c,6)
  }
  band(mid,8.54,.178,.795,chalk)
  for(const sign of [-1,1]){
    const sweep=[[.16,7.72],[.87,7.812],[1.59,8.13],[2.13,8.765],[2.39,8.84],[2.58,8.72]]
    const leaf=[[1.12,7.81],[2.06,8.037],[2.56,8.39],[3.095,8.4],[3.63,8.043],[4.13,7.937],[4.41,8.03]]
    for(const points of [sweep,leaf]){
      trim.line(points.map(([s,y])=>front(mid+sign*s,y,.166)),.093,chalk,6)
    }
  }
  // Strokes are local geometry, independent of fonts, canvases and photographs.
  const digits=[
    [[.042,.13],[.13,.253],[.13,-.26]],
    [[.058,0],[0,.112],[.011,.208],[.114,.257],[.213,.2],[.208,.091],[.153,0],
      [.041,-.018],[0,-.129],[.016,-.22],[.114,-.262],[.208,-.214],[.214,-.107],[.153,0],[.058,0]],
    [[0,.23],[.22,.23],[.053,-.25]],
    [[0,.12],[.02,.218],[.112,.26],[.212,.213],[.232,.11],[.226,-.143],[.19,-.238],
      [.103,-.26],[.018,-.188],[0,-.078],[0,.12]],
  ]
  for(const [i,points] of digits.entries())
    detail.line(points.map(([a,b])=>front(mid-.555+i*.295+a,8.563+b,.197)),.027,0x482829,6)
}

function lights({trim,lamp}:Buffers){
  for(const p of [-17.78,-13.99,-10.18,-7.14,-4.52,0,4.52,7.14,10.18,13.99,17.78]){
    const [x,,z]=front(mid+p,0,2.091)
    trim.pipe([x,6.32,z],[x,6.017,z],.018,.018,slate,5,false)
    trim.column(x,z,[[5.929,.162],[5.973,.172],[6.042,.048]],slate,6)
    lamp.column(x,z,[[5.657,.045],[5.734,.092],[5.937,.133]],0xffe0ae,6)
  }
}

export function createClubeMilitar(buildings:readonly Building[]){
  const g=new Group(),claimed=new Set<number>()
  g.name='南灣大馬路 · 陸軍俱樂部'
  const host=buildings.filter(b=>b.id===id)
  const colliders:ReturnType<typeof residentWalls>[number]['walls']=[]
  let glass:MeshStandardMaterial|undefined,wall:MeshStandardMaterial|undefined
  let trim:Mesh|undefined,detail:Mesh|undefined,lamp:Mesh<ReturnType<Form['geometry']>,MeshStandardMaterial>|undefined
  let released=false
  if(host.length&&host.every(verified)){
    claimed.add(id)
    colliders.push(...residentWalls([host[0]],claimed)[0].walls.map(w=>({...w,height:roof})))
    const k={wall:new Form(),glass:new Form(),trim:new Form(),detail:new Form(),lamp:new Form()}
    plinth(k);colonnade(k);envelope(k);balustrades(k);pediment(k);lights(k)
    const mesh=(form:Form,name:string,roughness:number,metalness:number,shadow=false)=>{
      const m=new Mesh(form.geometry(),new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness,metalness}))
      m.name=name;m.castShadow=shadow;m.receiveShadow=true;g.add(m)
      return m
    }
    wall=mesh(k.wall,'Clube · stucco and colonnade',.83,.024,true).material
    glass=mesh(k.glass,'Clube · recessed glazing',.246,.4,true).material
    glass.emissive.setHex(0xffcd8c);glass.emissiveIntensity=.004
    trim=mesh(k.trim,'Clube · cornices and shutters',.68,.054)
    detail=mesh(k.detail,'Clube · carved balusters',.715,.03)
    lamp=mesh(k.lamp,'Clube · gallery lights',.335,.17)
    lamp.material.emissive.setHex(0xffb662);lamp.material.emissiveIntensity=.01
    trim.visible=detail.visible=lamp.visible=false
  }
  return Object.assign(g,{claimed:claimed as ReadonlySet<number>,colliders,
    update(camera:Vector3,night:number,wet:number){
      if(released||!glass||!wall||!trim||!detail||!lamp)return
      const d=Math.hypot(camera.x-origin[0],camera.z-origin[2])
      trim.visible=lamp.visible=d<(trim.visible?372:335)
      detail.visible=d<(detail.visible?138:118)
      glass.roughness=.246-.109*wet;glass.envMapIntensity=1.43-.56*night
      glass.emissiveIntensity=.004+.14*night;lamp.material.emissiveIntensity=.01+1.48*night
      wall.roughness=.83-.247*wet
    },
    dispose(){
      if(released)return
      released=true
      for(const child of g.children)if(child instanceof Mesh){
        child.geometry.dispose();child.material.dispose()
      }
      g.removeFromParent();g.clear();colliders.length=0
    },
  })
}
