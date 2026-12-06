(function bankCases() {
  "use strict";

  const examples = [
    {
      id: "redemption", title: "90 天持有期产品推介页", topic: "本金与收益承诺", department: "零售金融部",
      firstDate: "2026-11-24", finalDate: "2026-11-26",
      original: [
        "本期开放日介绍一款最短持有期为 90 天的净值型理财产品。",
        "份额持有满 90 天后可申请赎回，赎回时保证本金安全。",
        "我们向首次购买的客户承诺固定收益，按实际持有天数结算。",
        "产品有风险，投资须谨慎。"
      ],
      approved: [
        "本期开放日介绍一款最短持有期为 90 天的净值型理财产品。",
        "份额持有满 90 天后可按产品说明书约定申请赎回，赎回金额以适用的产品净值为准。",
        "本产品不保本，实际收益不确定，投资者可能损失本金。",
        "产品有风险，投资须谨慎。"
      ],
      notes: [
        { code: "R01", level: "高", title: "将赎回条件写成本金保障", quote: "赎回时保证本金安全", replacement: "赎回金额以适用的产品净值为准",
          basis: "持有期决定何时可申请赎回，投资者仍承担净值下跌造成的本金损失。",
          suggestion: "分开说明赎回条件与金额计算方式，删除本金安全承诺。" },
        { code: "R02", level: "高", title: "向首购客户承诺固定收益", quote: "向首次购买的客户承诺固定收益", replacement: "实际收益不确定，投资者可能损失本金",
          basis: "首购资格不会改变净值型产品的投资风险，按天结算也无法证明收益固定。",
          suggestion: "删去首购收益承诺，向所有客户披露收益波动和本金损失风险。" }
      ],
      opinion: "已核对推介页 V2。赎回金额改为按适用净值计算，首购固定收益承诺已删除，并已披露本金损失风险。本轮审查通过。"
    },
    {
      id: "performance", title: "月度运作回顾推文", topic: "历史业绩与数据口径", department: "财富管理部",
      firstDate: "2026-11-17", finalDate: "2026-11-19",
      original: [
        "本期月报回顾一款净值型理财产品的投资表现。",
        "过往业绩证明未来收益，您可以据此安排下月现金流。",
        "月报摘录写道：“累计增长 2.4%”。",
        "本文数据仅供阅读，产品有风险，投资须谨慎。"
      ],
      approved: [
        "本期月报回顾一款净值型理财产品的投资表现。",
        "过往业绩不代表未来表现，请勿将历史表现用作下月现金流预算。",
        "完整的历史净值、统计区间和计算说明请查阅正式运作报告。",
        "产品有风险，投资须谨慎。"
      ],
      notes: [
        { code: "R04", level: "高", title: "用过去表现预测未来收入", quote: "过往业绩证明未来收益", replacement: "过往业绩不代表未来表现",
          basis: "原句把历史数据当成未来收益的证据，又引导读者据此安排支出。",
          suggestion: "说明历史表现的适用范围，删除可据此预测现金流的暗示。" },
        { code: "M01", level: "中", title: "累计增长数字缺少统计口径", quote: "累计增长 2.4%", replacement: "完整的历史净值、统计区间和计算说明请查阅正式运作报告",
          basis: "推文未列统计起止日、数据来源和计算方式，读者无法判断这一数字对应哪个时段。",
          suggestion: "删除无法在本稿中核验的数字，引导读者查阅载明区间和口径的正式报告。" }
      ],
      opinion: "已核对月报推文 V2。稿件已说明过往业绩不代表未来表现，已删除缺少统计口径的增长数字，并引导读者查阅正式运作报告。本轮审查通过。"
    },
    {
      id: "disclosure", title: "手机银行申购活动页", topic: "绝对化宣传与风险披露", department: "数字渠道部",
      firstDate: "2026-11-10", finalDate: "2026-11-12",
      original: [
        "本周开放一款净值型理财产品，客户可通过手机银行了解申购安排。",
        "对于准备配置短期资金的客户，这款产品是同类产品中的唯一选择。",
        "本次开放时间为周一至周五，具体受理时间以产品说明书为准。",
        "点击“立即申购”即可提交订单。"
      ],
      approved: [
        "本周开放一款净值型理财产品，客户可通过手机银行了解申购安排。",
        "请结合自身的资金使用计划和风险承受能力选择产品。",
        "本次开放时间为周一至周五，具体受理时间以产品说明书为准。",
        "申购前请阅读产品说明书和风险揭示书，本产品净值可能下跌并导致本金损失。",
        "产品有风险，投资须谨慎。"
      ],
      notes: [
        { code: "R03", level: "中", title: "用绝对化用语替客户作选择", quote: "同类产品中的唯一选择", replacement: "结合自身的资金使用计划和风险承受能力选择产品",
          basis: "活动页没有界定同类产品的范围，也无法证明该产品适合所有短期资金安排。",
          suggestion: "删去排他性结论，提醒客户结合资金计划和风险承受能力作出选择。" },
        { code: "R05", level: "中", title: "申购入口缺少相邻的风险提示", quote: "点击“立即申购”即可提交订单", replacement: "申购前请阅读产品说明书和风险揭示书，本产品净值可能下跌并导致本金损失",
          basis: "原文从受理时间直接跳到下单，客户在申购前看不到本金损失风险。标注位置是需要补充披露的入口。",
          suggestion: "在提交订单前放置醒目的风险说明，并提示客户先阅读产品文件。" }
      ],
      opinion: "已核对活动页 V2。排他性宣传已删除，申购前已增加产品文件阅读提示和本金损失说明。本轮对送审文案的审查通过。"
    }
  ];

  function stamp(day, time) { return day + "T" + time + ":00+08:00"; }

  function locate(text, quote) {
    const start = text.indexOf(quote);
    if (start < 0) throw new Error("案例引文与版本正文不匹配。");
    return { start, end: start + quote.length };
  }

  function seedTasks() {
    return examples.map(item => {
      const text = item.original.join("\n");
      const updated = item.approved.join("\n");
      const shared = { title: item.title, department: item.department, scenario: Review.scenario,
        screened: true, screeningSource: "local", coverage: true };
      const originalRisks = item.notes.map(note => {
        const position = locate(text, note.quote);
        return { code: note.code, category: note.title, level: note.level, basis: note.basis,
          suggestion: note.suggestion, source: "synthetic", ...position, evidence: [position],
          status: "needsEdit", reason: note.suggestion };
      });
      const closedRisks = item.notes.map((note, index) => ({
        ...originalRisks[index], start: null, end: null, evidence: [], status: "passedRisk", reason: "已核对修改稿，整改完成。",
        carry: { number: 1, originNumber: 1, quote: note.quote, originQuote: note.quote, originQuotes: [note.quote],
          requirement: note.suggestion, current: { text: note.replacement, ...locate(updated, note.replacement), whole: false }, rehit: false }
      }));
      const letter = {
        versionNumber: 2, recipient: item.department, recipientAccount: "user",
        signer: "周宁", issuingUnit: "消费者权益保护部", issuedAt: stamp(item.finalDate, "16:30"), content: item.opinion
      };
      return { id: "DEMO-" + item.id.toUpperCase(), caseId: item.id, owner: "user", source: "synthetic", demo: true,
        versions: [
          { ...shared, number: 1, submittedAt: stamp(item.firstDate, "09:20"), text, status: "returned", fullReview: false, risks: originalRisks },
          { ...shared, number: 2, submittedAt: stamp(item.finalDate, "10:10"), text: updated, status: "passed", fullReview: true, risks: closedRisks, letter }
        ]
      };
    });
  }

  function listPage() {
    return `<section class="panel case-index" aria-label="审查案例"><p class="case-intro">三份模拟营销材料均已完成复核。打开案例可对照送审原文、逐条批注与通过稿。</p>
      <ul class="case-list">${examples.map(item => `<li><div><span class="case-sample">演示案例</span><span class="case-topic">${escapeHTML(item.topic)}</span>
        <h2>${escapeHTML(item.title)}</h2><p>${escapeHTML(item.department)} · ${item.notes.length} 条批注 · ${escapeHTML(item.finalDate)} 通过</p></div>
        <button type="button" class="secondary" data-case-open value="${escapeHTML(item.id)}">查看案例</button></li>`).join("")}</ul></section>`;
  }

  function reference(code) {
    const ref = Review.policyReference?.(code);
    return ref && /^https:\/\//i.test(ref.url)
      ? `<p class="case-source"><a href="${escapeHTML(ref.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(ref.title)}</a></p>` : "";
  }

  function materialBody(item, approved) {
    const lines = approved ? item.approved : item.original;
    return lines.map(line => {
      const spans = item.notes.map((note, index) => {
        const snippet = approved ? note.replacement : note.quote;
        return { index, snippet, start: line.indexOf(snippet) };
      }).filter(hit => hit.start >= 0).sort((left, right) => left.start - right.start);
      let cursor = 0;
      let html = "";
      for (const hit of spans) {
        const number = hit.index + 1;
        html += escapeHTML(line.slice(cursor, hit.start)) + `<a href="#case-note-${number}" id="case-mark-${number}" class="case-mark" data-case-mark="${number}"
          aria-label="批注 ${number}，${escapeHTML(hit.snippet)}" aria-controls="case-note-${number}">${escapeHTML(hit.snippet)}<sup aria-hidden="true">${number}</sup></a>`;
        cursor = hit.start + hit.snippet.length;
      }
      return `<p>${html}${escapeHTML(line.slice(cursor))}</p>`;
    }).join("");
  }

  function notesList(item, approved) {
    return item.notes.map((note, index) => {
      const number = index + 1;
      return `<li class="case-note"><h3><button type="button" class="case-note-title" id="case-note-${number}" data-case-note="${number}"
        aria-label="定位${approved ? "通过稿" : "原文"}第 ${number} 处，${escapeHTML(note.title)}" aria-controls="case-mark-${number}">
        <span aria-hidden="true">${number}</span>${escapeHTML(note.title)}</button></h3>
        <p>${escapeHTML(note.basis)}</p><p><strong>修改要求</strong>　${escapeHTML(note.suggestion)}</p>
        ${approved ? `<p class="case-resolution"><strong>已修改</strong>　${escapeHTML(note.replacement)}</p>` : ""}
        ${reference(note.code)}</li>`;
    }).join("");
  }

  function detailPage(id, mode = "original") {
    const item = examples.find(example => example.id === id);
    if (!item) return `<section class="panel"><p>没有找到这个案例。</p><button type="button" class="secondary" data-case-back>返回案例库</button></section>`;
    const approved = mode === "approved";
    return `<div class="case-detail" data-case-id="${escapeHTML(id)}">
      <div class="case-toolbar"><button type="button" class="secondary" data-case-back>返回案例库</button>
      <span class="case-sample">演示案例</span></div>
      <section class="panel case-summary"><div><h2>${escapeHTML(item.title)}</h2>
      <p>${escapeHTML(item.department)} · ${escapeHTML(item.topic)}</p></div>
      <div class="case-switcher" role="group" aria-label="材料版本">
        <button type="button" data-case-mode="original" aria-pressed="${!approved}">送审原文 V1</button>
        <button type="button" data-case-mode="approved" aria-pressed="${approved}">通过稿 V2</button></div></section>
      <div class="case-reading"><article class="panel case-material"><h2>${approved ? "通过稿 V2" : "送审原文 V1"}</h2>
        ${materialBody(item, approved)}</article><section class="panel case-comments"><h2>${approved ? "整改复核" : "审查批注"}</h2>
        <ol>${notesList(item, approved)}</ol></section></div>
      <section class="panel case-final"><h2>最终审查意见</h2><p>${escapeHTML(item.opinion)}</p>
        <p class="case-letter-meta">消费者权益保护部 · 周宁　${escapeHTML(item.finalDate)} 签发至${escapeHTML(item.department)}</p></section></div>`;
  }

  document.addEventListener("click", event => {
    const control = event.target.closest("#content [data-case-mode], #content [data-case-note], #content [data-case-mark]");
    if (!control) return;
    const detail = control.closest(".case-detail");
    if (!detail) return;
    event.preventDefault();
    const mode = control.dataset.caseMode;
    if (mode === "approved" || mode === "original") {
      if (control.getAttribute("aria-pressed") === "true") return;
      const label = detail.querySelector("[data-case-back]").textContent;
      detail.outerHTML = detailPage(detail.dataset.caseId, mode);
      const updated = document.querySelector("#content .case-detail");
      updated.querySelector("[data-case-back]").textContent = label;
      updated.querySelector(`[data-case-mode="${mode}"]`).focus({ preventScroll: true });
      return;
    }
    const fromMark = control.hasAttribute("data-case-mark");
    const number = fromMark ? control.dataset.caseMark : control.dataset.caseNote;
    for (const element of detail.querySelectorAll("[data-case-note], [data-case-mark]")) {
      const active = (element.dataset.caseMark || element.dataset.caseNote) === number;
      element.classList.toggle("case-active", active);
      element.closest(".case-note")?.classList.toggle("case-active", active);
    }
    const target = detail.querySelector(`#case-${fromMark ? "note" : "mark"}-${Number(number)}`);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest", inline: "nearest" });
  });

  window.BankCases = { listPage, detailPage, seedTasks };
})();

