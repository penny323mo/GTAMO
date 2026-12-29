# 主角刺拳與重擊後退動作

## 要求及驗收

主角在街上揮第一拳，現有輸入時間、選敵、步距、出招和命中不變。ACCAD 男二 E1 左刺拳以相反側套入主角右前手，原始第 26 至 55 格，按量度確認出拳高峰。被有效踢擊或反擊嘅行人以原來嘅受傷時間、面向同生命值作準，採用 KinemIQ 的 Hit_knockback。原有頭胸反應、重擊倒地、起身及道具反彈繼續可用。

先由公用入口 createEncounterPose / createNpcEncounterPose 逐個角色建立獨立實例，保留未套用來源、啟用、停用及錯誤資料四個對照。遊戲預設啟用。每次實測同一動作及相位，量 GLB 真實肩、臂、胸、腿、腳底、拳及對手姿勢。來源沒有實際改變已畫出的骨骼就視為失敗。無可用動作時明確回報並回到原有動作，不能當成已使用新來源。動畫不修改模擬位置、碰撞、判定和生命值。

## 設計決定

使用現有離線轉骨程序及遊戲內共享影格時鐘，按每個角色的模擬相位查詢動作，接觸時保持已量度的拳面目標。原片世界位移屬於演員，不直接帶到街上。以角色本身的骨架及腳掌支持約束處理臂長、重心、手腕同落腳。

## 來源及重製

