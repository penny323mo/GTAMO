# 街區選址與海岸線查詢

2026-12-28 · Node.js 26.7.0。長岸線沿 Z 軸分 32 行，每次只檢查可能同水平射線相交嘅邊，保留原本順序。少於 128 點、跨度無效或索引超過頂點數三倍，就沿用完整掃描。遠距離物件先用保守距離上界排除。近處保留原有矩形測試。Rapier、燈光同載入半徑無改動。

## 可由私有源碼重跑

喺已裝好 lockfile 依賴嘅 `afterlight` 目錄用 zsh 執行。原測試 20 個檔案、103 項全過，零跳過，typecheck 通過。

```zsh
npm run typecheck
node --test --test-concurrency=1 tests/{street-placement-land,parking-refresh,street,nape-streaming,nape-district,presidente-stop,sun-tower-stream,walk,garage-drive-input,motor-camera,motor-exit,street-handoff,street-play,surface-continuity,amizade-stream,francisco-clearance,south-clearance,vehicle-support-bridges,carvalho-fender-sight,straits-grade}.test.mjs
```

`tests/street-placement-land.test.mjs` 核對凹岸、頂點、反向及高跨度折線同原有 `contains` 判定。遠處 120 支欄杆嘅朝向讀取由 720 次降到 0，近處斜欄仍擋住兩個候選位。以下只讀重跑第一個案例，需保留基線 Git blob。計入建構期間嘅讀取，兩版都要保留原序 128 個燈位、128 盞燈同 128 件障礙物。預期輸出為原始檔 SHA-256 同座標讀取次數。

```zsh
node --input-type=module <<'JS'
import {execFileSync} from 'node:child_process'
import {registerHooks} from 'node:module'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const file='./src/city/street-placement.ts'
const old=execFileSync('git',['cat-file','blob','90cd6712a625e246b4d944710fae23ee17728eb5'])
const key=new URL(file+'?old',import.meta.url).href
registerHooks({load:(url,c,next)=>url===key
  ?{format:'module-typescript',source:old,shortCircuit:true}:next(url,c)})
for(const [path,src] of [[file+'?old',old],[file,readFileSync(file)]]){
  const {StreetPlan}=await import(path)
  const ring=Array.from({length:1024},(_,i)=>i<512?[0,i]:[100,1023-i])
  let reads=0
  const points=new Proxy(ring,{get(a,k){
    if(typeof k==='string'&&Number.isInteger(Number(k)))reads++
    return Reflect.get(a,k)
  }})
  const view={x:0,z:0,district:{land:[{id:1,points}],buildings:[],roads:[],water:[],stops:[],crossings:[]}}
  const lamps=Array.from({length:128},(_,i)=>({x:50,z:4*i,yaw:0,road:{id:i}}))
  const plan=new StreetPlan(view)
  plan.collect(view,lamps,[],[])
  assert.deepEqual(plan.poles,lamps)
  assert.equal(plan.obstacles.length,128)
  assert.equal(plan.lamps.length,128)
  console.log(createHash('sha256').update(src).digest('hex'),reads)
}
JS
```

```text
b4b53332d0fc30051a43b3440c75c82f067e364697117a130d4ede71426b6d43 263168
590ac3745fdf56ea81c4a8431777232702c83bacbaf793a2652b5d36edf8fde1 11744
```

測試檔 SHA-256 為 `eadc4ad4d119da816aa5a8709fad204175b235d7b15b9e674b6eea6f5adf85dd`。兩檔原始 patch SHA-256 為 `c425b7ce0673b7e0a9f4a62c3d06752c33b03864ecf79e79dad7d06b2ea3c625`。

## 隔離量度範圍

以下係一次性 Node 量度，臨時腳本未收錄。上面嘅指令只重跑功能同工作量檢查。用 `world/worker.ts` 同一地圖處理次序、真實道路 kernel 同共享測試貼圖，選取 `{x:96.35,z:-229.61,id:5}`。54 個燈位、84 個樹位，產生 95 件街道障礙物。兩版交替先後，預熱 6 對再量 45 對，用 `performance.now()` 包住 `new Zone(view,kernel,art,true,resident,city)`，排除複製視圖及釋放。按升序取第 23、43 個樣本。

| 同步工作 | 中位數，舊 → 新 | P95，舊 → 新 | 新版較快 |
| --- | ---: | ---: | ---: |
| 建立 Zone | 12.300 → 11.592 ms | 15.436 → 14.135 ms | 39/45 |
| 其中 StreetPlan.collect | 1.000 → 0.399 ms | 1.268 → 0.567 ms | 45/45 |

另以 12 個視圖、3 組天氣及視距比對 750 次 mesh 嘅幾何、索引、實例矩陣、顏色及主要材質參數，1,610 件街道障礙物同 711 盞燈逐項一致。5 個地圖視圖嘅 18,000 次空間查詢、10,060 次形狀移動同 105 條各 220 步嘅行車測試，差異均未達 `1e-5`。以上無量度 GPU、瀏覽器完整轉區時間或實體手機表現。
