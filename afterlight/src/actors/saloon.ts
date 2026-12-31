import { SaloonGlass } from './saloon-glass.ts'
import { fascia } from './saloon-fascia.ts'
import { archStations, gapOf, slim, chrome, rail, rubber, shell, signs, trim, type Assembly } from './chassis.ts'
import type { Point } from './mesh.ts'
import { fit, lettering } from './car-styles.ts'

function wings(a: Assembly, front: boolean) {
  const { body:g, paint, rig } = a
  const axle = front ? rig.d.front : rig.d.rear
  const stations = archStations(axle, .367, .316, .214)
  if (front) stations.push([1.858,.213],[2.007,.223],[2.096,.234],[2.156,.258],[2.191,.303])
  else stations.unshift([-2.153,.39],[-2.135,.35],[-2.092,.322],[-2.028,.302],[-1.928,.278],[-1.812,.245])
  const seams: Point[] = [], crests: Point[] = []
  const rings = stations.map(([z,bottom]): Point[] => {
    const nose = front ? Math.max(0,z-1.54) : Math.max(0,-1.65-z)
    const f = nose / (front ? .651 : .503)
    const w = .906 - .076*f*f - .104*f**8
    const top = front ? .958 - nose*.251 - Math.max(0,z-1.03)*.035 - .034*f**9
      : 1.005 - .027*f*f - .065*f**9
    if (front) {
      seams.push([w*.65,top-.01,z])
      crests.push([w*.42,top-.003,z])
    }
    const shoulder = top - .09
    const sill = Math.min(shoulder - .041, bottom + .084)
    return [[-w+.092,bottom,z],[w-.092,bottom,z],[w-.017,sill,z],[w,shoulder-.064,z],[w-.009,shoulder,z],
      [w-.05,top-.045,z],[w-.108,top-.024,z],[w*.65,top-.011,z],[w*.42,top-.003,z],[0,top,z],
      [-w*.42,top-.003,z],[-w*.65,top-.011,z],[-w+.108,top-.024,z],[-w+.05,top-.045,z],
      [-w+.009,shoulder,z],[-w,shoulder-.064,z],[-w+.017,sill,z]]
  })
  const blends = stations.map(([z]) => Math.min(1,Math.max(0,(z-1.762)/.429)))
  g.bind(0,2).sweep(paint, rings, blends, front ? 'first' : 'last')
  // The end panel has metal in the middle too, so that a blow can bend it.
  const row = front ? rings.length - 1 : 0, edge = rings[row]
  const y = (edge[0][1] + edge[9][1]) / 2
  const face = [.06,.2,.35,.5,.65,.8,.92,1].map(k => edge.map(([px,py,pz]): Point => [px*k, y+(py-y)*k, pz]))
  if (front) face.reverse()
  g.sweep(paint, face, face.map(() => blends[row]), front ? 'last' : 'first')
  if (front) for (const s of signs) {
    // Bonnet cuts and longitudinal creases use exactly the wing's damage weights.
    const side = ([x,y,z]: Point): Point => [s*x,y,z]
    g.ribbon(gapOf(paint),seams.map(side), [0,1,0], slim(.005),.003,blends)
    g.ribbon(paint,crests.map(side), [0,1,0], .016,.006,blends)
  }
  g.bind(0)
  for (const s of signs) {
    const arches = archStations(axle,.367,.316,.214).map(([z,y]): Point => [s * (.893 - Math.max(0,Math.abs(z)-1.56)**2*.21), y+.018,z])
    rail(g, gapOf(paint), arches, slim(.016,.5), 4)
  }
}

