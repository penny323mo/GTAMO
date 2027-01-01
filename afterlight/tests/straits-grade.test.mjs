import {test} from 'node:test'
import * as marine from '../src/world/marine-roads.ts'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {gradedRoads,makeKernel,ribbonData,surface} from '../src/world/street.ts'
import {distance} from '../src/world/types.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {CityIndex} from '../src/world/index.ts'
const read=name=>readFileSync(new URL('../public/'+name,import.meta.url))
const city=JSON.parse(gunzipSync(read('macao.json.gz')))
const original=JSON.stringify(city.roads)
const ids=[22988070,241886409,317670569,46510094,164166938,138279939,698529420,983838949,983838954,404563703,404512917,635696593,851359758,1319410181,1319410182,635696635,635696636,1319410180,1319410178,1319920280,138279940,404512916,867611259,867611257]
const expected=new Set(ids)
const roads=marine.refineMarineRoads(city.roads),heights=gradedRoads(roads)
const selected=roads.filter(marine.isMarineRoad)
const graph=new StreetNetwork({...city,roads})
const at=(r,i)=>heights.get(r.nodes[i])
const h=(id,z)=>{
  const r=roads.find(q=>q.id===id)
  for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1][1],b=r.points[i][1]
    if((z-a)*(z-b)<=0&&a!==b)return at(r,i-1)+(at(r,i)-at(r,i-1))*(z-a)/(b-a)
  }
  assert.fail('station not on '+id+' at z '+z)
}
test('all original ways and junctions survive one deterministic refinement',()=>{
  assert.equal(JSON.stringify(city.roads),original)
  assert.notEqual(roads===city.roads,true)
  assert.deepEqual(new Set(selected.map(r=>r.id)),expected)
  assert.equal(roads.length,city.roads.length)
  const again=marine.refineMarineRoads(roads),reversed=marine.refineMarineRoads([...city.roads].reverse()).reverse()
  const used=new Set(city.roads.flatMap(r=>r.nodes))
  let virtual=0,maxSegment=0,originalCount=0
  for(const [index,r] of roads.entries()){
    const old=city.roads[index]
    if(!expected.has(r.id)){assert.equal(r,old);continue}
    assert.deepEqual(again[index],r);assert.deepEqual(reversed[index],r)
    for(const k of Object.keys(old))if(!['nodes','points','lanes','width'].includes(k))assert.deepEqual(r[k],old[k])
    assert.equal(r.nodes.length,r.points.length)
    assert.ok(r.nodes.length<8192)
    let j=0
    for(let i=0;i<r.nodes.length;i++){
      const n=r.nodes[i]
      if(n===old.nodes[j]){assert.deepEqual(r.points[i],old.points[j++]);originalCount++}
      else{
        assert.ok(n<0&&Number.isSafeInteger(n)&&!used.has(n));used.add(n);virtual++
        const a=old.points[j-1],b=old.points[j],p=r.points[i]
        assert.ok(Math.abs(distance(a,p)+distance(p,b)-distance(a,b))<1e-7)
      }
      if(i)maxSegment=Math.max(maxSegment,distance(r.points[i-1],r.points[i]))
    }
    assert.equal(j,old.nodes.length)
    if(r.id===22988070){assert.equal(r.lanes,2);assert.equal(r.width,6.8);assert.equal(r.oneway,false)}
    else{assert.equal(r.lanes,old.lanes);assert.equal(r.width,old.width)}
  }
  assert.ok(virtual>1000&&maxSegment<=18.00001)
  console.log('Bridge samples',JSON.stringify({selected:selected.length,originalCount,virtual,maxSegment}))
})
test('distinct crests over the six mapped channel groups, with enough room for the lower deck',()=>{
  const marks=[[22988070,686,33.3],[241886409,349,35.3],[317670569,1336,35.3],[46510094,735,37.4],[635696593,1378,35.5],[851359758,2010,35.5]]
  const values=marks.map(([id,z])=>h(id,z))
  console.log('Channel Y',values)
  for(let i=0;i<marks.length;i++)assert.ok(Math.abs(values[i]-marks[i][2])<.25,JSON.stringify(marks[i]))
  for(const r of [241886409,317670569]){
    assert.ok(h(r,842)<22&&h(r,349)>h(r,842)+11&&h(r,1336)>h(r,842)+11)
  }
  for(let z=250;z<1700;z+=10){
    const top=h(z>539?46510094:698529420,z),other=h(z>539?164166938:138279939,z)
    for(const id of [983838949,983838954])assert.ok(Math.abs(top-h(id,z))<.23)
    for(const id of [404563703,404512917])assert.ok(top-h(id,z)>6.1&&top-h(id,z)<8.4)
    assert.ok(Math.abs(top-other)<.23)
  }
  for(let z=925;z<2660;z+=11)for(const r of [851359758,635696635,635696636])assert.ok(Math.abs(h(635696593,z)-h(r,z))<.21)
})
test('all original land junctions and non-bridge neighbours remain at their established levels',()=>{
  const originalAlt=gradedRoads(city.roads)
  const external=new Set(roads.filter(r=>!expected.has(r.id)).flatMap(r=>r.nodes))
  let nodes=0,maxGrade=0
  for(const r of selected)for(const [i,n] of r.nodes.entries()){
    assert.ok(Number.isFinite(heights.get(n)))
    // The lower deck's links now slope down to the mouths of their tunnels.
    if(external.has(n)&&heights.get(n)<0){assert.ok(heights.get(n)>-5.41&&originalAlt.get(n)<=0);continue}
    if(external.has(n)){nodes++;assert.ok(Math.abs(heights.get(n)-originalAlt.get(n))<.0001,JSON.stringify({r:r.id,n,old:originalAlt.get(n),now:heights.get(n)}))}
    if(i)maxGrade=Math.max(maxGrade,Math.abs(at(r,i)-at(r,i-1))/distance(r.points[i],r.points[i-1]))
  }
  assert.ok(nodes>=20&&maxGrade<=.105001)
  console.log('Junctions',JSON.stringify({nodes,maxGrade}))
})
test('real simulation surface, triangle strips and bridge points agree for the whole crossing',async()=>{
  const kernel=await makeKernel(read('ribbon.wasm'))
  const index=new CityIndex({...city,roads})
  const d={roads:selected,land:[],water:[]}
  let checks=0,vertices=0,worst=0
  for(const r of selected){
    const strip=ribbonData(kernel,r,heights,-r.width/2,r.width/2)
    assert.equal(strip.length/7,r.nodes.length)
    for(let i=0;i<r.points.length;i++){
      const k=7*i
      assert.ok(Math.abs(strip[k+1]-at(r,i))<.00001&&Math.abs(strip[k+4]-at(r,i))<.00001)
      vertices++
      if(!i)continue
      const a=r.points[i-1],b=r.points[i],length=distance(a,b)
      const steps=Math.ceil(length/3.5)
      let last=at(r,i-1)
      for(let j=1;j<=steps;j++){
        const x=a[0]+(b[0]-a[0])*j/steps,z=a[1]+(b[1]-a[1])*j/steps
        const expected=at(r,i-1)+(at(r,i)-at(r,i-1))*j/steps
        const found=surface(d,heights,x,z,last)
        assert.equal(found.kind,'road')
        const error=Math.abs(expected-found.y)
        assert.ok(error<.55,JSON.stringify({id:r.id,i,x,z,last,expected,got:found.y}))
        worst=Math.max(worst,error);last=found.y;checks++
      }
    }
    const [x,z]=r.points[Math.floor(r.points.length/2)]
    assert.ok(index.select(x,z,8).roads.some(q=>q.id===r.id))
  }
  assert.ok(checks>10000&&vertices>1400)
  console.log('Traffic sample',JSON.stringify({checks,vertices,worst}))
})
test('the real route graph retains one-way lanes, private closures and the local four-street circuit',()=>{
  assert.deepEqual([...new Set(graph.routeThrough(testCircuit).map(e=>e.road.id))],[170528195,297728952,170528198,41896782])
  for(const r of selected){
    const i=Math.floor(r.nodes.length/2),a=r.nodes[i-1],b=r.nodes[i]
    const has=(x,y)=>graph.edgesFrom(x).some(e=>e.to===y&&e.road.id===r.id)
    assert.equal(has(a,b),r.access!=='private')
    assert.equal(has(b,a),r.access!=='private'&&!r.oneway)
  }
})

