# 行跑動作播放器

## 目標

角色用 Three.js r188 AnimationMixer 播放有來源嘅現成步行、快行、慢跑同全速跑動畫。由實際動作驅動前臂、上臂同手腕，以及腳步解算器用到嘅身體與鞋底訊號。舊有造型、骨架、速度、足底接觸、避牆、碰撞、步相同轉向要保留。動畫時間由遊戲步相決定，唔可以靠改時間、重播速度或者鏡頭製造觀感差異。

## 驗收

* 透過標準 AnimationClip 同 QuaternionKeyframeTrack 混合上臂、前臂同腕部，速度跨越步行、急行、慢跑同衝刺均連續。按時間正放、倒放及重複求值嘅結果一致。
* 用正式著衫角色驗證上臂及前臂方向。將同一份 AnimationClip 嘅上肢軌道轉半週而腳步時鐘保持不變，手臂要轉相，足底接觸唔變。確認最終姿勢冇畀其他動作覆蓋。
* 衣物、袋、手指、屈肘、步相、斜坡同跨步限速繼續受原本測試約束。跑步時手肘外張唔超過同一刻原始動捕 + 0.15 rad，上臂向外距離少於 14.6 cm。
* 素材由 Quaternius / KinemIQ、100STYLE 及已獲許可嘅 Rokoko 步態組成。由當前原始資產驗證雜湊。動作模型唔進入遊戲，唔需要網上依賴。

## 播放與來源

* `tools/hero/bake-travel.mjs` 透過 GLTFLoader / BVHLoader 同 AnimationMixer 讀入原作。原始檔雜湊、左右落腳時間同切段資料保留喺工具內，授權同修改說明見 `public/THIRD-PARTY.txt`。
* `travel-animations.ts` 由校對過嘅五條動作記錄生成四個共享 AnimationClip。每個包含左、右上臂、前臂同掌部六條 QuaternionKeyframeTrack，及一條 33 通道嘅身體與足部軌。軌道用 48 格作一個完整循環，距離與速度支配相位。肘角、擺臂範圍同腕部用著衫角色嘅綁定姿勢校準，Rokoko 提供次要臂部動作、旋轉同手掌角度。無需另下載模型或開播放器網絡連線。
* 每個角色持有獨立 mixer 同六個本地關節。先喺同一個支撐步相混合各段動作，再將角色座標嘅上臂同前臂方向還原成肩、肘局部旋轉。加減速、轉彎傾側同閒置過渡沿用控制器。軀幹與雙腳仍由動捕通道配合足底接觸同 IK 解算，避免原始模型嘅身高同地形影響腳步。
* 重現時喺應用程式根目錄執行 `node tools/hero/bake-travel.mjs <source-directory> --check`，再執行 `node --test tests/travel-mixer.test.mjs tests/travel-source.test.mjs tests/sprint-arc.test.mjs tests/running-hands.test.mjs`。換相驗證讀取實際角色嘅手腕同鞋底蒙皮標記。呢組測試唔評估瀏覽器效能或 iPhone 真機。
