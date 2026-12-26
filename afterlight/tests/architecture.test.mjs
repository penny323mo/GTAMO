import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { createBuilding, createStreetBlock } from '../src/city/architecture.ts';

const parcel = {width: 12, depth: 14, height: 19, seed: 83, style: 'arcade'};
function trace(scene, origin, direction) {
  scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverseVisible(o => { if (o.isMesh) meshes.push(o); });
  return new Raycaster(new Vector3(...origin), new Vector3(...direction))
    .intersectObjects(meshes, false)[0]?.point;
}
const close = (value, expected, tolerance = 0.015) => assert.ok(
  Number.isFinite(value) && Math.abs(value - expected) < tolerance, `${value} ≠ ${expected} ± ${tolerance}`);

test('a street-facing shop is recessed behind a walkable arcade with matching masonry colliders', () => {
  const model = createBuilding(parcel);
  assert.ok(model.isGroup);
  const shell = model.colliders.find(o => o.kind === 'shell');
  const columns = model.colliders.filter(o => o.kind === 'column');
  assert.ok(columns.length >= 3);
  assert.equal(shell.width, 12);
  close(shell.z - shell.depth / 2, -7);
  const shopFront = shell.z + shell.depth / 2;
  assert.ok(shopFront <= 4.8 && shopFront >= 3.5, '2.2–3.5 m arcade');
  const x = (columns[0].x + columns[1].x) / 2;
  close(trace(model, [x, 1.6, 12], [0, 0, -1])?.z, shopFront, 0.17);
  const col = columns[0];
  close(trace(model, [col.x, 1.6, 12], [0, 0, -1])?.z, col.z + col.depth / 2);
  close(trace(model, [x, 25, 0], [0, -1, 0])?.y, 19);
  model.dispose();
});

test('a rotated block bakes +Y yaw into all meshes and independent collision rectangles', () => {
  const block = createStreetBlock([
    {...parcel, x: 18, z: 20, yaw: Math.PI / 2},
    {...parcel, seed: 84, x: 18, z: 33, yaw: Math.PI / 2},
  ]);
  const [first, second] = block.colliders.filter(o => o.kind === 'shell');
  close(first.x, 16.625);
  close(first.z, 20);
  close(first.yaw, Math.PI / 2);
  close(second.z, 33);
  assert.equal(second.seed, 84);
  close(trace(block, [32, 1.55, 20], [-1, 0, 0])?.x, 22.25, 0.17);
  close(trace(block, [32, 1.55, 33], [-1, 0, 0])?.x, 22.25, 0.17);
  const columns = block.colliders.filter(o => o.kind === 'column');
  for (const col of columns) {
    close(trace(block, [32, 1.55, col.z], [-1, 0, 0])?.x, col.x + col.depth / 2);
  }
  const meshes = [];
  block.traverseVisible(o => { if (o.isMesh) meshes.push(o); });
  assert.ok(meshes.some(o => o.isInstancedMesh && o.count >= 10));
  assert.ok(meshes.length <= 12);
  block.dispose();
});

