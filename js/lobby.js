import { AGENT_BY_ID, replyHref } from "./agents.js";
import { robotAvatar } from "./avatars.js";
import {
  ANSWERED_KEY,
  SIGN_LABEL,
  URGENCY_LABEL,
  clearAnswered,
  loadAnswered,
  reloadAnswered,
  rememberAnswer,
  replyClause,
  replySentence,
} from "./questions.js";

const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

function motionOk() {
  return !motionQuery.matches;
}

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function keyOf(question) {
  return [
    question.id,
    question.urgency,
    question.question,
    question.why,
    question.options.join("\u0001"),
    (question.copies || []).join("\u0001"),
  ].join("\u0002");
}

function canAnimate(node) {
  return !!(node && motionOk() && typeof node.animate === "function");
}

function play(node, frames, options) {
  if (!canAnimate(node)) return Promise.resolve();
  const anim = node.animate(frames, options);
  const cap = (options.duration || 0) + 180;
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      anim.cancel();
      resolve();
    }, cap);
    anim.finished.then(
      () => {
        window.clearTimeout(timer);
        resolve();
      },
      () => {
        window.clearTimeout(timer);
        resolve();
      },
    );
  });
}

function stopMotion(root) {
  if (!root?.getAnimations) return;
  let list = [];
  try {
    list = root.getAnimations({ subtree: true });
  } catch {
    list = root.getAnimations();
  }
  for (const anim of list) anim.cancel();
}

function legacyCopy(text) {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.left = "0";
  area.style.top = "0";
  area.style.width = "1px";
  area.style.height = "1px";
  area.style.opacity = "0";
  area.style.fontSize = "16px";
  document.body.appendChild(area);
  const selection = document.getSelection();
  const selected = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
  area.focus();
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  if (selected && selection) {
    selection.removeAllRanges();
    selection.addRange(selected);
  }
  return ok;
}

function startCopy(text) {
  const clip = navigator.clipboard;
  if (clip?.writeText && window.isSecureContext) {
    try {
      return { pending: clip.writeText(text).then(() => true, () => legacyCopy(text)), sync: null };
    } catch {
      return { pending: Promise.resolve(legacyCopy(text)), sync: null };
    }
  }
  const sync = legacyCopy(text);
  return { pending: Promise.resolve(sync), sync };
}