2026-12-29 核對 [ACCAD Open Motion Project](https://accad.osu.edu/research/motion-lab/mocap-system-and-data) 公開嘅 Male 2 動捕同 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 條款。另用 [Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) 經 [KinemIQ v1.0](https://github.com/Kinemiq/free-game-animations/releases/tag/v1.0) 整理嘅 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) 骨架動畫。未確認 KinemIQ 原始表演嘅製作方式。角色素材鳴謝及改動見 public/THIRD-PARTY.txt。

| 來源封包 | SHA-256 |
| --- | --- |
| ACCAD Male2_bvh.zip | f30dc56f8557d4b9f1bd6b8b0c4218c076471de0a9c1a20f3bc4a8b776cc14b1 |
| KinemIQ v1.0 FBX 與 GLB | 64ca5ab4a92c9da079c5e88ca509391b0a58a24ccf2a1307b16e2f0fc6b23ffc |

將下表 14 個來源檔放入同一個本機目錄。用以下命令核對原檔 SHA-256、每條時間軌、取樣、轉骨輸出同鳴謝。生成器只讀取清單列明並已通過雜湊核實嘅檔案。省略 `--check` 會寫出新檔，拒絕覆蓋原稿。

```sh
node tools/hero/bake-exchange.mjs "$SOURCE_DIR" --check
node tools/credits.mjs --check
node --test tests/collected-motion.test.mjs tests/attack-rear-arrival.test.mjs tests/reply-contact.test.mjs
```

## 實際動作區間

量度 11 個 BVH 和 3 個 GLB 共 948 格，42,885 個軌道時間點。原速均為每秒 30 格，由零起算。每格做骨架正向運動學。直拳同勾拳量肩至手距離，上勾拳量手高出肩膀嘅幅度，腳踢量腳踝與骨盆嘅水平距離，閃避及受擊量頭相對骨盆嘅位移。頭胸受擊由收勢倒推，其他用首格作參照。每個區段從峰值向左右延伸，直到跌穿全段量度範圍嘅 25% 或 75%。實際碰撞由遊戲骨架及對手位置另行決定。每檔 SHA-256、骨盆位移和軌道數見 exchange-sources.json。

| 檔案 | 格數 | 25% 區段 | 75% 區段 | 峰值格 | 秒 | 峰值 mm | 用途 |
| --- | ---: | --- | --- | ---: | ---: | ---: | --- |
| Hit_knockback.glb | 26 | 2–25 | 5–25 | 20 | 0.6667 | 1194 | 新增站立重擊反應 |
| Hit_to_the_chest.glb | 11 | 0–5 | 0–2 | 0 | 0 | 248.6 | 原有胸腹反應 |
| Hit_to_the_head.glb | 14 | 0–6 | 0–3 | 0 | 0 | 74.2 | 原有頭部反應 |
| Male2_E19_DodgeLeft.bvh | 78 | 19–51 | 24–42 | 34 | 1.1333 | 445.6 | 原有閃避 |
| Male2_E1_JabLeft.bvh | 101 | 32–38 | 34–36 | 35 | 1.1667 | 523.4 | 新增右前手刺拳 |
| Male2_E20_DodgeRight.bvh | 85 | 19–49 | 24–44 | 32 | 1.0667 | 358.3 | 量度候選 |
| Male2_E2_JabRight.bvh | 86 | 22–28 | 24–26 | 24 | 0.8 | 537 | 量度候選 |
| Male2_E4_CrossRight.bvh | 74 | 19–28 | 20–23 | 21 | 0.7 | 535.2 | 量度候選 |
| Male2_E5_HookLeft.bvh | 83 | 0–36 | 28–32 | 29 | 0.9667 | 436.3 | 量度候選 |
| Male2_E7_UppercutLeft.bvh | 79 | 25–78 | 27–31 | 28 | 0.9333 | 200.5 | 量度候選 |
| Male2_E8_UppercutRight.bvh | 75 | 17–74 | 18–29 | 20 | 0.6667 | 238.1 | 量度候選 |
| Male2_G18_PushKickRight.bvh | 88 | 10–35 | 20–32 | 28 | 0.9333 | 945.9 | 量度候選 |
| Male2_G2_FrontKick.bvh | 70 | 18–28 | 21–25 | 22 | 0.7333 | 925.8 | 原有前踢 |
| Male2_G8_RoundhouseLeft.bvh | 78 | 16–32 | 19–29 | 22 | 0.7333 | 891.5 | 量度候選 |

E1 原片第 35 格手伸至最遠，距離肩膀 523.4 mm，時間 1.1667 秒。抽取 26–55 格，鏡映至右手。起手按 26–35 格帶動盤骨、脊柱、肩肘同雙腕。原片最快兩格分散至釋放前數個時步，避免手肘跳動。接觸期取 35–37 格，肘部繼續沿原始軌跡轉動，保留現有拳面接觸點。收拳用 37–55 格，交回原有護頭及步法。出拳仍為 10 格起手、5 格接觸、15 格收勢，每秒 60 個模擬時步，最大距離 1.38 m。維持原有交叉拳、腹部勾拳、前踢、格擋、閃避及取消窗口。

Hit_knockback 有 26 格，骨盆距起點最大 1.3815 m，第 4 格雙腳已離地。站立受擊只用 0–10 格嘅骨盆、軀幹、頸、頭及雙臂變化。落腳由兩腿 IK 控制。非致命前踢或反擊先帶動重心及胸口，再把抬起嘅前臂帶回防守位。用命中當刻嘅來向、距離同傷害縮放，無改街區座標。輕拳、投擲、致命一擊分別保留已有頭胸、道具反應、倒地及起身。未接入候選片嘅迴旋踢、上勾拳或右推踢。

## 逐人選擇及錄影驗證

`createEncounterPose(hero, options)` 用於 src/life/street-play.ts。`createNpcEncounterPose(person, options)` 用於 src/life/street-life.ts 嘅同名別名 createEncounterPose，以及 src/life/driver-escape.ts。正常呼叫省略 options 已啟用。覆核時從錄影裝置或測試實例傳入同一種 options，分別記錄玩家同指定居民嘅模擬 tick、名稱及來源格。每次對照重建實例，確保姿勢和暫存唔會跨角色承接。

```ts
const evidence: Array<{ tick: number, clip: string, frame: number }> = []
const options = {
  mode: 'enabled' as const,
  onSample(clip: string, frame: number) {
    evidence.push({ tick: currentTick(), clip, frame })
  }
}
```

`currentTick()` 代表錄影工具當前模擬格。選 legacy 或 disabled 可比對原有動作。測試損壞時向 enabled 實例加 `data: { jab: new Int16Array(), knockback: new Int16Array() }`，亦有同長度單位元損壞測試。由實例嘅 `takes` 查閱各素材狀態。只適用於診斷，無全域模式或玩家選單。未抽樣、錯誤、停用或見唔到真實骨骼差異，均不可將新來源標成已播放。相同模擬格可能重畫，記錄時保留原時步。

## 羅馬街重現路線

以 tests/attack-rear-arrival.test.mjs 同一街區、站位、裝備、街坊、碰撞同內置時鐘重播。以下用本地米制座標 (x,y,z)，HUD 生命值實際由遊戲推進。室外起步揀羅馬街，沿行人路向前略偏右，剛過迎面行人後立即向後拉桿加出拳。觸控重播交由瀏覽器獨立驗證。

| 60 Hz 時步 | 操控及觀測 |
| --- | --- |
| 1 | 玩家 (24,0.105,−10.56)，朝向 π/2。街坊 1181122989 位於 (30.5375,0.105,−9.69) |
| 4–138 | 向前 cos(0.15285241276)，向右 sin(0.15285241276) |
| 141–145 | 拉後桿，第 143 步按拳 F。玩家 (28.8923,0.105,−9.8063)，街坊 (27.8195,0.105,−9.69)，相距 1.0791 m |
| 153 | 玩家位置不變，街坊已到 (27.5595,0.105,−9.69)，相距 1.3379 m。變形表面最短間隔 1.964 mm，首個接觸時步 HP 由 60 降至 46 |

獨立防守重播見 tests/collected-motion.test.mjs。角色正面相距 1.19 m，第 0 步拳 F，第 10 步居民剩 46 HP。第 40–49 步格擋 Q 或閃避 C，第 49 步有接觸事件，雙方生命值不變，玩家可反擊。第 50 步再按拳 F，第 56 步反擊後居民剩 16 HP，採用 Hit_knockback。第 76 步按踢 G，第 80 步居民已可反攻。第 93 步踢中後倒地，第 245 步起身中，第 274 步已離開倒地狀態。呢段以固定位移及無遮擋場景驗證模擬流程，獨立於上面嘅正式街道重播。

## 回歸實測

未接入前首拳和受擊嘅腕部差異都係 0 mm，兩項新增測試失敗。首次套用 E1 跑步轉向時手肘在單步移動 246 mm，經釋放相位調整後為 205 mm。重擊原本同舊抬手重疊，60 Hz 單步手部峰移 179.58 mm，讓胸口先受力後降至 138.69 mm。已有碰撞、連擊及位移門檻保留。

| 60 Hz 配對 | 首拳採樣 | 右腕峰差 mm | 受擊採樣 | 右腕峰差 mm |
| --- | ---: | ---: | ---: | ---: |
| legacy | 0 | 0 | 0 | 0 |
| enabled | 30 | 77.427 | 23 | 179.553 |
| disabled | 0 | 0 | 0 | 0 |
| invalid | 0 | 0 | 0 | 0 |

首拳相對舊動作胸轉最大差 0.282 rad、髖位移差 33.74 mm。受擊胸轉差 0.220 rad、髖位移差 32.37 mm。八種居民體型、兩種細節、三種距離與方向配對及三種更新頻率共 144 例，兩腳相對起步最大偏移 7.36 mm。另測面向前後左右，沿來襲方向嘅附加後移由 1.06 m 距離下 29.75 mm 減至 1.55 m 下 24.87 mm。距離 2.3 m 落空或輕拳均無觸發重擊片。

合併已修正後退骨盆方向嘅步態後，TypeScript 類型檢查及 379 項戰鬥相關測試通過，當中新增 11 項。以上係本機骨架、街區模擬同變形網格數據，未證實實機 iPhone 幀率、觸控體感或畫面美術驗收。
