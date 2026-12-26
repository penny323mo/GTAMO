# 角色跑步、接地與外部骨架

## 需求及驗收

以現有角色、十八關節、+Z 前進、+Y 向上及米制位置為基準。保留既有可載入角色、動作、低 LOD、車座和戰鬥契約。Owner 優先序改為第一名高精角色，暫停車輛和街上活動改動。

- 固定步速及跑速下，以實際根位置和時間鎖住支撐腳。在直路、左右彎、斜坡測量支撐期間的世界坐標漂移、腳底切線、腳穿地和有限值。瞬移、回帶、重新開始和指定相位要互相隔離。
- 自然前後擺髖，肩線和髖線互相反向，手肘和腳踝隨支撐、離地、屈膝回收、前伸和落地而改變。跑動時有騰空期。急轉時身體向彎內傾，頭部前望，足部優先守住地面。角色根位置及方向由物理層持有。
- 提供不載入幾何的標準骨架查詢、GLB 既有骨架映射和可重播循環 AnimationClip。支援自行指定骨名或 Bone，支援 Blend 檔匯出後的骨軸、Mixamo 慣例、厘米單位和 T 姿勢。缺少必要骨、重複映射或骨鏈不合法必須終止綁定並列出原因，不得扭曲模型後冒充成功。
- 分別核對正、側、背和斜坡、急彎畫面。GLB 測試須區分自製骨架、實際載入的 GLB 和 Owner 最後選定的模型。合成驗證不等於真機驗收。

### 動作銜接及實際衣著角色補充條件

以長期保留的 52 關節表測試。按實際 Walker 步速 2.2 m/s、跑速 5.4 m/s、26 m/s² 控制和 18/s 面向插值，分 30、60、120 Hz 重播起步、收步、急彎與折返。每次改變動作當幀，腳踝不可出現大於 13 m/s 的跳位，手腕不可超過 13 m/s，髖部垂直速度不可超過 4 m/s。場景在空間內移動，原地相位取樣另行驗證。角色原點仍由遊戲系統持有。

v1、v2 實際衣著模型分開核對。記錄雙鞋底各 235 個標記點和每個支撐相位的最低點，實際接地高度誤差目標小於 6 mm。手腕和拇指在待機與跑步時須自然收攏，跑動時拇指末關節與食指中關節距離須小於 50 mm，食指和小指末關節距離小於 90 mm。正面、側面、背面、臉眼開合、手掌內外、褲腳和下襬以實際 WebGL2 皮膚變形畫面核對。穿插及視覺缺陷獨立記錄，不以骨架數值通過抵銷。

## 介面與使用

動作主檔在 `src/actors/locomotion.ts`，`person.ts` 將同一骨架用於既有程序人物。`humanoid.ts` 只綁定已經載入的骨架，材質、幾何及場景生命週期由呼叫方管理。可由 `src/actors/index.ts` 匯入。模型須在綁定姿態、+Y 向上、+Z 面向、+X 為角色左側。米制場景可包含厘米單位的骨架子樹和固定骨骼綁定旋轉，請先在空白 Group 內把輸入模型的比例和方向校正，再綁定。

```ts
const holder = new Group()
holder.add(gltf.scene)
const hero = bindHumanoid(holder)
holder.position.set(player.x, player.y, player.z)
holder.rotation.y = player.yaw
hero.pose({
  action: player.action, time: simulationSeconds, speed: player.speed,
  ground: heightInWorldMetres,
  phase: player.action === 'jump' || player.action === 'vault' ? player.phase : undefined
})
```

- 跑步和步行使用遞增秒數、玩家實際移動後的根節點位置和 m/s 速度。正常遊玩時不要把零值 phase 逐幀傳給跑步。手動指定 phase 會採用無歷史的循環取樣。指定 `lockFeet:true` 可在有移動的逐幀取樣覆寫此行為。地形函數回傳世界絕對高度，未載入時可回傳 undefined。可選 `turnRate` 為弧度每秒，省略時由朝向差推算。
- `hero.motion.L` 和 `hero.motion.R` 提供腳掌位置、法線、旋轉、接觸旗標及相位。`motion.yawOffset` 只影響顯示骨架，控制器保有世界朝向。急停時各腳以不同時序小步收攏，折返時骨盆繼續轉向，膝蓋以實際腿長計算。傳送、切換角色或重設物理時呼叫 `hero.reset()`。
- `hero.joints['hand.L']` 等為實際 Bone。`bindHumanoid(root,{bones:{'knee.R':'customName'}})` 可覆寫對應。另有 `createMotionRig(optionalWorldFrame)` 可在無網格時讀標準骨架。關節名缺失、重複或連接錯誤會直接報錯。
- `hero.clip('run',5.4,60)` 回傳同一骨架專用的 Three.js AnimationClip。鍵值使用綁定物件的 UUID，可交給此模型的 AnimationMixer；跑步循環本身不包含世界平移或動態地形，也不會把獨立眨眼時鐘烘入短循環。切勿同一幀以 mixer 和 pose 同時寫同一骨架。`hero.dispose()` 可還原綁定及眨眼權重，沒有代為釋放外部模型或載圖。
- 測試模型由外部流程提供。關節表取自已選的穿衣角色；程式碼無需該 JSON，測試需要 `tests/fixtures/long-joints.json`。以 `node --test tests/actors-*.test.mjs` 及現有 TypeScript 嚴格檢查重播。

## 實測範圍

v3 的 52 關節循環由 AnimationMixer 實際播放。正、側、背及手、眼、袖口由桌面 Chrome WebGL2 本機繪製。v2 褲腳有明顯襪子穿插，v3 同相位抽樣已未見，前下襬在抬腿時仍有細窄深色分層。合成控制與平面斜坡可重播，未代替正式街道、實機 iPhone Safari、長時熱力或最終視覺驗收。
