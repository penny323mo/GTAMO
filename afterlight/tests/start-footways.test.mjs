// Regression for the route picked by saved-game Continue. Keep the existing
// guide and shared URL coordinates intact, in particular the Zona B bus route.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CityIndex} from '../src/world/index.ts'
import {selectView} from '../src/world/district.ts'
import {gradedRoads,surface} from '../src/world/street.ts'
import {entryPoint,findWalk,walkFloor,walkAt} from '../src/world/walks.ts'
import {districts,freshProgress,resumeAt,chooseJourney} from '../src/ui/journey.ts'

const map=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const index=new CityIndex(map),levels=gradedRoads(map.roads)
for(const [id,point] of [['art',[132.66,70.657]],['mgm',[-460.334,381.08]],['star',[-479.15,-287.5]]]){
  test(id+' guide and shared URL keep their original coordinates',()=>{
    assert.deepEqual(entryPoint(id).point,point)
    assert.deepEqual(findWalk(id).point,point)
  })
  test(id+' resumed start keeps the first six metres off traffic lanes',()=>{
    const choice=districts.flatMap(g=>g.stops).find(w=>w.id===id)
    const progress=freshProgress(choice)
    assert.deepEqual(progress,{cash:300,damage:0,stop:id})
    const s=resumeAt({status:'loaded',revision:1,progress},true)
    assert.equal(s.id,id)
    const [x,z]=s.point,dx=Math.sin(s.yaw),dz=Math.cos(s.yaw)
    const {district,altitude}=selectView(index,levels,{x,z,id:1})
    for(let i=0;i<=120;i++){
      const u=x+dx*i/20,v=z+dz*i/20
      const h=surface(district,altitude,u,v,walkFloor(u,v)??0)
      assert.equal(h.kind,'land',id+' at '+(i/20).toFixed(2)+' m overlaps '+h.kind+' '+(h.road?.id??''))
    }
  })
}

// Drive the real menu handlers with a minimal document. This is a Node unit
// test of the selection branches, not browser, layout or device evidence.
function select(receipt,id,action){
  function item(){
    return {classList:{add(){},remove(){}},dataset:{},children:[],open:false,
      setAttribute(){},focus(){},prepend(){},showModal(){this.open=true},close(){this.open=false},
      append(...items){this.children.push(...items)},replaceChildren(){this.children=[]},
      querySelectorAll(){return this.children}}
  }
  const ids=new Map(),get=id=>{
    if(!ids.has(id))ids.set(id,item())
    return ids.get(id)
  }
  globalThis.document={getElementById:get,createElement:item}
  get('journeySelect').hidden=true
  const areas=districts.map(()=>item())
  get('districts').append(...areas)
  const selection=chooseJourney(receipt,entryPoint(id))
  if(action==='visit')get('visitGame').onclick()
  else if(action==='resume')get('continueGame').onclick()
  else{
    get('newGame').onclick()
    areas[districts.findIndex(g=>g.name===findWalk(id).region)].onclick()
    get('startingStops').children.find(b=>b.dataset.walk===id).onclick()
    get('startJourney').onclick()
    assert.equal(get('replaceJourney').open,action==='replace')
    if(action==='replace')get('confirmJourney').onclick()
  }
  return selection
}

// Require a recognisable distant view instead of a close-up of the lower shops.
// The art museum approach stays inside the existing guide pin's 14 m label.
for(const [id,point,yaw,pitch] of [['art',[127.4,67.05],.802310953491,-.175],['mgm',[-464,419],-2.714965160463,-.177]]){
  test(id+' new, replacement and Continue use one safe approach while Visit retains the shared viewpoint',async t=>{
    for(const key of ['document','localStorage']){
      const original=Object.getOwnPropertyDescriptor(globalThis,key)
      t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key]})
    }
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null}})
    const guide=findWalk(id),expected={...guide,point,yaw,pitch}
    if(id==='mgm')Object.assign(expected,{zh:'澳門美高梅遠眺',pt:'Vista do MGM Macau'})
    const target=id==='mgm'?[-554,221]:[177,115]
    const [dx,dz]=target.map((x,i)=>x-point[i])
    assert.ok(Math.hypot(dx,dz)>(id==='art'?65:200))
    assert.ok(Math.cos(Math.atan2(dx,dz)-yaw)>.99999)
    const initial={status:'new',revision:0,progress:{stop:'roma',cash:300,damage:0}}
    const loaded={status:'loaded',revision:7,progress:{stop:id,cash:120,damage:1,towPaid:true}}
    const previous=structuredClone(loaded)
    for(const action of ['new','replace','resume','visit']){
      const {start,fresh}=await select(action==='new'?initial:loaded,id,action)
      assert.equal(fresh,action==='new'||action==='replace')
      assert.deepEqual(start,action==='visit'?guide:expected,action)
      if(action==='visit')assert.equal(start,guide)
    }
    assert.deepEqual(loaded,previous)
    assert.equal(walkAt(...guide.point),guide)
    for(let m=0;m<=6;m+=.25){
      const stop=walkAt(point[0]+m*Math.sin(yaw),point[1]+m*Math.cos(yaw))
      assert.deepEqual([stop?.id,stop?.zh,stop?.pt],[id,expected.zh,expected.pt])
    }
    // Do not give the full neighbouring street the landmark name.
    for(const sign of [-1,1]){
      const side=(p,d)=>[p[0]+sign*d*Math.cos(yaw),p[1]-sign*d*Math.sin(yaw)]
      assert.notEqual(walkAt(...side(guide.point,14.1))?.id,id)
      const [x,z]=side(point,3)
      if(id==='art')assert.equal(walkAt(x,z),guide) // already within the original pin
      else assert.notEqual(walkAt(x,z)?.id,id)
    }
  })
}
test('all other guide entries use the original view and shared-only stops cannot enter a save',()=>{
  for(const w of districts.flatMap(g=>g.stops)){
    const resume=resumeAt({status:'loaded',revision:3,progress:freshProgress(w)},false)
    assert.equal(entryPoint(w.id),w)
    if(!['art','mgm','star'].includes(w.id))assert.equal(resume,w)
  }
  for(const stop of ['zone-b','presidente','sun-yat-sen','__proto__','constructor','art,mgm'])
    assert.equal(resumeAt({status:'loaded',revision:2,progress:{stop,cash:300,damage:0}},true),undefined)
})
