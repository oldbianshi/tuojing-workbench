(function () {
  "use strict";
  const h = value => escapeHTML(value);
  const stamp = value => value ? date(value) : "—";
  const reviewer = () => window.BankUsers.find(currentUserName())?.name || currentUserName();
  const unit = () => window.BankUsers.find(currentUserName())?.department || window.BankReviewAPI?.issuingUnit?.() || "消费者权益保护部";
  const previewKey = (task, version) => JSON.stringify([currentUserName(), task.id, version.number]);
  const drafts = new Map();
  const activeNote = new Map();

  function desk(tasks) {
    if (role !== "reviewer") return "";
    const pending = [], issued = [];
    for (const task of tasks) {
      const current = Review.latest(task);
      if (current && !current.letter) pending.push({task, version: current});
      for (const version of task.versions) {
        if (version.letter) issued.push({task, version});
      }
    }
    function queue(title, items, signed) {
      const time = v => signed ? v.letter.issuedAt : v.submittedAt;
      items.sort((a,b) => Date.parse(time(b.version)) - Date.parse(time(a.version)));
      const rows = items.map(({task,version:v}) => `<tr><td><strong>${h(v.title)}</strong><span class="rv-sub">V${h(v.number)}</span></td><td>${h(v.department || task.department || v.letter?.recipient || "—")}</td><td>${h(stamp(v.submittedAt))}</td><td><button type="button" class="secondary" data-rv-open="${h(task.id)}" data-rv-version="${h(v.number)}">${signed ? "查看意见" : "开始审查"}</button></td></tr>`).join("");
      return `<section class="panel rv-queue"><h2>${title} <span class="rv-count">${items.length}</span></h2>${rows ? `<div class="table-wrap"><table><thead><tr><th>材料名称</th><th>申请部门</th><th>提交时间</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p>暂无${signed ? "已出具意见" : "待审查材料"}</p>`}</section>`;
    }
    return `<div class="rv-desk">${queue("待审查",pending,false)}${queue("已出具意见",issued,true)}</div>`;
  }

  function evidence(v,risk) {
    const raw = risk.evidence ?? [risk];
    const hits = raw.filter(p => Number.isInteger(p.start) && Number.isInteger(p.end) && p.start >= 0 && p.end > p.start && p.end <= v.text.length);
    const current = risk.carry?.current;
    if (!hits.length && current && !current.whole && Number.isInteger(current.start) && current.end > current.start && v.text.slice(current.start,current.end) === current.text) return [current];
    return hits;
  }
  function annotated(v) {
    // Split overlapping ranges at each boundary so every character appears exactly once.
    const changes = new Map();
    function at(pos,index,delta) {
      if (!changes.has(pos)) changes.set(pos,[]);
      changes.get(pos).push([index,delta]);
    }
    v.risks.forEach((risk,i) => evidence(v,risk).forEach(hit => { at(hit.start,i,1); at(hit.end,i,-1); }));
    const active = new Map(), ranges = [];
    let cursor = 0, html = "";
    for (const pos of [...changes.keys()].sort((a,b)=>a-b)) {
      const chars = h(v.text.slice(cursor,pos));
      const ids = [...active.keys()].sort((a,b)=>a-b);
      if(ids.length && pos>cursor) ranges.push({start:cursor,end:pos,id:"rv-hit-"+ranges.length,indices:ids});
      html += ids.length ? `<button type="button" class="rv-mark" data-rv-mark="${ids.join(" ")}" aria-controls="rv-note-${ids[0]}">${chars}<sup>${ids.map(i=>i+1).join("、")}</sup></button>` : chars;
      for (const [index,delta] of changes.get(pos)) {
        const count = (active.get(index) || 0) + delta;
        if (count) active.set(index,count); else active.delete(index);
      }
      cursor = pos;
    }
    if (!window.BankMaterialEditor?.annotated) return html + h(v.text.slice(cursor));
    const fragment=document.createElement("template");
    fragment.innerHTML=window.BankMaterialEditor.annotated(v,ranges);
    const piecesByRange=new Map();
    for(const piece of fragment.content.querySelectorAll("[data-material-hit]")) {
      const id=piece.dataset.materialHit;
      if(!piecesByRange.has(id)) piecesByRange.set(id,[]);
      piecesByRange.get(id).push(piece);
    }
    for(const r of ranges) {
      const pieces=piecesByRange.get(r.id) || [];
      for(const piece of pieces) {
        piece.classList.add("rv-mark"); piece.dataset.rvMark=r.indices.join(" ");
        piece.setAttribute("role","button");piece.tabIndex=0;piece.setAttribute("aria-controls","rv-note-"+r.indices[0]);
      }
      if(pieces.length) {
        const number=document.createElement("sup");number.textContent=r.indices.map(i=>i+1).join("、");
        pieces[pieces.length-1].append(number);
      }
    }
    return fragment.innerHTML;
  }
  function source(v) {
    if (!v.screened) return "待初筛";
    if (v.screeningSource === "api" && v.apiModel !== "bank-local-rules") return "模型初筛" + (v.apiModel ? " · " + v.apiModel : "");
    return "本地规则初筛";
  }
  function result(r) {
    if (r.status === "pending") return "待处理";
    return ({accept:"已采纳", edit:"已修改", ignore:"已忽略"})[r.reviewerDisposition?.action] || Review.labels[r.status] || "待处理";
  }
  function note(v,r,i,editable,selected) {
    const reference = Review.policyReference(r.code);
    const cleared = r.carry && !r.carry.rehit;
    const origin = r.source === "manual" ? "人工补充" : r.carry ? "整改复核" : source(v);
    const instruction = cleared ? "核对本版修改是否满足上一轮整改要求。" : r.suggestion;
    const hits = evidence(v,r);
    return `<article class="rv-note" id="rv-note-${i}" tabindex="-1" ${i===selected ? "" : "hidden"}>
      <h3><span class="rv-num">${i+1}</span>${h(r.category)}</h3><p class="rv-meta">${h(origin)} · ${h(r.level)}风险 · ${h(result(r))}</p>
      ${hits.length ? `<button type="button" class="rv-text-button" data-rv-locate="${i}">定位原文</button>` : "<p>本项需结合全文核验。</p>"}
      <p><strong>判断理由</strong>　${h(r.basis)}</p>
      ${reference ? `<p><a href="${h(reference.url)}" target="_blank" rel="noopener noreferrer">${h(reference.title)}</a></p>` : ""}
      ${r.carry ? `<p><strong>上一轮要求</strong>　${h(r.carry.requirement || r.suggestion)}</p>` : ""}
      <p><strong>${cleared ? "复核建议" : "修改建议"}</strong>　${h(instruction)}</p>
      ${r.reason ? `<p class="rv-record"><strong>处理记录</strong>　${h(r.reason)}</p>` : ""}
      ${editable ? `<div class="rv-actions"><button type="button" data-rv-accept="${i}">采纳</button><button type="button" class="secondary" data-rv-edit="${i}">修改</button><button type="button" class="secondary" data-rv-ignore="${i}">忽略</button></div>
      <form data-rv-form="${i}" hidden><label><span data-rv-label></span><textarea name="reason" maxlength="2000" rows="3" required></textarea></label><div class="rv-actions"><button type="submit">保存处理</button><button type="button" class="secondary" data-rv-cancel>取消</button></div></form>` : ""}</article>`;
  }
  const returned = v => v.risks.some(r=>r.status === "needsEdit");
  function suggested(v) {
    const needs = v.risks.filter(r=>r.status==="needsEdit");
    return [`经复核，《${v.title}》（V${v.number}）${needs.length ? "请修改后重新送审。" : "通过本轮审查。"}`,
      ...needs.map((r,i)=>`${i+1}. ${r.category}：${r.reason || r.suggestion}`)].join("\n\n");
  }
  function editor(task,v) {
    const key = previewKey(task,v), draft = drafts.get(key) || v.letterDraft || {};
    const recipient = v.department || task.department || draft.recipient || "";
    return `<section class="panel rv-preview" id="rv-preview" aria-labelledby="rv-preview-title"><h2 id="rv-preview-title" tabindex="-1">审查意见书预览</h2>
      <p>${h(v.title)} · V${h(v.number)} · ${returned(v) ? "退回修改" : "复核通过"}</p><p>出具部门　${h(unit())}　签发人　${h(reviewer())}</p>
      <form data-rv-issue><label>收件部门<input name="recipient" value="${h(recipient)}" maxlength="100" ${v.department || task.department ? "readonly" : "required"}></label>
      <label>意见书正文<textarea name="body" rows="7" maxlength="30000" required>${h(draft.content ?? suggested(v))}</textarea></label>
      <button type="submit">签发至申请部门</button></form></section>`;
  }
  function detail(task,v) {
    if (role !== "reviewer" || !task || !v) return "";
    const live = Review.latest(task) === v && !v.letter;
    const editable = live && v.screened;
    const selected = Math.min(activeNote.get(previewKey(task,v)) || 0, Math.max(0,v.risks.length-1));
    const controls = v.risks.length ? `<div class="rv-picker"><label>逐项复核<select data-rv-pick aria-label="选择审查意见">${v.risks.map((r,i)=>`<option value="${i}" ${i===selected?"selected":""}>${i+1} / ${v.risks.length}　${h(r.category)} · ${h(result(r))}</option>`).join("")}</select></label>
      <div class="rv-actions"><button type="button" class="secondary" data-rv-step="-1" ${selected===0?"disabled":""}>上一项</button><button type="button" class="secondary" data-rv-step="1" ${selected===v.risks.length-1?"disabled":""}>下一项</button></div></div>` : "";
    const manual = `<details class="rv-manual"><summary>补充人工意见</summary><form data-rv-manual>
      <label>引用原文（选填）<textarea name="quote" rows="2" maxlength="20000"></textarea></label>
      <label>判断理由<textarea name="basis" rows="2" maxlength="2000" required></textarea></label>
      <label>修改建议<textarea name="suggestion" rows="2" maxlength="2000" required></textarea></label><button type="submit">添加意见</button></form></details>`;
    return `<div class="rv-detail" data-rv-task="${h(task.id)}" data-rv-number="${h(v.number)}">
      <div class="rv-title"><button type="button" class="secondary" data-rv-back>返回审查工作台</button><h2>${h(v.title)}</h2><p>${h(v.department || task.department || "申请部门未记录")} · V${h(v.number)} · ${h(source(v))}</p></div>
      ${v.letter ? window.BankLetters.taskSection(role,task,v) : ""}
      <div class="rv-columns"><section class="panel rv-document"><h2>材料原文</h2><div class="rv-text">${annotated(v)}</div></section>
      <section class="panel rv-findings"><h2>审查意见</h2>${v.screened ? (controls+v.risks.map((r,i)=>note(v,r,i,editable,selected)).join("") || "<p>初筛未发现疑点，请核对全文。</p>") : "<p>初筛完成后可处理审查意见。</p>"}
      ${live && v.status==="submitted" ? '<button type="button" data-action="screen">开始初筛</button>' : ""}
      ${editable ? manual : ""}</section></div>
      ${editable ? `<section class="panel rv-final"><form data-rv-preview><label class="rv-check"><input type="checkbox" name="read" required ${v.fullReview ? "checked" : ""}> 我已核对本版材料全文</label><button type="submit">预览并出具意见书</button></form></section>` : ""}
      ${editable && v.reviewerPreview ? editor(task,v) : ""}</div>`;
  }

  function mutate(element,operation,message) {
    const holder = element.closest("[data-rv-task]");
    if (!holder || role !== "reviewer" || view !== "reviewDetail") return;
    change(next=>{
      const task = next.find(t=>t.id===holder.dataset.rvTask), v = task && Review.latest(task);
      if (!v || selectedId!==task.id || v.number!==Number(holder.dataset.rvNumber) || selection().version?.number!==v.number || v.letter || !v.screened) throw Error("请打开待审材料的当前已初筛版本。");
      operation(task,v);
    },message);
  }
  function invalidate(task,v) {
    delete v.reviewerPreview;
    drafts.delete(previewKey(task,v));
    v.fullReview=false;
  }
  function record(control,index,action,explanation) {
    mutate(control,(task,v)=>{
      const r=v.risks[index];
      if (!r) throw Error("未找到审查意见。");
      const cleared = r.carry && !r.carry.rehit;
      const reason = action==="accept" ? (cleared ? "已核对整改文本，上一轮要求已落实。" : r.suggestion) : explanation.trim();
      if (!reason || reason.length>8000) throw Error("请填写有效的处理说明。");
      r.status = action==="ignore" ? (r.carry ? "passedRisk":"falsePositive") : (action==="accept" && cleared ? "passedRisk":"needsEdit");
      r.reason = reason;
      r.reviewerDisposition={action, versionNumber:v.number, by:reviewer(), at:new Date().toISOString()};
      invalidate(task,v);
    },"已保存意见处理结果。");
  }
  function checkReady(v) {
    if (!v.screened || !v.coverage) throw Error("请先完成本版材料初筛。");
    if (v.risks.some(r=>!["needsEdit","falsePositive","passedRisk"].includes(r.status))) throw Error("请先处理全部审查意见。");
  }
  function selectNote(root,index) {
    const {task,version}=selection();
    if(!Number.isInteger(index) || !version?.risks[index]) return;
    activeNote.set(previewKey(task,version),index);
    for(const row of root.querySelectorAll(".rv-note")) row.hidden=row.id!=="rv-note-"+index;
    root.querySelector("[data-rv-pick]").value=String(index);
    for(const step of root.querySelectorAll("[data-rv-step]")) step.disabled=index+Number(step.dataset.rvStep)<0 || index+Number(step.dataset.rvStep)>=version.risks.length;
    root.querySelectorAll(".rv-selected").forEach(el=>el.classList.remove("rv-selected"));
    root.querySelector("#rv-note-"+index)?.classList.add("rv-selected");
    root.querySelectorAll('[data-rv-mark~="'+index+'"]').forEach(el=>el.classList.add("rv-selected"));
  }
  document.addEventListener("change",event=>{
    if (role!=="reviewer" || view!=="reviewDetail") return;
    const control=event.target;
    if (control.matches("[data-rv-pick]")) selectNote(control.closest(".rv-detail"),Number(control.value));
    if (control.matches("[data-rv-preview] [name=read]") && !control.checked && selection().version.reviewerPreview) {
      mutate(control,(_task,v)=>{delete v.reviewerPreview;v.fullReview=false;},"已撤回本次全文核对确认。");
    }
  });
  document.addEventListener("click",event=>{
    const button = event.target.closest("#content button,#content [data-rv-mark]");
    if (!button || role!=="reviewer") return;
    const d=button.dataset;
    if (d.rvOpen!==undefined && view==="reviewDesk") {
      selectedId=d.rvOpen; versionNumber=Number(d.rvVersion); navigate("reviewDetail");
      const {task,version}=selection();
      const start=document.querySelector("#content .rv-detail [data-action=screen]");
      if(start && version===Review.latest(task) && version.status==="submitted" && !version.screened && !version.letter) startScreening(start);
      return;
    }
    if (view!=="reviewDetail") return;
    if (d.rvBack!==undefined) { navigate("reviewDesk"); return; }
    if (d.rvStep!==undefined) {
      const root=button.closest(".rv-detail");
      selectNote(root,Number(root.querySelector("[data-rv-pick]").value)+Number(d.rvStep));
      return;
    }
    if (d.rvMark!==undefined || d.rvLocate!==undefined) {
      const fromMark = d.rvMark!==undefined, index = fromMark ? d.rvMark.split(" ")[0] : d.rvLocate;
      const root = button.closest(".rv-detail");
      selectNote(root,Number(index));
      const note=root.querySelector("#rv-note-"+index), marks=root.querySelectorAll('[data-rv-mark~="'+index+'"]');
      (fromMark?note:marks[0])?.focus();
    }
    if (d.rvAccept!==undefined) record(button,Number(d.rvAccept),"accept","");
    if (d.rvEdit!==undefined || d.rvIgnore!==undefined) {
      const form=button.closest(".rv-note").querySelector("form");
      const edit=d.rvEdit!==undefined, r=selection().version.risks[Number(form.dataset.rvForm)];
      form.hidden=false; form.dataset.mode=edit?"edit":"ignore";
      form.querySelector("[data-rv-label]").textContent=edit?"修改后的建议":"忽略原因";
      form.elements.reason.value=edit ? (r.status==="needsEdit" && r.reason || r.suggestion || "") : (r.status==="falsePositive" ? r.reason : "");
      form.elements.reason.focus();
    }
    if (d.rvCancel!==undefined) button.closest("form").hidden=true;
  });
  document.addEventListener("keydown",event=>{
    if (event.target.matches("#content mark[data-rv-mark]") && ["Enter"," "].includes(event.key)) {
      event.preventDefault();event.target.click();
    }
  });
  document.addEventListener("input",event=>{
    const form=event.target.closest("#content [data-rv-issue]");
    if (!form || role!=="reviewer" || view!=="reviewDetail") return;
    const {task,version}=selection();
    drafts.set(previewKey(task,version),{content:form.elements.body.value,recipient:form.elements.recipient.value});
  });
  document.addEventListener("submit",event=>{
    const form=event.target;
    if (!form.closest("#content .rv-detail") || role!=="reviewer" || view!=="reviewDetail") return;
    const d=form.dataset, data=new FormData(form);
    event.preventDefault();
    if (d.rvForm!==undefined) record(form,Number(d.rvForm),d.mode,String(data.get("reason")||""));
    if (d.rvManual!==undefined) mutate(form,(task,v)=>{
      const quote=String(data.get("quote")||"").trim(), basis=String(data.get("basis")||"").trim(), suggestion=String(data.get("suggestion")||"").trim();
      if(!basis || !suggestion || basis.length>2000 || suggestion.length>2000) throw Error("请填写判断理由和修改建议。");
      const start=quote ? v.text.indexOf(quote) : null;
      if(start===-1) throw Error("引用文字须与材料原文一致。");
      const end=start===null?null:start+quote.length;
      v.risks.push({code:"M-"+crypto.randomUUID(),category:"人工补充意见",level:"中",source:"manual",basis,suggestion,start,end,evidence:start===null?[]:[{start,end}],status:"needsEdit",reason:suggestion,reviewerDisposition:{action:"accept",versionNumber:v.number,by:reviewer(),at:new Date().toISOString()}});
      invalidate(task,v);
    },"已添加人工意见。");
    if (d.rvPreview!==undefined) {
      mutate(form,(_task,v)=>{
        checkReady(v);
        if(!data.has("read")) throw Error("请先核对本版材料全文。");
        v.fullReview=true; v.reviewerPreview=true;
      },"已生成意见书预览。");
      document.getElementById("rv-preview-title")?.focus();
    }
    if(d.rvIssue!==undefined) mutate(form,(task,v)=>{
      checkReady(v);
      if (!v.reviewerPreview || !v.fullReview) throw Error("请先核对全文并预览意见书。");
      const content=String(data.get("body")||"").trim();
      const recipient=String(v.department || task.department || data.get("recipient") || "").trim();
      if(!content || content.length>30000 || !recipient || recipient.length>100) throw Error("请填写收件部门与有效的意见正文。");
      v.status=returned(v)?"returned":"passed";
      v.letter={versionNumber:v.number,recipient,recipientAccount:task.owner || task.applicantAccount || "user",issuingUnit:unit(),signer:reviewer(),content,issuedAt:new Date().toISOString()};
      delete v.reviewerPreview; delete v.letterDraft; drafts.delete(previewKey(task,v));
    },"意见书已签发至申请部门。");
  });
  window.BankReviewer={desk,detail};
})();
