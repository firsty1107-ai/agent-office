#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { AGENTS } from "../js/agents.js";
import { checkQuestionList, validTaipeiTime } from "../js/questions.js";

const NAMES = {
  dashen: "大神",
  secretary: "大神秘書",
  job: "求職專員",
  threads_editor: "外送日記小編",
  finance: "理財管家",
  claude: "Claude",
  sudajiang: "蘇大醬品牌專員",
  dip_sauce: "沾粉醬料商機專員",
  restaurant_ai: "餐廳AI叫貨對帳專員",
};
const IDS = Object.keys(NAMES);
const STATUSES = new Set(["工作中", "等子安", "待命", "暫停"]);
const AGENT_IDS = Object.fromEntries(AGENTS.map((agent) => [agent.id, agent.agentId]));
const AGENT_KEYS = ["name", "agent_id", "status", "doing", "today_result", "waiting_for", "updated_at"];
const THREAD_KEYS = ["account", "name", "followers", "views_yesterday", "reach_today", "updated_at"];

const args = process.argv.slice(2).filter((arg) => arg !== "--seed");
const seedMode = process.argv.includes("--seed");
const files = args.length ? args : ["status.json"];

function checkAgent(id, entry, errors) {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    errors.push(`${id} 必須是物件`);
    return;
  }
  const extra = Object.keys(entry).filter((key) => !AGENT_KEYS.includes(key));
  if (extra.length) errors.push(`${id} 多了欄位：${extra.join("、")}`);
  if (entry.name !== NAMES[id]) errors.push(`${id}.name 必須是「${NAMES[id]}」`);
  if (entry.agent_id !== AGENT_IDS[id]) errors.push(`${id}.agent_id 不能改，必須是 ${AGENT_IDS[id]}`);
  if (!STATUSES.has(entry.status)) errors.push(`${id}.status 只能是 工作中、等子安、待命、暫停`);
  for (const key of ["doing", "today_result", "waiting_for"]) {
    if (typeof entry[key] !== "string") errors.push(`${id}.${key} 必須是字串`);
    else if ([...entry[key]].length > 200) errors.push(`${id}.${key} 請不要超過 200 字`);
  }
  if (!validTaipeiTime(entry.updated_at)) {
    errors.push(`${id}.updated_at 必須是台北時間，例如 2026-12-01T09:30:00+08:00`);
  }
}

function checkThreads(entry, errors) {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    errors.push("threads 必須是物件");
    return;
  }
  const extra = Object.keys(entry).filter((key) => !THREAD_KEYS.includes(key));
  if (extra.length) errors.push(`threads 多了欄位：${extra.join("、")}`);
  if (entry.account !== "@eveny741107") errors.push("threads.account 必須是 @eveny741107");
  if (entry.name !== "小安的外送日記") errors.push("threads.name 必須是 小安的外送日記");
  for (const key of ["followers", "views_yesterday", "reach_today"]) {
    const value = entry[key];
    const ok = value === null || (Number.isInteger(value) && value >= 0);
    if (!ok) errors.push(`threads.${key} 必須是 0 以上的整數或 null`);
  }
  if (!(entry.updated_at === null || validTaipeiTime(entry.updated_at))) {
    errors.push("threads.updated_at 必須是 null 或台北時間");
  }
}

function validate(data, file) {
  const errors = [];
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return ["最外層必須是物件"];
  }
  const allowed = new Set(["$schema", ...IDS, "threads", "questions"]);
  const extra = Object.keys(data).filter((key) => !allowed.has(key));
  if (extra.length) errors.push(`多了欄位：${extra.join("、")}`);
  if (data.$schema !== undefined && typeof data.$schema !== "string") errors.push("$schema 必須是字串");
  for (const id of IDS) {
    if (!(id in data)) errors.push(`缺少 ${id}`);
    else checkAgent(id, data[id], errors);
  }
  if (!("threads" in data)) errors.push("缺少 threads");
  else checkThreads(data.threads, errors);
  if (!("questions" in data)) errors.push("缺少 questions");
  else errors.push(...checkQuestionList(data.questions));

  if (path.basename(file).includes("sample") && errors.length === 0) {
    const seen = new Set(IDS.map((id) => data[id].status));
    for (const status of ["工作中", "等子安", "待命"]) {
      if (!seen.has(status)) errors.push(`示範檔要同時出現「${status}」`);
    }
  }

  if (seedMode) {
    for (const id of IDS) {
      const entry = data[id];
      if (!entry) continue;
      if (entry.status !== "待命") errors.push(`種子檔 ${id} 必須是待命`);
      if (entry.doing || entry.today_result || entry.waiting_for) errors.push(`種子檔 ${id} 的文字要留空`);
    }
    const threads = data.threads;
    if (threads) {
      for (const key of ["followers", "views_yesterday", "reach_today", "updated_at"]) {
        if (threads[key] !== null) errors.push(`種子檔 threads.${key} 必須是 null`);
      }
    }
    if (Array.isArray(data.questions) && data.questions.length) {
      errors.push("種子檔 questions 必須是空陣列");
    }
  }
  return errors;
}

let failed = false;
for (const file of files) {
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    console.error(`${file}：讀不到或不是合法 JSON（${error.message}）`);
    failed = true;
    continue;
  }
  const errors = validate(data, file);
  if (errors.length) {
    failed = true;
    console.error(`${file}：`);
    for (const error of errors) console.error(`  - ${error}`);
  } else {
    console.log(`OK ${file}`);
  }
}

process.exit(failed ? 1 : 0);
