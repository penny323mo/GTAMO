import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Texture} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {fitLead} from '../src/actors/lead.ts'
import {figureSurface} from '../src/actors/figure-adapter.ts'
import {baseLook} from '../src/actors/appearance.ts'

async function asset(name){
  const loader=new GLTFLoader()
  loader.register(()=>({name:'geometryTest',loadTexture:()=>Promise.resolve(new Texture())}))
  const bytes=await readFile(new URL('../public/assets/'+name+'.glb',import.meta.url))
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
}
const visible=root=>{
  const parts=[]
  root.traverseVisible(node=>{if(node.isMesh)parts.push(node)})
  return parts
}

for(const kind of ['tee','casual'])test(kind+' keeps the guest on cancel and the dressed avatar after confirmation',async()=>{
  const [body,cuts,guest]=await Promise.all(['long','cuts',kind].map(asset))
  const hero=fitLead(body.scene,cuts.scenes,baseLook,kind,guest.scene)
  try{
    const street=figureSurface(hero.root,'Trainers')
    const shirt=hero.root.getObjectByName('Polo')
    const old=shirt.material.color.clone()
    const look={...baseLook,shirt:7,eyes:2,height:168,hair:1}
    hero.editing(true);hero.dress(look);hero.dress(baseLook);hero.editing(false)
    assert.deepEqual(visible(hero.root),[street])
    assert.deepEqual(hero.look,baseLook)
    assert.equal(hero.finish,kind)
    hero.editing(true);hero.dress(look);hero.acceptLook();hero.editing(false)
    hero.reset();hero.pose({action:'run',speed:4,time:1})
    assert.deepEqual(hero.look,look)
    assert.equal(hero.finish,'natural')
    assert.equal(hero.hasFingers,true)
    assert.equal(hero.visibleCuts,1)
    assert.notEqual(figureSurface(hero.root,'Trainers'),street)
    assert.equal(figureSurface(hero.root,'Polo'),shirt)
    assert.ok(!shirt.material.color.equals(old))
    assert.ok(visible(hero.root).includes(shirt)&&!visible(hero.root).includes(street))
    hero.editing(true);hero.dress(baseLook);hero.dress(look);hero.editing(false)
    assert.ok(!visible(hero.root).includes(street))
    assert.equal(hero.visibleCuts,1)
  }finally{hero.dispose()}
})

test('creator and guest bind through material and authored roles across export names',async()=>{
  const [body,cuts,guest]=await Promise.all(['long','cuts','casual'].map(asset))
  const root=body.scene
  const shirt=root.getObjectByName('Polo'),shoes=root.getObjectByName('Trainers')
  const hand=root.getObjectByName('RightHand')
  const street=guest.scene.getObjectByName('StreetBody')
  shirt.name='ExportBlouse'
  shoes.name='Pair';shoes.material.name='Canvas';shoes.userData.figureRole='shoes'
  hand.name='Wrist.R'
  root.getObjectByName('LeftHand').name='LeftWrist'
  root.getObjectByName('LeftForeArm').name='elbow.L'
  root.getObjectByName('RightArm').name='UpperArm.R'
  root.getObjectByName('RightHandMiddle1').name='Middle1.R'
  root.getObjectByName('Head').userData.figureBone='head'
  street.name='GuestLod0'
  guest.scene.traverse(o=>{if(o.isBone)o.name='mixamorig:'+o.name})
  const hero=fitLead(root,cuts.scenes,baseLook,'casual',guest.scene)
  try{
    assert.equal(hero.joints['hand.R'],hand)
    assert.equal(figureSurface(root,'Trainers'),street)
    hero.editing(true)
    assert.equal(figureSurface(root,'Polo'),shirt)
    assert.equal(figureSurface(root,'Trainers'),shoes)
    hero.dress({...baseLook,build:80,shirt:7,hair:1})
    assert.equal(hero.visibleCuts,1)
    assert.ok(shirt.material.color.r>shirt.material.color.g)
  }finally{hero.dispose()}
})

test('ambiguous and incomplete creator roles fail before applying materials or shape',async()=>{
  for(const missing of [true,false]){
    const {scene}=await asset('long')
    const part=scene.getObjectByName('CourierInlay')
    if(missing)part.removeFromParent()
    else scene.add(part.clone())
    assert.throws(()=>fitLead(scene),/CourierInlay/)
    assert.equal(scene.getObjectByName('Skin').material.isMeshStandardMaterial,true)
    assert.equal(scene.getObjectByName('Head').scale.x,1)
  }
})
