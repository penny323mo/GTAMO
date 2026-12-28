import {
  ACESFilmicToneMapping,AmbientLight,Color,DirectionalLight,GridHelper,Mesh,
  MeshStandardMaterial,ObjectLoader,PCFSoftShadowMap,PerspectiveCamera,
  PlaneGeometry,Scene,SRGBColorSpace,Vector3,WebGLRenderer,
} from 'three'

try {
  const payload=await (await fetch('/data.json',{cache:'no-store'})).json()
  const canvas=document.getElementById('stage')
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,preserveDrawingBuffer:true})
  if(!gl)throw new Error('WebGL2 context unavailable')
  const renderer=new WebGLRenderer({canvas,context:gl,antialias:true,alpha:false})
  renderer.setPixelRatio(1)
  renderer.setSize(1280,720,false)
  renderer.outputColorSpace=SRGBColorSpace
  renderer.toneMapping=ACESFilmicToneMapping
  renderer.toneMappingExposure=1.35
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=PCFSoftShadowMap
  const [cx,,cz]=payload.meta.center,cy=payload.meta.ground
  document.getElementById('originLabel').textContent='原版 '+payload.meta.labels.origin
  document.getElementById('afterlightLabel').textContent='整合版 '+payload.meta.labels.afterlight

  function makeScene(model){
    const scene=new Scene()
    scene.background=new Color('#344455')
    const floor=new Mesh(new PlaneGeometry(16,13),
      new MeshStandardMaterial({color:'#87929f',roughness:.97,metalness:0}))
    floor.rotation.x=-Math.PI/2
    floor.position.set(cx,cy-.008,cz)
    floor.receiveShadow=true
    scene.add(floor)
    const grid=new GridHelper(16,32,0xa8bbc4,0x728392)
    grid.position.set(cx,cy-.002,cz)
    scene.add(grid)
    scene.add(new AmbientLight(0xffffff,1.05))
    const sun=new DirectionalLight(0xfff2df,2.45)
    sun.position.set(cx+3,cy+7,cz+4)
    sun.target.position.set(cx,cy,cz)
    scene.add(sun,sun.target)
    sun.castShadow=true
    sun.shadow.mapSize.set(1024,1024)
    sun.shadow.camera.left=-8
    sun.shadow.camera.right=8
    sun.shadow.camera.top=8
    sun.shadow.camera.bottom=-8
    sun.shadow.camera.near=.2
    sun.shadow.camera.far=20
    sun.shadow.bias=-.00015
    const root=new ObjectLoader().parse(model)
    root.traverse(o=>{
      if(o.isSkinnedMesh){
        o.castShadow=true
        o.receiveShadow=false
        o.frustumCulled=false
      }
    })
    scene.add(root)
    const nodes=new Map()
    root.traverse(o=>nodes.set(o.uuid,o))
    return {scene,root,nodes}
  }
  const rigs=[makeScene(payload.origin.model),makeScene(payload.afterlight.model)]
  const camera=new PerspectiveCamera(37,640/540,.05,60)
  function aim(phase,actor){
    if(phase==='full'){
      camera.position.set(cx+4.0,cy+2.1,cz+4.0)
      camera.lookAt(cx,cy+.93,cz)
    }else{
      // Follow the identical world-space actor path in both comparison panes,
      // so the ankles remain in frame throughout the slow-motion cycle.
      camera.position.set(actor.x+1.55,cy+.65,actor.z+1.8)
      camera.lookAt(actor.x,cy+.25,actor.z)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
  }
  function compare(a,b){
    let max=0
    for(let i=0;i<a.length;i++)max=Math.max(max,Math.abs(a[i]-b[i]))
    return max
  }
  function apply(rig,state){
    for(const [uuid,t] of Object.entries(state.nodes)){
      const o=rig.nodes.get(uuid)
      if(!o)throw new Error('missing replay node '+uuid)
      o.position.fromArray(t.p)
      o.quaternion.fromArray(t.q)
      o.scale.fromArray(t.s)
    }
    rig.root.updateMatrixWorld(true)
    let ankle=0,matrix=0,allJoints=0
    for(const [name,j] of Object.entries(state.joints)){
      const o=rig.nodes.get(j.uuid)
      if(!o)throw new Error('missing joint '+name)
      const gap=compare(o.matrixWorld.elements,j.world)
      allJoints=Math.max(allJoints,gap)
      if(name==='foot.L'||name==='foot.R'){
        matrix=Math.max(matrix,gap)
        const p=new Vector3().setFromMatrixPosition(o.matrixWorld)
        ankle=Math.max(ankle,p.distanceTo(new Vector3().fromArray(state.ankles[name])))
      }
    }
    return {ankle,matrix,allJoints}
  }
  const stateText=f=>f.locked?'承重鎖定':f.air?'騰空':'轉換'
  function footUi(id,detail,state){
    const [l,r]=state.feet
    document.getElementById(id).textContent='左鞋 '+stateText(l)+'　·　右鞋 '+stateText(r)
    document.getElementById(detail).textContent=
      'L 滑移 '+(l.slip*1000).toFixed(2)+' mm / 踝移 '+(l.travel*1000).toFixed(1)+
      ' mm　　R 滑移 '+(r.slip*1000).toFixed(2)+' mm / 踝移 '+(r.travel*1000).toFixed(1)+' mm'
  }
  function render(phase,index){
    const a=payload.origin.frames[index],b=payload.afterlight.frames[index]
    if(!a||!b||a.tick!==b.tick)throw new Error('frame mismatch '+index)
    const qa=[apply(rigs[0],a),apply(rigs[1],b)]
    aim(phase,a.actor)
    renderer.setScissorTest(true)
    for(let side=0;side<2;side++){
      renderer.setViewport(side*640,90,640,540)
      renderer.setScissor(side*640,90,640,540)
      renderer.render(rigs[side].scene,camera)
    }
    renderer.setScissorTest(false)
    document.getElementById('phase').textContent=
      phase==='full'?'原速 60 Hz · 全身':'¼ 慢鏡 · 小腿與鞋底'
    document.getElementById('clock').textContent=
      'tick '+a.tick+'　相對命中 '+(a.relative>=0?'+':'')+a.relative.toFixed(3)+' 秒'
    document.getElementById('hit').classList.toggle('live',a.tick>=519&&a.tick<=522)
    footUi('leftLoad','leftDetail',a)
    footUi('rightLoad','rightDetail',b)
    return {tick:a.tick,qa,webgl:gl.getParameter(gl.VERSION)}
  }
  window.reel={render}
  window.reelReady={
    webgl:gl.getParameter(gl.VERSION),
    frames:payload.origin.frames.length,
    modelType:rigs.map(r=>r.root.children[0]?.type),
  }
}catch(error){
  window.reelError=String(error.stack||error)
}
