import {shadowCut} from '../render/keep-shaders.ts'
import {Vector4,type MeshStandardMaterial,type Object3D} from 'three'

/** Mean brightness of each garment on its sheet. `arms:false` where the arms
 * are bare, `suit` where jacket and trousers belong together. */
type Wardrobe={top?:number;bottom?:number;arms?:false;suit?:true;/** The player's own clothes: dyed by choice, never by chance. Red as skin, so trust the sleeve, not the colour. */own?:true}
const wardrobes:Record<string,Wardrobe>={
  'male-10':{top:.06,bottom:.02,own:true},
  'auntie':{top:.464,bottom:.084},'black-tee':{top:.014,bottom:.13},'brown-dress':{top:.012},'cap':{top:.5,bottom:.034},
  'cardigan':{top:.21,bottom:.014},'clerk':{top:.67},'dark-shirt':{top:.021,bottom:.115},'female-08':{top:.204,bottom:.054,arms:false},
  'tee-jeans':{top:.204,bottom:.054,arms:false},'male-08':{top:.315,bottom:.015},'uncle':{top:.315,bottom:.015},'pink-jacket':{bottom:.068},
  'grandpa':{top:.048,bottom:.008},'polo':{top:.457},'purple':{top:.088,arms:false},'sporty':{top:.26,arms:false},'suit':{top:.02,bottom:.012,suit:true},'office':{top:.015,bottom:.006,suit:true}}
/** Everyday colours, sRGB. Mostly quiet, as a real pavement is. */
const tops=[0xe6e4de,0x8f9498,0x2e3338,0x2c3a50,0x86a3bd,0x6d7558,0xb9a688,0x7c2f35,0xc39a45,0x4f7a78,0xd3a9a4,0x5b4a6b]
const bottoms=[0x26282c,0x2b3546,0x5f7891,0x8c8069,0x5a5d61]
const suits=[0x2b2d33,0x55565a,0x4b3f36,0x252e40]
export type Dye={top?:number;bottom?:number}
/** How many ways each figure is dressed. The first is the sheet as it came. */
export const looks=6
const mix=(n:number)=>{n=Math.imul(n^n>>>16,0x45d9f3b);n=Math.imul(n^n>>>16,0x45d9f3b);return (n^n>>>16)>>>0}
export const lookOf=(seed:number)=>mix(Math.trunc(seed)|0)%looks
/** With node materials a colour costs nothing but a number, so a crowd gets
 * many more ways to dress. The sheet as it came is then one in twenty-four. */
export const manyLooks=24
export const wideLookOf=(seed:number)=>mix(Math.trunc(seed)|0)%manyLooks
/** Stripes, checks and small prints on half of the tops: kind, repeats to the
 * metre, strength, and whether the second colour is lighter or darker. */
export function weaveFor(id:string,seed:number):[number,number,number,number]{
  const w=wardrobes[id],n=mix(Math.trunc(seed)*31+7|0)
  if(!w?.top||w.own||w.suit||n%100>=46)return [0,0,0,0]
  // Dots are for blouses and frocks.
  const women=/auntie|dress|purple|sporty|cardigan|tee-jeans|female/.test(id),kind=1+(n>>>8)%(women?4:3),each=[0,15,11,46,31][kind]!*(.85+(n>>>12)%7*.06)
  return id==='grandpa'?[0,0,0,0]:[kind,each,.5+(n>>>16)%4*.12,(n>>>20)%3?1:-1]
}
/** Nobody is built quite like the next person: height first, then girth. */
export function buildOf(seed:number):{tall:number;wide:number}{
  const n=mix(Math.trunc(seed)*17+3|0),bell=(a:number,b:number)=>((n>>>a)%16+(n>>>b)%16)/15-1
  return {tall:1+bell(2,9)*.05,wide:1+bell(14,20)*.075+.015}
}
/** Which garments of a figure can take another colour. */
export const dyeable=(id:string)=>({top:!!wardrobes[id]?.top,bottom:!!wardrobes[id]?.bottom})
export function dyeFor(id:string,look:number):Dye|undefined{
  const w=wardrobes[id]
  if(!w||w.own||!look)return
  let h=0;for(const c of id)h=h*31+c.charCodeAt(0)|0
  // Steps that share no factor with the list, so no look repeats another.
  const pick=(list:number[],by:number)=>list[(mix(h+by)+look*(list.length%5?5:2))%list.length]
  if(w.suit){const c=pick(suits,1);return {top:c,bottom:c}}
  return {top:w.top?pick(tops,2):undefined,bottom:w.bottom?pick(bottoms,3):undefined}
}

