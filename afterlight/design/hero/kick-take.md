# 前踢同回收

## 原片與改編

原片為 [Open Motion Project，ACCAD / The Ohio State University](https://accad.osu.edu/research/motion-lab/mocap-system-and-data) 嘅 [Male 2 BVH](https://accad.osu.edu/sites/accad.osu.edu/files/Male2_bvh.zip) 內 `Male2_G2_FrontKick.bvh`，按 [CC BY 3.0 Unported](https://creativecommons.org/licenses/by/3.0/) 使用。遊戲節錄右腳動作，調整朝向、時間同接觸位置，再按角色骨架做逆運動學，左踢鏡像套用。

| 檔案 | SHA-256 |
| --- | --- |
| 原裝 Male2_bvh.zip | `f30dc56f8557d4b9f1bd6b8b0c4218c076471de0a9c1a20f3bc4a8b776cc14b1` |
| Male2_G2_FrontKick.bvh | `2a811aed679dca3df98bf4dc1cdd39ae1353aa49dd64210ab7df32ec02dd8592` |

原片 30 Hz，共 70 格，由 0 起計。Three.js 嘅 BVHLoader 讀取 AnimationClip，AnimationMixer 按原始時間逐格取樣。扣除 loader 加入嘅根骨偏移，將厘米轉做米。以第 22 格由髖指向右踝嘅水平向量為前方，消除原片場地朝向。只保留右踝相對髖部嘅左右及前後位置、右踝及膝頭離地高度、腳踝到腳趾嘅俯仰角。第 14 至 33 格共 100 個 Int16，200 bytes 數值，精度為 0.1 mm 或 0.0001 rad。執行時以 Three.js LinearInterpolant 取樣，毋須額外下載 BVH 或更新另一具骨架。

喺 afterlight 執行 `node tools/hero/bake-kick.mjs /path/to/Male2_G2_FrontKick.bvh --check`，會驗證原檔 SHA-256、軌道、格數及生成檔全部位元組。初次產生 `src/actors/kick-keys.ts` 可以省略 `--check`，工具會拒絕覆蓋現有檔案。

## 腳步與接觸

| 階段 | 原片格數 | 既有 60 Hz 遊戲時鐘 |
| --- | --- | --- |
| 提膝、伸腳 | 14 到 22 | 第 0 到 17 tick，原地踢以原速去到第 19 格，踏前踢等支撐腳落地先起腳 |
| 接觸 | 22 到 23 | 第 17 到 23 tick，保留原片腳趾繼續向上翻嘅動作 |
| 屈膝、收腳、落地 | 23 到 33 | 第 23 到 43 tick，踏前踢會喺支撐腳開始退步前完成落地 |

以起腳、命中及落地作重定向基準，保留原片橫向弧線同足部角度差。膝頭上升領先腳踝前伸嘅程度決定屈膝收踭幅度。踏前踢沿用既有身高、腰位、步距及場景遮擋限制，出腳同回程嘅蒙皮及碰撞掃掠共用同一條路徑。遊戲繼續控制命中窗口、傷害、輸入緩衝及根節點移動。

## 驗收

`tests/kick-take.test.mjs` 以獨立 Z-X-Y 骨架運算對照六個原片時刻，再用實際 long.glb 量度原地踢右踝同踏前踢 Trainers 鞋底。原地踢第 31 格減第 10 格嘅橫向位移由約 −0.25 mm 變成 +116.7 mm。踏前踢第 31 格減第 13 格嘅鞋底中點橫向位移由 −60.3 mm 變成 +120.1 mm。命中期間鞋頭相對腳踭嘅高度增量由 −3.7 mm 變成 +68.6 mm。

原有 kick-contact、kick-sweep 同 strike-motion 測試繼續檢查 30/60/120 Hz、不同身高及地面高度、左右連踢、鞋底支撐、障礙物同移動車輛。以上數值係骨架同蒙皮測量，未涵蓋瀏覽器畫面或實機效能。
