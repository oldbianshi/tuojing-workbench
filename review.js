"use strict";
const Review = (() => {
  const scenario = "非保本理财产品网络营销";
  const salesPolicy = "https://www.mofcom.gov.cn/zcfb/zgdwjjmywg/art/2021/art_7b56aba06734491789d5e360eb0ce0c4.html";
  const bankPolicy = "https://www.nfra.gov.cn/cn/view/pages/governmentDetail.html?docId=268592&generaltype=1";
  function policyReference(code) {
    if (["R01","R02","R05"].includes(code)) return {title:"《商业银行理财业务监督管理办法》第二十六条",url:bankPolicy};
    if (["R03","R04"].includes(code)) return {title:"《理财公司理财产品销售管理暂行办法》第二十五条第（二）项",url:salesPolicy};
    return null;
  }
  const rules = [
    ["R01", "疑似保本承诺", "高", /(?:承诺|保证|确保)\s*(?:本金安全|保本)|本金(?:无风险|零风险)|100%\s*保本|(?:补足|补齐|赔付)本金/g,
      "检查营销材料是否对本金作出确定性承诺。", "删除保本承诺，清楚说明产品为非保本理财。"],
    ["R02", "疑似保证收益", "高", /(?:承诺|保证|确保)\s*(?:固定)?(?:收益|回报)|稳赚不赔/g,
      "检查营销材料是否承诺确定收益。", "删除收益保证，明确收益存在不确定性。"],
    ["R03", "疑似绝对化宣传", "中", /全网最佳|行业第一|(?:全网|市场)最低|唯一选择/g,
      "检查缺乏适用范围和支持证据的绝对化表述。", "删除绝对化用语，使用可核验的客观描述。"],
    ["R04", "疑似以历史业绩承诺未来收益", "高", /(?:历史业绩|过往业绩)[^。！？；\n]{0,20}(?:证明|保证|确保|预示)[^。！？；\n]{0,12}(?:未来收益|未来回报)/g,
      "检查是否用历史业绩推导确定的未来收益。", "去除推导性承诺，说明历史业绩无法预示未来表现。"],
    ["R05", "风险提示缺失或待核验", "中", null,
      "检查是否发现可识别的风险提示。提示是否充分由审查员判断。", "核验全文及实际展示的风险提示，补充醒目的风险披露。"]
  ];

  function screen(text) {
    return rules.flatMap(([code, category, level, pattern, basis, suggestion]) => {
      const details = { code, category, level, basis, suggestion, status: "pending", reason: "" };
      if (!pattern) {
        return /产品有风险[，,、；;\s]*投资须谨慎/.test(text) ? [] : [{ ...details, start: null, end: null }];
      }
      const matches = Array.from(text.matchAll(pattern)).filter(match =>
        !/(?:不|未|不会|不得|不能|无法|并非|不作|禁止)\s*$/.test(text.slice(Math.max(0,match.index-6),match.index)));
      return matches.map(match => ({
        ...details, start: match.index, end: match.index + match[0].length
      }));
    });
  }

  const labels = {
    submitted: "待初筛", reviewing: "人工复核中", returned: "已退回待修改", passed: "复核通过",
    pending: "待复核", falsePositive: "确认误报", needsEdit: "确认存在、需要修改", passedRisk: "复核通过"
  };
  const latest = task => task.versions.at(-1);
  const handled = risk => ["falsePositive", "passedRisk"].includes(risk.status);

  function requireCondition(condition, message) {
    if (!condition) throw new Error(message);
  }

  function submit(role, tasks, input, editingId) {
    requireCondition(role === "applicant", "仅申请人可以提交材料。");
    const title = input.title.trim();
    const text = input.text.trim();
    const rich = input.richHTML && globalThis.BankMaterialEditor?.normalize(input.richHTML);
    const richHTML = rich && rich.text === text ? rich.html : "";
    const department = String(input.department || "").trim();
    requireCondition(department.length > 0 && department.length <= 60, "请填写 1 至 60 字的申请部门。");
    requireCondition(title && title.length <= 100, "请输入 1 至 100 字的材料名称。");
    requireCondition(text && text.length <= 20000, "请输入 1 至 20000 字的营销文案。");
    requireCondition(input.scenario === scenario, "请选择支持的审查场景。");
    const task = editingId ? tasks.find(item => item.id === editingId) : {
      id: "CP-" + globalThis.crypto.randomUUID().toUpperCase(),
      versions: []
    };
    const previous = task && latest(task);
    if (editingId) {
      requireCondition(previous?.status === "returned", "仅可重新送审已退回的任务。");
      const priorHTML = globalThis.BankMaterialEditor?.annotated(previous) || "";
      requireCondition(previous.text !== text || (richHTML && richHTML !== priorHTML), "请修改营销文案后重新送审。");
    }
    task.versions.push({
      number: task.versions.length + 1, title, text, department, scenario, ...(richHTML ? { richHTML } : {}),
      submittedAt: new Date().toISOString(), status: "submitted",
      screened: false, coverage: false, fullReview: false, risks: inherit(previous, text)
    });
    if (!editingId) tasks.unshift(task);
    return task;
  }

  function correspondingText(before, after, start) {
    if (start === null || start === undefined) return { text: after, whole: true };
    const clauses = text => Array.from(text.matchAll(/[^，,。！？；\n]+/g));
    const oldClauses = clauses(before);
    const newClauses = clauses(after);
    const index = oldClauses.findIndex(part => start >= part.index && start < part.index + part[0].length);
    if (index < 0 || !newClauses.length) return { text: after, whole: true };
    if (oldClauses.length !== newClauses.length && index !== 0) return { text: after, whole: true };
    const part = newClauses[index];
    return { text: part[0], start: part.index, end: part.index + part[0].length, whole: false };
  }

  function inherit(previous, text) {
    return (previous?.risks ?? []).filter(risk => risk.status !== "falsePositive" &&
      (risk.status === "needsEdit" || (risk.carry && !handled(risk)))).map(risk => inheritedRisk(previous, risk, text));
  }

  function inheritedRisk(previous, risk, text) {
    const quote = risk.start == null ? "" : previous.text.slice(risk.start, risk.end);
    return {
      ...risk, start: null, end: null, evidence: [], status: "pending", reason: "",
      carry: {
        number: previous.number, quote, requirement: risk.status === "needsEdit" ? risk.reason : "",
        originQuotes: risk.carry?.originQuotes ?? (risk.carry ? [risk.carry.originQuote ?? risk.carry.quote] :
          previous.risks.filter(item => item.code === risk.code).flatMap(item =>
            evidenceFor(previous, item).filter(hit => hit.start !== null).map(hit => previous.text.slice(hit.start, hit.end)))),
        originNumber: risk.carry?.originNumber ?? risk.carry?.number ?? previous.number,
        originQuote: risk.carry?.originQuote ?? risk.carry?.quote ?? quote,
        current: correspondingText(previous.text, text, risk.start ?? risk.carry?.current?.start)
      }
    };
  }

  function shownRisks(version) {
    const risks = version?.risks ?? [];
    const byCode = new Map();
    const priority = risk => (risk.carry ? 3 : 0) + (risk.status === "needsEdit" ? 2 : risk.status === "pending" ? 1 : 0);
    for (const risk of risks) {
      const current = byCode.get(risk.code);
      if (!current || priority(risk) > priority(current)) byCode.set(risk.code, risk);
    }
    return [...byCode.values()];
  }

  function unresolvedHistory(version) {
    const risks = version?.risks ?? [];
    const historical = new Set(risks.filter(risk => risk.carry).map(risk => risk.code));
    return shownRisks(version).filter(risk => historical.has(risk.code) &&
      (!handled(risk) || risks.some(item => item.code === risk.code && item.status === "needsEdit")));
  }

  function evidenceFor(version, risk) {
    const records = version.risks.filter(item => item.code === risk.code);
    return records.flatMap(item => item.evidence ?? (item.start !== null ? [{ start: item.start, end: item.end }] : []))
      .filter((hit, index, hits) => hits.findIndex(item => item.start === hit.start && item.end === hit.end) === index);
  }

  function reconcile(hits, carried, previous, text) {
    const byCode = new Map();
    for (const hit of hits) {
      if (!byCode.has(hit.code)) byCode.set(hit.code, []);
      byCode.get(hit.code).push(hit);
    }
    const oldByCode = new Map();
    for (const risk of previous?.risks ?? []) {
      if (!oldByCode.has(risk.code) || risk.carry) oldByCode.set(risk.code, risk);
    }
    const historical = new Map();
    for (const risk of carried) if (!historical.has(risk.code)) historical.set(risk.code, risk);
    const fresh = [];
    for (const [code, matches] of byCode) {
      const first = matches[0];
      const evidence = matches.map(({ start, end }) => ({ start, end }));
      const old = oldByCode.get(code);
      const carry = historical.get(code) ?? (old && inheritedRisk(previous, old, text));
      if (carry) {
        Object.assign(carry, { start: first.start, end: first.end, evidence });
        carry.carry.rehit = true;
        if (first.start !== null) {
          carry.carry.current = { text: text.slice(first.start, first.end), start: first.start, end: first.end };
        }
        historical.set(code, carry);
      } else {
        fresh.push({ ...first, evidence });
      }
    }
    return [...fresh, ...historical.values()];
  }

  function apiRisks(findings, text) {
    requireCondition(Array.isArray(findings), "审查接口未返回有效结果。");
    return findings.map(finding => {
      const {category,level,basis,suggestion,quote} = finding;
      const start = quote ? text.indexOf(quote) : null;
      requireCondition(start !== -1, "接口意见的引用与材料不符。");
      let hash = 2166136261;
      for (const ch of category + "|" + quote + "|" + basis) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
      return {code:"A" + (hash >>> 0).toString(36).toUpperCase(),category,level,basis,suggestion,
        start,end:start === null ? null : start + quote.length,status:"pending",reason:""};
    });
  }

  function review(role, task, version, action, data = {}) {
    requireCondition(role === "reviewer", "仅审查员可以执行此操作。");
    requireCondition(task && version && latest(task) === version, "请选择当前材料版本。");
    if (action === "screen") {
      requireCondition(version.status === "submitted", "当前状态不支持开始审查。");
      const carried = version.risks.filter(risk => risk.carry);
      const previous = task.versions.at(-2);
      const hits = data.apiReview ? apiRisks(data.apiFindings, version.text) : screen(version.text);
      const risks = reconcile(hits, carried.length ? carried : inherit(previous, version.text), previous, version.text);
      Object.assign(version, { risks, status: "reviewing", screened: true, screeningSource:data.apiReview ? "api" : "local", apiModel:data.apiModel || "",
        coverage: version.scenario === scenario && Boolean(version.text.trim()) });
      return;
    }
    requireCondition(version.status === "reviewing", "当前版本无法修改复核结果。");
    if (action === "risk") {
      const risk = version.risks[data.index];
      requireCondition(risk?.status === "pending", "该风险已记录复核结论。");
      requireCondition(["falsePositive", "needsEdit", "passedRisk"].includes(data.status), "请选择风险复核结论。");
      requireCondition(data.status !== "passedRisk" || risk.carry, "当前版本初筛发现的风险须确认误报或退回修改。");
      requireCondition(!risk.carry || data.status !== "falsePositive", "历史整改项须选择复核通过或确认存在、需要修改。");
      const reason = data.reason.trim();
      requireCondition(data.status !== "falsePositive" || reason, "确认误报必须填写原因。");
      Object.assign(risk, { status: data.status, reason });
    }
    if (action === "full") {
      requireCondition(data.confirmed, "请勾选全文人工复核确认。");
      const remaining = unresolvedHistory(version).length;
      requireCondition(remaining === 0, `尚有 ${remaining} 项历史整改待复核或需继续修改，无法确认全文复核。`);
      version.fullReview = true;
    }
    if (action === "pass") {
      const reasons = draftBlockers(role, task, version);
      requireCondition(reasons.length === 0, reasons.join(" "));
      version.status = "passed";
    }
    if (action === "return") {
      requireCondition(version.risks.some(risk => risk.status === "needsEdit"), "请先确认至少一项需要修改的风险。");
      version.status = "returned";
    }
  }

  function draftBlockers(role, task, version) {
    const reasons = [];
    if (role !== "reviewer") reasons.push("仅审查员可以生成草稿。");
    if (!task || !version || latest(task) !== version || !["reviewing", "passed"].includes(version.status)) {
      reasons.push("请选择处于人工复核中或已复核通过的当前版本。");
    }
    if (!version?.screened) reasons.push("尚未成功完成材料初筛。");
    if (!version?.coverage) reasons.push("材料覆盖不足，需完成固定场景下所提交的全部纯文本文案初筛。");
    if (!version?.fullReview) reasons.push("尚未完成全文人工复核。");
    const history = unresolvedHistory(version);
    const historicalNeedsEdit = history.filter(risk => version.risks.some(item =>
      item.code === risk.code && item.status === "needsEdit")).length;
    const historicalPending = history.length - historicalNeedsEdit;
    if (historicalPending) reasons.push(`还有 ${historicalPending} 项历史整改项待复核。`);
    if (historicalNeedsEdit) reasons.push(`还有 ${historicalNeedsEdit} 项历史整改项需要修改并重新送审。`);
    const fresh = shownRisks(version).filter(risk => !risk.carry);
    const needsEdit = fresh.filter(risk => risk.status === "needsEdit").length;
    const pending = fresh.filter(risk => !handled(risk) && risk.status !== "needsEdit").length;
    if (pending) reasons.push(`还有 ${pending} 项本轮新发现风险待复核。`);
    if (needsEdit) reasons.push(`还有 ${needsEdit} 项本轮新发现风险需要修改并重新送审。`);
    return reasons;
  }

  function generate(role, task, version) {
    const reasons = draftBlockers(role, task, version);
    requireCondition(reasons.length === 0, reasons.join(" "));
    requireCondition(version.status === "passed", "请先完成版本复核通过操作。");
    version.draftAt ??= new Date().toISOString();
  }

  return { scenario, screen, labels, latest, handled, shownRisks, unresolvedHistory, evidenceFor, submit, review, draftBlockers, generate, policyReference };
})();
if (typeof module !== "undefined") module.exports = Review;