/** 1 on a top, 2 on trousers, 0 on skin, shoes and hair. Every piece of
 * cloth is its own island on the sheet; the bones say what it covers. */
export function garments(id:string,g:{index:ArrayLike<number>;uv:ArrayLike<number>;joint:ArrayLike<number>;weight:ArrayLike<number>},bones:readonly string[]){
  const n=g.uv.length/2,out=new Float32Array(n),w=wardrobes[id]
  if(!w)return out
  const parent=Int32Array.from({length:n},(_,i)=>i)
  const find=(i:number)=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i}
  for(let i=0;i<g.index.length;i+=3){parent[find(g.index[i])]=find(g.index[i+1]);parent[find(g.index[i+2])]=find(g.index[i+1])}
  const kind=bones.map(b=>/Hand/.test(b)?1:/ForeArm/.test(b)?2:/Arm|Shoulder/.test(b)?3:/Spine|Hips/.test(b)?4:/Leg/.test(b)?5:/Foot|Toe/.test(b)?6:0)
  const sums=new Map<number,Float64Array>()
  for(let i=0;i<n;i++){
    const r=find(i);let s=sums.get(r);if(!s)sums.set(r,s=new Float64Array(8))
    for(let k=0;k<4;k++)s[kind[g.joint[i*4+k]]]+=g.weight[i*4+k]
    s[7]+=g.uv[i*2+1]>.667?1e6:0
  }
  for(let i=0;i<n;i++){
    const s=sums.get(find(i))!,all=s[0]+s[1]+s[2]+s[3]+s[4]+s[5]+s[6]
    if(s[7]||s[6]>.6*all)continue
    if(s[5]+s[6]>s[4]+s[3]+s[2]+s[1]){out[i]=w.bottom&&s[5]>.4*all?2:0;continue}
    const arm=s[1]+s[2]+s[3]
    if(arm>.6*all){
      if(w.arms===false||s[1]>.95*all||!w.top)continue
      // A short sleeve shares its island with the bare arm below it.
      if(s[1]>.6*all){let low=0;for(let k=0;k<4;k++)if(kind[g.joint[i*4+k]]<3)low+=g.weight[i*4+k];if(low>127)continue}
    }
    if(w.top)out[i]=w.own?1.25:1
  }
  return out
}

type Nodes=typeof import('three/webgpu').TSL
const linear=(v:number)=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4
/** Alpha carries 1/brightness of the undyed cloth; 0 leaves it alone. */
const paint=(c:number|undefined,key:number|undefined):[number,number,number,number]=>c===undefined||!key?[0,0,0,0]:
  [linear((c>>16)/255),linear((c>>8&255)/255),linear((c&255)/255),1/key]

const glsl=`
varying float vDye;uniform vec4 dyeTop,dyeBottom;
vec3 dyed(vec3 c){
  vec4 d=vDye>1.5?dyeBottom:dyeTop;
  float r=dot(c,vec3(.2126,.7152,.0722))*d.a;
  float skin=smoothstep(.36,.48,(c.r-c.b)/max(c.r,.001))*smoothstep(.09,.2,c.r);
  skin*=1.-step(1.1,vDye)*step(vDye,1.5);
  float w=step(.5,vDye)*step(.001,d.a)*(1.-skin)*(1.-smoothstep(4.,8.,r));
  return mix(c,min(d.rgb*min(r,1.7),vec3(.9)),w);
}
`
/** What one wearer's garments are painted with. */
/** Colour of somebody's top as others see it, or the garment itself where it is undyed. */
export type Seen={who:string;top?:number}
const apart=(a:number,b:number)=>{let s=0;for(const k of [16,8,0])s+=((a>>k&255)-(b>>k&255))**2;return Math.sqrt(s)}
/** The look to wear among these people: their own where nobody near has much the same top on, else the first that stands apart. */
export function lookAmong(id:string,seed:number,near:readonly Seen[]){
  const own=wideLookOf(seed)
  let best=own,far=-1
  for(let k=0;k<manyLooks;k++){
    const look=(own+k*7)%manyLooks,top=dyeFor(id,look)?.top
    let gap=442
    for(const o of near)gap=Math.min(gap,top!==undefined&&o.top!==undefined?apart(top,o.top):o.who===id&&top===o.top?0:442)
    if(gap>58)return look
    if(gap>far){far=gap;best=look}
  }
  return best
}
export type Paint={top:Vector4;bottom:Vector4;weave?:Vector4}
export const paintOf=(id:string,dye:Dye|undefined):Paint=>
  ({top:new Vector4(...paint(dye?.top,wardrobes[id]?.top)),bottom:new Vector4(...paint(dye?.bottom,wardrobes[id]?.bottom))})
