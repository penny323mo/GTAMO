import {
  BufferGeometry, Color, DirectionalLight, Float32BufferAttribute, Group,
  HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene,
} from 'three'
import type {Lead} from '../actors/lead.ts'
import {gaitCadence} from '../actors/locomotion.ts'
import {el} from '../ui/input.ts'
import {creator,type Creator} from '../ui/creator.ts'
import {clamp} from '../world/types.ts'
import type {Display} from './engine.ts'
import {freeGroup} from './geometry.ts'
import {ContactPools} from './ground-light.ts'

/** Continuous horizontal floor and quarter-circle return. The wide luminous
 * area behind the shoulders is shaded in world space, so the camera can tilt. */
function sweep(){
  const vertices:number[]=[],indices:number[]=[],colours:number[]=[]
  const rows:[number,number][]=[]
  for(let i=0;i<32;i++)rows.push([0,5-i*.188])
  for(let i=0;i<=24;i++){
    const a=Math.PI*.5*i/24
    rows.push([.78*(1-Math.cos(a)),-1.016-.78*Math.sin(a)])
  }
  for(let i=1;i<=32;i++)rows.push([.78+.165*i,-1.796])
  const cold=new Color(0x14222a),bounce=new Color(0x51636a),w=112
  for(const [j,[y,z]] of rows.entries())for(let i=0;i<=w;i++){
    const x=12*(i/w-.5)
    const r=Math.exp(-.31*(x-.26)**2-.78*(y-1.22)**2-.19*(z+1.29)**2)
    const c=cold.clone().lerp(bounce,r)
    if(!y)c.multiplyScalar(.87+.21*Math.exp(-.84*x*x-.6*z*z))
    colours.push(c.r,c.g,c.b)
    vertices.push(x,y-.001,z)
    if(i&&j){
      const k=vertices.length/3-1,a=k-w-2
      indices.push(a,a+1,k,a,k,k-1)
    }
  }
  const shape=new BufferGeometry()
  shape.setAttribute('position',new Float32BufferAttribute(vertices,3))
  shape.setAttribute('color',new Float32BufferAttribute(colours,3))
  shape.setIndex(indices);shape.computeVertexNormals()
  const screen=new Mesh(shape,new MeshStandardMaterial({vertexColors:true,roughness:.87,metalness:.03}))
  screen.receiveShadow=true
  screen.name='Cove'
  return screen
}

