(function bankLetters() {
  "use strict";

  const closedStatuses = ["returned", "passed"];
  const applicantLogin = "user";
  function reviewerName() {
    return document.getElementById("account-name")?.textContent?.trim() || "周宁";
  }

  function recipientFor(task, version) {
    return version.department || task.department || "";
  }

  function recipientAccountFor(task) {
    return task.owner || task.applicantAccount || applicantLogin;
  }

  function canRead(activeRole, task, letter) {
    return Boolean(letter) && (activeRole === "reviewer" ||
      (activeRole === "applicant" && (letter.recipientAccount || recipientAccountFor(task)) ===
        (typeof currentUserName === "function" ? currentUserName() : applicantLogin)));
  }

  function opinionText(version) {
    const returned = version.status === "returned";
    const introduction = returned
      ? `经复核，《${version.title}》（V${version.number}）需修改后重新送审。`
      : `经复核，《${version.title}》（V${version.number}）通过本轮审查。`;
    const comments = Review.shownRisks(version)
      .filter(risk => returned ? risk.status === "needsEdit" : risk.status === "passedRisk")
      .map((risk, index) => {
        const quotes = Review.evidenceFor(version, risk).map(hit => version.text.slice(hit.start, hit.end)).filter(Boolean);
        const unique = [...new Set(quotes)];
        const lines = [`${index + 1}. ${risk.category}${unique.length ? `（${unique.map(quote => `“${quote}”`).join("、")}）` : ""}`];
        if (risk.basis) lines.push(`依据：${risk.basis}`);
        const reference = Review.policyReference(risk.code);
        if (reference) lines.push(`法规参考：${reference.title}`);
        const recommendation = risk.reason || (returned ? risk.suggestion : "");
        if (recommendation) lines.push(`${returned ? "整改要求" : "复核说明"}：${recommendation}`);
        return lines.join("\n");
      });
    return [introduction, ...comments].join("\n\n");
  }

  function issuedLetter(task, version) {
    const letter = version.letter;
    return `<article class="issued-letter"><h3>审查意见书</h3>
      <dl class="letter-metadata"><div><dt>材料</dt><dd>${escapeHTML(version.title)} · V${escapeHTML(letter.versionNumber)}</dd></div>
      <div><dt>收件部门</dt><dd>${escapeHTML(letter.recipient)}</dd></div>
      ${letter.issuingUnit ? `<div><dt>出具部门</dt><dd>${escapeHTML(letter.issuingUnit)}</dd></div>` : ""}
      <div><dt>签发人</dt><dd>${escapeHTML(letter.signer)}</dd></div>
      <div><dt>签发时间</dt><dd><time datetime="${escapeHTML(letter.issuedAt)}">${escapeHTML(date(letter.issuedAt))}</time></dd></div></dl>
      <pre class="letter-body">${escapeHTML(letter.content)}</pre></article>`;
  }

  function attributes(task, version) {
    return `data-letter-task="${escapeHTML(task.id)}" data-letter-version="${escapeHTML(version.number)}"`;
  }

  function taskSection(activeRole, task, version) {
    if (canRead(activeRole, task, version.letter)) {
      return `<section class="panel" id="task-letter">${issuedLetter(task, version)}</section>`;
    }
    if (activeRole !== "reviewer" || version !== Review.latest(task)) return "";
    if (version.status === "reviewing") {
      return `<section class="panel"><details class="manual-opinion"><summary>手工补充意见</summary>
        <form data-letter-manual ${attributes(task, version)}>
          <label>引用原文（可选）<textarea name="quote" rows="2" maxlength="20000" placeholder="粘贴需要修改的原文"></textarea></label>
          <label>发现的问题及依据<textarea name="basis" rows="2" required maxlength="2000"></textarea></label>
          <label>修改建议<textarea name="suggestion" rows="2" required maxlength="2000"></textarea></label>
          <button type="submit">添加人工意见</button>
        </form></details></section>`;
    }
    if (!closedStatuses.includes(version.status)) return "";
    const department = recipientFor(task, version);
    const draft = version.letterDraft;
    return `<section class="panel" id="task-letter"><h2>出具审查意见书</h2>
      <form data-letter-editor ${attributes(task, version)}>
        <label>收件部门<input name="recipient" maxlength="100" required ${department ? "readonly" : ""}
          value="${escapeHTML(department || draft?.recipient || "")}" placeholder="填写申请部门名称"></label>
        <label>审查意见正文<textarea rows="8" name="content" required>${escapeHTML(draft?.content ?? opinionText(version))}</textarea></label>
        <p class="letter-byline">出具部门 · ${escapeHTML(window.BankReviewAPI?.issuingUnit?.() || "消费者权益保护部")}　签发人 · ${escapeHTML(reviewerName())}${draft?.updatedAt ? `　上次保存 · ${escapeHTML(date(draft.updatedAt))}` : ""}</p>
        <div class="actions"><button type="submit" name="intent" value="save" class="secondary">保存草稿</button>
        <button type="submit" name="intent" value="issue">签发至申请部门</button></div>
      </form></section>`;
  }

  function page(activeRole, visibleTasks) {
    if (!["applicant", "reviewer"].includes(activeRole)) return "";
    const issued = [];
    const pending = [];
    for (const task of visibleTasks) {
      for (const version of task.versions) {
        if (canRead(activeRole, task, version.letter)) issued.push({ task, version });
        else if (activeRole === "reviewer" && version === Review.latest(task) && closedStatuses.includes(version.status)) {
          pending.push({ task, version });
        }
      }
    }
    issued.sort((left, right) => right.version.letter.issuedAt.localeCompare(left.version.letter.issuedAt));
    const drafts = pending.map(({ task, version }) => `<li class="letter-list-row"><div>
      <strong>${escapeHTML(version.title)} · V${escapeHTML(version.number)}</strong>
      <p>${escapeHTML(recipientFor(task, version) || "待填写收件部门")} · ${version.letterDraft ? "已存草稿" : "待起草"}</p></div>
      <button class="secondary" type="button" data-letter-edit ${attributes(task, version)}>编辑意见书</button></li>`).join("");
    const records = issued.map(({ task, version }) => `<details class="letter-list-record"><summary>
      <strong>${escapeHTML(version.title)} · V${escapeHTML(version.number)}</strong>
      <span>${escapeHTML(version.letter.recipient)} · ${escapeHTML(date(version.letter.issuedAt))}</span></summary>
      ${issuedLetter(task, version)}</details>`).join("");
    return `<h1>审查意见书</h1>${drafts ? `<section class="panel"><h2>待签发</h2><ul class="letter-index">${drafts}</ul></section>` : ""}
      <section class="panel"><h2>${activeRole === "applicant" ? "已收到" : "已签发"}</h2>
      ${records || `<p>${activeRole === "applicant" ? "暂无收到的审查意见书。" : "暂无已签发的审查意见书。"}</p>`}</section>`;
  }

  function currentVersion(allTasks, element) {
    const task = allTasks.find(item => item.id === element.dataset.letterTask);
    const version = task && Review.latest(task);
    if (role !== "reviewer" || view !== "status" || !version || selectedId !== task.id ||
        Number(element.dataset.letterVersion) !== version.number ||
        (versionNumber !== undefined && versionNumber !== version.number)) {
      throw new Error("请选择当前版本并使用管理端操作。");
    }
    return { task, version };
  }

  function addManual(task, version, data) {
    if (version.status !== "reviewing") throw new Error("仅能在人工复核中补充意见。");
    const quote = String(data.get("quote") || "").trim();
    const basis = String(data.get("basis") || "").trim();
    const suggestion = String(data.get("suggestion") || "").trim();
    if (!basis || !suggestion || basis.length > 2000 || suggestion.length > 2000) {
      throw new Error("请填写问题依据及修改建议，每项不超过 2000 字。");
    }
    const start = quote ? version.text.indexOf(quote) : null;
    if (start === -1) throw new Error("未在本版材料中找到引用原文，请核对或留空。");
    const used = new Set(task.versions.flatMap(item => item.risks.map(risk => risk.code)));
    let sequence = 1;
    while (used.has("M" + String(sequence).padStart(2, "0"))) sequence++;
    const end = start === null ? null : start + quote.length;
    version.risks.push({
      code: "M" + String(sequence).padStart(2, "0"), category: "人工补充意见", level: "中", source: "manual",
      basis, suggestion, status: "pending", reason: "", start, end,
      evidence: start === null ? [] : [{ start, end }]
    });
    version.fullReview = false;
  }

  function saveLetter(task, version, data, issue) {
    if (!closedStatuses.includes(version.status)) throw new Error("请先完成此版本的退回或通过决定。");
    if (version.letter) throw new Error("本版意见书已签发。");
    const content = String(data.get("content") || "").trim();
    const recipient = recipientFor(task, version) || String(data.get("recipient") || "").trim();
    if (!recipient || recipient.length > 100 || !content) throw new Error("请填写收件部门与审查意见正文。");
    const timestamp = new Date().toISOString();
    if (issue) {
      version.letter = {
        versionNumber: version.number, recipient, recipientAccount: recipientAccountFor(task),
        content, signer: reviewerName(), issuingUnit: window.BankReviewAPI?.issuingUnit?.() || "消费者权益保护部", issuedAt: timestamp
      };
      delete version.letterDraft;
    } else {
      version.letterDraft = { content, recipient, updatedAt: timestamp };
    }
  }

  document.addEventListener("submit", event => {
    const form = event.target;
    if (!form.matches("#content [data-letter-manual], #content [data-letter-editor]")) return;
    event.preventDefault();
    const data = new FormData(form);
    const manual = form.hasAttribute("data-letter-manual");
    const issue = !manual && event.submitter?.value === "issue";
    change(next => {
      const { task, version } = currentVersion(next, form);
      if (manual) addManual(task, version, data);
      else saveLetter(task, version, data, issue);
    }, manual ? "已添加人工意见，请记录复核结论。" : issue ? "审查意见书已签发至申请部门。" : "意见书草稿已保存。");
  });

  document.addEventListener("click", event => {
    const control = event.target.closest("#content [data-letter-edit]");
    if (!control || role !== "reviewer") return;
    selectedId = control.dataset.letterTask;
    versionNumber = Number(control.dataset.letterVersion);
    navigate("status");
    document.querySelector("#task-letter textarea[name=content]")?.focus();
  });

  window.BankLetters = { page, taskSection };
})();

