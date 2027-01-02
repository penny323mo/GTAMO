import { alloy, amber, archStations, chrome, glass, lens, rail, rubber, shell, signs, stop, trim, type Assembly } from './chassis.ts'
import { Surface, type Point } from './mesh.ts'

const ivory = 0xf0e6cb, brass = 0xe69435
/** Body colours by part. `front` is the mask under the windscreen, `skirt` the bumper below it. */
type Livery = { roof:number, cove:number, belt:number, corner:number, back:number, front?:number, skirt?:number, edge?:number, block?:number }
const coach: Livery = { roof:ivory, cove:ivory, belt:ivory, corner:ivory, back:ivory }
const white = 0xe9e9e4, black = 0x15181b, tint = 0x1b2529
/** The two companies' buses, looked up in street photographs of 2023 to 2027; their badges are left off.
 * TCM: orange red under white with a maroon edge, and older ones in green with a yellow band.
 * Transmac: yellow with a slanting white field between the wheels. Each goes by its main colour. */
export const cityPaint = { tcm:0xd9692f, tcmOld:0x2f8a3c, transmac:0xf0b010 }
const liveries = new Map<number, Livery>([
  [cityPaint.tcm, { roof:white, cove:cityPaint.tcm, belt:white, corner:black, back:black, front:white, skirt:cityPaint.tcm, edge:0x5a1b22 }],
  [cityPaint.tcmOld, { roof:cityPaint.tcmOld, cove:cityPaint.tcmOld, belt:cityPaint.tcmOld, corner:black, back:black, edge:0xe2cf4a }],
  [cityPaint.transmac, { roof:white, cove:cityPaint.transmac, belt:cityPaint.transmac, corner:black, back:black, block:white }]
])
const liveryOf = (paint: number) => liveries.get(paint) ?? coach
const portals = [-4.32,-3.31,-2.24,-1.15,-.053,1.041,2.132,3.226,4.249]

export function coachStripe(s: number): Point[] {
  const end = s>0?3.228:4.41
  return [[s*1.189,1.033,-4.382],[s*1.189,1.033,-1.753],[s*1.189,.799,-.908],
    [s*1.189,.58,-.3],[s*1.189,.55,.27],[s*1.189,.644,.987],[s*1.189,1.06,1.933],[s*1.189,1.06,end-.039]]
}

function sidePanels({ body:g, windows, paint, rig }: Assembly, side: number) {
  const s = side, l = liveryOf(paint)
  const stations: [number,number][] = [[-4.425,.28],...archStations(rig.d.rear,.493,.425,.258),
    ...archStations(rig.d.front,.493,.425,.258),[s>0?3.22:4.406,.258]]
  const outer = s*1.176
  const wall = stations.map(([z,y]): Point[] => {
    const contour = [[1.056,y],[1.145,y],[1.179,y+.065],[1.184,1.108],[1.171,1.279],[1.091,1.297],[1.052,1.213]]
    if (s<0) contour.reverse()
    return contour.map(([x,h]): Point => [s*x,h,z])
  })
  g.sweep(paint,wall)
  const end = s>0?3.228:4.41
  const upper = (end-4.425)*.5
  shell(g,l.belt,[s*1.174,1.249,upper],[.044,.129,4.425+end],.018)
  shell(g,trim,[s*1.164,1.334,upper],[.077,.055,4.425+end],.018)
  shell(g,trim,[s*1.15,2.426,upper],[.079,.043,4.425+end],.015)
  // A painted tide line is interrupted by the passenger doorway on the +X side.
  if (l === coach) {
    const current = coachStripe(s)
    g.ribbon(ivory,current,[s,0,0],.044,.004)
    g.ribbon(brass,current.map(([x,y,z]): Point=>[x,y+.083,z]),[s,0,0],.017,.004)
  }
  if (l.block) {
    const field: Point[] = [[s*1.19,.36,-.43],[s*1.19,.36,-1.86],[s*1.19,1.17,-1.86],[s*1.19,1.17,.52]]
    if (s<0) field.reverse()
    g.quad(l.block,field[0]!,field[1]!,field[2]!,field[3]!)
  }
  for (const axle of [rig.d.rear,rig.d.front]) {
    const arch = archStations(axle,.493,.425,.258).map(([z,y]):Point=>[s*1.157,y+.019,z])
    rail(g,rubber,arch,.025,5)
  }
  for (let i=0;i<portals.length-1;i++) {
    if (s>0 && i===portals.length-2) break
    const start=portals[i], finish=portals[i+1]
    windows.quad(l===coach?glass:tint,[outer,1.349,start],[outer,1.349,finish],[s*1.144,2.493,finish],[s*1.144,2.493,start])
    shell(g,trim,[s*1.16,1.899,start],[.072,1.216,.08],.023)
    g.tube(trim,[s*1.154,2.202,start],[s*1.154,2.202,finish],.019)
  }
  shell(g,trim,[s*1.155,1.902,s>0?3.226:4.249],[.084,1.225,.092],.027)
  for (const z of [-3.913,-1.524,.087,1.643,3.065]) {
    shell(g,amber,[s*1.191,.994,z],[.022,.049,.115],.009)
  }
  shell(g,chrome,[s*1.187,.32,.012],[.031,.045,3.983],.011)
  // Window-height upper panel and frame, both with corner returns.
  shell(g,l.cove,[s*1.122,2.619,-.014],[.124,.313,8.923],.059)
  for (const z of [-4.366,4.339]) {
    shell(g,l.corner,[s*1.127,1.849,z],[.116,1.429,.217],.044)
  }
  rail(g,trim,[[s*1.108,2.58,4.336],[s*1.355,2.53,4.485],[s*1.366,2.09,4.439]],.027)
  shell(g,rubber,[s*1.36,2.051,4.425],[.139,.309,.112],.045)
  shell(g,chrome,[s*1.36,2.051,4.367],[.108,.266,.032],.014)
}

