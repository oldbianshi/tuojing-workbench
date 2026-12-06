"use strict";
const sessionKey = "bank-consumer-protection-demo-account-v1";
const sample = "本产品承诺保本，保证收益，是全网最佳理财产品。历史业绩证明未来收益。";
const cleanSample = "本产品为非保本理财产品。理财非存款，产品有风险，投资须谨慎。";
let role;
let accountName;
let authVersion;
let view;
let tasks = [];
let selectedId;
let versionNumber;
let editingId;
let detailOrigin = "list";
let selectedCaseId;
let caseOrigin = "cases";
let caseFormDraft;
const content = document.querySelector("#content");
const loginScreen = document.querySelector("#login-screen");
const workbench = document.querySelector("#workbench");
const loginForm = document.querySelector("#login-form");
const loginError = document.querySelector("#login-error");

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function report(message, error = false) {
  const feedback = document.querySelector("#feedback");
  feedback.textContent = message;
  feedback.hidden = !message;
  feedback.className = error ? "error" : "";
}

function panel(title, body) {
  return `<h1>${title}</h1><section class="panel">${body}</section>`;
}

function button(action, label, value = "", secondary = false) {
  return `<button type="button" data-action="${action}" data-value="${value}" ${secondary ? 'class="secondary"' : ""}>${label}</button>`;
}

function currentUserName() {
  return accountName;
}

function visibleTasks() {
  if (role === "reviewer") return tasks;
  return role === "applicant" ? tasks.filter(task => (task.owner || "user") === accountName) : [];
}

function submitPage() {
  if (role !== "applicant") return panel("材料提交", "<p>此模块由申请人操作。</p>");
  const task = visibleTasks().find(item => item.id === editingId);
  const previous = task?.versions.at(-1);
  const requestedEdits = (previous?.risks || []).filter(risk => risk.status === "needsEdit");
  return panel(task ? "修改材料并重新送审" : "提交营销材料", `
    <form id="material-form">
      ${requestedEdits.length ? `<section class="change-requests"><h2>本次修改要求</h2><ul>${requestedEdits.map(risk => {
        const quote = Review.evidenceFor(previous,risk).filter(hit=>hit.start!==null).map(hit=>previous.text.slice(hit.start,hit.end)).filter(Boolean).join("、");
        return `<li>${quote ? "<q>"+escapeHTML(quote)+"</q> · " : ""}${escapeHTML(risk.reason || risk.suggestion)}</li>`;
      }).join("")}</ul></section>` : ""}
      <div class="submission-fields"><label>审查场景<select name="scenario"><option>非保本理财产品网络营销</option></select></label>
      <label>申请部门<input name="department" required maxlength="60" value="${escapeHTML(previous?.department || window.BankUsers.find(currentUserName())?.department || window.BankReviewAPI.defaultDepartment() || "零售金融部")}"></label></div>
      <label>材料名称<input name="title" required maxlength="100" value="${escapeHTML(previous?.title)}"></label>
      ${window.BankMaterialEditor.fields(previous)}
      <div class="actions"><button type="submit">${task ? "重新送审" : "提交材料"}</button>
      ${button("sample", "载入风险样例", "risk", true)}
      ${button("sample", "载入零命中样例", "clean", true)}</div>
    </form>`);
}

function selection() {
  const task = visibleTasks().find(item => item.id === selectedId);
  const current = task && Review.latest(task);
  const version = versionNumber ? task?.versions.find(item => item.number === versionNumber) : current;
  return { task, current, version };
}

function reviewViews(page, casesActive = false) {
  const name = role === "reviewer" ? "任务列表" : "提交材料";
  return `<div class="case-tabs" role="group" aria-label="切换审查视图">
    <button type="button" data-action="case-work" aria-pressed="${!casesActive}">${name}</button>
    <button type="button" data-action="case-library" aria-pressed="${casesActive}">案例库</button>
    </div>${page}`;
}

const date = value => new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Shanghai"
}).format(new Date(value));

function annotatedText(version) {
  const ranges = Review.shownRisks(version).flatMap(risk =>
    Review.evidenceFor(version, risk).map((hit, offset) => ({ ...hit, id: version.risks.indexOf(risk) + "-" + offset })))
    .filter(hit => hit.start !== null).sort((a, b) => a.start - b.start || b.end - a.end);
  return window.BankMaterialEditor.annotated(version, ranges.map(hit => ({ ...hit, id: "hit-" + hit.id })));
}