test('external heights match the recorded pre-integration levels on 31 unique OSM contacts',()=>{
  // Snapshot of the old production gradedRoads on the supplied map, before
  // either resampling or the new height policy. Re-check independently.
  const old=new Map()
  for(const [level,ids] of [
    [0,[247812353,8527090224,594810582,8882452992,1516025594,594810580,4067956054,8622417357,8622417374,4068419894,8092784402,8092784400,6533250704,9097206447,9097206499,9097206504,9097206435,12212978460,12207099650,5995805822,5995805819]],
    [5.2,[1112039283,518263788,4835579428]],[10.4,[594810584,8212253882,8212253890,8086970951,8086971000,8212253860]],
    [15.6,[1448261053]],
  ])for(const n of ids)old.set(n,level)
  const external=new Set(roads.filter(r=>!expected.has(r.id)).flatMap(r=>r.nodes))
  assert.deepEqual(new Set(selected.flatMap(r=>r.nodes.filter(n=>external.has(n)))),new Set(old.keys()))
  // Street level, or below it on a ramp to a tunnel mouth.
  for(const [node,y] of old)assert.ok(Math.abs(heights.get(node)-y)<1e-6||y===0&&heights.get(node)<0&&heights.get(node)>-5.41,node+' '+heights.get(node))
})