function interior({ body:g, rig }: Assembly) {
  shell(g,trim,[0,.377,-.018],[1.675,.182,8.846],.067)
  shell(g,alloy,[0,.432,3.728],[2.326,.126,1.038],.045)
  for (const s of signs) {
    for (const axle of [-2.465,2.667]) {
      shell(g,trim,[s*.888,.751,axle],[.449,.458,1.089],.098)
    }
    // Seats are visible behind the glass and handrails. Keep an open central aisle.
    for (const z of [-3.632,-2.84,-2.048,-1.256,-.464,.328,1.12,1.912,2.704]) {
      const x = s*.755
      const y = Math.abs(z)>1.82?1.033:.918
      shell(g,0x365268,[x,y,z],[.615,.123,.447],.047)
      shell(g,0x365268,[x,y+.28,z-.227],[.611,.584,.113],.045)
      g.tube(brass,[x-.192,y+.594,z-.228],[x+.192,y+.594,z-.228],.018)
    }
    g.tube(brass,[s*.436,2.222,-4.15],[s*.436,2.222,3.172],.021)
    for (const z of [-3.318,-1.163,1.02,3.17]) {
      g.tube(brass,[s*.436,.453,z],[s*.436,2.473,z],.022)
    }
    for (const z of [-2.564,-1.762,-.687,.294,1.836,2.584]) {
      const x = s*.436
      g.tube(trim,[x,2.228,z],[x,2.05,z],.013)
      rail(g,brass,[[x,2.05,z],[x,1.967,z-.065],[x,1.967,z+.065],[x,2.05,z]],.011,4)
    }
  }
  // Raised driver berth and wheel on the -X side.
  shell(g,trim,[-.617,.864,3.688],[.661,.186,.644],.056)
  shell(g,trim,[-.617,1.185,3.391],[.609,.711,.153],.058)
  shell(g,trim,[-.58,1.027,4.206],[.994,.23,.382],.082)
  g.tube(alloy,[-.617,.914,4.075],[-.617,1.282,3.999],.048)
  const wheel: Point[] = Array.from({length:17},(_,i)=>{
    const a = i*Math.PI/8
    return [-.617+.207*Math.sin(a),1.292+.126*Math.cos(a),4.005+.147*Math.cos(a)]
  })
  g.bind(rig.steeringIndex)
  rail(g,rubber,wheel,.022)
  g.tube(trim,[-.81,1.292,4.005],[-.424,1.292,4.005],.022)
  g.bind(0)
  shell(g,brass,[.334,.929,3.91],[.096,.965,.073],.024)
  shell(g,trim,[.334,1.386,3.91],[.192,.183,.131],.041)
}

