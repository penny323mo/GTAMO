# 送件員角色製作

遊戲直接讀取 public/assets/long.glb。執行時不需要 Blender，不載入外部網址，也不傳送玩家資料。角色、造型、服裝調校、針繡、鞋飾、背袋、手錶及動作由本專案製作。網格、骨架及部分服飾、皮膚紋理以 [CC0 素材](sources.json) 為起點。只使用 MPFB2 的資料，沒有隨遊戲發行其程式。

## 重建步驟

在外置工作區內使用 Python 3.11.15，NumPy 1.26.4，SciPy 1.17.1，Blender bpy 4.5.18 LTS。codec 子目錄使用 Node.js 26.7.0、sharp 0.35.6、gltf-validator 2.0.0-dev.3.10。執行前檢查外置卷、啟用 tools/ssd.zsh，保存所有原件及工作輸出在外置卷。

1. 逐一對照 sources.json 的 origin 和 SHA-256，不接受變動下載。以 tools/hero/unpack.py 匯入全新工作區。mpfb 只取 src/mpfb/data 內的美術資料和授權書。兩件衣服各自只取同名資料夾。
2. 在該工作區，以絕對路徑呼叫 tools/hero/encode.mjs 產生 art，再用該 Python 以 -B 執行 tools/hero/build.py，以一個新 GLB 名稱為參數。設定隔離 HOME 與 BLENDER_USER_RESOURCES。原始美術資料、研究圖或未裁切的身體一律不納入遊戲發行。
3. 在同一位置執行 tools/hero/verify_blender.py 加上 GLB 路徑和新的輸出資料夾，再用 Node 執行 tools/hero/validate.mjs 加上 GLB 路徑。保存具備骨架的 .blend 和驗證報表。按輸出校驗碼引用候選檔案。
4. 先用 tools/hero/pose-matrices.mjs 讀取 GLB 及寫入新姿勢 JSON，再以 tools/hero/measure-fit.py 接收相同 GLB、姿勢檔及結果 JSON。Blender 的 BVH 會覆核下襬和褲頭的三角面相交。姿勢取樣不涵蓋任意輸入。
5. 在 afterlight 下執行 npm run ci，然後執行 node tools/hero/first-draft.mjs 加上新批次名稱。設置 ENGINE=webkit、PRESET=portrait 或 landscape、RENDERER=webgl 分開核查。人物工作室及遊戲中用同一個角色物件。顯示鏡頭獨立於人物運動方向，避免展示轉台帶動髖部。
