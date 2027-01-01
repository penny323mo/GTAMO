import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CityIndex} from '../src/world/index.ts'
import {attachNamVan} from '../src/world/nam-van.ts'
import {StreetRadar} from '../src/ui/street-radar.ts'
import {pursuit} from '../src/ui/pursuit.ts'
import {markerPlace} from '../src/ui/marker-place.ts'
import {sirenPitch,sirenSeconds,sirenWave} from '../src/sound/siren.ts'

test('a patrol car wails and yelps over a wide sweep instead of swapping two tones',()=>{
  const p=Array.from({length:Math.floor(sirenSeconds*200)},(_,i)=>sirenPitch(i/200))
  assert.ok(Math.min(...p)<700&&Math.max(...p)>1350)
  const middle=p.filter(f=>f>750&&f<1300).length/p.length
  assert.ok(middle>.3,'time between the two ends '+middle)
  let turns=0;for(let i=2;i<p.length;i++)if(p[i-1]>p[i-2]&&p[i]<=p[i-1])turns++
  assert.ok(turns>=11,'sweeps '+turns)
})
test('the siren loop has no click at its seam and never clips',()=>{
  const w=sirenWave(44100);let step=0,peak=0
  for(let i=1;i<w.length;i++){step=Math.max(step,Math.abs(w[i]-w[i-1]));peak=Math.max(peak,Math.abs(w[i]))}
  assert.ok(Math.abs(w[0]-w.at(-1))<=step);assert.ok(peak<=.62&&peak>.4)
})
test('a pursuit tells apart a call, a chase, a search and an arrest',()=>{
  assert.equal(pursuit({lost:true,found:false,grip:0}).state,'called')
  assert.equal(pursuit({lost:false,found:true,grip:0}).state,'seen')
  assert.equal(pursuit({lost:true,found:true,grip:0}).state,'lost')
  assert.equal(pursuit({lost:false,found:true,grip:0,held:true}).state,'held')
  assert.match(pursuit({lost:false,found:true,grip:.5}).words,/快啲走/)
})
test('the task marker keeps off the map on the left',()=>{
  for(const [x,y,b] of [[-3,.2,false],[-.9,0,false],[.5,.1,true],[-2,2,false]]){const p=markerPlace(x,y,b,300);assert.ok(p.x>-.64||p.y<=-.14,JSON.stringify(p))}
})
const source=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
await attachNamVan(source)
const me={x:-445.5,z:255},district=new CityIndex(source).select(me.x,me.z,220)
/** Where each filled outline landed on the canvas, by colour. */
function drawn(chase,look,drive=false){
  const fills=[],texts=[]
  const canvas=()=>{
    let m=[1,0,0,1,0,0],pts=[];const stack=[]
    const at=(x,y)=>[x*m[0]+y*m[2]+m[4],x*m[1]+y*m[3]+m[5]]
    const g={resetTransform(){m=[1,0,0,1,0,0]},translate(x,y){const [e,f]=at(x,y);m[4]=e;m[5]=f},
      rotate(r){const c=Math.cos(r),s=Math.sin(r),[a,b,C,d]=m;m=[a*c+C*s,b*c+d*s,C*c-a*s,d*c-b*s,m[4],m[5]]},
      scale(x,y){m[0]*=x;m[1]*=x;m[2]*=y;m[3]*=y},save(){stack.push([...m])},restore(){m=stack.pop()},
      beginPath(){pts=[]},moveTo(x,y){pts.push(at(x,y))},lineTo(x,y){pts.push(at(x,y))},closePath(){},clip(){},clearRect(){},fillRect(){},drawImage(){},stroke(){},
      arc(x,y){pts.push(at(x,y))},fill(){fills.push([g.fillStyle,pts])},fillText(t,x,y){texts.push([t,at(x,y),[...m]])},createRadialGradient(){return {addColorStop(){}}}}
    return {ownerDocument:{createElement:canvas,defaultView:{devicePixelRatio:1}},clientWidth:96,clientHeight:96,width:0,height:0,getContext:()=>g}
  }
  new StreetRadar(canvas(),true).draw(district,me,look,look,drive,0,undefined,chase)
  return {fills,texts}
}
const middle=l=>[l.reduce((n,p)=>n+p[0],0)/l.length-48,l.reduce((n,p)=>n+p[1],0)/l.length-48]
test('up on the map is straight ahead, and the police stand where they really are',()=>{
  for(const look of [0,1,2.2,-1.4,3.1]){
    const s=Math.sin(look),k=Math.cos(look),units=[{x:me.x+s*40,z:me.z+k*40,yaw:look+Math.PI}]
    let [x,y]=middle(drawn({units},look).fills.find(f=>f[0]==='#fff')[1])
    assert.ok(Math.abs(x)<1.5&&y<-18&&y>-30,`ahead at ${look}: ${x} ${y}`)
    // Far behind: an arrow on the rim, at the bottom.
    ;[x,y]=middle(drawn({units:[{x:me.x-s*300,z:me.z-k*300,yaw:0}]},look).fills.find(f=>f[0]==='#ff3b30')[1])
    assert.ok(Math.abs(x)<1.5&&y>34,`behind at ${look}: ${x} ${y}`)
    const [,n,m]=drawn(undefined,look).texts.find(t=>t[0]==='N')
    assert.ok(Math.abs(m[1])<1e-6&&m[0]>0,'N stands upright');assert.ok(Math.hypot(n[0]-48,n[1]-48)>36)
  }
})