function door({ body:g, windows, paint }: Assembly) {
  g.bind(1)
  windows.bind(1)
  for (const z of [3.262,3.74,4.218]) shell(g,rubber,[1.172,1.439,z],[.076,2.149,.073],.027)
  for (const y of [.38,1.297,2.477]) shell(g,trim,[1.172,y,3.74],[.086,.106,1.033],.038)
  for (const z of [3.276,3.759]) {
    windows.quad(liveryOf(paint)===coach?glass:tint,[1.183,.416,z],[1.183,.416,z+.462],[1.183,2.456,z+.462],[1.183,2.456,z])
  }
  g.tube(brass,[1.222,1.024,3.726],[1.222,1.82,3.726],.016)
  g.bind(0)
  windows.bind(0)
}

function ends({ body:g, lamps, windows, paint }: Assembly) {
  const l = liveryOf(paint)
  shell(g,paint,[0,.788,-4.384],[2.301,1.023,.326],.116)
  shell(g,l.back,[0,1.87,-4.417],[2.296,1.42,.202],.083)
  shell(g,trim,[0,1.922,-4.533],[1.972,.93,.104],.042)
  shell(g,glass,[0,1.929,-4.597],[1.845,.815,.035],.014)
  for (let j=0;j<6;j++) shell(g,trim,[0,.583+.079*j,-4.554],[1.284,.037,.049],.015)
  shell(g,trim,[0,.37,-4.477],[2.323,.205,.284],.075)
  shell(g,rubber,[0,2.555,4.389],[2.234,.408,.229],.078)
  windows.quad(glass,[-1.11,1.173,4.534],[1.11,1.173,4.534],[1.086,2.394,4.467],[-1.086,2.394,4.467])
  for (const s of signs) {
    g.tube(trim,[s*1.121,1.141,4.513],[s*1.086,2.41,4.438],.046)
    g.tube(trim,[s*.553,1.178,4.557],[s*.452,1.457,4.544],.015)
    g.tube(trim,[s*.912,1.328,4.551],[s*.136,1.464,4.547],.018)
    shell(g,rubber,[s*.925,.825,-4.534],[.267,.666,.096],.035)
    for (let i=0;i<3;i++) shell(lamps,i===1?amber:stop,[s*.925,.65+i*.183,-4.592],[.218,.127,.034],.015)
  }
  g.bind(2)
  lamps.bind(2)
  shell(g,l.front??paint,[0,.763,4.381],[2.342,.948,.357],.128)
  if (l.skirt) shell(g,l.skirt,[0,.545,4.44],[2.352,.2,.262],.06)
  shell(g,l.edge??(l===coach?ivory:paint),[0,1.136,4.491],[2.334,.139,.182],.052)
  shell(g,trim,[0,.382,4.489],[2.353,.208,.26],.069)
  shell(g,rubber,[0,.716,4.563],[1.193,.369,.098],.045)
  for (let j=0;j<4;j++) shell(g,alloy,[0,.602+.069*j,4.618],[1.099,.023,.023],.01)
  for (const s of signs) {
    shell(g,rubber,[s*.865,.787,4.539],[.448,.369,.139],.056)
    shell(lamps,lens,[s*.865,.839,4.615],[.398,.147,.031],.014)
    shell(lamps,amber,[s*.968,.684,4.619],[.17,.049,.021],.009)
    shell(lamps,lens,[s*.891,.384,4.621],[.28,.062,.023],.01)
  }
  g.bind(0)
  lamps.bind(0)
}

/** Original fictional service "A2 LUZ". Vector strokes avoid font or texture downloads. */
export function destinationStrokes(draw: (points: Point[]) => void) {
  const letters = [
    [[[0,0],[0,.7],[.3,1],[.7,1],[1,.7],[1,0]],[[0,.48],[1,.48]]],
    [[[0,.8],[.2,1],[.8,1],[1,.8],[1,.63],[0,0],[1,0]]],
    [[[0,1],[0,0],[1,0]]],
    [[[0,1],[0,.17],[.22,0],[.78,0],[1,.17],[1,1]]],
    [[[0,1],[1,1],[0,0],[1,0]]]
  ]
  for (let i=0;i<letters.length;i++) {
    const x = [-.812,-.519,.015,.302,.586][i]
    for (const stroke of letters[i]) {
      draw(stroke.map(([u,v]):Point=>[x+u*.203,2.456+v*.223,4.515]))
    }
  }
}

