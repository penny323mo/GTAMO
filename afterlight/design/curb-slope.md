# 斜坡上的泊車實例

## 需求

依據 street-play.md 及 vehicle-support.md。從羅馬街接管的車輛在斜坡停低並交回靜態實例後，保留上一個支撐姿態、車身、車牌、陰影及原有泊位身分。再次上車時以相同姿態出現。實體高度、車損、兩個門柄、障礙、上落車及左右車門原有查核不變。只改 parked.ts、新測試及此文件。

## 驗收

1. 原車、客貨車及電單車在多個坡度和朝向下重新合批，車身和車牌逐個矩陣與控制中車輛吻合。接地陰影沿車輛本地上方向偏移 11 毫米。遠近 LOD、夜雨和切回場景後仍一致，無重複網格、陰影、泊位或額外繪製批次。
2. 拍攝／繪製前落車可傳入當前支撐值。若有已同步的控制中車輛，也容許只傳原有單一參數。無效支撐不得破壞現有車輛、碰撞或身分。重新接管時在首次 sync 仍保留已確認的姿態，駛離原位置及重返平地不會沿用舊傾角。
3. 物理碰撞繼續使用原有 Motor 所在位置、航向和所在層。真實 Rapier 測試保留左右前後門柄、牆面視線、電單車和上落車阻擋。原本 53 部車、車牌及效能門檻不變。
4. 所有檢查均在 SSD 的獨立副本以 CPU 進行。保留失敗重現、專項和完整 Node 測試、型別檢查及隔離重播。

## 設計

保留原有合批。park 的第二參數可選，傳入 VehicleSupport.update 的 y、pitch、roll。以 Motor 的世界 x、z、yaw 和支撐值組成 YXZ 矩陣。快照不引用逐幀更新的物件。車身、車牌筆劃與接地陰影都由同一個矩陣產生。現有障礙和取車契約沿用物理高度。停泊不保留獨立動態車架。

## 接駁與驗證

主線可直接使用現有的 `beforePark`。在呼叫 `parked.park(motor)` 前執行 `model.sync(motor)`、`support.apply(motor,model.root)` 及 `model.root.updateMatrix()`。只在位置和方向吻合、旋轉順序為 YXZ 時從該 root 擷取。若落車時尚未繪製，也可以傳 `parked.park(motor,pose)`，其中 pose 是剛才 `support.update` 取得的值。第二參數為可選，兩種方式只需使用其中一種。

原有停車控制器負責先移走主角，再回收控制車架。重新取車後，第一次 sync 在原泊位保留支撐高度與方向。繼續沿用每幀 VehicleSupport.update 和 apply。車身及所有靜態細節使用同一個剛體轉換，單輪騎壆時的各別懸掛行程由重新接管後的活動車架恢復。沒有為靜態車輛建立逐輪網格。停泊碰撞仍為既有的水平航向盒，車門互動仍使用 curb-access.ts 的左右兩組把手和視線判定。

執行 `node --test --test-concurrency=1 tests/curb-*.test.mjs tests/parked*.test.mjs tests/player-fleet.test.mjs tests/vehicle-support*.test.mjs`。合批檢查按 Float32 儲存格式逐項比對所有矩陣元素。除了可控斜面，另在嘉樂庇總督大橋原圖道路 22988070 上用真實 Motor、Rapier、MarineMotion 連續加油及煞車，核對車層、原位、車身、車牌、陰影、鏡頭離場及重新上車。三維幾何在 CPU 內運算，未產出渲染畫面或量度真機。