function riskCard(risk, index, editable, version, task) {
  const reference = Review.policyReference(risk.code);
  const hits = Review.evidenceFor(version, risk);
  const located = hits.flatMap((hit, offset) => hit.start === null ? [] : [
    `<li><q>${escapeHTML(version.text.slice(hit.start, hit.end))}</q> ${button("locate", "定位原文", index + "-" + offset, true)}</li>`
  ]);
  const evidence = located.length ? `<ul>${located.join("")}</ul>` : "<p>待核验 · 无具体命中原文</p>";
  const related = version.risks.filter(item => item.code === risk.code && item !== risk && item.status !== "pending");
  const records = related.map(item => `<li>${Review.labels[item.status]}${item.reason ? " · " + escapeHTML(item.reason) : ""}</li>`).join("");
  const carry = risk.carry;
  const previous = carry && task.versions.find(item => item.number === carry.number);
  const oldRisk = previous?.risks.find(item => item.code === risk.code && item.status === "needsEdit" &&
    (item.start == null ? "" : previous.text.slice(item.start, item.end)) === carry.quote);
  const current = carry?.current ?? (carry && { text: version.text, whole: true });
  const originQuotes = (carry?.originQuotes ?? [carry?.originQuote || carry?.quote]).filter(Boolean);
  const rehit = carry && (carry.rehit || hits.length || version.risks.some(item => item.code === risk.code && !item.carry));
  const comparison = carry ? `
    <p>上一轮 · V${carry.number} · 源自 V${carry.originNumber ?? carry.number} 的整改复核项。</p>
    <p><strong>原始命中内容</strong> · ${originQuotes.length ? originQuotes.map(quote => `<q>${escapeHTML(quote)}</q>`).join("、") : "待核验项无具体命中原文。"}</p>
    <p><strong>上一轮修改要求</strong> · ${escapeHTML(carry.requirement || oldRisk?.reason || risk.suggestion)}</p>
    <p><strong>V${version.number} 修改后文本</strong> · ${current.whole && !carry.rehit ? "请对照当前全文核验对应位置。" : "请核验对应片段。"}
    ${version.screened ? rehit ? "本轮仍命中此项。" : "本轮未再次命中。" : "本轮待初筛。"}</p>
    <pre>${escapeHTML(current.text)}</pre>
    ${rehit ? evidence : ""}` : evidence;

  return `<section class="panel"><h2>${escapeHTML(risk.code)} · ${escapeHTML(risk.category)}</h2>
    <p><span class="badge ${risk.level === "高" ? "high" : "medium"}">${escapeHTML(risk.level)}风险</span> ${Review.labels[risk.status]}</p>
    ${comparison}${records ? `<p>已有复核记录</p><ul>${records}</ul>` : ""}<p><strong>${version.screeningSource === "api" && risk.source !== "manual" ? "模型判断" : "判断理由"}</strong> · ${escapeHTML(risk.basis)}</p>
    ${reference ? `<p><strong>法规参考</strong> · <a href="${escapeHTML(reference.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(reference.title)}</a></p>` : ""}
    <p><strong>修改建议</strong> · ${escapeHTML(risk.suggestion)}</p>
    ${risk.reason ? `<p>复核说明 · ${escapeHTML(risk.reason)}</p>` : ""}
    ${editable && risk.status === "pending" ? `<form data-risk="${index}">
      <label>复核结论<select name="decision" required><option value="">请选择</option>
      ${risk.carry ? '<option value="passedRisk">复核通过</option>' : '<option value="falsePositive">确认误报</option>'}
      <option value="needsEdit">确认存在、需要修改</option></select></label>
      <label>复核说明${carry ? "" : "（确认误报时必填）"}<input name="reason" maxlength="500"></label>
      <button type="submit">保存风险复核</button></form>` : ""}
    </section>`;
}

function draftPreview(task, version) {
  if (!version.draftAt || version.letter || version.letterDraft) return "";
  return `<article class="panel"><h2>审查意见书草稿</h2>
    <p>编号 ${escapeHTML(task.id)} · V${version.number} · ${date(version.draftAt)}</p>
    <p><strong>材料</strong> · ${escapeHTML(version.title)}</p>
    <p><strong>范围</strong> · ${escapeHTML(version.scenario)}，本次提交的纯文本文案。</p>
    <p><strong>复核意见</strong> · 当前版本已完成全文人工复核，所有记录风险已处理。</p>
    ${version.risks.length ? `<ul>${version.risks.map(risk => `<li>${escapeHTML(risk.code)} ${escapeHTML(risk.category)} · ${Review.labels[risk.status]}${risk.reason ? " · " + escapeHTML(risk.reason) : ""}</li>`).join("")}</ul>` : `<p>${screeningLabel(version)}未发现风险，已完成全文人工复核。</p>`}
    <p>演示草稿，法规依据待业务确认，未经正式合规审批。</p></article>`;
}

function screeningLabel(version) {
  return version.screeningSource === "api" ? "API 辅助审查" : "本地规则初筛";
}

function statusPage() {
  const { task, current, version } = selection();
  if (!version) return panel("材料审查", `<p>请选择要查看的材料。</p>${button("open-list", "查看材料")}`);
  const active = current === version;
  const reviewer = active && role === "reviewer";
  const editable = reviewer && version.status === "reviewing";
  const blockers = editable ? Review.draftBlockers(role, task, version) : [];
  const currentRisks = Review.shownRisks(version).filter(risk => !risk.carry);
  const carried = Review.shownRisks(version).filter(risk => risk.carry);
  const unresolved = Review.unresolvedHistory(version).length;
  const counts = (label, risks) => `<span class="badge">${label} ${risks.length} 项</span>
    <span class="badge high">高 ${risks.filter(risk => risk.level === "高").length}</span>
    <span class="badge medium">中 ${risks.filter(risk => risk.level === "中").length}</span>`;
  const cards = risks => risks.map(risk => riskCard(risk, version.risks.indexOf(risk), editable, version, task)).join("");

  return `<h1>审查工作台</h1>
    <section class="panel"><h2>${escapeHTML(version.title)}</h2>
    <p>${escapeHTML(task.id)} · V${version.number} · ${date(version.submittedAt)} · ${Review.labels[version.status]}</p>
    <p>申请部门 · ${escapeHTML(version.department || "未填写")}</p>
    <label>查看版本<select id="version-select">${task.versions.map(item =>
      `<option value="${item.number}" ${item === version ? "selected" : ""}>V${item.number}${item === current ? "（当前版本）" : "（历史版本）"} · ${Review.labels[item.status]}</option>`).join("")}</select></label>
    <div class="meta">${counts("本轮新发现风险", currentRisks)}
    <span>全文复核 · ${version.fullReview ? "已完成" : "未完成"}</span></div>
    ${carried.length ? `<div class="meta">${counts("历史整改项", carried)}<span>未处理 ${unresolved} 项</span></div>` : ""}
    <p>材料覆盖 · ${version.coverage ? "已初筛所提交的全部纯文本文案" : "待初筛"}</p>
    ${version.screened ? `<p>初筛方式 · ${screeningLabel(version)}</p>` : ""}
    <div class="actions">${reviewer && version.status === "submitted" ? button("screen", "开始审查") : ""}
    ${active && role === "applicant" && version.status === "returned" ? button("edit", "修改并重新送审") : ""}
    ${button("back-to-tasks", role === "reviewer" ? "返回审查任务" : "返回我的送审", "", true)}</div></section>
    <section class="panel"><h2>营销文案原文</h2><div class="material-reading">${annotatedText(version)}</div></section>
    ${currentRisks.length ? `<section aria-label="本轮新发现风险"><h2>本轮新发现风险</h2>${cards(currentRisks)}</section>` : ""}
    ${carried.length ? `<section aria-label="历史整改待复核"><h2>历史整改待复核</h2>${cards(carried)}</section>` : ""}
    ${version.screened && !currentRisks.length && !carried.some(risk => risk.carry.rehit || version.risks.some(item => item.code === risk.code && !item.carry)) ? `<p class="panel">${screeningLabel(version)}未发现风险，仍须进行全文人工复核。</p>` : ""}
    ${editable ? `<section class="panel"><h2>全文复核</h2>
    ${editable && !version.fullReview ? `<form id="full-review"><label><input type="checkbox" name="confirmed"> 已阅读全部营销文案并人工复核</label><button type="submit">确认全文复核</button></form>` : ""}
    ${blockers.length ? `<ul>${blockers.map(reason => `<li>${reason}</li>`).join("")}</ul>` : ""}
    <div class="actions">
    ${editable && version.risks.some(risk => risk.status === "needsEdit") ? button("return", "退回修改") : ""}
    ${editable && !blockers.length ? button("pass", "版本复核通过") : ""}
    </div></section>` : ""}${draftPreview(task, version)}${window.BankLetters.taskSection(role, task, version)}`;
}

function issuedVersion(task) {
  return task.versions.findLast(version => version.letter && (role === "reviewer" ||
    (version.letter.recipientAccount || task.owner || task.applicantAccount || "user") === accountName));
}

function letterLink(task) {
  const issued = issuedVersion(task);
  if (!issued) return "";
  return `<button type="button" class="secondary dashboard-letter" data-action="open-issued-letter" data-value="${escapeHTML(task.id)}"
    title="${escapeHTML(issued.title)} · V${issued.number}">查看意见书</button>`;
}

function listPage() {
  const admin = role === "reviewer";
  const title = admin ? "审查任务" : "我的送审";
  const action = admin ? "" : `<div class="actions">${button("open-letters", "查看审查意见书", "", true)}</div>`;
  const items = visibleTasks();
  if (!items.length) return panel(title, `${action}<p>暂无审查任务</p>`);
  return panel(title, `${action}<div class="table-wrap task-table"><table>
    <thead><tr><th>材料名称</th>${admin ? "<th>提交人</th>" : ""}<th>提交日期</th><th>版本</th><th>审查状态</th><th>操作</th></tr></thead>
    <tbody>${items.map(task => {
      const version = Review.latest(task);
      const owner = task.owner || "user";
      const submitted = new Intl.DateTimeFormat("zh-CN",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"Asia/Shanghai"}).format(new Date(version.submittedAt));
      return `<tr><td class="task-name">${escapeHTML(version.title)}${task.caseId ? ' <small class="case-kind">示例</small>' : ""}</td>${admin ? `<td class="task-owner">${escapeHTML(window.BankUsers.find(owner)?.name || owner)}</td>` : ""}<td class="task-day">${submitted}</td>
      <td class="task-version">V${version.number}</td><td class="task-status">${Review.labels[version.status]}</td><td class="task-action">${button("open-task", task.caseId ? "查看批注" : "查看", escapeHTML(task.id), true)} ${letterLink(task)}</td></tr>`;
    }).join("")}</tbody></table></div>`);
}

function reviewIllustration() {
  return `<svg class="dashboard-illustration" viewBox="0 0 290 210" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="dash-back" x1="150" y1="24" x2="246" y2="177" gradientUnits="userSpaceOnUse"><stop stop-color="#DAEBFF"/><stop offset="1" stop-color="#EDF6FF"/></linearGradient>
      <linearGradient id="dash-paper" x1="82" y1="35" x2="180" y2="186" gradientUnits="userSpaceOnUse"><stop stop-color="#E8F3FF"/><stop offset=".59" stop-color="#F8FCFF"/><stop offset="1" stop-color="#E5F1FF"/></linearGradient>
      <linearGradient id="dash-scan" x1="0" y1="103" x2="0" y2="164" gradientUnits="userSpaceOnUse"><stop stop-color="#2FE1D5" stop-opacity="0"/><stop offset=".51" stop-color="#33E9DE" stop-opacity=".22"/><stop offset="1" stop-color="#44ECDA" stop-opacity="0"/></linearGradient>
    </defs>
    <ellipse cx="147" cy="188" rx="131" ry="16" fill="#B1D1FF" opacity=".44"/>
    <g transform="rotate(14 195 101)">
      <rect x="149" y="24" width="108" height="151" rx="10" fill="url(#dash-back)" stroke="#91B7FF" stroke-width="2"/>
      <path d="M169 57h61m-61 18h65m-65 18h62m-62 18h58" stroke="#BED8FA" stroke-width="6" stroke-linecap="round" opacity=".78"/>
    </g>
    <path d="M80 30h85l33 33v120a11 11 0 0 1-11 11H80a11 11 0 0 1-11-11V41a11 11 0 0 1 11-11Z" fill="url(#dash-paper)" stroke="#3675FF" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M165 30v27a6 6 0 0 0 6 6h27" stroke="#3675FF" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M92 64h52m-52 20h81m-81 20h40m-40 48h52" stroke="#BCD7FF" stroke-width="6" stroke-linecap="round"/>
    <rect x="44" y="95" width="134" height="68" rx="4" fill="url(#dash-scan)"/>
    <path d="M44 108V95h13m108 0h13v13m0 42v13h-13m-108 0H44v-13" stroke="#0DD8CA" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M39 126h144" stroke="#0BDFD0" stroke-width="4" stroke-linecap="round"/>
  </svg>`;
}

function homePage() {
  const notice = window.BankReviewAPI.notice();
  const recent = [...visibleTasks()].sort((a, b) => Date.parse(Review.latest(b).submittedAt) - Date.parse(Review.latest(a).submittedAt)).slice(0, 3);
  const history = recent.length ? `<table class="dashboard-tasks"><caption class="dashboard-sr">最近送审</caption><colgroup><col class="dashboard-title-col"><col class="dashboard-date-col"><col class="dashboard-status-col"><col></colgroup>
    <thead><tr><th scope="col">材料名称</th><th scope="col">提交时间</th><th scope="col">审查状态</th><th scope="col">审查意见书</th></tr></thead><tbody>${recent.map(task => {
    const version = Review.latest(task);
    const submitted = new Intl.DateTimeFormat("zh-CN", {dateStyle: "short", timeStyle: "short", timeZone: "Asia/Shanghai"}).format(new Date(version.submittedAt));
    return `<tr data-dashboard-task><td><button class="task-link" type="button" data-action="open-task" data-value="${escapeHTML(task.id)}">${escapeHTML(version.title)}</button>
      ${task.caseId ? '<span class="dashboard-example">示例</span>' : ""}</td><td class="dashboard-time"><time datetime="${escapeHTML(version.submittedAt)}">${escapeHTML(submitted)}</time></td>
      <td><span class="dashboard-state" data-status="${escapeHTML(version.status)}">${escapeHTML(Review.labels[version.status])}</span></td>
      <td class="dashboard-letter-cell">${letterLink(task) || '<span class="dashboard-muted">待签发</span>'}</td></tr>`;
  }).join("")}</tbody></table>` : '<p class="dashboard-empty">暂无送审记录</p>';
  return `<div class="home-grid dashboard-grid${notice ? " has-notice" : ""}">
      <section class="home-card dashboard-hero"><div class="dashboard-hero-copy"><h2>材料送审</h2><p>提交营销材料，跟踪审查进度。</p>
        <button type="button" class="dashboard-start" data-action="start-review"><span aria-hidden="true">＋</span> 发起送审</button></div>${reviewIllustration()}</section>
      <section class="home-card home-history"><div class="home-card-heading"><h2>最近送审</h2>
        <button type="button" class="text-action" data-action="open-list">查看全部<i class="dashboard-chevron" aria-hidden="true"></i></button></div>${history}</section>
      <section class="home-card home-balance"><h2>我的积分</h2><div class="dashboard-wallet"><div class="points-value"><strong>${escapeHTML(window.BankCredits.balance(accountName))}</strong><span>积分</span></div>
        <button type="button" class="dashboard-credit" data-action="open-recharge">去充值</button></div></section>
      ${notice ? `<section class="home-card home-notices"><h2>系统通知</h2><p class="notice-body">${escapeHTML(notice)}</p></section>` : ""}
    </div>`;
}

const storageKey = "bank-consumer-protection-review-v1";
let storedSnapshot;
function loadTasks() {
  try {
    let snapshot;
    let stored;
    const examples = window.BankCases.seedTasks();
    for (let attempt = 0; attempt < 3; attempt++) {
      snapshot = localStorage.getItem(storageKey);
      stored = JSON.parse(snapshot ?? "[]");
      if (!Array.isArray(stored)) throw new Error();
      const ids = new Set(stored.map(task => task.id));
      const missing = examples.filter(task => !ids.has(task.id));
      if (!missing.length) break;
      if (localStorage.getItem(storageKey) !== snapshot) {
        if (attempt === 2) throw new Error();
        continue;
      }
      stored.push(...missing);
      snapshot = JSON.stringify(stored);
      localStorage.setItem(storageKey, snapshot);
      break;
    }
    for (const task of stored) {
      const current = Review.latest(task);
      if (current?.status === "reviewing" && current.fullReview && Review.unresolvedHistory(current).length) {
        current.fullReview = false;
      }
    }
    tasks = stored;
    storedSnapshot = snapshot;
  } catch {
    report("无法读取历史任务。请检查浏览器存储权限或本地数据。", true);
  }
}

function change(operation, message) {
  if (!activeSession() || !["applicant", "reviewer"].includes(role)) return;
  try {
    const next = structuredClone(tasks);
    const result = operation(next);
    const serialized = JSON.stringify(next);
    try {
      if (localStorage.getItem(storageKey) !== storedSnapshot) {
        report("本地任务数据已变化。请刷新页面后重试。", true);
        return;
      }
      localStorage.setItem(storageKey, serialized);
      storedSnapshot = serialized;
    } catch {
      throw new Error("保存失败。请检查浏览器本地存储权限和可用空间。");
    }
    tasks = next;
    if (result) {
      detailOrigin = "materials";
      selectedId = result.id;
      versionNumber = undefined;
      editingId = undefined;
      view = "status";
    }
    render();
    report(message);
  } catch (error) {
    report(error.message, true);
  }
}

function changeReview(action, message, data) {
  change(next => {
    const task = next.find(item => item.id === selectedId);
    const version = versionNumber ? task?.versions.find(item => item.number === versionNumber) : task && Review.latest(task);
    Review.review(role, task, version, action, data);
  }, message);
}

async function startScreening(control) {
  const { task, version, current } = selection();
  if (!activeSession() || role !== "reviewer" || view !== "reviewDetail" || !task || !version || version !== current || version.status !== "submitted" || control.disabled) return;
  const message = "初筛已完成，请复核风险及全文。";
  const api = window.BankReviewAPI;
  if (!api?.enabled()) {
    changeReview("screen", message);
    return;
  }
  const currentRequest = () => control.isConnected && activeSession() && role === "reviewer" && view === "reviewDetail" &&
    selection().version === version && Review.latest(task) === version && version.status === "submitted";
  control.disabled = true;
  control.textContent = "审查中…";
  control.setAttribute("aria-busy", "true");
  report("正在调用审查 API。");
  try {
    const apiModel = api.model();
    const { title, text, scenario } = version;
    const apiFindings = await api.screen({ title, text, scenario });
    if (!currentRequest()) return;
    if (!Array.isArray(apiFindings)) throw new Error("API 未返回有效的审查结果，请重试。");
    changeReview("screen", message, { apiFindings, apiModel, apiReview: true });
  } catch (error) {
    if (currentRequest()) report(error.message || "API 审查失败，请重试。", true);
  } finally {
    if (control.isConnected) {
      control.disabled = false;
      control.textContent = "开始审查";
      control.removeAttribute("aria-busy");
    }
  }
}

function render() {
  if (!activeSession()) return;
  const account = window.BankUsers.find(accountName);
  document.querySelector("#account-name").textContent = account.name;
  document.querySelector("#account-avatar").textContent = account.avatar || account.name[0];
  const menuToggle = document.querySelector("#account-menu-toggle");
  menuToggle.setAttribute("aria-label", account.name + "的账号菜单");
  menuToggle.title = account.name;
  const points = document.querySelector("#account-points");
  const balance = window.BankCredits.balance(accountName);
  document.querySelector("#points-balance").textContent = balance;
  points.disabled = role !== "applicant";
  const pointsLabel = balance + " 积分" + (points.disabled ? "" : "，前往充值");
  points.setAttribute("aria-label", pointsLabel);
  points.title = pointsLabel;
  const reviewArea = role === "reviewer" ? "reviewDesk" : "materials";
  const navView = view === "status" ? detailOrigin : ({ submit: "materials", letters: "list", cases: reviewArea, caseDetail: reviewArea, reviewDetail: "reviewDesk" })[view] || view;
  document.querySelector("#page-name").textContent = ({home:"首页",materials:"发起送审",list:"我的送审",
    profile:"个人中心",reviewDesk: view === "reviewDetail" ? "材料审查详情" : "审查工作台", users:"账号管理",settings:"系统设置"})[navView];
  for (const nav of workbench.querySelectorAll("[data-view]")) {
    nav.hidden = !canNavigate(nav.dataset.view);
    nav.setAttribute("aria-current", nav.dataset.view === navView ? "page" : "false");
  }
  const settings = view === "settings" && role === "admin";
  content.innerHTML = settings ? window.BankReviewAPI.settingsPage() :
    ({ home: homePage, materials: () => reviewViews(submitPage()), profile: () => window.BankUsers.profilePage(accountName),
      cases: () => reviewViews(window.BankCases.listPage(), true), caseDetail: () => window.BankCases.detailPage(selectedCaseId),
      letters: () => window.BankLetters.page(role, visibleTasks()), users: () => window.BankUsers.page(),
      reviewDesk: () => window.BankReviewer.desk(tasks),
      reviewDetail: () => { const {task, version} = selection(); return task && version ? window.BankReviewer.detail(task, version) : window.BankReviewer.desk(tasks); },
      submit: submitPage, status: statusPage, list: listPage })[view]();
  const materialForm = content.querySelector("#material-form");
  if (materialForm) window.BankMaterialEditor.sync(materialForm, true);
  if (settings) window.BankReviewAPI.onSettingsRender?.();
  if (view !== "caseDetail") content.querySelector(":scope > h1")?.remove();
  if (view === "caseDetail" && caseOrigin !== "cases") {
    const back = content.querySelector("[data-case-back]");
    if (back) back.textContent = { home: "返回首页", list: "返回我的送审", reviewDesk: "返回审查工作台" }[caseOrigin];
  }
}

function canNavigate(next) {
  if (role === "reviewer") return ["reviewDesk", "reviewDetail"].includes(next);
  if (role === "admin") return ["users", "settings"].includes(next);
  return role === "applicant" && ["home", "materials", "letters", "list", "status", "submit", "profile", "cases", "caseDetail"].includes(next);
}

function navigate(next) {
  if (!activeSession() || !canNavigate(next)) return;
  view = next;
  report("");
  render();
}

workbench.querySelector("nav").addEventListener("click", event => {
  const next = event.target.closest("[data-view]")?.dataset.view;
  if (canNavigate(next)) {
    editingId = undefined;
    caseFormDraft = undefined;
    navigate(next);
  }
});

content.addEventListener("click", event => {
  const caseButton = event.target.closest("[data-case-open], [data-case-back]");
  if (caseButton?.hasAttribute("data-case-back")) {
    navigate(caseOrigin);
    return;
  }
  if (caseButton?.hasAttribute("data-case-open")) {
    caseOrigin = "cases";
    selectedCaseId = caseButton.value;
    navigate("caseDetail");
    return;
  }
  const control = event.target.closest("[data-action]") || event.target.closest("[data-dashboard-task]")?.querySelector("[data-action=open-task]");
  if (!control) return;
  const { action, value } = control.dataset;
  if (action === "start-review" && role === "applicant") {
    editingId = caseFormDraft = undefined;
    navigate("materials");
  }
  if (action === "case-library" && view !== "cases") {
    const form = content.querySelector("#material-form");
    if (form) caseFormDraft = Object.fromEntries(new FormData(form));
    navigate("cases");
  }
  if (action === "case-work" && view === "cases") {
    navigate(role === "reviewer" ? "reviewDesk" : "materials");
    const form = content.querySelector("#material-form");
    if (form && caseFormDraft) {
      for (const [key, saved] of Object.entries(caseFormDraft)) form.elements.namedItem(key).value = saved;
      window.BankMaterialEditor.sync(form, true);
      caseFormDraft = undefined;
    }
  }
  if (action === "sample" && role === "applicant") {
    const form = document.querySelector("#material-form");
    form.elements.title.value = value === "risk" ? "理财产品营销推广样例" : "理财产品风险披露样例";
    window.BankMaterialEditor.setText(form, value === "risk" ? sample : cleanSample);
    report("已载入演示样例。");
  }
  if (action === "open-list") navigate("list");
  if (action === "open-letters") navigate("letters");
  if (action === "open-issued-letter") {
    const task = visibleTasks().find(item => item.id === value);
    const version = task && issuedVersion(task);
    if (!version) return;
    selectedId = task.id;
    versionNumber = version.number;
    detailOrigin = role === "reviewer" ? "reviewDesk" : "list";
    navigate(role === "reviewer" ? "reviewDetail" : "status");
    const letter = content.querySelector("#task-letter");
    if (letter) {
      letter.tabIndex = -1;
      letter.focus({ preventScroll: true });
      letter.scrollIntoView({ block: "start" });
    }
  }
  if (action === "open-recharge" && role === "applicant") {
    navigate("profile");
    const creditSection = document.querySelector("#credit-section");
    creditSection?.scrollIntoView({ block: "start" });
    creditSection?.focus({ preventScroll: true });
  }
  if (action === "back-to-tasks") navigate(role === "reviewer" ? "reviewDesk" : "list");
  if (action === "open-task") {
    const task = visibleTasks().find(item => item.id === value);
    if (!task) return;
    if (task.caseId && role === "applicant") {
      selectedCaseId = task.caseId;
      caseOrigin = view;
      navigate("caseDetail");
      return;
    }
    detailOrigin = role === "reviewer" ? "reviewDesk" : "list";
    selectedId = value;
    versionNumber = undefined;
    navigate(role === "reviewer" ? "reviewDetail" : "status");
  }
  if (action === "edit" && role === "applicant") {
    editingId = selectedId;
    navigate("submit");
  }
  if (action === "locate") document.getElementById("hit-" + value)?.focus();
  if (action === "screen") startScreening(control);
  const messages = {
    return: "任务已退回申请人修改。",
    pass: "当前版本复核通过。"
  };
  if (Object.hasOwn(messages, action)) changeReview(action, messages[action]);
});

content.addEventListener("change", event => {
  if (event.target.id !== "version-select") return;
  versionNumber = Number(event.target.value);
  navigate(role === "reviewer" ? "reviewDetail" : "status");
  document.querySelector("#version-select").focus();
});

content.addEventListener("submit", event => {
  const form = event.target;
  if (form.id !== "material-form" && form.id !== "full-review" && form.dataset.risk === undefined) return;
  event.preventDefault();
  const data = new FormData(form);
  if (form.id === "material-form") {
    const screenLocally = !window.BankReviewAPI.enabled();
    const receipt = editingId ? "已重新送审" : "材料已提交";
    change(next => {
      const previous = editingId && next.find(task => task.id === editingId);
      if (editingId && (!previous || (previous.owner || "user") !== accountName)) throw new Error("只能重新提交本账号的材料。");
      const task = Review.submit(role, next, {
        title: data.get("title"), text: data.get("material"), richHTML: data.get("richHTML"), scenario: data.get("scenario"), department: data.get("department")
      }, editingId);
      task.owner = accountName;
      if (screenLocally) Review.review("reviewer", task, Review.latest(task), "screen");
      return task;
    }, receipt + (screenLocally ? "，已完成本地初筛，等待审查人员复核。" : "，等待审查人员启动 API 初筛。"));
  }
  if (form.id === "full-review") {
    changeReview("full", "已记录全文人工复核。", { confirmed: data.has("confirmed") });
  }
  if (form.dataset.risk !== undefined) {
    changeReview("risk", "已保存风险复核结果。", {
      index: Number(form.dataset.risk), status: data.get("decision"), reason: data.get("reason")
    });
  }
});
function clearLoginError() {
  loginError.hidden = true;
  loginError.textContent = "";
}

function storeSession(account) {
  try {
    if (account) sessionStorage.setItem(sessionKey, JSON.stringify({
      username: account.username, role: account.role, authVersion: account.authVersion ?? 0
    }));
    else sessionStorage.removeItem(sessionKey);
  } catch {
    // The active account remains available in this page when storage is disabled.
  }
}

function clearContext() {
  role = accountName = authVersion = view = selectedId = versionNumber = editingId = undefined;
  caseFormDraft = selectedCaseId = undefined;
  caseOrigin = "cases";
  tasks = [];
  storedSnapshot = undefined;
  content.replaceChildren();
  report("");
}

function enterWorkbench(account) {
  accountName = account.username;
  role = account.role;
  authVersion = account.authVersion ?? 0;
  view = {admin:"users", reviewer:"reviewDesk", applicant:"home"}[role];
  detailOrigin = role === "reviewer" ? "reviewDesk" : "list";
  workbench.dataset.portal = account.portal;
  for (const option of workbench.querySelectorAll("[data-portal-option]")) {
    option.setAttribute("aria-pressed", String(option.dataset.portalOption === workbench.dataset.portal));
  }
  document.querySelector("#identity").textContent = {applicant:"申请人", reviewer:"审查员", admin:"管理员"}[role];
  loginForm.reset();
  loginForm.elements.password.type = "password";
  clearLoginError();
  loginScreen.hidden = true;
  workbench.hidden = false;
  report("");
  loadTasks();
  render();
}

loginForm.addEventListener("input", clearLoginError);
loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  const submit = loginForm.querySelector("[type=submit]");
  if (submit.disabled) return;
  submit.disabled = true;
  submit.setAttribute("aria-busy", "true");
  const username = loginForm.elements.username.value.trim();
  const password = loginForm.elements.password.value;
  try {
    const account = await window.BankUsers.authenticate(username, password);
    if (!account || account.enabled === false) throw new Error("账号或密码错误，请重新输入。");
    storeSession(account);
    enterWorkbench(account);
  } catch (error) {
    loginError.textContent = error.message || "登录失败，请重试。";
    loginError.hidden = false;
    loginForm.elements.password.focus();
  } finally {
    submit.disabled = false;
    submit.removeAttribute("aria-busy");
  }
});

function signOut() {
  storeSession(null);
  clearContext();
  workbench.hidden = true;
  loginScreen.hidden = false;
  loginForm.reset();
  loginForm.elements.password.type = "password";
  clearLoginError();
  loginForm.elements.username.focus();
}
document.querySelector("#logout").addEventListener("click", signOut);

function requestLogin(username, message) {
  signOut();
  for (const [name, value] of Object.entries({ username, password: "" })) {
    const input = loginForm.elements.namedItem(name);
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  loginError.textContent = message;
  loginError.hidden = false;
  loginForm.elements.password.focus();
}

function activeSession() {
  if (!accountName) return false;
  const account = window.BankUsers.find(accountName);
  if (account && account.enabled !== false && account.role === role && (account.authVersion ?? 0) === authVersion) return true;
  requestLogin(accountName, "账号权限或密码已更新，请重新登录。");
  return false;
}

for (const eventType of ["click", "submit"]) {
  workbench.addEventListener(eventType, event => {
    if (activeSession()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
}
window.addEventListener("storage", () => { if (accountName) activeSession(); });

window.BankPortal = {
  refreshSession() {
    const account = accountName && window.BankUsers.find(accountName);
    if (!account || account.enabled === false || account.role !== role) return;
    authVersion = account.authVersion ?? 0;
    storeSession(account);
  },
  switchTo(target) {
    const presets = {user: "user", review: "reviewer", admin: "admin"};
    if (!activeSession() || !Object.hasOwn(presets, target) || target === workbench.dataset.portal) return;
    if (!Object.values(presets).includes(accountName)) {
      requestLogin(presets[target], "请输入目标账号的密码以切换工作端。");
      return;
    }
    const account = window.BankUsers.find(presets[target]);
    if (!account || account.enabled === false || account.portal !== target) {
      report("目标账号当前不可用。", true);
      return;
    }
    clearContext();
    storeSession(account);
    enterWorkbench(account);
    document.querySelector("#page-name").focus({ preventScroll: true });
  }
};

let savedAccount;
try {
  const saved = JSON.parse(sessionStorage.getItem(sessionKey) || "null");
  if (saved) {
    const account = window.BankUsers.find(saved.username);
    if (account && account.enabled !== false && account.role === saved.role && (account.authVersion ?? 0) === saved.authVersion) savedAccount = account;
    else storeSession(null);
  }
} catch {
  storeSession(null);
}
if (savedAccount) {
  enterWorkbench(savedAccount);
} else {
  workbench.hidden = true;
  loginScreen.hidden = false;
}
