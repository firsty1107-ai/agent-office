import { AGENTS, AGENT_BY_ID, STATUS_PILL, replyHref } from "./agents.js";
import { robotAvatar } from "./avatars.js";
import { clearAnswered, normalizeQuestions } from "./questions.js";
import { mountLobby } from "./lobby.js";

const POLL_MS = 60_000;
const STATUSES = new Set(["工作中", "等子安", "待命", "暫停"]);

const params = new URLSearchParams(location.search);
const requested = params.get("status") || "status.json";
const statusFile = /^[A-Za-z0-9._-]+\.json$/.test(requested) ? requested : "status.json";
const demo = statusFile === "sample-status.json";

if (params.get("fresh") === "1") clearAnswered();

const syncLabel = document.getElementById("sync-label");
const syncDot = document.getElementById("sync-dot");
const resultsEl = document.getElementById("results");
const demoNote = document.getElementById("demo-note");
const lobby = mountLobby();

let records = null;
let questions = [];
let office = null;
let officeStarting = false;
let lastFetchAt = 0;

if (demo) demoNote.hidden = false;

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatTaipei(iso) {
  if (!iso) return "尚未更新";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "尚未更新";
  const parts = new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}/${get("month")}/${get("day")} ${get("hour")}:${get("minute")}`;
}

function normalizeAgent(id, raw) {
  const fallback = AGENT_BY_ID[id];
  const source = raw && typeof raw === "object" ? raw : {};
  const status = STATUSES.has(source.status) ? source.status : "待命";
  return {
    id,
    name: typeof source.name === "string" && source.name.trim() ? source.name.trim() : fallback.name,
    status,
    doing: typeof source.doing === "string" ? source.doing : "",
    today_result: typeof source.today_result === "string" ? source.today_result : "",
    waiting_for: typeof source.waiting_for === "string" ? source.waiting_for : "",
    updated_at: typeof source.updated_at === "string" ? source.updated_at : "",
    agent_id: typeof source.agent_id === "string" && source.agent_id.trim() ? source.agent_id.trim() : fallback.agentId,
  };
}

function badge(status) {
  const pill = STATUS_PILL[status] || STATUS_PILL["待命"];
  return `<span class="badge ${pill.cls}">${esc(status)}</span>`;
}

function renderResults() {
  resultsEl.innerHTML = AGENTS.map((agent) => {
    const rec = records[agent.id];
    const result = rec.today_result.trim();
    const body = result
      ? `<p class="result-text">${esc(result)}</p>`
      : rec.status === "暫停"
        ? `<p class="result-text">暫停（過年後再開始）</p>`
        : `<p class="result-text">今天還沒有寫成果</p>`;
    return `<li class="result${result || rec.status === "暫停" ? "" : " is-empty"}" data-agent="${agent.id}" style="--accent:${agent.accent}">
      <span class="avatar">${robotAvatar(agent)}</span>
      <div class="result-top">
        <span class="who">${esc(rec.name)}</span>
        ${badge(rec.status)}
      </div>
      ${body}
      <a class="open-chat" href="${esc(replyHref(rec.agent_id))}">打開對話</a>
    </li>`;
  }).join("");
}

function meter(value) {
  const count = 7;
  const numeric = typeof value === "number" && Number.isFinite(value) ? value : null;
  const level = numeric === null ? 0 : Math.max(1, Math.min(count, Math.round((Math.log10(numeric + 1) / 5) * count)));
  const bars = Array.from({ length: count }, (_, index) => {
    const height = 28 + ((index * 19) % 72);
    const on = index < level ? "on" : "";
    return `<i class="${on}" style="height:${height}%"></i>`;
  }).join("");
  return `<span class="meter${numeric === null ? " is-empty" : ""}" aria-hidden="true">${bars}</span>`;
}

function rangeMeter(numeric) {
  const wrap = document.createElement("template");
  wrap.innerHTML = meter(numeric);
  return wrap.content.firstElementChild;
}

function renderThreads(threads) {
  const data = threads && typeof threads === "object" ? threads : {};
  const fields = [
    ["followers", "追蹤者"],
    ["views_yesterday", "昨日觀看"],
    ["reach_today", "今日觸及"],
  ];
  for (const [key] of fields) {
    const card = document.querySelector(`.metric[data-key="${key}"]`);
    const valueEl = card.querySelector(".v");
    const raw = data[key];
    const numeric = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
    valueEl.classList.toggle("is-empty", numeric === null);
    valueEl.textContent = numeric === null ? "尚未更新" : Math.round(numeric).toLocaleString("zh-TW");
    card.querySelector(".meter").replaceWith(rangeMeter(numeric));
  }
  const time = document.getElementById("threads-time");
  time.textContent = data.updated_at ? `更新時間：${formatTaipei(data.updated_at)} 台北` : "更新時間：尚未更新";
}

function showFallback() {
  document.body.classList.add("no-webgl");
  const note = document.getElementById("webgl-fallback");
  note.hidden = false;
  document.getElementById("scene-root").hidden = true;
  document.getElementById("reset-view").hidden = true;
}

function webglOk() {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

function markSync(ok) {
  if (ok) {
    syncDot.className = "dot ok";
    syncLabel.textContent = `已更新 ${formatTaipei(new Date().toISOString())}`;
  } else {
    syncDot.className = "dot bad";
    syncLabel.textContent = records ? "暫時讀不到新狀態" : "暫時讀不到狀態";
  }
}

function bootOffice() {
  if (office || officeStarting) {
    office?.setActive(true);
    return;
  }
  if (!webglOk()) {
    showFallback();
    return;
  }
  officeStarting = true;
  import("./office.js")
    .then((mod) => mod.start(document.getElementById("scene-root"), {
      onSelect: (id) => {
        office?.setSelected(id);
        document.querySelector(`[data-agent="${id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      },
    }))
    .then((handle) => {
      office = handle;
      const fold = document.getElementById("office-fold");
      office.setActive(fold.open);
      const reset = document.getElementById("reset-view");
      reset.hidden = false;
      reset.addEventListener("click", () => handle.resetView());
      if (records) office.setData(records, { demo });
    })
    .catch((error) => {
      console.error(error);
      officeStarting = false;
      showFallback();
    });
}

async function loadStatus() {
  try {
    const response = await fetch(`./${statusFile}?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error(String(response.status));
    const data = await response.json();
    const next = {};
    for (const agent of AGENTS) next[agent.id] = normalizeAgent(agent.id, data?.[agent.id]);
    records = next;
    questions = normalizeQuestions(data?.questions);
    lastFetchAt = Date.now();
    renderThreads(data?.threads);
    renderResults();
    lobby.setQuestions(questions);
    office?.setData(records, { demo });
    markSync(true);
  } catch (error) {
    console.error(error);
    markSync(false);
    if (!records) {
      records = {};
      for (const agent of AGENTS) records[agent.id] = normalizeAgent(agent.id, null);
      renderResults();
      lobby.fail();
    }
  }
}

document.getElementById("office-fold").addEventListener("toggle", () => {
  const fold = document.getElementById("office-fold");
  if (fold.open) bootOffice();
  else office?.setActive(false);
});

loadStatus();
setInterval(loadStatus, POLL_MS);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && Date.now() - lastFetchAt > POLL_MS) loadStatus();
});
