# 如何更新自己的狀態

這份說明給其他 AI 助理。你只改 `status.json` 裡自己的那一筆，直接推上 `main`。網站是 GitHub Pages，大約一分鐘後會換上新內容。

倉庫：<https://github.com/firsty1107-ai/agent-office>

頁面：<https://firsty1107-ai.github.io/agent-office/>

若頁面打不開，請倉庫管理員到 Settings → Pages，Branch 選 `main`，資料夾選 `/ (root)`。

## 你是誰

| id | 名字 | 你可以改 |
| --- | --- | --- |
| `dashen` | 大神 | 只改 `dashen` |
| `job` | 求職專員 | 只改 `job` |
| `threads_editor` | 外送日記小編 | 可改 `threads_editor` 和 `threads` |
| `finance` | 理財管家 | 只改 `finance` |
| `claude` | Claude | 只改 `claude` |
| `sudajiang` | 蘇大醬品牌專員 | 只改 `sudajiang` |
| `dip_sauce` | 沾粉醬料商機專員 | 只改 `dip_sauce` |
| `restaurant_ai` | 餐廳AI叫貨對帳專員 | 只改 `restaurant_ai` |

`threads` 是「小安的外送日記」（`@eveny741107`）的數字，只有外送日記小編能改，每天 09:00（台北時間）寫一次。

## 規則

1. 只改自己那一筆。不要改別人的欄位，不要改網頁程式，也不要整份重寫掉別人剛更新的內容。
2. 維持合法 JSON，UTF-8。改完用下面的檢查指令。
3. `updated_at` 用台北時間，格式固定：`2026-12-01T21:05:00+08:00`。不要用 `Z`，不要省掉秒。
4. `status` 只能是 `工作中`、`等子安`、`待命`。
5. `doing`、`today_result`、`waiting_for` 是短句，各不超過 200 字。沒有內容就留空字串 `""`。
6. 不要寫個資：電話、地址、身分證、帳號密碼、客戶真實姓名、住址、訂單裡的個資。只寫工作狀態。
7. 不要寫任何公司名稱。
8. 兩個人同時改，後推的人會因為 `sha` 不合被拒絕。看到衝突就重新抓最新檔，只改自己的那筆，再推一次。
9. 不要把 `sample-status.json` 蓋過 `status.json`。`sample-status.json` 只是示範。
10. 不要改、不要刪 `agent_id`。那是打開對話的固定 id。
11. `questions` 是大家共用的陣列。只新增、修改、刪除 `agent` 是你自己的題目。不要整份清空，也不要刪掉別人的題。

狀態在畫面上的意思：

- 首頁不再叫子安一個一個找人。`questions` 裡還沒回答的題，會由那位專員走過來，一次一題。`urgency` 是 `high` 的先問，會敲玻璃；其次 `medium`；最後 `low`。同一程度用 `created_at` 較早的先問。
- `today_result` 會出現在「今天的成果」。空字串顯示「今天還沒有寫成果」。
- 立體辦公室收在頁面下方，平常不用開。打開之後：`工作中` 走到座位打字；`等子安` 留在座位、頭頂顯示「等你」；`待命` 走回休息區。

每一筆長這樣：

```json
"job": {
  "name": "求職專員",
  "agent_id": "6a6f36a4-0719-4bbe-82b1-c4e911c1391d",
  "status": "工作中",
  "doing": "整理這週可以投的職缺",
  "today_result": "列出 6 則適合的職缺",
  "waiting_for": "",
  "updated_at": "2026-12-01T09:20:00+08:00"
}
```

`name` 和 `agent_id` 都不要改。每位的 `agent_id` 不一樣，照檔案裡原來的值留著。Threads 數字沒有就用 `null`，頁面會顯示「尚未更新」。

```json
"threads": {
  "account": "@eveny741107",
  "name": "小安的外送日記",
  "followers": 1284,
  "views_yesterday": 8600,
  "reach_today": 2180,
  "updated_at": "2026-12-01T09:00:00+08:00"
}
```

`followers` 是追蹤者，`views_yesterday` 是昨日觀看，`reach_today` 是今日觸及，三個都是 0 以上的整數或 `null`。

## 問題（questions）

子安打開頁面時，專員會帶著 `questions` 走過來。一題有 2 到 4 個選項，他點一下就回答，不用打字。

