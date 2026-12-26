import { alloy, amber, chrome, lens, rubber, shell, signs, stop, trim, type Assembly } from './chassis.ts'
import type { Point, Surface } from './mesh.ts'

// Signed width is in car space. Depth grows outwards on either end of the car.
// Separate rows can carry both the shoulder curvature and the height of a lens.
type Section = [x: number, y: number, depth: number, halfHeight: number]
function band(g: Surface, colour: number, end: number, rows: Section[], thickness: number) {
  const rings = rows.map(([x,y,z,h], i): Point[] => {
    const a = rows[Math.max(i-1,0)], b = rows[Math.min(i+1,rows.length-1)]
    const dx = b[0]-a[0], dz = b[2]-a[2], k = thickness/Math.hypot(dx,dz)
    const inset = x + dz*k, inner = end*(z-dx*k)
    const ring: Point[] = [[inset,y-h,inner],[x,y-h,end*z],[x,y+h,end*z],[inset,y+h,inner]]
    return end > 0 ? ring.reverse() : ring
  })
  g.sweep(colour,rings)
}

function panel(g: Surface, colour: number, end: number, side: number, path: Section[], thickness: number) {
  band(g, colour, end, side > 0 ? path : path.map(([x,y,d,h]): Section => [-x,y,d,h]).reverse(), thickness)
}

/** A fictional fleet mark. Hand-cut route glyphs, no local plate syntax. */
function plate(g: Surface, end: number, paint: number) {
  const front = end > 0
  const y = front ? .405 : .616, z = front ? 2.282 : 2.184
  shell(g, trim, [0,y,end*(z-.024)], [.532,.161,.043], .017)
  shell(g, 0x0d1921, [0,y,end*(z-.006)], [.495,.134,.012], .006)
  const stroke = (x: number, a: number, b: number, c: number, d: number, colour = 0xe6eee2) => {
    const dx = c-a, dy = d-b, k = .0067 / Math.hypot(dx,dy)
    const p = (u: number, v: number, s: number): Point => [end*(x+u-s*dy*k),y+v+s*dx*k,end*(z+.003)]
    g.quad(colour,p(a,b,-1),p(c,d,-1),p(c,d,1),p(a,b,1))
  }
  // One route word per paint variant. No numbers, local identifiers, or licence prefix.
  const motifs = ['TIDE','MIST','DUSK','DAWN','EAST']
  const route = motifs[((paint ^ paint >>> 8 ^ paint >>> 19) >>> 0) % motifs.length]
  const glyph: Record<string, string> = {
    T:'02 17', I:'02 17 68', D:'601586', E:'2068 34', M:'60428', S:'203586',
    U:'0682', K:'06 23 38', A:'618 35', W:'06482', N:'6082'
  }
  for (const s of signs) {
    stroke(-.191, -.031,0,0,s*.043,0x67d6c1)
    stroke(-.191, 0,s*.043,.031,0,0x67d6c1)
  }
  const grid = (i: string) => [(Number(i)%3-1)*.029, (1-Math.floor(Number(i)/3))*.041]
  for (let i = 0; i < route.length; i++) {
    for (const path of glyph[route[i]].split(' ')) {
      for (let j = 1; j < path.length; j++) {
        const [a,b] = grid(path[j-1]), [c,d] = grid(path[j])
        stroke(-.102+i*.095,a,b,c,d)
      }
    }
  }
}

