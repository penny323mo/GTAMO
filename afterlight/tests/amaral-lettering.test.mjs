import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Matrix3,Vector2,Vector3,PerspectiveCamera} from 'three'
import {paintOuterStops} from '../src/roma/amaral-stops.ts'
import {paintPosters,outerTop,atlasHeight} from '../src/roma/amaral-info.ts'
import {createFerreiraStation} from '../src/roma/ferreira-station.ts'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {landmarkEyes} from '../tools/roma/landmark-eyes.mjs'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))

// Exercise the actual paint operations under two different font metrics.
// Compute ink bounds from the transform; font size alone is not glyph height.
function trace(ratio){
 const text=[],rings=[],stack=[]
 let m=new Matrix3()
 const pos=(x,y)=>new Vector2(x,y).applyMatrix3(m)
 const ctx=new Proxy({
  save(){stack.push([m.clone(),this.textAlign,this.textBaseline])},
  restore(){[m,this.textAlign,this.textBaseline]=stack.pop()},
  translate(x,y){m.multiply(new Matrix3().makeTranslation(x,y))},
  scale(x,y){m.multiply(new Matrix3().makeScale(x,y))},
  rotate(a){m.multiply(new Matrix3().makeRotation(a))},
  measureText(s){
   const size=+this.font.match(/([\d.]+)px/)[1],h=size*ratio
   const w=[...s].reduce((n,c)=>n+size*(c.charCodeAt(0)>255?1:.63),0)
   const a=this.textAlign==='center'?w/2:0,b=this.textBaseline==='middle'?h/2:h*.91
   return {width:w,actualBoundingBoxLeft:a-1,actualBoundingBoxRight:w-a+1,
    actualBoundingBoxAscent:b,actualBoundingBoxDescent:h-b}
  },
  fillText(s,x,y,max=Infinity){
   const {width:w,actualBoundingBoxLeft:l,actualBoundingBoxAscent:a,actualBoundingBoxDescent:d}=this.measureText(s)
   const p=pos(x-l,y-a),q=pos(x-l+Math.min(w,max),y+d)
   text.push({s,x:(q.x+p.x)/2,y:(q.y+p.y)/2,w:Math.abs(q.x-p.x),h:Math.abs(q.y-p.y),ink:this.fillStyle})
  },
  ellipse(x,y,rx,ry){const p=pos(x,y);rings.push({x:p.x,y:p.y,w:rx*2,h:ry*2})}
 },{get:(o,k)=>o[k]??(()=>{})})
 paintOuterStops(ctx);paintPosters(ctx,scenery.roads)
 return {text,rings}
}
const info='PRAÇA FERREIRA AMARAL'
test('G and H roof plates show fixed bilingual names and round emblems in metric space',()=>{
 for(const ratio of [.68,.89]){
  const {text,rings}=trace(ratio)
  for(const [i,bay] of ['G','H'].entries()){
   const rows=text.filter(t=>t.x>i*512&&t.x<(i+1)*512&&t.y>outerTop)
   for(const key of [bay,'亞馬喇前地',info,'M172/'+(i+16)]){
    const t=rows.find(r=>r.s===key)
    assert.ok(t,'missing '+bay+' '+key)
    const col=i*512+(key===bay?0:256)
    assert.ok(t.x-t.w/2>=col+4&&t.x+t.w/2<=col+252&&t.y-t.h/2>=outerTop+4&&t.y+t.h/2<=atlasHeight-4)
   }
   const disk=rings.find(r=>r.x===128+i*512&&r.y>outerTop)
   assert.ok(disk&&Math.abs(disk.w*.644/248/(disk.h*.492/120)-1)<.04,'elliptical badge')
   assert.ok(rows.find(r=>r.s===bay).h*.492/120>.30)
  }
 }
})
test('both neighbourhood maps and G waiting panel carry readable Chinese and Portuguese',()=>{
 for(const ratio of [.68,.89]){
  const {text}=trace(ratio)
  for(const i of [0,1,5]){
   const part=text.filter(t=>t.x>i*170&&t.x<i*170+170&&t.y<outerTop)
   const read=s=>part.find(t=>t.s===s)
   assert.ok(read('亞馬喇前地')?.w>=16,'station name too small on panel '+i)
   for(const s of ['PRAÇA FERREIRA','AMARAL'])assert.ok(read(s)?.w>=9,'Portuguese on panel '+i)
   if(i!==1)assert.ok(read(i===0?'M172/16':'M172/17'))
   for(const t of part)assert.ok(t.x-t.w/2>=i*170+3&&t.x+t.w/2<=i*170+167&&t.y-t.h/2>=771&&t.y+t.h/2<=outerTop-3,t.s+' touches a seam')
  }
 }
})
test('on the actual two-way mesh the closest letters clear their pedestrian sightline budgets',t=>{
 const model=createFerreiraStation(scenery)
 t.after(()=>model.dispose())
 const board=model.getObjectByName('M172 · signs')
 const {position,uv}=board.geometry.attributes,{text}=trace(.72)
 const {map}=board.material
 map.updateMatrix()
 for(const key of ['ferreira-g-number','ferreira-h-number','ferreira-h-reverse']){
  const [,eye,to]=landmarkEyes.find(row=>row[0]===key),b=key.includes('-g-')?0:1
  const camera=new PerspectiveCamera(57,1060/636,.055,6200)
  camera.position.set(...eye);camera.lookAt(...to);camera.updateMatrixWorld()
  const found={}
  for(let j=0;j<position.count;j+=4){
   const at=i=>new Vector3().fromBufferAttribute(position,j+i)
   if(at(0).y<2.8||at(0).distanceTo(camera.position)>4.3)continue
   const corner=new Vector2().fromBufferAttribute(uv,j).applyMatrix3(map.matrix)
   const col=Math.floor(corner.x*4)
   if(Math.floor(col/2)!==b||Math.abs((1-corner.y)*atlasHeight-outerTop-124)>.01)continue
   for(const row of text.filter(r=>r.y>outerTop&&Math.floor(r.x/256)===col)){
    const foot=at(0).lerp(at(1),(row.x-col*256-4)/248)
    const edge=y=>foot.clone().lerp(foot.clone().add(at(3).sub(at(0))),(outerTop+124-y)/120).project(camera)
    const p=edge(row.y-row.h/2),q=edge(row.y+row.h/2)
    assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(q.y))<1)
    found[row.s]=Math.round((p.y-q.y)*3180)/10
   }
  }
  t.diagnostic(key+' '+JSON.stringify(found))
  for(const [letter,h] of [[b?'H':'G',46],['亞馬喇前地',15],[info,9],['M172/'+(16+b),15]])
   assert.ok(found[letter]>=h,key+' '+letter+' '+found[letter]+'px')
 }
})

