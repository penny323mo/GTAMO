import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {TalkCamera,overShoulder} from '../src/render/talk-camera.ts'
const hero={x:0,y:0,z:0},other={x:1.2,y:0,z:1.4},open=()=>99
const across=(c,p)=>new Vector3(p.x,p.y+1.5,p.z).project(c)
test('the speaker fills the frame and the listener stands at its edge',()=>{
 for(const heroSpeaks of [false,true])for(const aspect of [2.16,1.78]){
  const cam=new PerspectiveCamera(59,aspect,.05,500),t=new TalkCamera()
  assert.ok(t.frame(cam,hero,other,heroSpeaks,1,.016,open))
  const [a,b]=heroSpeaks?[hero,other]:[other,hero],s=across(cam,a),l=across(cam,b)
  assert.ok(Math.abs(s.x)<.3&&Math.abs(s.y)<.4&&s.z<1,'speaker '+s.x+' '+s.y)
  assert.ok(Math.abs(l.x)>.35,'listener does not cover the speaker '+l.x)
 }
})
test('both shots stay on one side of the two people',()=>{
 const side=p=>Math.sign((p.x-hero.x)*(other.z-hero.z)-(p.z-hero.z)*(other.x-hero.x))
 for(const s of [1,-1])assert.equal(side(overShoulder(other,hero,s,false).at),side(overShoulder(hero,other,s,true).at))
})
test('a wall on one side sends the camera to the other, and two walls leave the view alone',()=>{
 const cam=new PerspectiveCamera(59,2,.05,500),t=new TalkCamera(),n=[other.z,-other.x]
 const wall=k=>(a,b)=>[a,b].some(p=>(p.x*n[0]+p.z*n[1])*k>.3)?.1:99
 for(const k of [1,-1]){assert.ok(t.frame(cam,hero,other,false,1,0,wall(k)));assert.ok((cam.position.x*n[0]+cam.position.z*n[1])*k<0);t.end()}
 const was=cam.position.clone();assert.equal(t.frame(cam,hero,other,false,1,0,()=>.1),false);assert.ok(was.equals(cam.position));assert.equal(t.active,false)
 assert.equal(t.frame(cam,hero,{x:9,y:0,z:0},false,1,0,open),false,'too far apart to be talking')
})
