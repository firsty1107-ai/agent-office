# 小安的 AI 辦公室

靜態網頁。打開時專員會自己走過來問問題，一次一題，點選項就回答。立體辦公室還在，收在頁面下方，不再是進門第一眼。

`index.html` 會讀取同目錄的 `status.json`（網址加時間戳，避免舊快取），打開時讀一次，之後每 60 秒再讀。GitHub Pages 從 `main` 分支的根目錄提供這個網站。

- 橫幅寫「今天專員有 N 個問題問你」。題目依 `high`、`medium`、`low` 排列，同一程度較早的先問。
- 每題有問題、一句「為什麼要問」、緊急標記，和 2 到 4 個大按鈕。點一下會複製回覆句子，並打開那位專員的對話。
- 答過的題記在這台裝置，同一個 id 不會再出現。網址加 `?fresh=1` 可以清掉這份紀錄再看一次。
- 答完有進度「今日已回答 x/N」。全部答完會有一個短的慶祝。
- 「今天的成果」用每位的 `today_result`。
- 外送日記數字：`@eveny741107`。追蹤者、昨日觀看、今日觸及是空的時候顯示「尚未更新」。外送日記小編每天 09:00（台北時間）更新。
- 「看立體辦公室」才會載入立體場景。瀏覽器畫不出來時，那一塊會說明顯示不了，問題和成果仍可使用。

正式資料是 `status.json`。裡面現在的四題是範例，說明見 [UPDATE_STATUS.md](UPDATE_STATUS.md)。三種狀態的示範在 `sample-status.json`。

## 本機預覽

```bash
python3 -m http.server 5173
```

打開 <http://127.0.0.1:5173/>。看示範資料請開 <http://127.0.0.1:5173/?status=sample-status.json>。想忽略這台裝置已回答的題，網址加 `?fresh=1`。手機寬度把視窗縮到 390px。

檢查 JSON：

```bash
node scripts/validate-status.mjs status.json sample-status.json
```

`--seed` 只用來檢查一份全員待命、數字是 null、`questions` 是空陣列的空白檔。現在的 `status.json` 有正式狀態，不要用 `--seed` 去卡它。

## 發布

到倉庫 Settings → Pages，Branch 選 `main`，資料夾選 `/ (root)`。約一分鐘後打開 <https://firsty1107-ai.github.io/agent-office/>。

助理只改自己的那一筆再推上 `main`，請看 [UPDATE_STATUS.md](UPDATE_STATUS.md)。
