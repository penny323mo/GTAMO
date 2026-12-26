# 街頭互動骨架動作

## 要求

在原有主角及路人姿勢之上加入對話、出拳、踢、反擊、擋、避、受擊、倒地回復、提物及投擲。動作階段聽從既有 encounter，持物點交給既有 throwables。唔修人物臉型、裝束、相機、骨架拓撲、原有步態或輸入位置，地面同位置仍由宿主管理。

## 接口

createEncounterPose(actor) 為每個 Lead 或 createPerson() 建立一個獨立對象。原本 actor.pose(...) 執行後呼叫 overlay.apply(dt,pose,carry)，dt 單位秒，pose 為 encounters.playerPose 或 npcPose(id)。宿主已按 pose.yaw 設定視覺朝向。carry 包含 kind 為 bin、crate 或 can。只提住時唔傳 phase，掟時 phase 從 0 到 1，由 THROW_DURATION 秒時計。跨過 THROW_RELEASE 嗰次先用準確放手進度，傳回世界中點畀 props.step 再呼叫 props.throw，繼續傳入動作到全招完成。換車、離場及初始化可直接 reset。

## 驗收

用匯出 GLB 原始骨架、皮膚、鞋底及現有三維路人逐格覆核。有效段出手應明顯朝向本地 +Z，收招回到原有姿勢。踢腿時支撐腳貼地，同一影格重複畫唔可重複施加。低速移動同日常步態比較腳底，原角色位移同外觀保持不變。用身高範圍兩端量度世界座標及真正手柄觸點、脫手位置、遮擋約束同狀態回復。以瀏覽器正、側、背同步畫面觀察動作同物件。主入口、真機及發佈另行驗收。

## 實作與界限

- 一個角色保留一個 overlay。預設朝向係本地 +Z，身高及非等比街坊網格縮放由骨盆父節點讀入。每次先讀原有行走動畫，雙節逆向運動學處理手臂、膝頭及踢腿。腳踝保留既有落地位置同方向。普通步姿繼續由原本 locomotion 及 humanoid 負責。用之前輸出辨認重複繪製同一影格，避免多疊一層旋轉。
- 對話點頭及攤掌。右直拳、左反擊、提膝踢腿、格擋、側避、受擊同蹲低回氣都用相同 stage 時序。同招連續按會按 phase 重啟，踢腿被截斷時支撐腳留地，抬起嗰隻腳用 0.172 秒回落。宿主應持續呼叫 apply，即使收到 undefined 都要完成收招，立即切換場景時才用 reset。overlay 唔會取得網格或材質嘅所有權。
- phase 為 0 至 1。THROW_DURATION 為 0.8 秒，THROW_RELEASE 為 0.5，即開始後 0.4 秒。動作後半要保留原本 kind，單靠 props.held 無法完成收手。apply 傳回嘅 Vector3 係可重用暫存，當步即傳入 props.step，跨步保存先 clone。碰牆時由既有可提物件模組收短伸出距離，冇反向傳回實際阻擋後嘅接觸點。
- 分別以雙手握垃圾桶側邊及膠筐手柄，以右手舉起汽水罐後過肩拋出。力、慣性、碰牆、上落地都沿用可提物件模組。肩部穿插以原模型、創角預設穿著及已知畫面位置做視線回歸，未覆核每個自訂組合。
- 在 afterlight 執行 node --test tests/encounter-pose*.test.mjs。第二組測試依賴既有 throwable-street.ts。畫面使用獨立檢視場景，唔係遊戲主入口或 iPhone 實機證據。
