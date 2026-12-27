import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {ChaseCamera} from '../src/render/chase.ts'
import {EncounterFraming} from '../src/render/encounter-framing.ts'
import {duo} from '../tools/hero/duo-sizes.mjs'

const wrap=n=>Math.atan2(Math.sin(n),Math.cos(n))
const player=Object.freeze({x:27.006666557630524,y:.105,z:-10.56,ground:.105,yaw:Math.PI/2})
const look=Object.freeze({yaw:Math.PI/2,pitch:.087})
const opponent=(angle,gap=1,dy=0)=>Object.freeze({
  x:player.x+Math.sin(angle)*gap,z:player.z+Math.cos(angle)*gap,y:player.y+dy
})
function scene(width,height,scale=1,obstacles=[]){
  const ratio=width/height,camera=new PerspectiveCamera(ratio<.78?69:ratio>1.85?56:59,ratio,.055,6200)
  const chase=new ChaseCamera(),framing=new EncounterFraming(),focus=new Vector3()
  const draw=(other,raw=look,dt=1/60)=>{
    const frame=framing.update(dt,player,raw,other,ratio)
    chase.update(camera,focus,player,frame,scale,obstacles,dt)
    assert.ok(chase.safe,'no safe camera')
    return frame
  }
  const project=(p,y,side=0)=>new Vector3(p.x-side*Math.cos(chase.yaw),p.y+y,p.z+side*Math.sin(chase.yaw)).project(camera)
  function both(other,label){
    for(const [p,h] of [[player,1.785669*scale],[other,1.88]]){
      for(const [height,extent] of [[0,.16],[h*.6,.26],[h,.135]])for(const sign of [-1,1]){
        const v=project(p,height,extent*sign)
        assert.ok(Math.max(Math.abs(v.x),Math.abs(v.y))<.94&&Math.abs(v.z)<1,label+' body cropped '+v.toArray())
      }
    }
    const a=project(player,1.33*scale).x,b=project(other,1.33).x
    const handspan=Math.abs(project(player,1.33*scale,.255).x-a)+Math.abs(project(other,1.33,-.255).x-b)
    assert.ok(Math.abs(a-b)>handspan,label+' torsos overlap')
    return (b-a)*width/2
  }
  return {camera,chase,framing,draw,project,both}
}

test('Roma punch, counter and kick stay readable on the real pavement with the original colliders',async t=>{
  const {setup}=await import('./hail-world.mjs')
  const {zone,physics,close}=setup()
  t.after(close)
  // Same positions and viewport as the three base-fight Chromium frames.
  const resident={x:27.4955,y:.105,z:-9.69}
  for(const other of [resident,opponent(look.yaw)]){
    const {camera,draw,project,both}=scene(669,867,1,zone.obstacles)
    draw(undefined)
    const before=(project(other,1.33).x-project(player,1.33).x)*669/2
    const previous=camera.position.clone()
    for(let i=0;i<168;i++){
      const frame=draw(i<60?other:undefined)
      const eye=camera.position
      assert.ok(physics.sight(previous,eye)+.001>=previous.distanceTo(eye),'orbit crossed wall')
      previous.copy(eye)
      for(const x of [-1,1])for(const y of [-1,1]){
        const near=new Vector3(x,y,-1).unproject(camera)
        assert.ok(physics.sight(eye,near)+.001>=eye.distanceTo(near),'near plane cut a wall')
      }
      if(i===167)assert.deepEqual(frame,look,'failed to restore original Roma view')
      if(i===5||i===9||i===16||i===59){
        const gap=both(other,'Roma tick '+i)
        if(i===59)assert.ok(gap>before+12&&gap>134,'no visible improvement '+[before,gap])
        for(const p of [player,other])for(const h of [.03,1.02,1.75]){
          const body=new Vector3(p.x,p.y+h,p.z)
          assert.ok(physics.sight(eye,body)+.01>=eye.distanceTo(body),'street furniture blocks an actor')
        }
      }
    }
  }
})

