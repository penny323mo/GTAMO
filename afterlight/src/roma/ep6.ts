/** Rua do Leste do Lago. Separate surveyed lots and separate evidence in west-gate.md. */
import {DoubleSide,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import {residentWalls} from '../city/footprint.ts'
import type {Building} from '../world/types.ts'
import {Form,random,type V} from './furnish-form.ts'

const pump=544119837,lot=544119838
const profile=[[-1020.49,-262.73],[-999.98,-262.55],[-1000.07,-246.11],[-1020.56,-246.28]]
const footprint=[[-1001.98,-241.11],[-1002.32,-235.29],[-1013.66,-235.97],[-1013.32,-241.79]]
const cast=0xb7aa97,slate=0x746d60,mortar=0x927e69,metal=0x88857b
const stone=[0xd2c3ad,0xd1c0ac,0xcabca8,0xd5c5af,0xcfbfaa]

function verified(b:Building,id:number){
  const edges=id===pump?profile:footprint
  return b.levels===null&&b.base===0&&b.points.length===edges.length&&
    b.points.every(([x,z],i)=>x===edges[i][0]&&z===edges[i][1])&&
    (id===pump?b.kind==='industrial'&&b.height===8.8&&b.heightSource==='height'&&
      b.zh==='EP6污水泵房'&&b.pt==='Estação Elevatória de Águas Residuais EP6':
      b.kind==='yes'&&b.height===null&&b.heightSource==='unknown'&&!b.zh&&!b.pt)
}

function pumpingStation(shell:Form,trim:Form,glass:Form,green:Form){
  const r=random(pump)
  const stoneTint=()=>stone[Math.floor(r()*stone.length)]
  // Lined roof, four upper vents and a pair of mushroom caps above the
  // western end. The ridge height is the OSM value, not the slab height.
  shell.block(0,3.305,0,19.40,6.61,15.16,mortar)
  shell.block(0,6.65,0,19.72,.13,15.47,cast)
  for(const s of [-1,1]){
    shell.block(0,6.83,s*7.858,19.82,.42,.248,cast)
    shell.block(s*9.791,6.83,0,.24,.42,15.61,cast)
    trim.block(0,7.047,s*7.858,19.79,.044,.281,0xe0d2c0)
    trim.block(s*9.797,7.047,0,.273,.044,15.453,0xe0d2c0)
  }
  for(const [x,z,d] of [[-7.1,-4.84,1.53],[-1.12,-2.73,1.59],[5.89,2.58,1.53],[7.98,2.58,1.55]]){
    shell.block(x,7.063,z,d-.19,.84,1.144,0x494238)
    for(let j=0;j<5;j++){
      const y=6.882+.15*j
      shell.block(x,y,z,d,.086,1.416,0xcebea9,d-.083,1.318)
    }
    trim.block(x,7.597,z,d+.07,.071,1.43,0xe0d3c2)
  }
  for(const [i,x] of [-1.2,.84].entries()){
    shell.block(x,7.104,-3.514,1.051,.794,1.051,cast)
    const y=i?8.435:8.38
    shell.column(x,-3.51,[[7.5,.384],[7.59,.45],[7.73,.405],[y-.18,.411]],metal,12)
    for(let j=0;j<5;j++){
      const a=2*Math.PI*j/5,u=x+Math.cos(a)*.45,v=-3.51+Math.sin(a)*.45
      trim.pipe([u,y-.34,v],[u,y,v],.027,.027,metal,5)
    }
    shell.column(x,-3.51,[[y,.771],[y+.093,.763],[y+.303,.278],[i?8.8:8.748,.059]],0xcfc9bb,14)
  }
  // South has paired recessed lights with pale reveals. North is not
  // documented beyond the outline, so the tiling there stays uninterrupted.
  const w=19.8/30,h=6.68/8
  for(const s of [-1,1]){
    for(let i=0;i<30;i++)for(let j=0;j<8;j++){
      if(s===1&&j===4&&[4,5,14,15,24,25].includes(i))continue
      const x=(i-14.5)*w,y=.137+(j+.5)*h
      shell.block(x,y,7.744*s,w-.012,h-.012,.197,stoneTint())
    }
    for(let i=0;i<24;i++)for(let j=0;j<8;j++){
      const z=(i-11.5)*.644,y=.137+(j+.5)*h
      shell.block(9.786*s,y,z,.227,h-.012,.633,stoneTint())
    }
    shell.block(0,.082,s*7.68,19.81,.17,.325,slate)
    shell.block(s*9.792,.082,0,.235,.17,15.43,slate)
  }
  for(const x of [-6.6,0,6.6]){
    for(const j of [-1,1]){
      trim.block(x,.137+4.5*h+j*(h/2-.03),7.744,1.32,.064,.37,cast)
      trim.block(x+j*.631,.137+4.5*h,7.731,.06,h-.118,.273,cast)
      glass.block(x+j*.314,.137+4.5*h,7.631,.571,h-.113,.054,0x192728)
    }
    trim.block(x,.137+4.5*h,7.738,.069,h-.073,.242,0xaaa99d)
  }
  // Rectangular planted panels, stepped rather than a continuous hedge.
  for(const face of [1,-1,0]){
    const count=face?23:29
    const place=(a:number,y:number,d:number):V=>face?[face*(9.922+d),y,a]:[a,y,7.874+d]
    for(let i=0;i<count;i++){
      const a=(i-(count-1)*.5)*.66
      const levels=face?((i===1||i===12||i===21)?4:1+(i%2)):
        [1,3,3,1,2,2,1,1,2,1,3,1,1,2,3,1,1,2,1,2,3,1,1,3,1,2,1,3,4][i]
      if(face&&i>=4&&i<11)continue
      for(let j=0;j<levels;j++){
        const y=.34+.65*j
        const [x,,z]=place(a,y,.023)
        const tint=j===0?0x263c26:0x31492b
        green.block(x,y,z,face?.139:.653,.65,face?.653:.139,tint)
        for(let k=0;k<8;k++){
          const u=a+(k%3-1)*.17,v=y+Math.floor(k/3)*.159-.137+r()*.055
          const vertex=(b:number,h:number,d:number)=>green.vertex(place(u+b,v+h,d),
            [0x304c2a,0x455f32,0x253d24,0x35552f,0x45643a][Math.floor(r()*5)])
          const tip=vertex(.032,.023,.158+r()*.018)
          const l=vertex(-.135,.111,.079),b=vertex(.03,-.133,.067),q=vertex(.139,.068,.082)
          green.tri(l,b,tip);green.tri(tip,b,q)
        }
      }
    }
  }
  // Vertical rainwater pipes in the return walls.
  for(const s of [-1,1]){
    const x=s*9.979
    trim.pipe([x,.19,-4.191],[x,6.64,-4.191],.066,.066,metal,7)
    for(const y of [.45,2.34,4.52,6.32])trim.block(x,y,-4.191,.187,.074,.152,slate)
  }
}

function lowPlot(shell:Form,trim:Form){
  // Preserve the mapped outline without inventing a bakery or assigning the
  // neighbouring pump house's name. No use, floors or roof height surveyed.
  shell.block(0,1.45,0,11.024,2.90,5.523,0xafa99b)
  shell.block(0,.125,0,11.149,.25,5.576,0x787868)
  shell.block(0,2.986,0,11.25,.226,5.741,0x898478)
  shell.block(0,3.13,0,11.164,.14,5.648,0xc9c4ba)
  for(const s of [-1,1]){
    for(let j=0;j<14;j++)trim.block((j-6.5)*.776,1.55,2.772*s,.025,2.60,.028,0x82796c)
    for(let j=0;j<7;j++)trim.block(5.522*s,1.55,(j-3)*.709,.021,2.60,.026,0x82796c)
  }
}

function build(rows:readonly Building[],id:number){
  const sites=rows.filter(b=>b.id===id),isPump=id===pump
  const group=new Group(),claimed=new Set<number>()
  group.name=isPump?'湖東街 · EP6污水泵房':'湖東街 · 未核實低層輪廓'
  const colliders:ReturnType<typeof residentWalls>[number]['walls']=[]
  const parts:Mesh<ReturnType<Form['geometry']>,MeshStandardMaterial>[]=[]
  let fine:Mesh|undefined,shrub:Mesh|undefined,released=false
  if(sites.length&&sites.every(b=>verified(b,id))){
    const b=sites[0]
    claimed.add(id)
    for(const wall of residentWalls([b],claimed)[0].walls)
      colliders.push(isPump?wall:{...wall,height:3.2})
    const shell=new Form(),trim=new Form(),glass=new Form(),green=new Form()
    if(isPump)pumpingStation(shell,trim,glass,green)
    else lowPlot(shell,trim)
    const at=isPump?profile:footprint
    const a=at[0],p=at[isPump?1:3]
    const axis=isPump?-1:1
    group.position.set((a[0]+at[2][0])/2,0,(a[1]+at[2][1])/2)
    group.rotation.y=Math.atan2(axis*(p[1]-a[1]),-axis*(p[0]-a[0]))
    function add(form:Form,part:string,roughness:number,metalness:number,shadows=false){
      const m=new Mesh(form.geometry(),new MeshStandardMaterial({side:DoubleSide,vertexColors:true,roughness,metalness}))
      m.name=group.name+' · '+part;m.castShadow=shadows;m.receiveShadow=true
      m.userData.dry=roughness
      group.add(m);parts.push(m)
      return m
    }
    add(shell,isPump?'石板外牆與屋頂通風蓋':'素牆與收口',.69,.058,true)
    fine=add(trim,'壓邊及金屬件',.52,.27)
    if(isPump){
      add(glass,'成對高窗',.185,.47)
      shrub=add(green,'牆邊種植格',.865,.007,true)
    }
  }
  return Object.assign(group,{claimed:claimed as ReadonlySet<number>,colliders,
    update(camera:Vector3,night:number,wet:number){
      if(released||!fine)return
      const d=Math.hypot(camera.x-group.position.x,camera.z-group.position.z)
      fine.visible=d<(fine.visible?158:141)
      if(shrub)shrub.visible=d<(shrub.visible?281:249)
      for(const part of parts){
        part.material.roughness=part.userData.dry*(1-.49*wet)
        part.material.envMapIntensity=1.15-.61*night
      }
    },
    dispose(){
      if(released)return
      released=true
      for(const m of parts){m.geometry.dispose();m.material.dispose()}
      colliders.length=parts.length=0
      group.removeFromParent();group.clear()
    }})
}

export const createEp6=(rows:readonly Building[])=>build(rows,pump)
export const createWestParcel=(rows:readonly Building[])=>build(rows,lot)
