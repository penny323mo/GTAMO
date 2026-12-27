# GTAmo UI TC

澳門街區介面用嘅繁體橫排字型。專案採用 [Google Fonts 的 Noto Sans TC](https://github.com/google/fonts/tree/3be1884c48c3e45b52ecc725676a08f87776373e/ofl/notosanstc)，來源係 [Noto CJK](https://github.com/notofonts/noto-cjk/tree/523d033d6cb47f4a80c58a35753646f5c3608a78)。維持繁體原字形，支援選單、角色設定、載入、暫停、街區、道路及提示。英語、葡語和數字維持系統字型。

## 授權

[SIL Open Font License 1.1](OFL.txt) 適用於字型同修改版本。沿用官方文件，僅移除第 21 行末尾一個空白。修改包含選字、去除直排及提示指令、限制字重、改名以及轉為 WOFF2。家族名為 GTAmo UI TC，PostScript 名為 GTAmoUITC-Bold。Adobe 保留嘅字型名 Source 僅在版權和商標記錄出現。字型原作者未為遊戲背書。公開發佈須在 `THIRD-PARTY.txt` 收錄來源、版權及 OFL 全文。

## 重建

用 Python 3.12、FontTools 4.69.1 及 Brotli 1.2.1。在工程目錄執行，第一個參數係自行下載到本機嘅 [Google Fonts 官方 TTF](https://raw.githubusercontent.com/google/fonts/3be1884c48c3e45b52ecc725676a08f87776373e/ofl/notosanstc/NotoSansTC%5Bwght%5D.ttf)。原稿 SHA-256 為 `864727d210d54f2537bbe23b3a839436c3992af72de9322af5270897246bd44f`，官方 OFL 原稿 SHA-256 為 `1c05c68c34f9708415aada51f17e1b0092d2cea709bf4a94cd38114f9e73d7d9`。

```sh
python3 -B tools/type/subset.py 'NotoSansTC[wght].ttf' --check
```

預設字重 700，可變範圍 600 至 850。初版檢查 290 個源碼和介面檔、7,620 項道路記錄，包括 946 個不重複非空中文路名。合併後共 1,177 個字形，包含全形標點。資料來源與授權見 [GEODATA.txt](../../public/GEODATA.txt)。輸出只包含字形、字型資料及授權記錄，無街道座標或名稱表。

加入新中文文案或更新路名後重跑工具。如現有檔案不同，使用 `--output` 指向新檔做比較，另可使用 `--static` 產生單一 700 字重版本。字型只涵蓋當次用字，未收錄字形由瀏覽器繼續使用系統後備字型。
