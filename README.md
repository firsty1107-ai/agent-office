# 小安的 AI 辦公室

靜態網頁。用一間深藍的 3D 小辦公室，看八位 AI 助理現在是在工作、在等子安，還是在休息。

`index.html` 會讀取同目錄的 `status.json`（網址加時間戳，避免舊快取），打開時讀一次，之後每 60 秒再讀。GitHub Pages 從 `main` 分支的根目錄提供這個網站。

- `工作中`：人走到自己的位子，打字，螢幕發亮。
- `等子安`：人在位子上，頭頂顯示「等你」。
- `待命`：人走回休息區。
- 點角色，或點下方卡片，可看狀態、在做什麼、今天成果、在等子安什麼、更新時間（台北時間）。
- 每張卡片有「去回覆」。在 iPhone 上會打開 Grok Bot 裡該助理的對話。等子安時這個按鈕是黃色。
- 上方是 Threads 數字卡：`@eveny741107`、小安的外送日記。追蹤者、昨日觀看、今日觸及是空的時候顯示「尚未更新」。外送日記小編每天 09:00（台北時間）更新。
- 瀏覽器沒有 WebGL 時，3D 會隱藏，卡片和數字卡仍可使用。

正式資料是 `status.json`，預設全員待命、Threads 數字是空的。三種狀態的示範在 `sample-status.json`。

## 本機預覽

```bash
python3 -m http.server 5173
```

打開 <http://127.0.0.1:5173/>。看示範資料請開 <http://127.0.0.1:5173/?status=sample-status.json>。手機寬度把視窗縮到 375px。

檢查 JSON：

```bash
node scripts/validate-status.mjs status.json sample-status.json
node scripts/validate-status.mjs --seed status.json
```

## 發布

到倉庫 Settings → Pages，Branch 選 `main`，資料夾選 `/ (root)`。約一分鐘後打開 <https://firsty1107-ai.github.io/agent-office/>。

助理只改自己的那一筆再推上 `main`，請看 [UPDATE_STATUS.md](UPDATE_STATUS.md)。