/** Undyed. A bare Vector4 would carry 1 in its last place and paint black. */
export const plain=paintOf('',undefined)
const unwoven=new Vector4(0,0,0,0)
const worn=(o?:Object3D|null)=>(o?.userData.dye as Paint|undefined)??plain

/** WebGPU: one material for a figure, whoever wears it. The colours travel
 * with the mesh, so a new colour never compiles a new shader. */
const dyed=new WeakMap<object,object>()
export function dyeNodes(m:MeshStandardMaterial,t:Nodes,lift:object){
  // One set for every figure. The engine knows a shader again by the nodes it was
  // made of, so a set for each passer-by would be a shader for each passer-by.
  let set=dyed.get(lift);if(!set)dyed.set(lift,set=dyeing(m,t,lift))
  Object.assign(m,set)
}
/** The sheet of whichever figure is being drawn: asked of the figure, since in the
 * shadow pass the engine draws it with a bare material of its own. */
const sheetOf=(m:MeshStandardMaterial,t:Nodes,name:'map'|'normalMap')=>{
  const sheet=t.texture(m[name]!)
  ;(sheet as unknown as {onObjectUpdate(f:(frame:{object?:{material?:MeshStandardMaterial}})=>unknown):void}).onObjectUpdate(({object})=>object?.material?.[name]??undefined)
  return sheet
}
function dyeing(m:MeshStandardMaterial,t:Nodes,lift:object){
  const top=t.uniform(new Vector4()).onObjectUpdate(({object})=>worn(object).top)
  const bottom=t.uniform(new Vector4()).onObjectUpdate(({object})=>worn(object).bottom)
  const at=t.varying(t.attribute<'float'>('dye','float')),d=t.select(at.greaterThan(1.5),bottom,top)
  const weave=t.uniform(new Vector4()).onObjectUpdate(({object})=>worn(object).weave??unwoven)
  const s=sheetOf(m,t,'map'),c=s.rgb,r=t.dot(c,t.vec3(.2126,.7152,.0722)).mul(d.a)
  const skin=t.smoothstep(.36,.48,c.r.sub(c.b).div(t.max(c.r,.001))).mul(t.smoothstep(.09,.2,c.r)).mul(t.step(1.1,at).mul(t.step(at,1.5)).oneMinus())
  const amount=t.step(.5,at).mul(t.step(.001,d.a)).mul(skin.oneMinus()).mul(t.smoothstep(4,8,r).oneMinus())
  // The pattern is measured on the body at rest, so it bends with the cloth, and
  // melts to an even tone before its lines are finer than the picture can show.
  const g=t.positionGeometry,line=(v:typeof r,thick:number)=>t.smoothstep(thick-.1,thick+.1,t.abs(v.fract().sub(.5)).mul(2))
  const across=g.y.mul(weave.y),along=g.x.add(g.z.mul(.5)).mul(weave.y),row=across.floor()
  const dot=t.smoothstep(.5,.32,t.length(t.vec2(along.add(row.mul(.5)).fract().sub(.5),across.fract().sub(.5))))
  const is=(k:number)=>t.step(t.abs(weave.x.sub(k)),.5)
  const lines=is(1).mul(line(across,.5)).add(is(2).mul(line(across,.55).add(line(along,.55)).mul(.5))).add(is(3).mul(line(along,.62))).add(is(4).mul(dot))
  const shown=t.smoothstep(.7,.3,t.max(t.fwidth(across),t.fwidth(along))),print=t.mix(t.float(.4),lines,shown).mul(weave.z).mul(t.step(.5,weave.x)).mul(t.step(at,1.5))
  const second=t.mix(d.rgb.mul(.28),t.mix(d.rgb,t.vec3(.72,.7,.65),.75),t.step(0,weave.w)),hue=t.mix(d.rgb,second,print)
  const cloth=t.mix(c,t.min(hue.mul(t.min(r,1.7)),t.vec3(.9)),amount)
  const glow=t.vec3(m.emissive.r,m.emissive.g,m.emissive.b).mul(lift as ReturnType<Nodes['float']>)
  return {colorNode:t.vec4(cloth,s.a),emissiveNode:cloth.mul(glow)}
}
/** WebGL: a material per look, all on one program. The weave, folds and
 * prints stay: only the brightness of the sheet is kept. */