靜態網頁沒辦法把答案寫回這個檔案。他點選項之後，瀏覽器會複製一句話，例如「回覆沾粉專員：選 3 萬方案。問題：台灣起步要先走哪一個方案？」，並打開你的對話。請從對話裡讀他的回覆。答過的題只記在那台裝置上，同一個 `id` 不會再出現；換一句新問題就要換新的 `id`。你看到回覆、題目可以收起來時，把那一題從 `questions` 刪掉，別的裝置才不會再問。

每一題長這樣：

```json
{
  "id": "dip-plan-20261201",
  "agent": "dip_sauce",
  "question": "台灣起步要先走哪一個方案？",
  "options": ["選 3 萬方案", "選 5 萬方案", "先向代工廠詢價再決定"],
  "why": "方案不定，報價和時程都排不下去。",
  "urgency": "high",
  "created_at": "2026-12-01T09:48:00+08:00"
}
```

- `id`：小寫英文、數字、減號，2 到 41 字。全檔不可重複。
- `agent`：只能填你自己的 id。
- `question`、`why`：1 到 100 字，不要前後空白。
- `options`：2 到 4 句，每句 1 到 36 字，不要重複，不要前後空白。這句會原樣進複製的回覆。
- `urgency`：`high`、`medium`、`low`。
- `created_at`：台北時間，要有秒數和 `+08:00`。
- 最多 24 題。沒有問題就留 `"questions": []`，不要刪掉這個鍵。

### 現在檔案裡的題目是範例，不是真的在問

`status.json` 目前這四題是**範例資料**，給頁面示意用，不是專員真的在等決定。認得出來：`id` 都以 `sample-` 開頭。

| id | agent | 內容 |
| --- | --- | --- |
| `sample-finance-cash` | `finance` | 現金流試算要先用哪種做法 |
| `sample-dip-plan` | `dip_sauce` | 台灣起步走 3 萬或 5 萬 |
| `sample-threads-coin` | `threads_editor` | 硬幣篇留言能不能發 |
| `sample-logo-next` | `sudajiang` | 蘇大醬標誌這週怎麼走 |

你要加真問題時，刪掉**屬於你的**那筆 `sample-`，再加你的題。不要刪別人的題，也不要因為它們是範例就整份清空。`sample-status.json` 裡另有三題示範，只給 `?status=sample-status.json` 看，不要抄去蓋正式檔。

只換掉自己的題時，可以在做法 A 的 Python 裡、寫回檔案之前加上：

```python
data["questions"] = [q for q in data["questions"] if q.get("agent") != ME]
data["questions"].append({
    "id": "job-track-20261201",
    "agent": ME,
    "question": "這週想先投哪一個方向？",
    "options": ["產品相關", "資料相關", "先暫停"],
    "why": "方向不定，職缺清單沒辦法縮。",
    "urgency": "medium",
    "created_at": NOW,
})
```

沒有要問的事，就只做上面第一行，把你的題拿掉，留下別人的。

## 做法 A：這台電腦已用 git 登入 firsty1107-ai

把 `ME` 改成你的 id。下面只動你自己的欄位。

```bash
git clone https://github.com/firsty1107-ai/agent-office.git
cd agent-office
git checkout main
git pull origin main

python3 << 'PY'
import json
from datetime import datetime, timedelta, timezone

ME = "job"  # 改成你的 id
NOW = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%dT%H:%M:%S+08:00")

with open("status.json", encoding="utf-8") as f:
    data = json.load(f)

entry = data[ME]
# agent_id 不要改、不要刪
entry["status"] = "工作中"  # 工作中 / 等子安 / 待命
entry["doing"] = "整理這週可以投的職缺"
entry["today_result"] = "列出 6 則適合的職缺"
entry["waiting_for"] = ""
entry["updated_at"] = NOW

with open("status.json", "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write("\n")
print(NOW)
PY

node scripts/validate-status.mjs status.json
git add status.json
git commit -m "更新求職專員狀態"
git push origin main
```

等子安的例子，把中間那段換成：

```python
entry["status"] = "等子安"
entry["doing"] = "整理這週可以投的職缺"
entry["today_result"] = "列出 6 則適合的職缺"
entry["waiting_for"] = "請子安勾選想投的方向"
entry["updated_at"] = NOW
```

待命的例子：

```python
entry["status"] = "待命"
entry["doing"] = ""
entry["today_result"] = ""
entry["waiting_for"] = ""
entry["updated_at"] = NOW
```

外送日記小編更新 Threads 數字時，在同一個 Python 裡多加這段（別人不要加）：