test('each outside apron has staggered stone courses that finish inside the existing kerb',t=>{
 const model=createFerreiraStation(scenery)
 t.after(()=>model.dispose())
 const pos=model.getObjectByName('M172 · details').geometry.attributes.position
 for(const [x,z,inset,a,b] of [[-916.16,-325.75,1.01,5.4,-1.23],[-859.51,-315.05,1.79,4.6,3.09]]){
  const points=[],len=Math.hypot(a,b)
  for(let j=0;j<pos.count;j++){
   if(Math.abs(pos.getY(j)-.011)>.0001)continue
   const u=pos.getX(j)-x,v=pos.getZ(j)-z
   if(Math.hypot(u,v)<5)points.push([(a*u+b*v)/len,(a*v-b*u)/len+inset])
  }
  assert.equal(points.length,14*51*4)
  const edge=Math.max(...points.map(p=>Math.abs(p[0])))
  assert.ok(edge<=3.48,'overhanging setts '+(edge-3.48).toFixed(4)+' m')
  assert.ok(points.every(([,d])=>d>=-1.07&&d<=.827))
  const row=points.map(([,d])=>d).filter(d=>d>-.024&&d<.056)
  assert.ok(row.length>88&&Math.max(...row)-Math.min(...row)>.016,'machine-straight paving')
 }
})