type Pose='idle'|'walk'|'run'
export function portrait(view:Display,lead:Lead,finish:()=>void,edit=false){
  const scene=new Scene(),camera=new PerspectiveCamera(26,1,.025,36)
  const stage=new Group(),canvas=el<HTMLCanvasElement>('world')
  const panel=el('portrait'),debug=new URLSearchParams(location.search).has('diagnostics')
  const root=lead.root
  const home=root.parent,before=root.position.clone(),orientation=root.quaternion.clone()
  const abort=new AbortController()
  const {signal}=abort
  const feet=new ContactPools(scene)
  const key=new DirectionalLight(0xffe3c8,2.64)
  key.position.set(3.51,5.3,4.84)
  key.castShadow=true
  key.shadow.mapSize.set(2048,2048)
  Object.assign(key.shadow.camera,{near:1,far:15,left:-1.66,right:1.66,bottom:-1.62,top:1.62})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.bias=-.00011
  key.shadow.normalBias=.00192
  key.shadow.radius=3
  key.target.position.set(0,.88,0)
  const rim=new DirectionalLight(0xaedfff,3.45)
  rim.position.set(-2.37,2.7,-3.6)
  const bounce=new DirectionalLight(0xafd1ff,.67)
  bounce.position.set(-2.55,1.9,5)
  const ambient=new HemisphereLight(0xfff7e9,0xacbed3,1.03)
  const warm=new DirectionalLight(0xffbc84,1.58)
  warm.position.set(3.1,1.5,-2.9)
  const exposure=view.renderer.toneMappingExposure
  view.renderer.toneMappingExposure=1.03
  stage.add(sweep(),ambient,key,key.target,rim,bounce,warm)
  scene.add(stage,root)
  scene.background=new Color(0x162735)
  lead.reset();root.position.set(0,0,0);root.rotation.set(0,-.44,0)
  el('hud').hidden=true;el('shade').hidden=true;el('pause').hidden=true
  panel.hidden=false
  let action:Pose='idle',near=false,last=performance.now(),time=0,phase=0,frame=0
  let angle=-.44,tilt=0,zoom=0,request=0,ended=false
  let detailSpan=.428,detailHeight=1.64,detailOffset=.054
  function select(current:Pose){
    action=current;lead.reset()
    for(const a of ['idle','walk','run'])
      el('pose-'+a).setAttribute('aria-pressed',String(current===a))
  }
  function closeUp(value:boolean){
    near=value
    const b=el('portraitNear')
    b.setAttribute('aria-pressed',String(value))
    b.querySelector('span')!.textContent=value?'全身':'近鏡'
  }
  for(const a of ['idle','walk','run'] as const)
    el('pose-'+a).addEventListener('click',()=>select(a),{signal})
  select('idle');closeUp(false)
  el('portraitNear').addEventListener('click',()=>closeUp(!near),{signal})
  el('backToStreet').addEventListener('click',()=>{dispose();finish()},{signal})
  let editor:Creator|undefined
  function editCharacter(){
    if(editor)return
    panel.hidden=true
    editor=creator(lead,{
      changeCamera(value,rotation){
        near=value
        if(rotation!==undefined){angle=rotation;tilt=0}
      },
      move(running){select(running?'run':'idle')},
      finish(){dispose();finish()},
    })
    zoom=1
  }
  el('portraitEdit').addEventListener('click',editCharacter,{signal})
  if(edit)editCharacter()
  let pointer=-1,px=0,py=0
  canvas.addEventListener('pointerdown',e=>{
    if(pointer>=0)return
    canvas.setPointerCapture(e.pointerId)
    pointer=e.pointerId;px=e.clientX;py=e.clientY
  },{signal})
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId!==pointer)return
    angle+=(e.clientX-px)*Math.PI*2/Math.min(canvas.clientWidth,820)
    tilt=clamp(tilt+(e.clientY-py)*.003,-.115,.24)
    px=e.clientX;py=e.clientY
  },{signal})
  for(const name of ['lostpointercapture','pointercancel','pointerup'] as const)
    canvas.addEventListener(name,e=>{if(e.pointerId===pointer)pointer=-1},{signal})
  canvas.addEventListener('wheel',e=>{e.preventDefault();if(editor)editor.zoom(e.deltaY<0);else closeUp(e.deltaY<0)},{passive:false,signal})
  window.addEventListener('keydown',e=>{
    if(e.repeat)return
    if(e.code==='Escape'){if(editor)editor.cancel();else {dispose();finish()};return}
    if(e.target instanceof HTMLInputElement)return
    if(e.code==='ArrowRight')angle+=Math.PI/6
    if(e.code==='ArrowLeft')angle-=Math.PI/6
    if(e.code==='KeyZ'){if(editor)editor.zoom(!near);else closeUp(!near)}
  },{signal})
  function draw(now:number){
    if(ended)return
    const elapsed=clamp((now-last)*.001,0,.072)
    time+=elapsed;last=now
    const ratio=canvas.clientWidth/canvas.clientHeight,slim=ratio<.85
    const v=action==='run'?5.4:action==='walk'?2.2:0
    if(action!=='idle')phase=(phase+gaitCadence(action,v)*elapsed)%1
    // Solve in the studio's fixed reference frame. Dragging the inspection
    // camera must never ask the running solver to execute a physical turn.
    root.rotation.y=0
    lead.pose({action,time,speed:v,phase:action==='idle'?undefined:phase})
    root.rotation.y=angle
    const t=1-Math.exp(-elapsed*11.2)
    zoom+=((near?1:0)-zoom)*t
    const scale=root.scale.y
    if(editor){
      const w=canvas.clientWidth,h=canvas.clientHeight
      const pane=editor.area.getBoundingClientRect()
      const cx=pane.x+pane.width*.5,cy=pane.y+pane.height*.5
      const bar=pane.height<470?42:66
      const usable=Math.max(pane.height*.69,pane.height-bar*1.85)
      // In full view the floor and camera stay put as the player changes height.
      // Zoomed inspections instead track the eye line at a constant magnification.
      const part=editor.focus
      const [range,aim,offset]=part==='eyes'?[.277,1.637,.103]:part==='nose'?[.305,1.615,.092]:
        part==='mouth'?[.272,1.595,.106]:part==='ears'?[.35,1.625,.029]:
        part==='hair'?[.453,1.663,.045]:[.428,1.64,.054]
      detailSpan+=(range-detailSpan)*t
      detailHeight+=(aim-detailHeight)*t
      detailOffset+=(offset-detailOffset)*t
      const target=1.002*(1-zoom)+detailHeight*zoom*scale
      const span=2.244*(1-zoom)+detailSpan*zoom*scale
      const radius=span/(2*Math.tan(13*Math.PI/180))+.086*zoom*scale
      camera.setViewOffset(w,h,w/2-cx,h/2-cy,w,h)
      camera.fov=2*Math.atan(Math.tan(13*Math.PI/180)*h/usable)*180/Math.PI
      const x=Math.sin(angle)*detailOffset*scale*zoom
      camera.position.set(x,target+radius*(.049-.033*zoom+tilt),radius)
      camera.lookAt(x,target,0)
    }else{
      const base=slim?.85:.925
      const y=(base+(1.51-base)*zoom)*scale
      const r=((slim?5.23:4.73)*(1-zoom)+(slim?2.26:1.87)*zoom)*scale
      camera.aspect=ratio
      camera.position.set(0,y+r*(.061+tilt),r)
      camera.lookAt(0,y,0)
    }
    camera.updateProjectionMatrix()
    feet.begin(0,0);feet.person({x:0,y:0,z:0,yaw:angle},0,lead.feet);feet.end()
    view.renderer.render(scene,camera)
    if(!frame++){
      document.body.dataset.ready='yes';el('loading').hidden=true
    }
    if(debug){
      const o=el('diagnostics')
      o.dataset.frame=String(frame)
      let people=0
      scene.traverseVisible(o=>{if(o.userData.person)people++})
      const head=root.getObjectByName('Head')!
      o.textContent=JSON.stringify({mode:editor?'creator':'portrait',look:lead.look,visibleCuts:lead.visibleCuts,frame,angle,close:near,action,phase,backend:view.backend,
        turnRate:lead.motion.turnRate,pelvisOffset:lead.motion.yawOffset,
        people,parts:lead.partCount,joints:lead.jointCount,head:head.matrixWorld.elements.slice(12,15)})
    }
    request=requestAnimationFrame(draw)
  }
  function dispose(){
    if(ended)return
    ended=true;editor?.dispose();abort.abort();cancelAnimationFrame(request)
    view.renderer.toneMappingExposure=exposure
    lead.reset();root.removeFromParent();root.position.copy(before);root.quaternion.copy(orientation);home?.add(root)
    feet.dispose();key.shadow.dispose();freeGroup(stage);scene.clear()
    panel.hidden=true;el('hud').hidden=false;el('shade').hidden=false
  }
  draw(last)
  return dispose
}
