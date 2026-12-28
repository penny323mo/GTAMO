import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BufferAttribute,BufferGeometry,Color,ColorManagement,Float32BufferAttribute,LinearSRGBColorSpace,SRGBColorSpace} from 'three'
import {hardware} from '../src/roma/furnish-hardware.ts'
import {Form} from '../src/roma/furnish-form.ts'

function identical(a,b,label){
  assert.equal(a.constructor,b.constructor,label)
  assert.equal(a.length,b.length,label)
  assert.equal(Buffer.compare(Buffer.from(a.buffer,a.byteOffset,a.byteLength),
    Buffer.from(b.buffer,b.byteOffset,b.byteLength)),0,label)
}

test('a single painted casting shares the colour transform across its faces and cap gains',t=>{
  const base=new Color(0x7b8f3e)
  const expected=new Float32Array(24*3)
  for(let i=0;i<24;i++)base.clone().multiplyScalar(i<16?1:i<20?.67:1.04).toArray(expected,3*i)
  const convert=t.mock.method(ColorManagement,'colorSpaceToWorking')
  const form=new Form()
  form.block(0,2,0,2.1,4,1.7,0x7b8f3e,.9,.65)
  const g=form.geometry()
  identical(g.attributes.color.array,expected,'tinted cap pixels')
  assert.ok(convert.mock.callCount()<=1,'the same paint was converted '+convert.mock.callCount()+' times')
  g.dispose()
})

test('the same paint follows disabled conversions, working space changes and redefined primaries',()=>{
  const {workingColorSpace,enabled,spaces}=ColorManagement
  const form=new Form(),colors=[],name='fixture-working',hue=0x853e21
  function sample(){
    const gain=1.1
    form.vertex([0,0,0],hue,gain)
    colors.push(...new Color().setHex(hue).multiplyScalar(gain).toArray())
  }
  try{
    ColorManagement.enabled=true
    ColorManagement.workingColorSpace=LinearSRGBColorSpace
    sample()
    ColorManagement.enabled=false
    sample()
    ColorManagement.enabled=true
    sample()
    ColorManagement.workingColorSpace=SRGBColorSpace
    sample()
    ColorManagement.define({[name]:spaces[LinearSRGBColorSpace]})
    ColorManagement.workingColorSpace=name
    sample()
    ColorManagement.define({[name]:spaces[SRGBColorSpace]})
    sample()
    const g=form.geometry()
    identical(g.attributes.color.array,new Float32Array(colors),'paint after changing conversion')
    g.dispose()
  }finally{
    ColorManagement.workingColorSpace=workingColorSpace
    ColorManagement.enabled=enabled
    delete spaces[name]
  }
})

function compareThree(g,label){
  const reference=new BufferGeometry()
  reference.setAttribute('position',new Float32BufferAttribute(g.attributes.position.array,3))
  reference.setIndex(Array.from(g.index.array))
  reference.computeVertexNormals()
  reference.computeBoundingBox()
  reference.computeBoundingSphere()
  identical(g.index.array,reference.index.array,label+' index')
  identical(g.attributes.normal.array,reference.attributes.normal.array,label+' normals')
  assert.equal(g.attributes.normal.version,reference.attributes.normal.version)
  assert.deepEqual(g.boundingBox,reference.boundingBox,label+' box')
  assert.deepEqual(g.boundingSphere,reference.boundingSphere,label+' sphere')
  reference.dispose()
}

test('indexed surfaces keep the Three.js weighted normals, signed zeros and bounds through the 32-bit switch',()=>{
  const item=new Form()
  const verify=(kind,label)=>{
    const g=item.geometry()
    assert.equal(g.index.array.constructor,kind)
    compareThree(g,label)
    g.dispose()
  }
  verify(Uint16Array,'empty')
  for(const p of [[0,-0,0],[1.1,1.4,-2.9],[0,1,0],[2.1,3.7,-8],[-0,-0,-0]])item.vertex(p,0xe04d21)
  verify(Uint16Array,'isolated')
  item.tri(0,1,2);item.tri(0,2,3);item.tri(0,1,1);item.tri(4,4,4);item.tri(1,2,3)
  verify(Uint16Array,'coplanar and folded')
  for(let i=5;i<=65536;i++)item.vertex([i%61,Math.sin(i)*4-1,i/-9],0x281b41)
  item.tri(3,0,65534)
  verify(Uint16Array,'before restart index')
  item.tri(1,2,65535)
  verify(Uint32Array,'restart index')
  item.tri(65536,65535,2)
  verify(Uint32Array,'beyond 16-bit index')
})

test('street hardware retains the original lighting at each vertex',()=>{
  for(const type of ['hydrant','arm','bin','twin','post','tree','cabinet','meter']){
    for(const [layer,g] of Object.entries(hardware(type))){
      if(!g)continue
      compareThree(g,type+' '+layer)
      g.dispose()
    }
  }
})

test('a dense indexed prop finishes without component-by-component attribute dispatch',t=>{
  const form=new Form()
  for(let i=0;i<180;i++)form.pipe([i,.1,0],[i+.25,1.2,2],.12,.22,0x3573b1,11,true,.04)
  const read=t.mock.method(BufferAttribute.prototype,'getX')
  const g=form.geometry()
  assert.equal(read.mock.callCount(),0)
  g.dispose()
})
