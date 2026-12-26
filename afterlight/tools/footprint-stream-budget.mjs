import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const path=process.argv[2]||'output/playwright/footprint/current/runtime.json';
const report=JSON.parse(await readFile(path,'utf8'));
assert.deepEqual(report.runs.map(row=>row.x),[0,84,0,-84,0]);
assert.ok(report.runs.every(row=>row.z===0 && row.submits.length===6));
for(const row of report.runs){
  assert.ok(row.calls>5 && row.calls<=28, row.x+' draw submissions '+row.calls);
  assert.ok(row.triangles>1000 && row.triangles<=185000, row.x+' triangles '+row.triangles);
}
assert.deepEqual(report.released,report.baseline);
assert.ok(report.hasAtlas && report.shared && report.releases===1);
assert.deepEqual(report.errors,[]);
const maximum=field=>Math.max(...report.runs.map(row=>row[field]));
console.log(JSON.stringify({engine:report.engine,backend:report.actual,fixture:report.dataset.digest,
  views:report.runs.length,peakCalls:maximum('calls'),peakTriangles:maximum('triangles'),
  peakSetupMs:maximum('buildMs'),firstDrawMs:report.runs[0].submits[0],
  maxDrawMs:Math.max(...report.runs.flatMap(row=>row.submits)),released:report.released},null,2));
