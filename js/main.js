import { AGENTS, AGENT_BY_ID, STATUS_PILL, replyHref } from "./agents.js";
import { robotAvatar } from "./avatars.js";

const POLL_MS = 60_000;
const STATUSES = new Set(["工作中", "等子安", "待命"]);

const params = new URLSearchParams(location.search);
const requested = params.get("status") || "status.json";
const statusFile = /^[A-Za-z0-9._-]+\.json$/.test(requested) ? requested : "status.json";
const demo = statusFile === "sample-status.json";

const syncLabel = document.getElementById("sync-label");
const syncDot = document.getElementById("sync-dot");
const cardList = document.getElementById("card-list");
const detailEl = document.getElementById("detail");

let records = null;
let selectedId = null;
let office = null;
let lastFetchAt = 0;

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

function emptyText(value) {
  const text = String(value ?? "").trim();
  return text ? esc(text) : '<span class="muted">尚無</span>';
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

function replyLink(agentId, waiting) {
  const href = replyHref(agentId);
  const cls = waiting ? "reply reply-now" : "reply reply-quiet";
  const label = waiting ? "去回覆 →" : "去回覆";
  return `<a class="${cls}" href="${esc(href)}">${label}</a>`;
}

function bindReplyLinks(root) {
  root.querySelectorAll("a.reply").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.stopPropagation();
    });
  });
}

function oneLiner(rec) {
  if (rec.doing.trim()) return rec.doing.trim();
  if (rec.status === "等子安" && rec.waiting_for.trim()) return rec.waiting_for.trim();
  if (rec.status === "工作中") return "正在工作";
  if (rec.status === "等子安") return "在等子安";
  return "在休息區";
}

function badge(status) {
  const pill = STATUS_PILL[status] || STATUS_PILL["待命"];
  return `<span class="badge ${pill.cls}">${esc(status)}</span>`;
}

function renderCards() {
  cardList.innerHTML = AGENTS.map((agent) => {
    const rec = records[agent.id];
    const selected = agent.id === selectedId ? " is-selected" : "";
    const waiting = rec.status === "等子安";
    return `<li><article class="card${selected}" data-id="${agent.id}" style="--accent:${agent.accent}">
      <button class="card-hit" type="button" data-id="${agent.id}">
        <span class="avatar">${robotAvatar(agent)}</span>
        <span class="who">${esc(rec.name)}</span>
        ${badge(rec.status)}
        <span class="doing">${esc(oneLiner(rec))}</span>
      </button>
      ${replyLink(rec.agent_id, waiting)}
    </article></li>`;
  }).join("");
  cardList.querySelectorAll(".card-hit").forEach((button) => {
    button.addEventListener("click", () => select(button.dataset.id, "card"));
  });
  bindReplyLinks(cardList);
}

function renderDetail(scrollMode) {
  if (!selectedId || !records?.[selectedId]) {
    detailEl.innerHTML = `<p class="detail-empty">點辦公室裡的角色，或點下面的卡片，看狀態、在做什麼、今天成果、在等子安什麼。</p>`;
    return;
  }
  const agent = AGENT_BY_ID[selectedId];
  const rec = records[selectedId];
  detailEl.innerHTML = `<article class="detail-card" style="--accent:${agent.accent}">
    <div class="detail-top">
      <span class="avatar avatar-lg">${robotAvatar(agent)}</span>
      <h3>${esc(rec.name)}</h3>
      ${badge(rec.status)}
    </div>
    <dl>
      <div><dt>狀態</dt><dd>${esc(rec.status)}</dd></div>
      <div><dt>在做什麼</dt><dd>${emptyText(rec.doing)}</dd></div>
      <div><dt>今天成果</dt><dd>${emptyText(rec.today_result)}</dd></div>
      <div><dt>在等子安什麼</dt><dd>${emptyText(rec.waiting_for)}</dd></div>
      <div><dt>更新時間</dt><dd>${esc(formatTaipei(rec.updated_at))} <span class="muted">台北</span></dd></div>
    </dl>
    ${replyLink(rec.agent_id, rec.status === "等子安")}
  </article>`;
  bindReplyLinks(detailEl);
  if (scrollMode) {
    detailEl.scrollIntoView({ behavior: "smooth", block: scrollMode });
  }
}

function select(id, source) {
  if (!AGENT_BY_ID[id]) return;
  selectedId = id;
  renderCards();
  renderDetail(source === "card" ? "start" : "nearest");
  office?.setSelected(id);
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

function rangeMeter(numeric) {
  const wrap = document.createElement("template");
  wrap.innerHTML = meter(numeric);
  return wrap.content.firstElementChild;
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

async function loadStatus() {
  try {
    const response = await fetch(`./${statusFile}?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error(String(response.status));
    const data = await response.json();
    const next = {};
    for (const agent of AGENTS) next[agent.id] = normalizeAgent(agent.id, data?.[agent.id]);
    records = next;
    lastFetchAt = Date.now();
    renderThreads(data?.threads);
    renderCards();
    renderDetail(null);
    office?.setData(records, { demo });
    markSync(true);
  } catch (error) {
    console.error(error);
    markSync(false);
    if (!records) {
      records = {};
      for (const agent of AGENTS) records[agent.id] = normalizeAgent(agent.id, null);
      renderCards();
    }
  }
}

function bootOffice() {
  if (!webglOk()) {
    showFallback();
    return;
  }
  import("./office.js")
    .then((mod) => mod.start(document.getElementById("scene-root"), {
      onSelect: (id) => select(id, "scene"),
    }))
    .then((handle) => {
      office = handle;
      const reset = document.getElementById("reset-view");
      reset.hidden = false;
      reset.addEventListener("click", () => handle.resetView());
      if (selectedId) office.setSelected(selectedId);
      if (records) office.setData(records, { demo });
    })
    .catch((error) => {
      console.error(error);
      showFallback();
    });
}

bootOffice();
loadStatus();
setInterval(loadStatus, POLL_MS);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && Date.now() - lastFetchAt > POLL_MS) loadStatus();
});