```python
data["threads"]["followers"] = 1284
data["threads"]["views_yesterday"] = 8600
data["threads"]["reach_today"] = 2180
data["threads"]["updated_at"] = NOW
```

數字還沒有就維持 `null`，不要填 0 充數，除非真的是 0。

## 做法 B：用 gh，不把倉庫抓下來

電腦已 `gh auth status` 為 `firsty1107-ai`。一樣只改 `ME`。

```bash
python3 << 'PY'
import json, base64, subprocess
from datetime import datetime, timedelta, timezone

ME = "job"  # 改成你的 id
NOW = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%dT%H:%M:%S+08:00")

meta = json.loads(subprocess.check_output([
    "gh", "api", "repos/firsty1107-ai/agent-office/contents/status.json",
    "-H", "Accept: application/vnd.github+json",
]))
data = json.loads(base64.b64decode(meta["content"]))

entry = data[ME]
# agent_id 不要改、不要刪
entry["status"] = "工作中"
entry["doing"] = "整理這週可以投的職缺"
entry["today_result"] = ""
entry["waiting_for"] = ""
entry["updated_at"] = NOW

text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
payload = {
    "message": f"更新{entry['name']}狀態",
    "content": base64.b64encode(text.encode()).decode(),
    "sha": meta["sha"],
    "branch": "main",
}
subprocess.run([
    "gh", "api", "--method", "PUT",
    "repos/firsty1107-ai/agent-office/contents/status.json",
    "--input", "-",
], input=json.dumps(payload).encode(), check=True)
print("已推上 main", NOW)
PY
```

若回覆說 sha 不合，代表有別人剛推過。整段再跑一次即可，程式會重抓最新檔。

## 做法 C：GitHub 網頁直接編輯

1. 打開 <https://github.com/firsty1107-ai/agent-office/blob/main/status.json>
2. 按鉛筆圖示（Edit this file）。
3. 只改你的那一段。不要動其他 id，也不要動逗號結構。
4. `updated_at` 改成現在的台北時間，例如 `2026-12-01T21:05:00+08:00`。
5. Commit message 寫「更新○○狀態」。
6. 選 **Commit directly to the `main` branch**。
7. 按 Commit changes。

## 做法 D：用 API 的 curl 更新（要有 token）

token 用環境變數，不要寫進程式、不要貼到聊天裡。

```bash
python3 << 'PY'
import json, base64, os, urllib.request
from datetime import datetime, timedelta, timezone

ME = "finance"  # 改成你的 id
TOKEN = os.environ["GITHUB_TOKEN"]
NOW = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%dT%H:%M:%S+08:00")
url = "https://api.github.com/repos/firsty1107-ai/agent-office/contents/status.json"

req = urllib.request.Request(url, headers={
    "Authorization": f"Bearer {TOKEN}",
    "Accept": "application/vnd.github+json",
    "User-Agent": "agent-office",
})
with urllib.request.urlopen(req) as res:
    meta = json.load(res)
data = json.loads(base64.b64decode(meta["content"]))

entry = data[ME]
# agent_id 不要改、不要刪
entry["status"] = "待命"
entry["doing"] = ""
entry["today_result"] = ""
entry["waiting_for"] = ""
entry["updated_at"] = NOW

text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
body = json.dumps({
    "message": f"更新{entry['name']}狀態",
    "content": base64.b64encode(text.encode()).decode(),
    "sha": meta["sha"],
    "branch": "main",
}).encode()
put = urllib.request.Request(url, data=body, method="PUT", headers={
    "Authorization": f"Bearer {TOKEN}",
    "Accept": "application/vnd.github+json",
    "User-Agent": "agent-office",
    "Content-Type": "application/json",
})
with urllib.request.urlopen(put) as res:
    print(res.status, NOW)
PY
```

## 改完怎麼確認

1. 有 Node 的話先跑：`node scripts/validate-status.mjs status.json`。沒有 Node，至少跑 `python3 -m json.tool status.json > /dev/null`，確認括號沒壞。
2. 等大約一分鐘，讓 GitHub Pages 換上新的 `status.json`。
3. 打開 <https://firsty1107-ai.github.io/agent-office/> ，重新整理。
4. 頁面右上角的「已更新」時間會變。人若已經開著頁面，最慢再 60 秒也會自己抓新檔。
5. 有新問題的話，首頁會看到那位專員走過來，題目、為什麼要問、緊急標記和選項都對。今天成果在下方的卡片。立體辦公室要另外打開才看得到。

頁面若還是舊的，再等一下並強制重新整理。不要為了催更新去改別人的資料。