export function dyeCloth(m:MeshStandardMaterial,{top,bottom}:Paint){
  m.customProgramCacheKey=()=>'dyed-cloth-2'
  m.onBeforeCompile=shader=>{
    shader.uniforms.dyeTop={value:top};shader.uniforms.dyeBottom={value:bottom}
    shader.vertexShader='attribute float dye;varying float vDye;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vDye=dye;')
    shader.fragmentShader=glsl+shader.fragmentShader
      .replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb=dyed(diffuseColor.rgb);')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=dyed(texture2D(emissiveMap,vEmissiveMapUv).rgb);')
  }
}
/** Skin has a little shine and cloth has none, but a soft edge where its fuzz
 * catches the light and a darker line down every fold. One roughness for the two
 * is what makes a passer-by look like a plastic figure. */
export function clothNodes(m:MeshStandardMaterial,t:Nodes){
  const own=(m as MeshStandardMaterial&{colorNode?:Coloured}).colorNode,kind=own??t
  let set=clothed.get(kind);if(!set)clothed.set(kind,set=clothing(m,t,own))
  Object.assign(m,set);m.normalScale.setScalar(1.45)
  let cut=cuts.get(t);if(!cut)cuts.set(t,cut=t.vec4(0,0,0,sheetOf(m,t,'map').a))
  shadowCut.set(m,cut)
}
type Coloured=ReturnType<Nodes['vec4']>
const clothed=new WeakMap<object,object>(),cuts=new WeakMap<object,object>()
function clothing(m:MeshStandardMaterial,t:Nodes,own?:Coloured){
  const s=sheetOf(m,t,'map'),c=own??s
  const skin=t.smoothstep(.36,.48,s.r.sub(s.b).div(t.max(s.r,.001))).mul(t.smoothstep(.09,.2,s.r))
  const fold=sheetOf(m,t,'normalMap').xyz.mul(2).sub(1),sunk=t.smoothstep(.02,.5,t.length(fold.xy))
  const facing=t.normalView.dot(t.positionViewDirection).clamp(0,1),edge=facing.oneMinus().pow(3)
  const cloth=skin.oneMinus()
  // Warm street light on top of warm paint turns faces orange. Skin keeps its own
  // depth of colour and loses only the excess, unevenly: cheeks and hands are never one flat tone.
  const blotch=t.sin(t.positionGeometry.x.mul(61).add(t.sin(t.positionGeometry.y.mul(47)))).mul(t.sin(t.positionGeometry.y.mul(53).add(t.positionGeometry.z.mul(39)))).mul(.05)
  const own3=t.mix(c.rgb,t.vec3(t.luminance(c.rgb)).mul(t.vec3(1.06,.985,.96)),skin.mul(.3)).mul(blotch.mul(skin).add(1))
  const rgb=own3.mul(sunk.mul(cloth).mul(.34).oneMinus()).mul(edge.mul(cloth).mul(.7).add(1)).add(edge.mul(cloth).mul(.035).mul(t.smoothstep(.012,.06,t.luminance(c.rgb))).mul(t.step(t.uv().y,.6667)))
  return {colorNode:t.vec4(rgb,s.a),roughnessNode:t.mix(t.float(.94),t.float(.56),skin)}
}
