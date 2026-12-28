# GTAmo 開源動畫與出拳

## 需求

正式遊戲要直接採用現成開源動作系統同原作者嘅動作檔。保留創角所用嘅角色、身高、手指、受擊判定、地面、牆及 NPC。主角空揮、近身三連拳同反擊都要用到動畫。普通行跑、跳、踢、擋同閃避分開驗證。

## 重現同決定

之前三段 CC0 GLB 只輸出每格 18 個位置及方向量度。其後大部分姿勢由程式重新構成，原片冇直接驅動骨架。先驗有冇真正開始播放 AnimationAction，同一連串控制下量最後寫入嘅著衫骨架。喺最後階段打亂來源時序，畫面要跟住變。保留原有命中時序及所有測試。

## 原作同改編

使用 [Three.js r188 AnimationMixer](https://threejs.org/docs/pages/AnimationMixer.html)（MIT）配合官方 [SkeletonUtils.retargetClip](https://threejs.org/docs/pages/module-SkeletonUtils.html)。離線載入 [Quaternius](https://quaternius.com/packs/universalanimationlibrary.html) 同 [KinemIQ](https://github.com/Kinemiq/free-game-animations/releases/tag/v1.0) 嘅 CC0 動作。先把參考骨架 66 骨同著衫角色 52 骨按綁定姿勢校準，再依父子順序轉移。Jab、Cross 左右鏡像為右、左拳。反擊使用相同交叉拳嘅短起手時間。前兩段保留 25 及 29 幀，各自 14 條骨盆到手腕嘅旋轉軌。

第三拳採用 [ACCAD / The Ohio State University，Open Motion Project](https://accad.osu.edu/research/motion-lab/mocap-system-and-data) 嘅 Male2_E10_BodyHookRight（[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)）。取第 8 至 47 格，22 至 25 格對準命中時間。以起手相對旋轉、身體朝向同鏡像刺拳起手作參考。原本 Punch_hook_right_2 嘅 14 格位置軌繼續負責腰部出力、出拳弧線、守手同腳踭壓力，避免直接套用低身轉向嘅根節點。手部同軀幹採用 E10 全部 40 格旋轉。同一個 AnimationAction 驅動骨架同 18 個約束量度。動作切換時停止上個 action，按模擬時間取樣。

著地位置由物理及角色比例決定。髖骨轉向、關節屈曲同手勢會影響可達距離。由原片肩、上臂、前臂旋轉計出屈肘方向，轉入實際肩至腕連線。近乎伸直時使用穩定方向，防止肘關節突然反向。命中時揸拳、手腕、腳底同牆距由 IK 處理。角色頭部要喺角色座標對住目標，避免原片頸角重複疊加到已經轉動嘅腰部。對手喺起手時退開，第三拳會沿用勾拳完成收勢，取消目標後唔會再套用舊有命中點。

## 驗證同重播

遊戲用 [CC0 動作包](https://github.com/Kinemiq/free-game-animations/releases/tag/v1.0) 同 [ACCAD Male 2 BVH](https://accad.osu.edu/sites/accad.osu.edu/files/Male2_bvh.zip)。原檔雜湊及片段索引會喺生成前核對，註明授權及改編嘅資料跟隨網頁封裝派送。

```sh
node tools/hero/bake-punch.mjs "$CC0_DIR" --check
node tools/hero/bake-boxing.mjs "$CC0_DIR" --check
node tools/hero/bake-bodyhook.mjs "$ACCAD_DIR" --check
node --test tests/boxing-player.test.mjs tests/strike-wall.test.mjs tests/punch-clips.test.mjs tests/punch-shoulder.test.mjs tests/punch-range.test.mjs tests/punch-range-skin.test.mjs
```

測試會記下實際播放嘅片、改亂播放時間、只換上臂同前臂旋轉軌、檢查視線、重畫同一時間點，並模擬 3 個身高、3 個距離、4 個退開時刻。要同時保留牆身、衣物遮擋、命中時間、目標傷害、腳底同手指約束。抽換軌道嘅差異用嚟驗證原片會影響結果，唔可以視為改動前後嘅畫面差距。
