import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createFootprintBlock} from '../src/city/footprint.ts';
const root=resolve(process.argv[2]||'.');
const {CityIndex}=await import(pathToFileURL(resolve(root,'src/world/index.ts')));
const {Physics}=await import(pathToFileURL(resolve(root,'src/sim/physics.ts')));
const city=JSON.parse(gunzipSync(await readFile(resolve(root,'public/macao.json.gz'))));
const index=new CityIndex(city);
await Physics.init();
const physics=new Physics();
const measurements=[];
try {
  for(const [x,z] of [[0,0],[24,-5.65],[-84,0],[84,0]]) {
    const district=index.select(x,z,220);
    const block=createFootprintBlock(district.buildings,district.roads,{x,z});
    try {
      const begin=performance.now();
      physics.replace(block.colliders);
      const broadphaseMs=performance.now()-begin;
      const blocked = [], missed = [], tunneling=[];
      const lengths=[];
      for(const shop of block.shops) {
        if(!physics.isClear(shop.x,0,shop.z,0.32))blocked.push(shop.seed);
        const inward={x:-Math.sin(shop.yaw)*1.78,y:0,z:-Math.cos(shop.yaw)*1.78};
        const origin={x:shop.x,y:1.6,z:shop.z};
        const d=physics.sight(origin,{x:origin.x+inward.x,y:1.6,z:origin.z+inward.z});
        lengths.push(d);
        if(d<0.85||d>0.93)missed.push([shop.seed,d]);
        const delta=physics.move({...origin,y:0},inward);
        const dot=(delta.x*inward.x+delta.z*inward.z)/1.78;
        if(dot>0.67||dot<0.42)tunneling.push([shop.seed,dot]);
      }
      const spawnClear=physics.isClear(24,0,-5.65,0.32);
      const contact={x,z,solids:block.solids.length,colliders:block.colliders.length,shops:block.shops.length,
        broadphaseMs,blocked:blocked.length,missed:missed.length,tunneling:tunneling.length,
        rayRange:[Math.min(...lengths),Math.max(...lengths)],spawnClear,
        examples:[...blocked,...missed,...tunneling].slice(0,6)};
      measurements.push(contact);
    } finally {block.dispose();}
  }
} finally {physics.dispose();}
console.log(JSON.stringify({time:new Date().toISOString(),source:city.meta.asOf,measurements},null,2));
assert.ok(measurements.every(x=>x.shops>0 && x.spawnClear && !x.blocked && !x.missed && !x.tunneling));
