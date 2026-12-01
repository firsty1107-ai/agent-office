import { AGENT_BY_ID } from "./agents.js";

const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+08:00$/;
const ID_RE = /^[a-z0-9][a-z0-9-]{1,40}$/;
const KEYS = ["id", "agent", "question", "options", "copies", "why", "urgency", "created_at"];
const RANK = { high: 0, medium: 1, low: 2 };

export const ANSWERED_KEY = "agent-office-answered";
export const URGENCY_LABEL = { high: "急", medium: "普通", low: "不急" };
export const SIGN_LABEL = { high: "急件", medium: "請問", low: "請問" };

export const QUESTION_LIMITS = {
  maxCount: 24,
  question: 100,
  why: 100,
  option: 36,
  copy: 80,
  minOptions: 2,
  maxOptions: 4,
};

export function validTaipeiTime(value) {
  return typeof value === "string" && TIME.test(value) && !Number.isNaN(new Date(value).getTime());
}

function chars(value) {
  return [...value].length;
}

function plain(value, max) {
  if (typeof value !== "string") return null;
  if (value !== value.trim()) return null;
  const size = chars(value);
  if (!size || size > max) return null;
  return value;
}

export function parseQuestion(item) {
  const errors = [];
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return { errors: ["必須是物件"] };
  }
  const extra = Object.keys(item).filter((key) => !KEYS.includes(key));
  if (extra.length) errors.push(`多了欄位：${extra.join("、")}`);
  if (typeof item.id !== "string" || !ID_RE.test(item.id)) {
    errors.push("id 請用小寫英文、數字、減號，2 到 41 字");
  }
  if (typeof item.agent !== "string" || !AGENT_BY_ID[item.agent]) {
    errors.push("agent 必須是現有的助理 id");
  }
  const question = plain(item.question, QUESTION_LIMITS.question);
  if (!question) errors.push(`question 必須是 1 到 ${QUESTION_LIMITS.question} 字，不要前後空白`);
  const why = plain(item.why, QUESTION_LIMITS.why);
  if (!why) errors.push(`why 必須是 1 到 ${QUESTION_LIMITS.why} 字，不要前後空白`);
  if (!Object.prototype.hasOwnProperty.call(RANK, item.urgency)) {
    errors.push("urgency 只能是 high、medium、low");
  }
  if (!validTaipeiTime(item.created_at)) {
    errors.push("created_at 必須是台北時間，例如 2026-12-01T09:30:00+08:00");
  }

  let options = null;
  if (!Array.isArray(item.options)) {
    errors.push(`options 必須是 ${QUESTION_LIMITS.minOptions} 到 ${QUESTION_LIMITS.maxOptions} 個短句`);
  } else if (item.options.length < QUESTION_LIMITS.minOptions || item.options.length > QUESTION_LIMITS.maxOptions) {
    errors.push(`options 必須是 ${QUESTION_LIMITS.minOptions} 到 ${QUESTION_LIMITS.maxOptions} 個短句`);
  } else {
    options = [];
    for (const option of item.options) {
      const text = plain(option, QUESTION_LIMITS.option);
      if (!text) {
        errors.push(`options 每一項 1 到 ${QUESTION_LIMITS.option} 字，不要前後空白`);
        options = null;
        break;
      }
      options.push(text);
    }
    if (options && new Set(options).size !== options.length) {
      errors.push("options 不要重複");
      options = null;
    }
  }

  let copies = null;
  if ("copies" in item) {
    if (!Array.isArray(item.copies)) {
      errors.push("copies 必須是陣列，或整段拿掉");
    } else if (!Array.isArray(item.options) || item.copies.length !== item.options.length) {
      errors.push("copies 要跟 options 一樣多");
    } else {
      copies = [];
      for (const copy of item.copies) {
        if (typeof copy !== "string" || copy !== copy.trim() || chars(copy) > QUESTION_LIMITS.copy) {
          errors.push(`copies 每一項是 0 到 ${QUESTION_LIMITS.copy} 字，不要前後空白`);
          copies = null;
          break;
        }
        copies.push(copy);
      }
    }
  }

  if (errors.length || !options || !question || !why || ("copies" in item && !copies)) return { errors };
  return {
    errors,
    question: {
      id: item.id,
      agent: item.agent,
      question,
      options,
      copies: copies || options.map(() => ""),
      why,
      urgency: item.urgency,
      created_at: item.created_at,
    },
  };
}

export function replyClause(question, option) {
  const index = question.options.indexOf(option);
  const custom = index >= 0 ? question.copies?.[index] : "";
  return custom || option;
}

export function checkQuestionList(list) {
  if (!Array.isArray(list)) return ["questions 必須是陣列"];
  const errors = [];
  if (list.length > QUESTION_LIMITS.maxCount) {
    errors.push(`questions 最多 ${QUESTION_LIMITS.maxCount} 題`);
  }
  const seen = new Set();
  list.forEach((item, index) => {
    const label = `questions 第 ${index + 1} 題`;
    const { errors: itemErrors, question } = parseQuestion(item);
    for (const error of itemErrors) errors.push(`${label}：${error}`);
    if (question) {
      if (seen.has(question.id)) errors.push(`${label}：id 重複：${question.id}`);
      seen.add(question.id);
    }
  });
  return errors;
}

export function compareQuestions(a, b) {
  const byRank = RANK[a.urgency] - RANK[b.urgency];
  if (byRank) return byRank;
  if (a.created_at !== b.created_at) return a.created_at < b.created_at ? -1 : 1;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

export function normalizeQuestions(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const { question } = parseQuestion(item);
    if (!question || seen.has(question.id)) continue;
    seen.add(question.id);
    out.push(question);
  }
  out.sort(compareQuestions);
  return out;
}

export function replySentence(name, option, question) {
  return `回覆${name}：${option}。問題：${question}`;
}

let cache = null;

function readStore() {
  try {
    if (typeof localStorage === "undefined") return {};
    const raw = JSON.parse(localStorage.getItem(ANSWERED_KEY) || "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out = {};
    for (const [id, value] of Object.entries(raw)) {
      if (!ID_RE.test(id)) continue;
      if (value && typeof value.option === "string" && value.option.trim()) {
        out[id] = { option: value.option, at: typeof value.at === "string" ? value.at : "" };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function persist(all) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(ANSWERED_KEY, JSON.stringify(all));
  } catch {
    // Private mode can refuse. The in-memory copy still hides the question this visit.
  }
}

function ensure() {
  if (!cache) cache = readStore();
  return cache;
}

export function loadAnswered() {
  return { ...ensure() };
}

export function reloadAnswered() {
  cache = readStore();
  return loadAnswered();
}

export function rememberAnswer(id, option) {
  const all = ensure();
  all[id] = { option, at: new Date().toISOString() };
  const ids = Object.keys(all);
  if (ids.length > 200) {
    ids.sort((a, b) => String(all[a].at).localeCompare(String(all[b].at)));
    for (const old of ids.slice(0, ids.length - 200)) delete all[old];
  }
  persist(all);
  return { ...all };
}

export function clearAnswered() {
  cache = {};
  try {
    if (typeof localStorage !== "undefined") localStorage.removeItem(ANSWERED_KEY);
  } catch {
    // Ignore. The in-memory copy is already empty.
  }
  return {};
}
