import { alloy, amber, archStations, chrome, glass, lens, rail, rubber, shell, signs, stop, trim, type Assembly } from './chassis.ts'
import type { Point } from './mesh.ts'

function wings(a: Assembly, front: boolean) {
  const { body:g, paint, rig } = a
  const axle = front ? rig.d.front : rig.d.rear
  const stations = archStations(axle, .367, .316, .214)
  if (front) stations.push([1.858,.213],[2.067,.23],[2.152,.249],[2.191,.303])
  else stations.unshift([-2.134,.294],[-2.112,.255],[-1.977,.223])
  const rings = stations.map(([z,bottom]): Point[] => {
    const nose = front ? Math.max(0,z-1.54) : Math.max(0,-1.65-z)
    const w = .906 - nose * nose * .212
    const top = (front ? .958 : 1.005) - nose * (front ? .251 : .107) - Math.max(0,z-1.03) * .035
    const shoulder = top - .089
    const sill = Math.min(shoulder - .041, bottom + .084)
    return [[-w+.092,bottom,z],[w-.092,bottom,z],[w-.017,sill,z],[w,shoulder-.064,z],[w-.009,shoulder,z],
      [w-.108,top-.024,z],[w*.45,top-.003,z],[0,top,z],[-w*.45,top-.003,z],[-w+.108,top-.024,z],
      [-w+.009,shoulder,z],[-w,shoulder-.064,z],[-w+.017,sill,z]]
  })
  g.bind(0,2).sweep(paint, rings, stations.map(([z]) => Math.max(0,(z-1.762)/.429)))
  g.bind(0)
  for (const s of signs) {
    const arches = archStations(axle,.367,.316,.214).map(([z,y]): Point => [s * (.893 - Math.max(0,Math.abs(z)-1.56)**2*.21), y+.018,z])
    rail(g, trim, arches, .016, 4)
  }
}

