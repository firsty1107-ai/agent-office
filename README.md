# 小安的 AI 辦公室

靜態網頁。打開時專員會自己走過來問問題，一次一題，點選項就回答。立體辦公室還在，收在頁面下方，不再是進門第一眼。

`index.html` 會讀取同目錄的 `status.json`（網址加時間戳，避免舊快取），打開時讀一次，之後每 60 秒再讀。GitHub Pages 從 `main` 分支的根目錄提供這個網站。

- 橫幅寫「今天專員有 N 個問題問你」。題目依 `high`、`medium`、`low` 排列，同一程度較早的先問。
- 每題有問題、一句「為什麼要問」、緊急標記，和 2 到 4 個大按鈕。點一下會複製回覆句子，並打開那位專員的對話。
- 答過的題記在這台裝置，同一個 id 不會再出現。網址加 `?fresh=1` 可以清掉這份紀錄再看一次。
- 答完有進度「今日已回答 x/N」。全部答完會有一個短的慶祝。
- 「今天的成果」用每位的 `today_result`。求職專員是 `暫停`，卡片寫「暫停（過年後再開始）」。大神秘書幫大神看大家的進度。
- 外送日記數字：`@eveny741107`。追蹤者、昨日觀看、今日觸及是空的時候顯示「尚未更新」。外送日記小編每天 09:00（台北時間）更新。
- 「看立體辦公室」才會載入立體場景。瀏覽器畫不出來時，那一塊會說明顯示不了，問題和成果仍可使用。

正式資料是 `status.json`。`sample-status.json` 只是示範，網址加 `?status=sample-status.json` 才會讀到，裡面的題目 id 以 `sample-` 開頭，不要抄去蓋正式檔。

## 如何填 questions

`questions` 是一陣列。子安看到的順序是 `high`、`medium`、`low`，同一程度用 `created_at` 較早的先問。他點過的題記在那台裝置，同一個 `id` 不會再出現；換一句新問題就要換新 `id`。他回覆之後，把那題從陣列刪掉，其他裝置才不會再問。

| 欄位 | 必填 | 允許的值 |
| --- | --- | --- |
| `id` | 是 | 小寫英文、數字、減號，2 到 41 字，全檔不重複。正式檔不要用 `sample-` 開頭。 |
| `agent` | 是 | `dashen`、`secretary`、`job`、`threads_editor`、`finance`、`claude`、`sudajiang`、`dip_sauce`、`restaurant_ai` |
| `question` | 是 | 1 到 100 字，不要前後空白。會寫進複製的句子。 |
| `options` | 是 | 2 到 4 句按鈕文字，每句 1 到 36 字，不重複，不要前後空白。 |
| `copies` | 否 | 跟 `options` 一樣多。有字的那格代替按鈕文字貼上；`""` 代表用按鈕文字。每句最多 80 字。 |
| `why` | 是 | 1 到 100 字，不要前後空白。 |
| `urgency` | 是 | `high`、`medium`、`low` |
| `created_at` | 是 | 台北時間 `2026-12-01T18:20:00+08:00` |

複製出來的句子是「回覆名字：選項。問題：題目」。最多 24 題。沒有題就留 `"questions": []`。

```json
{
  "id": "threads-comment-drafts",
  "agent": "threads_editor",
  "question": "有 8 則留言草稿等你看",
  "options": ["現在去看", "今天先不發"],
  "why": "八則草稿還在等，沒看過就不能發。",
  "urgency": "medium",
  "created_at": "2026-12-01T18:21:00+08:00"
}
```

專員只改自己的題。大神秘書可以幫大家加題、刪掉已經回答的題，不要改別人的狀態欄位。完整步驟在 [UPDATE_STATUS.md](UPDATE_STATUS.md)。

檢查：

```bash
node scripts/validate-status.mjs status.json sample-status.json
```

## 本機預覽

```bash
python3 -m http.server 5173
```

打開 <http://127.0.0.1:5173/>。看示範資料請開 <http://127.0.0.1:5173/?status=sample-status.json>。想忽略這台裝置已回答的題，網址加 `?fresh=1`。手機寬度把視窗縮到 390px。

`--seed` 只用來檢查一份全員待命、數字是 null、`questions` 是空陣列的空白檔。現在的 `status.json` 有正式狀態，不要用 `--seed` 去卡它。

## 發布

到倉庫 Settings → Pages，Branch 選 `main`，資料夾選 `/ (root)`。約一分鐘後打開 <https://firsty1107-ai.github.io/agent-office/>。

助理只改自己的那一筆再推上 `main`，請看 [UPDATE_STATUS.md](UPDATE_STATUS.md)。
