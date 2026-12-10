# assets/fonts/

| 檔案 | 字型 | 用途 | 授權 |
| --- | --- | --- | --- |
| `cubic-11-subset.woff2`（約 36 KB） | Cubic 11（俐方體 11 號） | 中文介面像素字 | `CUBIC-11-OFL.txt`（SIL OFL 1.1，可商用） |
| `press-start-2p-latin.woff2`（約 13 KB） | Press Start 2P | 數字、英文標題、HUD | `PRESS-START-2P-OFL.txt`（SIL OFL 1.1，可商用） |

- Cubic 11 來源：<https://github.com/ACh-K/Cubic-11>（完整字型約 2.7 MB）。這裡的檔案只保留了遊戲介面用到的字（`index.html`、`game.js`、`cloud.js` 中的所有字元，加上 ASCII 與常用標點），共 881 個字。
- Press Start 2P 來源：npm 套件 `@fontsource/press-start-2p` 5.3.0 的 latin 子集。
- 子集裡沒有的字（例如玩家名稱中的罕用字、表情符號）會自動改用系統字型顯示，不會變成方框。

## 介面文字有更動時，重新產生子集

```bash
npm install subset-font
```

```js
// make-subset.js（在專案根目錄執行：node make-subset.js path/to/Cubic_11.ttf）
const fs = require('fs');
const subsetFont = require('subset-font');
(async () => {
  const text = ['index.html', 'game.js', 'cloud.js'].map((f) => fs.readFileSync(f, 'utf8')).join('');
  const chars = new Set([...text].filter((ch) => ch.codePointAt(0) > 0x7e));
  for (let c = 0x20; c <= 0x7e; c++) chars.add(String.fromCharCode(c));
  for (const ch of '，。、！？：；「」『』（）《》〈〉—…·～％＋－×÷→←↑↓★☆◆●○■□▲△▶◀♥♪０１２３４５６７８９') chars.add(ch);
  const out = await subsetFont(fs.readFileSync(process.argv[2]), [...chars].join(''), { targetFormat: 'woff2' });
  fs.writeFileSync('assets/fonts/cubic-11-subset.woff2', out);
  console.log(chars.size, 'chars ->', out.length, 'bytes');
})();
```

## 介面字型（2025 介面更新）

| 檔案 | 字型 | 用途 | 授權 |
| --- | --- | --- | --- |
| `noto-sans-tc-subset.woff2`（約 278 KB） | Noto Sans TC（可變字重 400–800） | 選單、商店、成就、任務、紀錄、設定、登入視窗的中文 | `NOTOSANSTC-OFL.txt`（SIL OFL 1.1） |
| `outfit-latin.woff2`（約 28 KB） | Outfit（可變字重 400–800） | 上述介面的英文與數字 | `OUTFIT-OFL.txt`（SIL OFL 1.1） |

- 兩者都只保留專案文字用到的字元。玩家暱稱若含子集內沒有的字，會自動改用系統中文字型。
- 像素字型（Cubic 11、Press Start 2P）仍用於標題、數字與遊戲內 HUD，遊戲畫面不受影響。
- 重新產生：用 `subset-font` 對原始 TTF 做子集化，字元來自 index.html、game.js、cloud.js、progress.js，並保留可變字重 400–800。