function cabin({ body:g, windows, paint, rig }: Assembly) {
  shell(g, trim, [0,.267,0], [1.743,.184,2.023], .043)
  shell(g, rubber, [0,.358,0], [1.657,.072,1.991], .023)
  for (const s of signs) {
    shell(g, trim, [s*.88,.258,0], [.097,.101,1.952], .028)
    rail(g, chrome, [[s*.908,.273,-.913],[s*.926,.261,0],[s*.91,.262,.927]], .011)
    // Sandwiched metal door leaf with an independently hinged right-hand front door.
    for (const front of [false,true]) {
      const joint = front && s < 0 ? 1 : 0
      g.bind(joint)
      windows.bind(joint)
      const z0 = front ? -.082 : -.965, z1 = front ? .966 : -.095
      const top0 = front ? -.085 : -.715, top1 = front ? .462 : -.113
      const door = [z0, z1].map((z): Point[] => {
        const ys = [[.798,.323],[.865,.315],[.901,.382],[.91,.658],[.894,.86],
          [.846,.945],[.793,.931],[.777,.864],[.779,.42]]
        if (s < 0) ys.reverse()
        return ys.map(([x,y]): Point => [s*x,y,z])
      })
      g.sweep(paint,door)
      rail(g, trim, [[s*.875,.332,z0],[s*.916,.678,z0],[s*.895,.863,z0],[s*.848,.951,z0]], .009)
      rail(g, chrome, [[s*.851,.954,z0],[s*.851,.954,z1]], .013)
      const pane: Point[] = [[s*.837,.952,z0],[s*.837,.952,z1],[s*.68,1.356,top1],[s*.68,1.356,top0]]
      windows.quad(glass,pane[0],pane[1],pane[2],pane[3])
      rail(g, trim, [pane[0],pane[3],pane[2],pane[1]], .024)
      if (front) {
        g.bind(0).tube(paint, [s*.824,.919,z1+.012], [s*.66,1.367,top1-.017], .037,.033)
        g.bind(joint)
        g.tube(trim, [s*.852,.964,.704], [s*.967,1.014,.72], .024)
        g.oval(paint, [s*.987,1.031,.72], [.095,.057,.105], 10, 5)
        g.oval(chrome, [s*.994,1.033,.649], [.079,.046,.028], 10, 4)
      } else {
        const pillar = [[.831,.934,-.936,-1.14],[.76,1.146,-.824,-.952],[.668,1.357,-.684,-.793]]
          .map(([x,y,near,far]): Point[] => [
            [s*x-.034,y,near],[s*x+.034,y,near],[s*x+.034,y,far],[s*x-.034,y,far]
          ])
        g.sweep(paint, pillar)
      }
      const end = z0 + (front ? .151 : .165)
      g.tube(trim, [s*.904,.796,end], [s*.907,.796,end+.156], .022)
      g.tube(chrome, [s*.925,.801,end], [s*.925,.801,end+.156], .014)
    }
    g.bind(0)
    windows.bind(0)
    g.tube(trim, [s*.831,.944,-.089], [s*.679,1.382,-.09], .036)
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
      [w-.11,h-.009,z],[0,h,z],[-w+.11,h-.009,z],[-w+.024,h-.024,z],[-w,h-.046,z]])
  g.sweep(paint,roof)
  windows.quad(glass, [-.829,.951,.966],[.829,.951,.966],[.685,1.374,.479],[-.685,1.374,.479])
  windows.quad(glass, [.819,.98,-1.131],[-.819,.98,-1.131],[-.68,1.38,-.74],[.68,1.38,-.74])
  for (const s of signs) {
    g.tube(paint,[s*.819,.942,-1.167],[s*.664,1.381,-.726],.04)
    g.tube(trim,[s*.442,.97,.96],[s*.442-.393,.983,.943],.009)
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

function fascia({ body:g, lamps, paint }: Assembly) {
  g.bind(2)
  lamps.bind(2)
  shell(g, trim, [0,.385,2.182], [1.584,.213,.148], .044)
  shell(g, rubber, [0,.622,2.186], [.897,.192,.094], .043)
  for (let j=0; j<3; j++) shell(g, alloy, [0,.562+j*.054,2.234], [.844-j*.03,.012,.016], .005)
  shell(g, paint, [0,.498,2.213], [1.438,.071,.066], .03)
  shell(g, rubber, [0,.408,2.264], [.383,.119,.022], .008)
  shell(g, chrome, [0,.414,2.28], [.278,.019,.01], .004)
  for (const s of signs) {
    const x = s*.621
    shell(g, rubber, [x,.644,2.164], [.355,.159,.108], .041)
    shell(lamps, lens, [x,.657,2.22], [.314,.083,.018], .008)
    shell(lamps, amber, [s*.795,.632,2.19], [.039,.074,.023], .008)
    shell(lamps, lens, [x,.386,2.262], [.161,.034,.014], .006)
    g.bind(0)
    lamps.bind(0)
    shell(g, rubber, [s*.617,.773,-2.112], [.442,.189,.119], .038)
    shell(lamps, stop, [s*.617,.796,-2.173], [.405,.074,.019], .008)
    shell(lamps, amber, [s*.753,.725,-2.171], [.13,.038,.021], .009)
    g.tube(alloy, [s*.612,.256,-2.019], [s*.612,.256,-2.188], .051,.049,12)
    g.tube(rubber,[s*.612,.256,-2.184],[s*.612,.256,-2.193],.037,.037,12)
    g.bind(2)
    lamps.bind(2)
  }
  g.bind(0)
  lamps.bind(0)
  shell(g, trim,[0,.383,-2.129],[1.63,.135,.132],.048)
  shell(g, rubber,[0,.615,-2.151],[.409,.138,.036],.014)
  shell(g, chrome,[0,.619,-2.175],[.292,.021,.015],.006)
  shell(g, chrome,[0,.792,-2.145],[.74,.024,.041],.01)
  shell(lamps, stop, [0,1.308,-.842],[.366,.032,.05],.012)
}

export function saloon(a: Assembly) {
  wings(a,false)
  wings(a,true)
  cabin(a)
  fascia(a)
}
