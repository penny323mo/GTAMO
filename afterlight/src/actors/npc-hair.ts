import type {Point,Surface} from './mesh.ts'
import {tint,type Wardrobe} from './npc-palette.ts'
const sides=[-1,1] as const

// Each tapered lock has an elliptical cross-section. The crest and the
// root can lean in different directions without moving the fringe tip.
function fringe(g:Surface,hue:number,x:number,y:number,width:number,sweep:number,depth=0){
  const front=(u:number)=>.099*Math.sqrt(Math.max(.055,1-(u/.094)**2))
  const tx=x+sweep*.21,mid=1.718+(y-1.672)*.32,root=x+sweep
  g.profile(hue,[
    [y,.00063,.0015,front(x)+.002+depth,x],
    [y+(mid-y)*.4,width*.53,.006,front(tx)+.003+depth,tx],
    [mid,width,.012,front(x+sweep*.49)+depth,x+sweep*.49],
    [1.754,width*1.07,.016,front(root*.75)*.77,root*.75],
    [1.779,width*.38,.007,.021,root*.49],
  ],6)
}

function cap(g:Surface,coat:number,trim:number){
  const seam=tint(coat,0x29202a,.25)
  g.profile(coat,[[1.691,.094,.112,.002],[1.707,.096,.114,.002],
    [1.747,.092,.106,.001],[1.774,.074,.085],[1.792,.042,.052],[1.797,.01,.014]],18)
  g.profile(seam,[[1.69,.095,.1125,.002],[1.698,.0965,.1144,.002]],18)
  const brim:Point[]=[],edge:Point[]=[]
  for(let j=-6;j<=6;j++){
    const t=j/6,y=1.688-.018*t*t,z=.124-.054*t*t
    brim.push([.088*t,y,z]);edge.push([.088*t,y-.0006,z+.026])
  }
  g.ribbon(trim,brim,[0,1,0],.027,.0034)
  g.ribbon(seam,edge,[0,1,0],.00185,.0034)
  g.oval(0xffdfac,[0,1.731,.114],[.012,.012,.0024],7,3)
  g.ribbon(seam,[[0,1.75,.106],[0,1.773,.088],[0,1.793,.053],[0,1.798,.009]],[0,1,1],.001,.001)
}
export function haircut(g:Surface,look:Wardrobe){
  const [coat,trim,,,hair,,,style]=look
  const long=style===1||style===5,capped=style===4||style===7
  const shine=tint(hair,0xc2a6ad,style===2?.125:.093),shadow=tint(hair,0x161425,style===2||style===6?.17:.31)
  const part=style===0||style===2||style===6?1:-1
  const volume=style===2?.985:1
  const rings:Point[][]=[]
  for(let j=0;j<(capped?2:6);j++){
    const ring:Point[]=[]
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12,c=Math.cos(a),s=Math.sin(a)
      const back=Math.max(0,-c)
      const line=1.579+.122*((1+c)*.5)**1.43+part*.005*s+.003*Math.sin(a*7)*back
      const h=[line,capped?1.705:1.718-(1.698-line)*.32,1.738,1.764,1.781,1.788][j]
      const w=[.0878-.016*back,capped?.089:.092,.091,.077,.051,.015][j]*volume
      const d=[.103-.025*back,capped?.099:.107,.105,.089,.061,.021][j]*volume
      ring.push([s*w+part*[0,.001,.003,.005,.007,.009][j],h+.003*s*part,c*d-.006])
    }
    rings.push(ring)
  }
  // Keep the opening inside the head, so the nape cannot fold through the face.
  rings.unshift(rings[0].map(([x,y,z])=>[x*.85,y+.01,z*.8]))
  g.sweep(hair,rings,[],false)
  if(!capped)g.oval(hair,[part*.009,1.781,-.006],[.035,.009,.044],10,3)
  for(const s of sides){
    g.profile(shadow,[[1.619,.001,.002,.032,s*.081],
      [1.645,.007,.022,.025,s*.082],[1.674,.011,.031,.021,s*.081],
      [1.694,.012,.036,.014,s*.078],[1.717,.007,.021,.014,s*.075]],7)
  }
  if(capped){cap(g,coat,trim);return}

  const cuts=style===2?[[-.066,1.67],[-.048,1.684],[-.022,1.69],[.006,1.697],[.042,1.692],[.065,1.675]]:
    style===1?[[-.071,1.631],[-.052,1.665],[-.036,1.678],[-.015,1.674],[.004,1.683],[.023,1.671],[.048,1.676],[.07,1.64]]:
    style===5?[[-.066,1.647],[-.051,1.674],[-.028,1.689],[-.004,1.699],[.022,1.683],[.043,1.676],[.067,1.65]]:
    style===3?[[-.065,1.644],[-.051,1.681],[-.028,1.684],[.002,1.693],[.029,1.688],[.051,1.673],[.071,1.648]]:
    style===6?[[-.071,1.655],[-.05,1.683],[-.021,1.678],[.006,1.684],[.025,1.695],[.046,1.683],[.068,1.664]]:
    [[-.068,1.653],[-.05,1.678],[-.035,1.67],[-.017,1.663],[.005,1.681],[.023,1.673],[.047,1.682],[.068,1.657]]
  for(const [k,[x,y]] of cuts.entries()){
    const slope=style===1?-.014:(part*.038-x)*.65
    fringe(g,k%4===1?shine:k%3===0?shadow:hair,x,y,Math.abs(x)>.06?.013:.018,slope,.002*(k%3))
  }
  if(long){
    g.profile(hair,[[1.504,.067,.036,-.054],[1.529,.089,.055,-.047],[1.584,.097,.071,-.039],[1.69,.095,.082,-.026],[1.734,.085,.079,-.015]],15)
    for(const s of sides){
      const tip=style===1?1.478:1.513
      g.profile(shadow,[[tip,.003,.008,.059,s*.077],[1.542,.017,.034,.037,s*.084],
        [1.611,.023,.045,.022,s*.08],[1.683,.015,.042,.019,s*.079],[1.717,.01,.03,.014,s*.076]],7)
      g.profile(shine,[[tip+.016,.001,.003,.056,s*.08],[1.576,.006,.019,.051,s*.092],[1.679,.004,.013,.048,s*.083]],5)
    }
  }else if(style===3||style===6){
    g.oval(shadow,[0,1.729,-.103],[.063,.056,.055],10,5)
    g.profile(trim,[[1.681,.04,.038,-.113],[1.698,.046,.04,-.11]],9)
    if(style===3)g.profile(hair,[[1.484,.009,.01,-.142,.013],[1.549,.024,.028,-.134,.009],
      [1.628,.036,.029,-.132],[1.692,.035,.035,-.114]],9)
  }
}
