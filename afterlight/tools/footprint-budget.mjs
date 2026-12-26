import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const path = process.argv[2] ?? 'output/playwright/footprint/current/record.json';
const result = JSON.parse(await readFile(path,'utf8'));
assert.equal(result.setup.solids,result.buildings);
assert.equal(result.errors.length,0);
assert.deepEqual(result.baseline,result.afterDisposal);
assert.ok(result.frames.length>=5);
for(const name of ['east-day','west-day','court-night','east-night','high-day']){
  const frame = result.frames.find(f=>f.preset===name);
  assert.ok(frame && frame.calls>3 && frame.calls<=28,name+' draw submissions '+frame?.calls);
  assert.ok(frame.triangles>0 && frame.triangles<=185000,name+' triangles '+frame?.triangles);
}
console.log(JSON.stringify({fixture:result.dataset.digest,buildings:result.buildings,
  views:result.frames.length,peakCalls:Math.max(...result.frames.map(f=>f.calls)),
  peakTriangles:Math.max(...result.frames.map(f=>f.triangles)),released:result.afterDisposal},null,2));