export function mountLobby() {
  const kicker = document.getElementById("banner-kicker");
  const title = document.getElementById("banner-title");
  const progressLabel = document.getElementById("progress-label");
  const progress = document.getElementById("progress");
  const progressFill = document.getElementById("progress-fill");
  const visit = document.getElementById("visit");
  const visitNote = document.getElementById("visit-note");
  const queue = document.getElementById("queue");
  const slot = document.getElementById("visitor-slot");
  const qcard = document.getElementById("qcard");
  const toast = document.getElementById("toast");
  const fallback = document.getElementById("fallback");
  const fallbackText = document.getElementById("fallback-text");
  const fallbackHelp = document.getElementById("fallback-help");
  const fallbackOpen = document.getElementById("fallback-open");

  let questions = [];
  let answered = loadAnswered();
  let currentId = null;
  let shownKey = "";
  let generation = 0;
  let leaving = false;
  let ready = false;
  let toastTimer = 0;

  function pendingOf(source = questions) {
    return source.filter((question) => !answered[question.id]);
  }

  function setCountTitle(value) {
    const previous = document.getElementById("remain-count")?.textContent;
    title.replaceChildren();
    title.append("今天專員有 ");
    const count = document.createElement("span");
    count.id = "remain-count";
    count.className = "count";
    if (previous != null && previous !== "…" && previous !== value) count.classList.add("pop");
    count.textContent = value;
    title.append(count, " 個問題問你");
  }

  function paintChrome(remaining, total) {
    if (remaining == null) {
      kicker.textContent = "先看這裡";
      setCountTitle("…");
      progressLabel.textContent = "今日已回答 …";
      progress.setAttribute("aria-valuemax", "0");
      progress.setAttribute("aria-valuenow", "0");
      progressFill.style.width = "0%";
      return;
    }
    const done = total - remaining;
    progressLabel.textContent = `今日已回答 ${done}/${total}`;
    progress.setAttribute("aria-valuemax", String(total));
    progress.setAttribute("aria-valuenow", String(done));
    progressFill.style.width = total ? `${(done / total) * 100}%` : "0%";
    if (total > 0 && remaining === 0) {
      kicker.textContent = "今天可以先休息";
      title.textContent = "今天的問題都回答完了";
      return;
    }
    kicker.textContent = total === 0 ? "今天沒有新問題" : "他們走過來了";
    setCountTitle(String(remaining));
  }

  function showToast() {
    fallback.hidden = true;
    toast.hidden = false;
    toast.textContent = "已複製，貼上送出即可";
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, 3200);
  }

  function selectFallbackText() {
    fallbackText.focus();
    fallbackText.select();
    try {
      fallbackText.setSelectionRange(0, fallbackText.value.length);
    } catch {
      // Some mobile browsers reject selection on a readonly area until the next tap.
    }
  }

  function showFallback(text, href) {
    toast.hidden = true;
    fallbackText.value = text;
    fallbackOpen.href = href;
    fallbackHelp.textContent = "請點一下框裡的文字，全選後複製，再打開對話貼上。";
    fallback.hidden = false;
    selectFallbackText();
  }

  function hideFallback() {
    fallback.hidden = true;
  }

  function openAgent(href) {
    const link = document.createElement("a");
    link.href = href;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function deliver(text, agentId) {
    const href = replyHref(agentId);
    const { pending, sync } = startCopy(text);
    const finish = (ok) => {
      if (!ok) {
        showFallback(text, href);
        return;
      }
      showToast();
      openAgent(href);
    };
    if (sync == null) pending.then(finish);
    else finish(sync);
  }

  function renderQueue(activeId) {
    const rest = pendingOf().filter((question) => question.id !== activeId).slice(0, 2);
    queue.innerHTML = rest.map((question) => {
      const agent = AGENT_BY_ID[question.agent];
      return `<span class="peek" style="--accent:${agent.accent}">${robotAvatar(agent)}</span>`;
    }).join("");
  }

  function renderVisitor(question) {
    const agent = AGENT_BY_ID[question.agent];
    slot.innerHTML = `<div class="visitor" style="--accent:${agent.accent}">
      <div class="sign" aria-hidden="true"><b>${SIGN_LABEL[question.urgency]}</b></div>
      <div class="robot"><span class="avatar avatar-xl">${robotAvatar(agent)}</span></div>
      <span class="feet" aria-hidden="true"><i></i><i></i></span>
      <span class="shadow" aria-hidden="true"></span>
      <p class="visitor-name">${esc(agent.replyName)}</p>
    </div>`;
  }

  function renderCard(question) {
    const agent = AGENT_BY_ID[question.agent];
    const buttons = question.options.map((option) =>
      `<button type="button" class="option" data-option="${esc(option)}">${esc(option)}</button>`,
    ).join("");
    qcard.innerHTML = `<article class="qcard" data-key="${esc(keyOf(question))}" style="--accent:${agent.accent}">
      <header class="qhead">
        <span class="avatar">${robotAvatar(agent)}</span>
        <div class="qwho">
          <p class="qname">${esc(agent.name)}</p>
          <p class="qmeta">走過來問你</p>
        </div>
        <span class="urgency urgency-${question.urgency}">${URGENCY_LABEL[question.urgency]}</span>
      </header>
      <h3 class="qtext">${esc(question.question)}</h3>
      <p class="why"><span>為什麼要問</span>${esc(question.why)}</p>
      <div class="options">${buttons}</div>
    </article>`;
    qcard.querySelectorAll(".option").forEach((button) => {
      button.addEventListener("click", () => {
        void pick(button.getAttribute("data-option"), button);
      });
    });
    const card = qcard.querySelector(".qcard");
    requestAnimationFrame(() => {
      if (card.isConnected) card.classList.add("is-in");
    });
  }

  function revealSign(visitor) {
    const sign = visitor.querySelector(".sign");
    if (!sign) return;
    if (!canAnimate(sign)) {
      sign.style.opacity = "1";
      sign.style.transform = "rotate(-6deg)";
      return;
    }
    sign.animate(
      [
        { opacity: 0, transform: "translateY(10px) scale(0.7) rotate(-12deg)" },
        { opacity: 1, transform: "translateY(0) scale(1) rotate(-6deg)" },
      ],
      { duration: 320, easing: "cubic-bezier(.2,1.3,.4,1)", fill: "forwards" },
    );
  }

  async function present(question) {
    const gen = ++generation;
    leaving = false;
    currentId = question.id;
    shownKey = keyOf(question);
    visit.classList.remove("is-working", "is-knock", "is-done");
    visitNote.hidden = true;
    renderQueue(question.id);
    renderVisitor(question);
    renderCard(question);
    const visitor = slot.querySelector(".visitor");
    const alive = () => gen === generation;
    if (!canAnimate(visitor)) {
      visitor.style.transform = "translateX(0)";
      revealSign(visitor);
      return;
    }
    visitor.classList.add("is-stepping");
    await play(
      visitor,
      [
        { transform: "translateX(-75vw)" },
        { transform: "translateX(0)" },
      ],
      { duration: 820, easing: "cubic-bezier(.16,.84,.28,1)", fill: "forwards" },
    );
    if (!alive()) return;
    visitor.style.transform = "translateX(0)";
    stopMotion(visitor);
    visitor.style.transform = "translateX(0)";
    visitor.classList.remove("is-stepping");
    revealSign(visitor);
    if (question.urgency === "high") {
      const robot = visitor.querySelector(".robot");
      if (alive() && canAnimate(robot)) {
        visit.classList.add("is-knock");
        await play(
          robot,
          [
            { transform: "translateX(0) rotate(0deg)" },
            { transform: "translateX(14px) rotate(6deg)", offset: 0.25 },
            { transform: "translateX(0) rotate(0deg)", offset: 0.45 },
            { transform: "translateX(10px) rotate(4deg)", offset: 0.7 },
            { transform: "translateX(0) rotate(0deg)" },
          ],
          { duration: 680, easing: "ease-in-out" },
        );
        if (!alive()) return;
        visit.classList.remove("is-knock");
      }
    }
    if (!alive()) return;
    visitor.classList.add("is-here");
  }

  async function leaveHappy() {
    const visitor = slot.querySelector(".visitor");
    if (!canAnimate(visitor)) return;
    visitor.classList.remove("is-stepping", "is-here");
    visitor.classList.add("is-jumping");
    await play(
      visitor,
      [
        { transform: "translate(0, 0) scale(1, 1)" },
        { transform: "translate(0, 10px) scale(1.08, 0.88)", offset: 0.18 },
        { transform: "translate(0, -58px) scale(0.94, 1.08)", offset: 0.48 },
        { transform: "translate(0, 0) scale(1.05, 0.94)", offset: 0.72 },
        { transform: "translate(0, -8px) scale(1, 1)", offset: 0.86 },
        { transform: "translate(0, 0) scale(1, 1)" },
      ],
      { duration: 700, easing: "ease-in-out" },
    );
    visitor.classList.remove("is-jumping");
    visit.classList.add("is-working");
    visitor.classList.add("is-stepping");
    await play(
      visitor,
      [
        { transform: "translateX(0)" },
        { transform: "translateX(85vw)" },
      ],
      { duration: 780, easing: "cubic-bezier(.45,0,1,.6)", fill: "forwards" },
    );
  }

  function burst() {
    if (!motionOk()) return;
    const layer = document.createElement("div");
    layer.className = "confetti";
    layer.setAttribute("aria-hidden", "true");
    const colors = ["#ffd15c", "#ff4d8d", "#3ce0ff", "#3dffb0", "#ff8a4a", "#ffe14a", "#ffffff"];
    for (let index = 0; index < 16; index += 1) {
      const bit = document.createElement("i");
      bit.style.left = `${6 + Math.random() * 88}%`;
      bit.style.background = colors[index % colors.length];
      bit.style.animationDelay = `${Math.random() * 0.15}s`;
      bit.style.animationDuration = `${0.9 + Math.random() * 0.5}s`;
      layer.appendChild(bit);
    }
    visit.appendChild(layer);
    window.setTimeout(() => layer.remove(), 1700);
  }

  function showCelebration() {
    leaving = false;
    currentId = null;
    shownKey = "";
    visit.classList.add("is-done");
    visit.classList.remove("is-knock", "is-working");
    visitNote.hidden = true;
    queue.innerHTML = "";
    const ids = [...new Set(questions.map((question) => question.agent))];
    slot.innerHTML = `<div class="parade">${ids.map((id, index) => {
      const agent = AGENT_BY_ID[id];
      return `<span class="parade-bot" style="--accent:${agent.accent};animation-delay:${index * 0.08}s">${robotAvatar(agent)}<small>${esc(agent.short)}</small></span>`;
    }).join("")}</div>`;
    qcard.innerHTML = `<div class="done-card">
      <h3>專員回去工作了</h3>
      <p>有新問題時，他們會再走過來。</p>
      <button type="button" class="option option-quiet" id="replay">再看一次這些問題</button>
    </div>`;
    qcard.querySelector("#replay").addEventListener("click", resetAnswers);
    burst();
  }

  function showEmpty() {
    leaving = false;
    currentId = null;
    shownKey = "";
    visit.classList.remove("is-done", "is-knock", "is-working");
    queue.innerHTML = "";
    slot.innerHTML = "";
    visitNote.hidden = false;
    visitNote.textContent = "玻璃後面靜悄悄的。";
    qcard.innerHTML = `<p class="empty-ask">現在沒有人在等你決定。</p>`;
  }

  function showCurrent() {
    const pending = pendingOf();
    paintChrome(pending.length, questions.length);
    if (leaving) return;
    if (!pending.length) {
      if (!questions.length) {
        if (!qcard.querySelector(".empty-ask")) showEmpty();
      } else if (!qcard.querySelector(".done-card")) {
        showCelebration();
      }
      return;
    }
    if (pending[0].id === currentId && shownKey === keyOf(pending[0]) && qcard.querySelector(".qcard")) {
      renderQueue(currentId);
      return;
    }
    void present(pending[0]);
  }

  async function pick(option, button) {
    if (leaving || !currentId || !option) return;
    const question = questions.find((item) => item.id === currentId);
    const agent = question && AGENT_BY_ID[question.agent];
    if (!question || !agent) return;
    leaving = true;
    const gen = ++generation;
    const visitor = slot.querySelector(".visitor");
    if (visitor) {
      visitor.style.transform = "translateX(0)";
      stopMotion(visitor);
      visitor.style.transform = "translateX(0)";
    }
    qcard.querySelectorAll("button").forEach((el) => {
      el.disabled = true;
    });
    button.classList.add("is-picked");
    const text = replySentence(agent.replyName, replyClause(question, option), question.question);
    deliver(text, agent.agentId);
    answered = rememberAnswer(question.id, option);
    paintChrome(pendingOf().length, questions.length);
    await leaveHappy();
    if (gen !== generation) return;
    leaving = false;
    showCurrent();
  }

  function resetAnswers() {
    generation += 1;
    leaving = false;
    currentId = null;
    shownKey = "";
    stopMotion(slot.querySelector(".visitor"));
    answered = clearAnswered();
    showCurrent();
  }

  document.getElementById("clear-answers").addEventListener("click", resetAnswers);
  document.getElementById("fallback-dismiss").addEventListener("click", hideFallback);
  document.getElementById("fallback-copy").addEventListener("click", () => {
    const text = fallbackText.value;
    const href = fallbackOpen.href;
    const { pending, sync } = startCopy(text);
    const finish = (ok) => {
      if (!ok) {
        fallbackHelp.textContent = "還是沒有複製成功。請長按框裡的文字，選取後複製。";
        selectFallbackText();
        return;
      }
      hideFallback();
      showToast();
      openAgent(href);
    };
    if (sync == null) pending.then(finish);
    else finish(sync);
  });
  fallback.addEventListener("click", (event) => {
    if (event.target === fallback) hideFallback();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !fallback.hidden) hideFallback();
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== ANSWERED_KEY) return;
    answered = reloadAnswered();
    if (!leaving) showCurrent();
  });

  return {
    setQuestions(list) {
      ready = true;
      questions = list;
      showCurrent();
    },
    fail() {
      if (ready) return;
      visitNote.hidden = false;
      visitNote.textContent = "暫時讀不到問題，請稍後再整理。";
    },
  };
}