function visibleCost(object) {
  let meshes = 0, triangles = 0, instances = 0;
  object.traverseVisible(o => {
    if (!o.isMesh) return;
    const n = o.isInstancedMesh ? o.count : 1;
    meshes += Array.isArray(o.material) ? o.material.length : 1;
    instances += n;
    triangles += n * (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
  });
  return {meshes, triangles, instances};
}
const cluster = Array.from({ length: 8 }, (_, i) => ({
  ...parcel, x: 7 + (i % 4) * 13, z: 9 + Math.floor(i / 4) * 23, yaw: 0, seed: 90 + i,
}));

test('changing camera range keeps exactly one active detail level in each spatial cell', () => {
  const block = createStreetBlock(cluster);
  block.update({x: 16, y: 1.8, z: 17}, 0);
  const near = visibleCost(block);
  block.update({x: 16, y: 1.8, z: 113}, 0);
  const mid = visibleCost(block);
  block.update({x: 16, y: 1.8, z: 311}, 0);
  const far = visibleCost(block);
  assert.ok(near.meshes <= 12 && far.meshes <= 3);
  assert.ok(near.triangles > mid.triangles && mid.triangles > far.triangles && far.triangles > 0);
  block.update({x: 16, y: 1.8, z: 17}, 0.8);
  assert.deepEqual(visibleCost(block), near);
  block.dispose();
  const separate = createStreetBlock([...cluster, ...cluster.map(p => ({...p, x: p.x + 500}))]);
  separate.update({x: 16, z: 17}, 0);
  assert.equal(visibleCost(separate).triangles, near.triangles + far.triangles);
  separate.dispose();
  const single = createBuilding(parcel);
  single.update(8, 0);
  const before = visibleCost(single);
  single.update(300, 1);
  assert.ok(visibleCost(single).triangles < before.triangles);
  single.dispose();
});

test('the player can see recessed windows, projected metalwork and a physically open arch', () => {
  const model = createBuilding({...parcel, style: 'pastel'});
  // At this width the first bay centre sits 3.853 m left of the centreline.
  // A ray under the keystone should travel into the arcade, at the haunch it hits masonry.
  const lintel = trace(model, [-3.853, 3.12, 10], [0, 0, -1]);
  const haunch = trace(model, [-5.43, 3.12, 10], [0, 0, -1]);
  assert.ok(lintel?.z < 5 && haunch?.z >= 6.7, 'arch is open between piers and deep at both edges');
  const depths = new Set();
  for (const y of [4.65, 5.05, 5.5, 6.25, 6.9]) {
    for(let i = 0; i <= 24; i++){
      const hit = trace(model, [-5.9 + i * 0.475, y, 11], [0, 0, -1]);
      assert.ok(hit);
      depths.add(Math.round(hit.z * 20) / 20);
    }
  }
  assert.ok(depths.size >= 5, 'distinct window, wall, frame, balcony, handrail');
  assert.ok(Math.min(...depths) <= 6.85 && Math.max(...depths) >= 7.55);
  const materials = new Set();
  model.traverseVisible(o => {
    if (!o.isMesh) return;
    assert.ok(o.geometry.attributes.normal);
    assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(o.material.isMeshStandardMaterial || o.material.isMeshBasicMaterial);
    if (o.material.isMeshStandardMaterial) materials.add(o.material.roughness);
  });
  assert.ok(materials.size >= 3, 'separate mineral, metal and glazing response');
  model.dispose();
});

test('occupied windows light independently at dusk without reallocating geometry or changing street collisions', () => {
  const block = createStreetBlock(cluster);
  const observer = {x: 32, z: 42};
  function lights(night) {
    block.update(observer, night);
    const visible = [];
    block.traverseVisible(o => {
      if (!o.isMesh || !o.material.emissive?.getHex()) return;
      visible.push({ mesh: o.uuid, geometry: o.geometry.uuid, hue: o.material.emissive.getHex(),
        intensity: o.material.emissiveIntensity });
    });
    return visible;
  }
  const day = lights(0);
  const collisions = JSON.stringify(block.colliders);
  const evening = lights(0.6);
  const night = lights(1);
  assert.ok(new Set(night.map(o => o.hue)).size >= 2, 'warm and cool interiors');
  assert.deepEqual(night.map(o => o.geometry), day.map(o => o.geometry));
  assert.deepEqual(night.map(o => o.mesh), evening.map(o => o.mesh));
  assert.ok(night.every((o, i) => o.intensity > evening[i].intensity && evening[i].intensity > day[i].intensity));
  assert.deepEqual(lights(2), night);
  assert.deepEqual(lights(-1), day);
  assert.equal(JSON.stringify(block.colliders), collisions);
  block.dispose();
});

test('ground-floor businesses have a bilingual identity, a usable entrance and projecting sign hardware', () => {
  const shop = {zh: '望潮書局', pt: 'Livraria da Maré'};
  const block = createStreetBlock([{...parcel, x: 0, z: 0, yaw: 0, shop}]);
  const anchor = block.shops[0];
  assert.equal(anchor.zh, shop.zh);
  assert.equal(anchor.pt, shop.pt);
  assert.ok(Math.abs(anchor.x) < 2 && anchor.z > 4.65 && anchor.z < 6.2);
  const sign = trace(block, [10, 5.3, 7.95], [-1, 0, 0]);
  assert.ok(sign && Math.abs(sign.x) <= 6, 'both sides of blade sign have physical backing');
  const front = trace(block, [0.4, 3.75, 12], [0, 0, -1]);
  assert.ok(front && front.z >= 7.18 && front.z <= 7.65);
  const nearEntrance = trace(block, [anchor.x, 1.5, anchor.z], [0,0,-1]);
  assert.ok(nearEntrance?.z >= 4.25 && nearEntrance?.z <= 4.42);
  const neighborhood = createStreetBlock(cluster);
  assert.equal(neighborhood.shops.length, 8);
  assert.ok(new Set(neighborhood.shops.map(o => o.zh)).size >= 5);
  assert.ok(neighborhood.shops.every(o => /[\u3400-\u9fff]/.test(o.zh) && /[A-Za-z]/.test(o.pt)));
  neighborhood.dispose();
  block.dispose();
});

test('mapped roofs keep concave courtyards open, preserve measured height and respect elevated bases in either winding', async () => {
  const {createFootprintBlock} = await import('../src/city/footprint.ts');
  const shape = [[0,0],[28,0],[28,11],[12,11],[12,22],[0,22],[0,0]];
  const feature = {id:501, points:shape, height:24.6, base:3.1, kind:'school', levels:6};
  for (const points of [shape, shape.toReversed()]) {
    const block = createFootprintBlock([{...feature, points}], [], {x:8,z:5});
    assert.ok(block.isGroup);
    assert.equal(block.solids.length, 1);
    assert.equal(block.solids[0].id, 501);
    assert.equal(block.solids[0].base, 3.1);
    assert.equal(block.solids[0].height, 24.6);
    assert.equal(block.shops.length, 0);
    close(trace(block, [3, 50, 17], [0,-1,0])?.y, 24.6);
    close(trace(block, [22, 50, 5], [0,-1,0])?.y, 24.6);
    assert.equal(trace(block, [22, 50, 17], [0,-1,0]), undefined);
    assert.equal(trace(block, [7, 1.8, 30], [0,0,-1]), undefined);
    close(trace(block, [7, 0, 17], [0,1,0])?.y, 3.1);
    block.dispose();
  }
});

function inside(x, z, loop) {
  let result = false;
  for(let i=0,j=loop.length-1;i<loop.length;j=i++){
    const [ax,az] = loop[i], [bx,bz] = loop[j];
    if((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax)result=!result;
  }
  return result;
}
const plot = {id:913, points:[[0,0],[36,0],[36,16],[0,16]], height:13.6, base:0, kind:'residential'};
const street = {points:[[-8,23],[45,23]],width:6,layer:0,kind:'residential'};

test('a road-facing podium opens a real pedestrian arcade below the tower, with independent post collisions', async () => {
  const {createFootprintBlock} = await import('../src/city/footprint.ts');
  const tower = {...plot, id:914, points:[[2,1],[24,1],[24,16],[2,16]], height:56.8};
  const block = createFootprintBlock([tower, plot], [street], {x:14,z:23});
  const base = block.solids.find(s=>s.id===913);
  const elevated = block.solids.find(s=>s.id===914);
  assert.equal(elevated.base, 13.6);
  assert.equal(elevated.mappedBase, 0);
  assert.equal(elevated.podiumId, 913);
  assert.equal(elevated.height, 56.8);
  assert.ok(block.shops.length >= 2 && block.shops.length <= 4);
  for(const entrance of block.shops){
    assert.ok(!inside(entrance.x, entrance.z, base.points));
    assert.ok(inside(entrance.x, 12.8, base.points));
    assert.ok(entrance.z >= 13.5 && entrance.z < 15.6);
    close(trace(block,[entrance.x,1.55,23],[0,0,-1])?.z,13.25,0.17);
    close(trace(block,[entrance.x,1.55,entrance.z],[0,1,0])?.y,4.25,0.22);
  }
  const posts = block.colliders.filter(c => c.kind === 'column');
  assert.ok(posts.length >= 5);
  for (const post of posts) {
    assert.ok(inside(post.x,post.z,post.points));
    assert.equal(post.base,0);
    close(post.height,4.25);
    close(trace(block,[post.x,1.6,23],[0,0,-1])?.z, post.z + post.depth/2);
  }
  block.dispose();
  for (const noShop of [{...street,bridge:true}, {...street,layer:-1}, {...street,tunnel:true}]) {
    const closed = createFootprintBlock([plot], [noShop], {x:14,z:23});
    assert.equal(closed.shops.length, 0);
    closed.dispose();
  }
  const institution = createFootprintBlock([{...plot,kind:'school'}], [street], {x:14,z:23});
  assert.equal(institution.shops.length, 0);
  institution.dispose();
});

test('physics cuboids leave a concave courtyard and the walking lane open while sealing the actual perimeter', async () => {
  const {createFootprintBlock} = await import('../src/city/footprint.ts');
  const school = {id:16, kind:'school', height:24.6, base:3.1, points:[[0,0],[28,0],[28,11],[12,11],[12,22],[0,22]]};
  const block = createFootprintBlock([school], [street], {x:19,z:16});
  function matches(x, y, z, obj) {
    const ax=x-obj.x, az=z-obj.z;
    const c=Math.cos(obj.yaw),s=Math.sin(obj.yaw);
    return y >= obj.base && y <= obj.base + obj.height &&
      Math.abs(ax*c-az*s) < obj.width/2 && Math.abs(ax*s+az*c) < obj.depth/2;
  }
  const touches = (x,y,z) => block.colliders.some(c => matches(x,y,z,c));
  assert.equal(touches(19,4,16),false);
  assert.equal(touches(12,4,16),true);
  assert.equal(touches(12,2.9,16),false);
  assert.equal(touches(12,24.7,16),false);
  assert.equal(touches(19,4,11.8),false);
  assert.equal(touches(19,4,11),true);
  block.dispose();
  const precinct = createFootprintBlock([plot],[street],{x:20,z:20});
  for (const s of precinct.shops) {
    assert.equal(precinct.colliders.some(c => matches(s.x,1.6,s.z,c)),false);
    assert.ok(precinct.colliders.some(c => matches(s.x,1.6,13.25,c)));
    assert.ok(precinct.colliders.some(c => matches(s.x,5.1,16,c)));
  }
  precinct.dispose();
});

test('mapped façades carry day and night PBR surfaces on the side, rear and street elevations', async () => {
  const {createFootprintBlock} = await import('../src/city/footprint.ts');
  const feature = {...plot,kind:'school',height:21.6,levels:6};
  const block = createFootprintBlock([feature], [street], {x:18,z:20});
  const surfaces = [];
  block.traverseVisible(o=>{
    if (o.isMesh && o.material.isMeshStandardMaterial && o.material.roughnessMap &&
        o.material.bumpMap && o.material.emissiveMap) surfaces.push(o);
  });
  assert.ok(surfaces.length > 0);
  block.updateMatrixWorld(true);
  const elevations = [
    [[12,9,23],[0,0,-1]], [[12,9,-10],[0,0,1]],
    [[-10,9,6],[1,0,0]], [[42,9,6],[-1,0,0]]
  ];
  for (const [origin, direction] of elevations) {
    const hit = new Raycaster(new Vector3(...origin),new Vector3(...direction)).intersectObjects(surfaces,false);
    assert.ok(hit.length && Number.isFinite(hit[0].uv.x + hit[0].uv.y));
  }
  const material = surfaces[0].material;
  const diffuse = material.map.image;
  assert.ok(diffuse.width >= 256 && diffuse.height >= 256);
  assert.ok(new Set(diffuse.data).size >= 96);
  const day = material.emissiveIntensity;
  block.update({x:16,z:23},1);
  assert.ok(material.emissiveIntensity > day);
  block.dispose();
});

test('mapped storefront and façade detail follows the camera without rebuilding on each frame', async () => {
  const {createFootprintBlock} = await import('../src/city/footprint.ts');
  const block = createFootprintBlock([plot],[street],{x:18,z:20});
  const snapshot = JSON.stringify(block.colliders);
  block.update({x:18,y:1.8,z:20},0);
  const closeCost = visibleCost(block);
  const uuids = [];
  block.traverseVisible(o=>{if(o.isMesh) uuids.push(o.uuid);});
  for(let i = 0; i < 40; i++) block.update({x:18+i*0.01,y:1.8,z:20},i/40);
  const now = [];
  block.traverseVisible(o=>{if(o.isMesh)now.push(o.uuid);});
  assert.deepEqual(now,uuids);
  block.update({x:18,y:1.8,z:82},0.5);
  const middleCost = visibleCost(block);
  block.update({x:18,y:222,z:20},1);
  const farCost = visibleCost(block);
  assert.ok(closeCost.triangles > middleCost.triangles && middleCost.triangles > farCost.triangles);
  assert.ok(farCost.triangles > 0);
  assert.ok(closeCost.meshes <= 14);
  block.update({x:18,y:1.8,z:20},1);
  assert.deepEqual(visibleCost(block),closeCost);
  assert.equal(JSON.stringify(block.colliders),snapshot);
  block.dispose();
});

test('mapped architecture has modeled returns, sills and projecting shade on front, side and service elevations', async () => {
  const {createFootprintBlock} = await import('../src/city/footprint.ts');
  const building = {...plot,kind:'school',height:21.6,levels:6};
  const block = createFootprintBlock([building],[street],{x:18,z:18,y:1.8});
  const profiles = [
    {face:'street', ray:(t,y)=>[[t,y,20],[0,0,-1]], depth:hit=>hit.z-16},
    {face:'service',ray:(t,y)=>[[t,y,-5],[0,0,1]], depth:hit=>-hit.z},
    {face:'side',ray:(t,y)=>[[-4,y,t],[1,0,0]], depth:hit=>-hit.x},
  ];
  for(const {face,ray,depth} of profiles) {
    const readings = new Set();
    for(let j=0;j<11;j++){
      for(let i=0;i<13;i++){
        const hit = trace(block,...ray(0.3+i*0.83,3.17+j*0.37));
        assert.ok(hit);
        readings.add(Math.round(depth(hit)*20)/20);
      }
    }
    assert.ok(readings.size >= 4, face+' needs at least four physical depth levels');
    assert.ok(Math.max(...readings) >= 0.33, face+' needs modeled overhangs');
    assert.ok(Math.min(...readings) <= 0.02);
  }
  block.dispose();
});

test('two perpendicular streets cannot create overlapping shops or cut through the opposite wall of a narrow parcel', async () => {
  const {createFootprintBlock} = await import('../src/city/footprint.ts');
  const allRoads = [
    {points:[[-8,16],[24,16]],width:6},
    {points:[[-8,-8],[24,-8]],width:6},
    {points:[[-8,-8],[-8,24]],width:6},
    {points:[[16,-8],[16,24]],width:6},
  ];
  for(const depth of [3.48,9.3]) {
    const b = createFootprintBlock([{...plot,points:[[0,0],[9.3,0],[9.3,depth],[0,depth]]}], allRoads,{x:0,z:0});
    const ground = b.solids[0].points;
    assert.ok(b.shops.length >= 1);
    const twice = ground.reduce((a,[x,z],i)=>{const next=ground[(i+1)%ground.length];return a+x*next[1]-z*next[0]},0);
    assert.ok(twice < 0);
    for(const shop of b.shops) assert.ok(!inside(shop.x,shop.z,ground));
    assert.ok(b.shops.length<= (depth<4 ? 1 : 2));
    b.dispose();
  }
});

test('rendering rejects malformed parcels and invalid map extents before allocating geometry', async () => {
  for (const invalid of [{width:0},{width:-2},{depth:0},{height:-1},{seed:NaN},{x:NaN},{z:Infinity},{yaw:NaN}]) {
    assert.throws(()=>createStreetBlock([{...parcel,x:0,z:0,yaw:0,...invalid}]),RangeError);
  }
  const {createFootprintBlock} = await import('../src/city/footprint.ts');
  for(const bad of [
    {...plot,points:[[0,0],[0,0],[0,0]]}, {...plot,points:[[0,0],[1,0],[NaN,2]]},
    {...plot,height:3,base:4}, {...plot,points:[[0,0],[7,9],[0,8],[13,0]]},
  ]) assert.throws(()=>createFootprintBlock([bad],[street]),RangeError);
  const empty = createFootprintBlock([],[]);
  assert.equal(empty.colliders.length,0);
  assert.equal(empty.shops.length,0);
  empty.update({x:0,z:0},1);
  empty.dispose();
});

test('tall blocks preserve mapped maximum elevation and retain a stepped mechanical roof at distance', async () => {
  const {createFootprintBlock} = await import('../src/city/footprint.ts');
  const tower = {...plot, height:56.8, levels:16, kind:'office'};
  const block = createFootprintBlock([tower],[],{x:8,z:6,y:145});
  const heights = new Set();
  for (let i=0; i<36; i++) for(let j=0; j<16; j++) {
    const y = trace(block,[i+0.5,100,j+0.5],[0,-1,0])?.y;
    assert.ok(y <= 56.81 && y > 53.9);
    heights.add(Math.round(y*10)/10);
  }
  assert.ok(heights.size>=4,'slab, lower vents, tank and mechanical core');
  close(Math.max(...heights),56.8,0.06);
  assert.equal(block.solids[0].height,56.8);
  block.dispose();
});

test('school, office and housing elevations use distinct glass and ceramic proportions rather than recolouring one layout', async () => {
  const {createFootprintBlock} = await import('../src/city/footprint.ts');
  const roughness = [];
  for (const kind of ['school','office','residential']) {
    const block = createFootprintBlock([{...plot,height:24,levels:6,kind}],[],{x:16,z:19,y:2});
    let coverage=0,total=0;
    block.traverseVisible(o=>{
      if (!o.isMesh || !o.material.roughnessMap) return;
      const tex=o.material.roughnessMap.image;
      const uv=o.geometry.attributes.uv;
      for(let c=0;c<uv.count;c+=4){
        for(let y=0;y<31;y++)for(let x=0;x<19;x++){
          const u=uv.getX(c)+(x+0.5)/19*(uv.getX(c+1)-uv.getX(c));
          const v=uv.getY(c)+(y+0.5)/31*(uv.getY(c+2)-uv.getY(c));
          const ix=Math.floor((u%1)*tex.width),iy=Math.floor((v%1)*tex.height);
          if(tex.data[4*(ix+iy*tex.width)+1]<150)coverage++;
          total++;
        }
      }
    });
    roughness.push(coverage/total);
    block.dispose();
  }
  const [school,office,home] = roughness;
  assert.ok(office > home+0.17 && Math.abs(school-home)>0.041, JSON.stringify(roughness));
});

test('distant arcade meshes retain the same span, rise and street clearance within 5 cm', async () => {
  const {createFootprintBlock} = await import('../src/city/footprint.ts');
  const item={id:3,height:16,points:[[0,0],[12,0],[12,15],[0,15]]};
  const road={points:[[-9,24],[25,24]],width:8};
  const closeView={x:6,z:17,y:1.9};
  const b=createFootprintBlock([item],[road],closeView);
  const posts=b.colliders.filter(c=>c.kind==='column');
  assert.equal(posts.length,3);
  function record(){
    const arches=[];
    b.traverseVisible(o=>{
      if(o.isInstancedMesh && o.castShadow && o.geometry.type==='ExtrudeGeometry') arches.push(o);
    });
    assert.equal(arches.length,1);
    const arch=arches[0];
    const count=(arch.geometry.index?.count??arch.geometry.attributes.position.count)/3;
    assert.equal(arch.count,2);
    const heights=[];
    for(let i=0;i<2;i++){
      const a=posts[i].x,z=posts[i].z;
      const span=posts[i+1].x-a;
      for(let k=0;k<=16;k++){
        const x=a+(0.1+0.8*k/16)*span;
        const hit=trace(arch,[x,1.6,z],[0,1,0]);
        assert.ok(hit && hit.y>2.6 && hit.y<4.1);
        heights.push(hit.y);
      }
    }
    return {heights,count};
  }
  const near=record();
  b.update({x:8,y:1.9,z:165},0);
  const far=record();
  assert.ok(far.count < near.count);
  for(const [n,y] of near.heights.entries())close(far.heights[n],y,0.05);
  b.update(closeView,1);
  assert.deepEqual(record(),near);
  b.dispose();
});