const strokes: Record<string, [number, number][][]> = {
  0: [[[0,.15],[0,.85],[.2,1],[.8,1],[1,.85],[1,.15],[.8,0],[.2,0],[0,.15]]], 1: [[[.2,.8],[.55,1],[.55,0]],[[.2,0],[.9,0]]],
  2: [[[0,.8],[.2,1],[.8,1],[1,.8],[1,.63],[0,0],[1,0]]], 3: [[[0,.9],[.2,1],[.8,1],[1,.85],[1,.65],[.8,.52],[.4,.52]],[[.8,.52],[1,.38],[1,.15],[.8,0],[.2,0],[0,.1]]],
  4: [[[.75,0],[.75,1],[0,.3],[1,.3]]], 5: [[[1,1],[0,1],[0,.55],[.75,.6],[1,.45],[1,.15],[.8,0],[.2,0],[0,.1]]],
  6: [[[.95,.9],[.75,1],[.2,1],[0,.8],[0,.15],[.2,0],[.8,0],[1,.15],[1,.4],[.8,.55],[0,.5]]], 7: [[[0,1],[1,1],[.35,0]]],
  8: [[[.2,.53],[0,.7],[0,.87],[.2,1],[.8,1],[1,.87],[1,.7],[.8,.53],[.2,.53],[0,.37],[0,.13],[.2,0],[.8,0],[1,.13],[1,.37],[.8,.53]]],
  9: [[[1,.5],[.2,.45],[0,.6],[0,.85],[.2,1],[.8,1],[1,.85],[1,.2],[.8,0],[.2,0],[.05,.1]]],
  A: [[[0,0],[0,.7],[.3,1],[.7,1],[1,.7],[1,0]],[[0,.48],[1,.48]]], X: [[[0,0],[1,1]],[[0,1],[1,0]]], N: [[[0,0],[0,1],[1,0],[1,1]]],
  B: [[[0,0],[0,1],[.75,1],[1,.85],[1,.67],[.75,.53],[0,.53]],[[.75,.53],[1,.38],[1,.15],[.75,0],[0,0]]], H: [[[0,0],[0,1]],[[1,0],[1,1]],[[0,.5],[1,.5]]],
  M: [[[0,0],[0,1],[.5,.45],[1,1],[1,0]]], T: [[[0,1],[1,1]],[[.5,1],[.5,0]]], P: [[[0,0],[0,1],[.8,1],[1,.85],[1,.65],[.8,.5],[0,.5]]],
  S: [[[1,.88],[.8,1],[.2,1],[0,.85],[0,.66],[.2,.53],[.8,.5],[1,.36],[1,.14],[.8,0],[.2,0],[0,.12]]], E: [[[1,1],[0,1],[0,0],[1,0]],[[0,.52],[.8,.52]]]
}
/** The number of the line in lights over the windscreen, and small on the back. */
export function lineNumber(route: string) {
  const g = new Surface(), list = [...route].filter(c => strokes[c]).slice(0,5), pitch = .31
  for (const [i,c] of list.entries()) for (const s of strokes[c]!) {
    const x = (i - list.length/2)*pitch + .05
    rail(g,0xffb942,s.map(([u,v]): Point => [x+u*.21,2.45+v*.235,4.515]),.018,5)
  }
  g.bind(0)
  return g.geometry()
}

export function transit(a: Assembly, blank = false) {
  const { body:g } = a, l = liveryOf(a.paint)
  for (const s of signs) sidePanels(a,s)
  interior(a)
  door(a)
  ends(a)
  if (!blank) destinationStrokes(points=>rail(a.lamps,0xffb942,points,.016,5))
  shell(g,l.roof,[0,2.774,-.016],[2.375,.279,9.021],.124)
  shell(g,chrome,[0,2.971,-1.074],[1.694,.193,3.925],.088)
  for (let i=0;i<11;i++) shell(g,alloy,[0,3.07,-2.565+i*.274],[1.463,.027,.076],.01)
  shell(g,l.roof,[0,2.97,2.541],[1.516,.147,1.033],.058)
}
