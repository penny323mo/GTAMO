# 主角格擋同閃避用真人動捕

## 重現同要求

正面追蹤同一個主角，保持遊戲時鐘同移動速度。原來舉起雙手約八個 tick 就停喺同一格；閃避喺第 5 至 17 tick 頭位一樣。測試要檢查舉手後仲有格擋跟隨、閃身有實際落差同回復、唔影響角色世界位置。保留兩 tick 可成功格擋、回擊穿插、原有動作時間、碰撞、鞋底接地同路人回應。

## 素材同決定

使用 [Open Motion Project](https://accad.osu.edu/research/motion-lab/mocap-system-and-data)，ACCAD / The Ohio State University，[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。[Male 2 BVH](https://accad.osu.edu/sites/accad.osu.edu/files/Male2_bvh.zip) 入面嘅 Male2_E17_BlockMiddleHigh 同 Male2_E19_DodgeLeft，分別係中高位擋格同左閃。按現有格鬥時序裁切、校準身形同方向，去除跨步位移，保留手肘、雙腕、軀幹同重心嘅實測動作。實際位置同傷害繼續由模擬決定。遊戲用 Three.js AnimationClip 同 AnimationMixer 播片段，街坊保留原本較輕量嘅骨架。

## 驗收

- 同一個 long.glb 上檢查舉手、換重心、頭部離開攻擊線再回復、角色世界矩陣同腳底鎖定。按原有三種角色高度、射線、手臂蒙皮、延遲防守、重播、回擊同反擊測試。保留 30、60、120 Hz 重播。
- 從 SHA-256 核實原始 BVH。從 BVH 重建嘅骨架資料要逐位相同。以 Three.js 播放後嘅時間及骨架位置核對現成片段，逐幀比對來源先後次序。

## 裁切同重播

- E17 原片有 77 幀，取第 10 至 25 幀。以每個 60 Hz 遊戲 tick 前進 0.75 源幀，喺第 20 tick 到達格擋接觸位。舉手結束時校準雙拳同手肘，保持原本路人回擊嘅接觸位置。長按會停喺同一個保護姿勢，唔會重新起手。
- E19 原片有 78 幀，取第 14 至 54 幀。起手、有效閃避、收勢三段嘅界線分別係 14、24、42、54，頭部同髖部最大橫向差喺第 34 幀附近。遊戲原本嘅 5、13、13 tick 時間窗不變。
- 原片 30 Hz，由第 0 幀起計。喺離線工具用 Three.js r188 BVHLoader 讀取每段 44 軌，核對每幀時間，轉為米，再用預備姿勢雙手中心相對髖部嘅方向校正朝向。雙腳中心做參照，主角世界座標由遊戲控制。
- 每幀 27 個數值，依次係髖部位置、脊柱／胸／頭局部旋轉四元數、左右手腕相對髖部嘅位置同手肘相對肩膀嘅位置。每個數值乘 10000 後用 Int16 儲存。主角用獨立 AnimationMixer 根據遊戲時間定位，唔需要讀取 BVH、取樣遠端檔案或改變碰撞半徑。
- 兩段都經過身形轉換同接觸校準。手指握拳、手掌朝向、接地同前方障礙物限制由原有 IK 處理。測試直接傳入前牆距離驗證 IK，唔涵蓋遊戲有冇向非攻擊動作傳送牆距離。

## 重現記錄

喺 afterlight 用解壓後嘅資料夾設定 `ACCAD_DIR`。下列核對只讀，冇附上整套原始 BVH。兩個 SHA-256 記錄喺工具同生成檔。核對會先驗原始檔，再逐位對比整份轉換結果。

```sh
node tools/hero/bake-defence.mjs "$ACCAD_DIR" --check
node_modules/.bin/tsc --noEmit
node --test --test-concurrency=2 tests/{defence-take,encounter*,reply-contact,street-play,limb-contact-probe,duel-turn,resident-guard,street-contact*,strike-*,punch*,coasting-punch,combo-contact}.test.mjs
```

原本 3 項新測試全部失敗。轉換後用真實 long.glb 蒙皮骨架量度，標準身高原地格擋第 9 至 27 tick 左右手指根分別再移動 92、157 毫米，第 10 至 26 tick 胸部移動 83 毫米。閃避第 11 tick 頭部相對回復姿勢左移 293 毫米、降低 251 毫米。第 5 至 11 tick 頭部共移動 113 毫米。另檢查逐幀脊柱旋轉、連續切換片段、鞋底支撐、重播、前牆約束同既有路人出拳接觸。呢度係 Node 骨架及遊戲邏輯驗證，未評核瀏覽器畫面或 iPhone 真機流暢度。

## 路人還擊及移動中閃避

加入[路人原方向右交叉拳](reply-take.md)之後，以完整脫離路線複查衫袖及皮膚。原先只量胸口會漏咗蓄勢時拳頭撞到衫袖。衝刺煞停尚有 0.433 m/s 餘速時，重心鎖定係零，原本會一併消除 E19 後移。已保留動捕後移同相應屈膝，再以真實姿勢、手指及衫袖三角面核對。[逐列數據同重播方法](dodge-sweep.md)保留 120 組原地同 240 組移動樣本及量測上限。閃避依然要在有效窗口內使用。