function cabin(a: Assembly) {
  const { body:g, paint, rig } = a
  const at = (x: number, y: number, z: number) => fit(a.style,[x,y,z]), tall = a.style === 'hatch' || a.style === 'mpv'
  const windows = new SaloonGlass(a.style)
  a.windows = windows
  shell(g, trim, [0,.267,0], [1.743,.184,2.023], .043)
  shell(g, rubber, [0,.358,0], [1.657,.072,1.991], .023)
  for (const s of signs) {
    shell(g, trim, [s*.88,.258,0], [.097,.101,1.952], .028)
    rail(g, chrome, [[s*.908,.273,-.913],[s*.926,.261,0],[s*.91,.262,.927]], .011)
    // Sandwiched metal door leaf with an independently hinged right-hand front door.
    for (const front of [false,true]) {
      const joint = front && s < 0 ? 1 : 0
      g.bind(joint)
      const z0 = front ? -.082 : -.965, z1 = front ? .966 : -.095
      const top0 = front ? -.085 : -.715, top1 = front ? .462 : -.113
      const door = [z0, z1].map((z): Point[] => {
        const ys = [[.798,.323],[.865,.315],[.901,.382],[.91,.658],[.894,.86],
          [.846,.945],[.793,.931],[.777,.864],[.779,.42]]
        if (s < 0) ys.reverse()
        return ys.map(([x,y]): Point => [s*x,y,z])
      })
      g.sweep(paint,door)
      rail(g, gapOf(paint), [[s*.875,.332,z0],[s*.916,.678,z0],[s*.895,.863,z0],[s*.848,.951,z0]], slim(.009,.5))
      rail(g, chrome, [[s*.851,.954,z0],[s*.851,.954,z1]], .013)
      g.ribbon(paint, [[s*.897,.854,z0],[s*.904,.835,(z0+z1)/2],[s*.901,.826,z1]], [s,0,0], .012,.007)
      g.ribbon(gapOf(paint), [[s*.892,.354,z0],[s*.901,.367,z0+.18],[s*.908,.422,z1-.16],[s*.908,.429,z1]], [s,0,0], .004,.003)
      if (front) g.ribbon(gapOf(paint), [[s*.902,.392,z1-.042],[s*.914,.649,z1-.02],[s*.895,.857,z1-.012],[s*.848,.944,z1-.01]], [s,0,0], slim(.006),.004)
      const pane: Point[] = [at(s*.837,.952,z0),at(s*.837,.952,z1),at(s*.68,1.356,top1),at(s*.68,1.356,top0)]
      windows.side(s,joint,z0,z1,top0,top1)
      rail(g, trim, [pane[0],pane[3],pane[2],pane[1]], .024)
      if (front) {
        g.bind(0).tube(paint, [s*.824,.919,z1+.012], at(s*.66,1.367,top1-.017), .037,.033)
        g.bind(joint)
        // The exposed door card, grab handle and armrest travel with the hinged leaf.
        shell(g, trim, [s*.789,.637,.439], [.052,.467,.957], .022)
        shell(g, rubber, [s*.763,.643,.439], [.033,.191,.89], .015)
        g.ribbon(0x47515d,[[s*.744,.553,.035],[s*.727,.556,.371],[s*.722,.588,.539],[s*.75,.689,.774]], [s,0,0], .034,.02)
        g.tube(chrome, [s*.737,.727,.451], [s*.737,.74,.594], .012,.013,6)
        g.tube(trim, [s*.852,.964,.704], [s*.967,1.014,.72], .024)
        g.oval(paint, [s*.987,1.031,.72], [.095,.057,.105], 10, 5)
        g.oval(chrome, [s*.994,1.033,.649], [.079,.046,.028], 10, 4)
      } else {
        const pillar = [[.831,.934,-.936,-1.14],[.76,1.146,-.824,-.952],[.668,1.357,-.684,-.793]]
          .map(([x,y,near,far]): Point[] => [
            at(s*x-.034,y,near),at(s*x+.034,y,near),at(s*x+.034,y,far),at(s*x-.034,y,far)
          ])
        g.sweep(paint, pillar)
      }
      const end = z0 + (front ? .151 : .165)
      g.tube(trim, [s*.904,.796,end], [s*.907,.796,end+.156], .022)
      g.tube(chrome, [s*.925,.801,end], [s*.925,.801,end+.156], .014)
    }
    g.bind(0)
    g.tube(trim, [s*.831,.944,-.089], at(s*.679,1.382,-.09), .036)
    // Seats have cushions, head restraints and angled back supports.
    for (const z of [-.552,.144]) {
      const x = s*.409
      shell(g, 0x34414d, [x,.398,z], [.601,.109,.501], .048)
      g.profile(0x34414d, [[.416,.285,.085,z-.21,x],[.873,.255,.09,z-.285,x],[.967,.206,.074,z-.291,x]], 10)
      g.tube(chrome, [x,.92,z-.291], [x,1.048,z-.293], .018)
      shell(g, trim, [x,1.068,z-.293], [.316,.163,.138], .054)
    }
  }
  const roof: Point[][] = [[-.822,1.35,.635],[-.733,1.403,.694],[-.406,1.459,.714],[.203,1.452,.702],[.47,1.4,.686],[.531,1.366,.655]]
    .map(([z,h,w]) => [[-w+.039,h-.074,z],[w-.039,h-.074,z],[w,h-.046,z],[w-.024,h-.024,z],
      [w-.11,h-.009,z],[0,h,z],[-w+.11,h-.009,z],[-w+.024,h-.024,z],[-w,h-.046,z]].map(([x,y,k]) => at(x,y,k)))
  // A dark load bay under the longer side glass.
  if (tall) shell(g, rubber, [0,1.0,-1.42], [1.6,.04,.98], .015)
  g.sweep(a.style === 'taxi' ? 0xf1ead6 : paint,roof)
  if (a.style === 'taxi') roofSign(a)
  for (const s of signs) {
    windows.screen(s,a)
    g.tube(paint,at(s*.819,.942,-1.167),at(s*.664,1.381,-.726),.04)
  }
  shell(g, trim, [0,.807,.762], [1.59,.237,.332], .085)
  shell(g, trim, [0,.501,.071], [.193,.275,.807], .052)
  g.tube(trim,[-.409,.759,.611],[-.409,.921,.48],.044)
  const wheel: Point[] = Array.from({length:17},(_,i) => {
    const t = i * Math.PI/8
    return [-.409+.164*Math.sin(t),.921+.161*Math.cos(t),.48+.04*Math.cos(t)]
  })
  g.bind(rig.steeringIndex)
  rail(g, rubber, wheel, .017)
  g.tube(trim,[-.55,.922,.48],[-.27,.922,.48],.021)
}

/** A lit box across the roof, read from both ends. */
function roofSign({ body:g, lamps }: Assembly) {
  shell(g, trim, [0,1.462,-.02], [.62,.04,.2], .012)
  lamps.bind(0)
  shell(lamps, 0xd9c98f, [0,1.54,-.02], [.58,.13,.15], .02)
  for (const end of signs) lettering(lamps, 'TAXI', 0x14100a, [0,1.54,-.02+end*.079], end, .112, .078, .0085)
}

export function saloon(a: Assembly) {
  wings(a,false)
  wings(a,true)
  cabin(a)
  const body = a.body.count
  fascia(a)
  a.body.mounted = [body, a.body.count]
  a.lamps.mounted = [0, a.lamps.count]
}
