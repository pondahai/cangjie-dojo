# 倉頡道場（Cangjie Dojo）— 零系統中文字型動態組字互動學習系統

> **全站每一個中文字，都是由朱邦復 1990 年代 83 KB 原版《明珠中文小字庫（`SCG.EXE`）》在瀏覽器裡即時演算生成的！**

![Cangjie Dojo 720p Preview](./preview_720p.png)

## 特色一覽
- **零系統中文字型（Zero-System-Chinese-Font）**：網頁不依賴任何作業系統中文字型，全部標題、按鈕、說明手冊與 26 顆倉頡鍵帽皆透過 `<mz-text>` 呼叫純 JS 8086 微核心（`libmingzhu.js`）現場執行 `SCG.EXE` (`INT 60H`) 即時繪製，並自動依尺寸選擇原生 `15×16` 或 `24×24` 確保細筆畫清晰銳利。
- **引導式四階課程＋18,000 字自由組字沙盒**：涵蓋基本字根、獨體字、合體字首字身、進階實戰與自由組字，搭配即時「字根取字原則提示卡」、四色發光鍵盤與全站 Hover DNA 基因透視。
- **慢速逐筆動畫與單步檢視**：支援三段播放速度（`0.85s` / `0.55s` / `0.26s`）、`◀`/`▶|` 單步前進後退與亮青色新增筆畫高亮，忠實呈現原版組語「先組字身、再拼字首」的真實組字過程。
- **單頁免捲動＋內建說明手冊**：專為 `1280×720` 以上視窗設計的 `100vh` 緊湊介面，右上角可隨時開啟內建三頁籤手冊。

## 快速啟動

### 1. 單檔離線版（免伺服器，直接雙擊！）
直接下載並雙擊 [`cangjie-dojo-standalone.html`](./cangjie-dojo-standalone.html)（約 400 KB，完全離線、免連網、免伺服器即可在任何瀏覽器執行）。

### 2. GitHub Pages 公開部署（首頁即道場）
本儲存庫根目錄的 [`index.html`](./index.html) 即為《倉頡道場》主程式：
1. 推送本 Repo 至 GitHub。
2. 於 **Settings → Pages → Build and deployment** 選擇 **Deploy from a branch** → **`main` / `/ (root)`**。
3. 開啟 `https://<你的帳號>.github.io/<repo名>/` 即可直接進入《倉頡道場》。

### 3. 本機伺服器預覽
Windows 直接雙擊 [`serve.bat`](./serve.bat)（開啟 `http://localhost:8090/`），或執行 `python -m http.server 8090`。

## 專案結構

```text
cangjie-dojo/
├── index.html                        # GitHub Pages 首頁：倉頡道場主程式（純靜態）
├── cangjie-dojo-standalone.html      # 約 400 KB 單一純 HTML 離線版（直接雙擊即玩）
├── libmingzhu/                       # 純 JS 8086 微核心、SCG.EXE、cj5_map.json、mz-text.js
├── dos-archive/                      # 同庫保存：多合一原版 DOS 模擬器（js-dos v8 + 6 支 .jsdos 映像）
├── docs/
│   ├── MANUAL.md                     # 倉頡道場使用與原理完全手冊（Markdown）
│   ├── OBSERVATIONS.md               # 觀察筆記：引擎的重碼、部首與能力邊界實測
│   ├── MANUAL.pdf                    # 倉頡道場使用與原理完全手冊（PDF）
│   └── Mingzhu_Font_Generator_Architecture_ZH.pdf  # 兩代動態字形產生器技術剖析白皮書
├── build_single_html.py              # 一鍵重新打包單檔 HTML 腳本
├── SHA256SUMS.txt                    # 原版 SCG.EXE 與各映像檔雜湊校驗碼
└── NOTICE.md                         # 朱邦復工作室原站非商業出處聲明
```

## 檔案完整性校驗（`SHA256SUMS.txt`）
`libmingzhu/SCG.EXE` 與 `libmingzhu/cj5_map.json` 皆取自朱邦復工作室官網（`cbflabs.com/down/show.php?id=62` 與 `id=70`）原檔，僅於瀏覽器 JavaScript 沙盒內進行純點陣運算，不觸及任何系統權限：
- `libmingzhu/SCG.EXE`: `8bea4be03f81131e78d259384e92669a2937f0be2d5bed3c7df1b69f0419fc2c`
- `libmingzhu/cj5_map.json`: `3b813ced6f4526324304a1da17c982e5176146cae557e5142ab0b3ba0f26a307`

## 版權聲明
詳見 [NOTICE.md](./NOTICE.md)。本專案僅供數位考古、中文資訊教育與非商業研究使用，**嚴禁任何商業營利行為**。
