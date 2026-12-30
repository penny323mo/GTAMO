import test from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,PlaneGeometry,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial} from 'three'
import {receive,shades} from '../src/render/finish.ts'

const stone=()=>new MeshStandardMaterial()
test('towers shade the street, paving, glass and lettering do not',()=>{
  assert.equal(shades(new Mesh(new BoxGeometry(20,60,20),stone())),true)
  assert.equal(shades(new Mesh(new PlaneGeometry(80,80).rotateX(-Math.PI/2),stone())),false)
  assert.equal(shades(new Mesh(new BoxGeometry(20,60,20),new MeshStandardMaterial({transparent:true}))),false)
  assert.equal(shades(new Mesh(new BoxGeometry(20,60,20),new MeshBasicMaterial())),false)
})
test('walls take shade from their neighbours without starting to cast near shadows',()=>{
  const root=new Group(),wall=new Mesh(new BoxGeometry(9,9,9),stone()),pane=new Mesh(new BoxGeometry(9,9,9),new MeshStandardMaterial({transparent:true}))
  root.add(wall,pane);receive(root)
  assert.deepEqual([wall.receiveShadow,wall.castShadow,pane.receiveShadow],[true,false,false])
})