test('live traffic uses the same graded deck and does not enter the closed lower lanes',async()=>{
  const {Traffic}=await import('../src/life/traffic.ts')
  let cars=0,observations=0,maxError=0
  const visited=new Set()
  for(const r of selected){
    const mid=Math.floor(r.nodes.length/2),[x,z]=r.points[mid]
    const d={roads:[r],lights:[],stops:[],paths:[],buildings:[],water:[],parks:[],coast:[],land:[],crossings:[]}
    const t=new Traffic(d,[],heights,[],{x,z})
    if(r.access==='private'){assert.equal(t.cars.length,0);continue}
    assert.ok(t.cars.length>0)
    cars+=t.cars.length;visited.add(marine.marinePart(r).bridge)
    const baseline=t.cars.map(c=>c.distance)
    for(let f=0;f<120;f++){
      t.step(1/30,{x:x+500,y:0,z:z-500,yaw:0,speed:0,driving:false})
      for(const car of t.cars){
        const sample=surface(d,heights,car.x,car.z,car.y)
        assert.equal(sample.kind,'road')
        assert.equal(sample.road.id,r.id)
        maxError=Math.max(maxError,Math.abs(sample.y-car.y));observations++
      }
    }
    assert.ok(t.cars.every((c,j)=>c.distance>baseline[j]+1.2))
  }
  assert.equal(visited.size,4);assert.ok(cars>=12&&observations>=1440&&maxError<.32)
  console.log('Traffic movement',JSON.stringify({cars,observations,maxError}))
})

test('consecutive bidirectional steps never stick to the preceding elevated endpoint',()=>{
  // Regression: 164166938 at X -2302.962, Z 599.609. 28 cm steps used to keep
  // the previous segment end for 3.3 m then snap down 33.5 cm in one tick.
  // Carry the actual surface return across all original and inserted nodes.
  const d={roads:selected,land:[],water:[]}
  let checks=0,centre=0,lateral=0,worst,largestStep=0
  for(const r of selected)for(const dir of [1,-1])for(const offset of [0,1.3]){
    let y=at(r,dir===1?0:r.nodes.length-1)
    for(let k=1;k<r.nodes.length;k++){
      const i=dir===1?k-1:r.nodes.length-k,j=i+dir
      const [x,z]=r.points[i],[u,v]=r.points[j],dx=u-x,dz=v-z
      const length=Math.hypot(dx,dz),n=Math.ceil(length/.28)
      for(let s=1;s<=n;s++){
        const px=x+dx*s/n+offset*dz/length,pz=z+dz*s/n-offset*dx/length
        const h=at(r,i)+(at(r,j)-at(r,i))*s/n
        const next=surface(d,heights,px,pz,y)
        if(next.kind!=='road')assert.fail(r.id+' lost its surface at '+px+','+pz)
        const error=Math.abs(next.y-h)
        if(!offset&&error>centre){centre=error;worst={id:r.id,px,pz,y,h,got:next.y}}
        if(offset)lateral=Math.max(lateral,error)
        largestStep=Math.max(largestStep,Math.abs(y-next.y))
        y=next.y;checks++
      }
    }
  }
  console.log('Continuous footsteps',JSON.stringify({checks,centre,lateral,largestStep,worst}))
  assert.ok(checks>=500000&&centre<.0001&&lateral<.095&&largestStep<.121)
})

test('nearby unmodified road ends cannot steal an inclined ramp from the live city query',()=>{
  // Increasing only the horizontal weight on bridge edges fails where
  // adjacent non-marine roads retain their much smaller weight. Replay the
  // unsimplified query, with land, water, connected ramps and other bridges.
  const index=new CityIndex({...city,roads})
  const cases=[[1319410178,1319771599,2822],[404512916,496825017,374],
    [867611257,867611252,694],[867611259,635696641,420],[138279940,241886385,321]]
  let count=0,max=0
  for(const [id,other,z] of cases){
    const r=selected.find(t=>t.id===id)
    const first=Math.abs(r.points[0][1]-z)<Math.abs(r.points.at(-1)[1]-z)
    const start=first?0:r.nodes.length-1,sign=first?1:-1
    const [x0,z0]=r.points[start],d=index.select(x0,z0,220)
    assert.ok(d.roads.some(r=>r.id===other))
    for(const side of [-1.3,0,1.3]){
      let y=at(r,start)
      for(let k=0;k<3;k++){
        const j=start+sign*k,i=j+sign,[x,a]=r.points[j],[u,b]=r.points[i]
        const len=Math.hypot(u-x,b-a),n=Math.ceil(len/.24)
        for(let s=1;s<=n;s++){
          const px=x+(u-x)*s/n+side*(b-a)/len,pz=a+(b-a)*s/n-side*(u-x)/len
          const h=at(r,j)+(at(r,i)-at(r,j))*s/n
          const next=surface(d,heights,px,pz,y)
          assert.equal(next.kind,'road')
          if(side===0)assert.ok(Math.abs(next.y-h)<.0001,id+' on '+next.road.id)
          max=Math.max(max,Math.abs(next.y-h));y=next.y;count++
        }
      }
    }
  }
  console.log('Ramp neighbours',JSON.stringify({count,max}))
  assert.ok(count>1800&&max<.095)
})