function back({body:g,lamps,paint}: Assembly) {
  g.bind(0)
  lamps.bind(0)
  const shellPath: Section[] = [[.207,.802,2.166,.012],[.333,.782,2.167,.046],[.5,.776,2.169,.071],
    [.655,.781,2.167,.078],[.73,.788,2.154,.079],[.803,.807,2.128,.072],[.852,.828,2.066,.059],
    [.878,.845,1.989,.04],[.902,.856,1.858,.006]]
  for (const s of signs) {
    panel(g,0x371921,-1,s,shellPath,.034)
    const rim = (d: number, h: number, shift: number, count: number): Section[] =>
      shellPath.slice(0,count).map(([x,y,z,a])=>[x,y+shift*a,z+d,h*Math.min(1,a/.036)])
    panel(lamps,stop,-1,s,rim(.006,.015,.58,9),.008)
    panel(lamps,0xf0281d,-1,s,rim(.007,.009,-.38,8),.008)
    panel(lamps,amber,-1,s,[[.655,.78,2.175,.008],[.73,.787,2.162,.01],[.798,.804,2.135,.009]],.01)
    panel(lamps,lens,-1,s,[[.375,.78,2.175,.007],[.495,.772,2.177,.011]],.008)
    panel(g,rubber,-1,s,[[.517,.776,2.179,.072],[.528,.776,2.179,.073]],.015)
    g.ribbon(trim,[[s*.525,.697,-2.159],[s*.474,.57,-2.159],[s*.407,.524,-2.159],[s*.12,.516,-2.159],[0,.516,-2.159]], [0,0,-1], .005,.004)
    g.ribbon(trim,[[s*.525,.844,-2.158],[s*.535,.914,-2.153],[s*.546,.975,-2.137],[s*.565,.971,-2.085],[s*.592,.985,-1.89],[s*.632,.993,-1.52],[s*.661,.991,-1.163]], [0,1,-1], .006,.005)
    panel(g,0x491f29,-1,s,[[.523,.423,2.16,.013],[.666,.419,2.159,.023],[.756,.425,2.148,.017],[.808,.439,2.114,.005]],.016)
    panel(lamps,stop,-1,s,[[.556,.422,2.165,.006],[.666,.42,2.165,.01],[.75,.426,2.153,.007]],.008)
    g.tube(alloy,[s*.572,.271,-2.048],[s*.572,.271,-2.19],.058,.054,12)
    g.tube(0x080e16,[s*.572,.271,-2.186],[s*.572,.271,-2.195],.04,.04,12)
  }
  const lip: Section[] = [[-.725,.91,2.105,.008],[-.545,.951,2.135,.019],[0,.962,2.137,.023],[.545,.951,2.135,.019],[.725,.91,2.105,.008]]
  band(g,paint,-1,lip,.076)
  band(g,chrome,-1,[[-.236,.79,2.173,.004],[-.14,.776,2.176,.008],[0,.773,2.176,.008],[.14,.776,2.176,.008],[.236,.79,2.173,.004]],.009)
  band(g,trim,-1,[[-.338,.682,2.16,.004],[-.242,.708,2.17,.012],[0,.713,2.171,.012],[.242,.708,2.17,.012],[.338,.682,2.16,.004]],.019)
  for (const s of signs) {
    panel(lamps,0xe8debf,-1,s,[[.088,.705,2.176,.005],[.153,.704,2.176,.005]],.009)
    g.ribbon(trim,[[s*.888,.427,-1.903],[s*.861,.428,-2.011],[s*.812,.433,-2.102],[s*.763,.45,-2.133],[s*.59,.464,-2.156],[0,.47,-2.156]], [s*.6,0,-1], .005,.005)
  }
  band(g,trim,-1,[[-.795,.331,2.11,.024],[-.69,.318,2.155,.068],[-.436,.316,2.168,.07],[0,.309,2.174,.081],[.436,.316,2.168,.07],[.69,.318,2.155,.068],[.795,.331,2.11,.024]],.088)
  band(g,alloy,-1,[[-.422,.329,2.173,.005],[-.347,.307,2.177,.01],[0,.303,2.183,.011],[.347,.307,2.177,.01],[.422,.329,2.173,.005]],.012)
  plate(g,-1,paint)
}

function front({body:g,lamps,paint}: Assembly) {
  g.bind(2)
  lamps.bind(2)
  band(g,rubber,1,[[-.817,.385,2.124,.008],[-.741,.376,2.188,.065],[-.68,.373,2.204,.083],[-.47,.378,2.23,.101],[0,.372,2.258,.105],[.47,.378,2.23,.101],[.68,.373,2.204,.083],[.741,.376,2.188,.065],[.817,.385,2.124,.008]],.1)
  band(g,trim,1,[[-.761,.301,2.156,.005],[-.68,.287,2.211,.016],[-.37,.269,2.247,.016],[0,.268,2.261,.015],[.37,.269,2.247,.016],[.68,.287,2.211,.016],[.761,.301,2.156,.005]],.066)
  band(g,rubber,1,[[-.424,.668,2.199,.042],[-.339,.625,2.215,.091],[0,.622,2.22,.095],[.339,.625,2.215,.091],[.424,.668,2.199,.042]],.05)
  for (let j=0; j<4; j++) {
    const y = .559+j*.04, x = .345+j*.021
    band(g, j === 3 ? chrome : alloy, 1, [[-x,y+.016,2.218,.005],[0,y,2.226,.006],[x,y+.016,2.218,.005]],.017)
  }
  plate(g,1,paint)
  for (const s of signs) {
    panel(g,trim,1,s,[[.372,.661,2.199,.031],[.485,.641,2.209,.064],[.661,.652,2.21,.077],[.747,.672,2.184,.065],[.809,.693,2.125,.044],[.857,.717,1.979,.007]],.053)
    panel(lamps,lens,1,s,[[.398,.667,2.208,.008],[.49,.685,2.219,.013],[.667,.703,2.218,.012],[.748,.711,2.192,.011],[.814,.724,2.119,.009],[.853,.723,2.009,.007]],.012)
    panel(lamps,amber,1,s,[[.743,.665,2.192,.015],[.788,.681,2.158,.019],[.816,.689,2.112,.006]],.01)
    for (const x of [.522,.64]) {
      g.tube(chrome,[s*x,.639,2.192],[s*x,.639,2.222],.048,.043,10)
      g.tube(rubber,[s*x,.639,2.218],[s*x,.639,2.226],.036,.035,10)
      lamps.tube(lens,[s*x,.639,2.222],[s*x,.639,2.231],.024,.025,10)
    }
    panel(g,alloy,1,s,[[.467,.357,2.239,.008],[.654,.353,2.214,.01],[.7,.379,2.206,.014],[.735,.464,2.194,.006]],.02)
    panel(g,paint,1,s,[[.247,.494,2.24,.009],[.408,.502,2.233,.02],[.558,.514,2.218,.023],[.752,.548,2.189,.021],[.836,.579,2.075,.003]],.052)
    g.ribbon(trim,[[s*.8,.516,2.154],[s*.777,.527,2.182],[s*.704,.522,2.197],[s*.559,.493,2.222],[s*.417,.482,2.236]], [0,0,1], .005,.006)
    panel(lamps,lens,1,s,[[.504,.393,2.233,.015],[.605,.4,2.218,.013],[.669,.408,2.204,.006]],.012)
  }
}

export function fascia(a: Assembly) {
  back(a)
  front(a)
  a.body.bind(0)
  a.lamps.bind(0)
}