test('Chase projects both silhouettes on the Duo screens, narrow phones and landscape for close and distant encounters',()=>{
  const sizes=[...duo.map(v=>[v.width,v.height]),[320,740],[390,844],[844,390],[1280,723],[1366,768]]
  for(const [w,h] of sizes)for(const scale of [1.55/1.785669,1,1.98/1.785669]){
    for(const gap of [.8,1.38,1.79,2.56,4.8])for(const angle of [0,-.95,.95]){
      const other=opponent(look.yaw+angle,gap,gap>2.5?-.105:.105)
      const {draw,both}=scene(w,h,scale)
      draw(undefined)
      for(let i=0;i<64;i++)draw(other)
      both(other,[w,h,scale,gap,angle].join('/'))
    }
  }
})

test('entry and release are rate limited, survive target flicker and restore the exact untouched input at 30/60/120 Hz',()=>{
  for(const hz of [30,60,120]){
    const {draw,framing}=scene(390,844)
    const raw=Object.freeze({yaw:Math.PI-.005,pitch:.72}),other=opponent(raw.yaw)
    const dt=1/hz
    let last=draw(undefined,raw,dt)
    assert.deepEqual(last,raw)
    for(let i=0;i<hz;i++){
      const next=draw(other,raw,dt)
      const delta=wrap(next.yaw-last.yaw)
      assert.ok(delta>=-1e-8&&delta<5.82*dt&&Math.abs(next.pitch-last.pitch)<=3*dt,'entry snapped')
      last=next
    }
    assert.ok(wrap(last.yaw-raw.yaw)>1.1&&last.pitch<.25)
    assert.deepEqual(draw(other,raw,0),last)
    for(let i=0;i<Math.floor(.075*hz);i++)assert.deepEqual(draw(undefined,raw,dt),last,'one-frame target dropout')
    for(let i=0;i<hz*2;i++){
      const next=draw(undefined,raw,dt)
      assert.ok(Math.abs(wrap(next.yaw-last.yaw))<5.82*dt&&Math.abs(next.pitch-last.pitch)<=3*dt,'release snapped')
      last=next
    }
    assert.deepEqual(last,raw)
    for(let i=0;i<hz;i++)draw(other,raw,dt)
    framing.reset()
    assert.deepEqual(draw(undefined,look,dt),look,'prior encounter leaked after teleport or boarding')
  }
})

test('a manual orbit gets the full drag immediately and chooses the new side after the player stops',()=>{
  const {draw,both}=scene(1280,723)
  const other=opponent(look.yaw)
  let frame
  for(let i=0;i<60;i++)frame=draw(other)
  assert.ok(both(other,'initial side')>0)
  let yaw=look.yaw,pitch=look.pitch
  for(let i=0;i<54;i++){
    yaw-=.05;pitch+=.002
    const next=draw(other,Object.freeze({yaw,pitch}))
    assert.ok(Math.abs(wrap(next.yaw-frame.yaw)+.05)<1e-7&&Math.abs(next.pitch-frame.pitch-.002)<1e-7,'drag resisted')
    frame=next
  }
  for(let i=0;i<24;i++)assert.deepEqual(draw(other,{yaw,pitch}),frame,'camera fought the drag')
  for(let i=0;i<72;i++)draw(other,{yaw,pitch})
  assert.ok(both(other,'chosen side')<0)
})

test('target bearing crossing the angle seam cannot reverse the composition or poison a later shot',()=>{
  const {draw,both,framing}=scene(844,390)
  const raw=Object.freeze({yaw:-Math.PI,pitch:.15})
  let last
  for(let i=0;i<180;i++){
    const other=opponent(Math.PI+.045*Math.sin(i*.12))
    const next=draw(other,raw)
    if(last)assert.ok(Math.abs(wrap(next.yaw-last.yaw))<.097)
    if(i>32)assert.ok(both(other,'seam')>0,'switched shoulder')
    last=next
  }
  framing.reset()
  for(const bad of [player,{x:NaN,y:0,z:2},opponent(0,60),{x:1,y:Infinity,z:2}]){
    assert.deepEqual(draw(bad,raw),raw)
  }
})
