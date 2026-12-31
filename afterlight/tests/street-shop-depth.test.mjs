import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {BufferGeometry,MeshStandardMaterial,Texture} from 'three'
import {Behind,deepKinds,glassOver} from '../src/roma/deep-shops.ts'
import {allowDepth,deepen} from '../src/roma/shop-depth.ts'
import {wallCell,wallSheet} from '../src/roma/shop-walls.ts'
test('each pane knows its own size and a wall of its own trade',()=>{
 const b=new Behind(),g=new BufferGeometry();deepKinds.forEach((k,i)=>b.pane(k,3+i*.2,2.9));b.dress(g)
 const at=g.attributes.shopAt,wall=g.attributes.shopWall;assert.equal(at.count,deepKinds.length*4)
 const cells=new Set(),seeds=new Set()
 for(let i=0;i<deepKinds.length;i++){
  assert.deepEqual([at.getX(i*4+2),at.getY(i*4+2)],[at.getZ(i*4),at.getW(i*4)],'the far corner is as far along as the pane is wide')
  cells.add(wall.getX(i*4)+','+wall.getY(i*4));seeds.add(wall.getZ(i*4))
 }
 assert.equal(cells.size,deepKinds.length);assert.equal(seeds.size,deepKinds.length,'two shops furnished alike')
 assert.ok(deepKinds.length<wallSheet.across*wallSheet.down,'no cell left for the bills')
 for(let i=0;i<=deepKinds.length;i++){const [x,y]=wallCell(i);assert.ok(x>=0&&x<1&&y>-1e-9&&y<1)}
})
test('rooms are only promised to a renderer that can draw them',async()=>{
 const m=new MeshStandardMaterial();allowDepth(undefined);assert.equal(glassOver(m),false);assert.equal(deepen(m,new Texture(),[0,0],[.3,.2]),false);assert.ok(!('emissiveNode' in m))
 const {TSL}=await import('three/webgpu');allowDepth(TSL);assert.equal(deepen(m,new Texture(),[0,0],[.3,.2]),true)
 assert.ok(m.emissiveNode?.isNode&&m.colorNode?.isNode&&m.roughnessNode?.isNode);allowDepth(undefined)
})
test('the glass of both shopping streets uses them',()=>{
 for(const f of ['west-panes.ts','arcade-shops.ts'])assert.match(readFileSync(new URL('../src/roma/'+f,import.meta.url),'utf8'),/glassOver\(/)
 assert.match(readFileSync(new URL('../src/render/engine.ts',import.meta.url),'utf8'),/allowDepth\(TSL\)/)
})
