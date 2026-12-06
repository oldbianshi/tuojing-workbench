(function materialEditor(){
  "use strict";

  const limit = 20000;
  const valid = new WeakMap();
  const ignored = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "IMG", "SVG", "MATH", "LINK", "META", "BASE", "TEMPLATE", "HEAD", "TITLE", "VIDEO", "AUDIO", "INPUT", "TEXTAREA", "SELECT", "BUTTON"]);
  const blocks = new Set(["P", "DIV", "SECTION", "ARTICLE", "HEADER", "FOOTER", "BLOCKQUOTE", "PRE", "H1", "H2", "H3", "H4", "H5", "H6", "LI", "TR"]);
  const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);

  function fromText(text) {
    return String(text ?? "").replace(/\r\n?/g, "\n").trim().split("\n").map(line =>
      ({ list: "", runs: [{ text: line, marks: [] }] }));
  }

  function readHTML(html) {
    const template = document.createElement("template");
    template.innerHTML = html;
    const lines = [];
    let current;
    function finish() {
      if (current) { lines.push(current); current = null; }
    }
    function walk(node, list, marks) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.data.replace(/\u00a0/g," ").replace(/\r?\n[ \t]*/g, " ");
        if (!text || (!current && !text.trim())) return;
        current ??= { list, runs: [] };
        current.runs.push({ text, marks });
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
      const tag = node.nodeName;
      if (ignored.has(tag)) return;
      if (tag === "BR") { current ??= { list, runs: [] }; finish(); return; }
      if (tag === "UL" || tag === "OL") {
        finish();
        for (const child of node.childNodes) walk(child, tag.toLowerCase(), marks);
        finish();
        return;
      }
      const block = blocks.has(tag);
      if (block) finish();
      const before = lines.length;
      let next = marks;
      if (node.nodeType === Node.ELEMENT_NODE) {
        const flags = new Set(marks);
        if (["B", "STRONG", "H1", "H2", "H3"].includes(tag) || /^(bold|[6-9]00)$/.test(node.style.fontWeight)) flags.add("strong");
        if (tag === "I" || tag === "EM" || node.style.fontStyle === "italic") flags.add("em");
        if (tag === "U" || /\bunderline\b/.test(node.style.textDecorationLine)) flags.add("u");
        next = ["strong","em","u"].filter(mark => flags.has(mark));
      }
      for (const child of node.childNodes) walk(child, list, next);
      if (block) {
        finish();
        if (lines.length === before && ["P", "DIV", "LI"].includes(tag)) lines.push({ list, runs: [] });
      }
    }
    walk(template.content, "", []);
    finish();
    const empty = line => line.runs.every(run => !run.text.trim());
    while (lines.length && empty(lines[0])) lines.shift();
    while (lines.length && empty(lines.at(-1))) lines.pop();
    if (lines.length) {
      const first = lines[0].runs;
      const last = lines.at(-1).runs;
      while (first.length && !first[0].text.trim()) first.shift();
      while (last.length && !last.at(-1).text.trim()) last.pop();
      if (first.length) first[0].text = first[0].text.trimStart();
      if (last.length) last.at(-1).text = last.at(-1).text.trimEnd();
    }
    return lines;
  }

  const plain = lines => lines.map(line => line.runs.map(run => run.text).join("")).join("\n");

  function renderLines(lines, ranges = []) {
    let offset = 0, list = "", html = "";
    const seen = new Set();
    const hits = ranges.filter(hit => Number.isInteger(hit.start) && Number.isInteger(hit.end) && hit.end > hit.start);
    for (const line of lines) {
      if (list !== line.list) {
        if (list) html += `</${list}>`;
        list = line.list;
        if (list) html += `<${list}>`;
      }
      const tag = list ? "li" : "p";
      html += `<${tag}>`;
      for (const run of line.runs) {
        const end = offset + run.text.length;
        const relevant = hits.filter(hit => hit.start < end && hit.end > offset);
        const cuts = [...new Set([offset, end, ...relevant.flatMap(hit =>
          [Math.max(offset,hit.start), Math.min(end,hit.end)])])].sort((a,b) => a-b);
        let formatted = "";
        for (let i=1; i<cuts.length; i++) {
          let part = safe(run.text.slice(cuts[i-1]-offset, cuts[i]-offset));
          for (const hit of relevant.filter(hit => hit.start < cuts[i] && hit.end > cuts[i-1])) {
            const id = String(hit.id ?? "hit-" + hits.indexOf(hit));
            part = `<mark data-material-hit="${safe(id)}" ${seen.has(id) ? "" : `id="${safe(id)}"`} tabindex="-1">${part}</mark>`;
            seen.add(id);
          }
          formatted += part;
        }
        for (const mark of run.marks) formatted = `<${mark}>${formatted}</${mark}>`;
        html += formatted;
        offset = end;
      }
      html += line.runs.some(run => run.text.length) ? `</${tag}>` : `<br></${tag}>`;
      offset++;
    }
    return html + (list ? `</${list}>` : "");
  }

  function normalize(html) {
    const lines = readHTML(html);
    return { text: plain(lines), html: renderLines(lines) };
  }

  function annotated(version, ranges = []) {
    let lines = version.richHTML ? readHTML(version.richHTML) : null;
    if (!lines || plain(lines) !== version.text) lines = fromText(version.text);
    return renderLines(lines, ranges);
  }

  function presets() {
    return window.BankCases.seedTasks().map((task,index) => {
      const v = task.versions[0];
      const isHTML = index !== 1;
      const paragraphs = v.text.split("\n").map((line,i) =>
        `<p>${i === 0 ? `<strong>${safe(line)}</strong>` : safe(line)}</p>`).join("\n");
      const body = isHTML ? `<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><title>${safe(v.title)}</title></head><body>\n${paragraphs}\n</body></html>` : v.text;
      return { name: v.title + (isHTML ? ".html" : ".txt"), title: v.title, isHTML, body };
    });
  }

  function fields(previous) {
    const html = previous ? annotated(previous) : "";
    return `<div class="submission-source"><div class="source-upload"><strong>上传材料</strong>
      <button type="button" id="open-material-folder" class="secondary" aria-haspopup="dialog">上传文件</button>
      <p id="upload-state" role="status" hidden></p></div><div class="source-note"><strong>送审提醒</strong>
      <p>送审前请核对材料原文和申请部门。</p></div></div>
      <dialog id="material-folder" aria-labelledby="material-folder-title"><div class="material-folder-head"><h2 id="material-folder-title">预设材料文件夹</h2>
      <button type="button" data-folder-close aria-label="关闭预设材料文件夹">×</button></div>
      <ul>${presets().map((file,i) => `<li><button type="button" class="secondary" data-preset-file="${i}">
        <span class="file-extension">${file.isHTML ? "HTML" : "TXT"}</span><span>${safe(file.name)}</span></button></li>`).join("")}</ul>
      <button type="button" class="secondary" id="browse-local-file">选择本地文件</button>
      <input type="file" id="material-upload" aria-label="选择本地材料" accept=".txt,.html,.htm,text/plain,text/html" hidden></dialog>
      <div class="material-field"><strong id="material-caption">材料原文</strong>
      <div class="material-toolbar" role="group" aria-label="文本格式">${[
        ["bold","加粗"],["italic","斜体"],["underline","下划线"],["insertUnorderedList","项目符号"],["insertOrderedList","编号列表"]
      ].map(([cmd,label]) => `<button type="button" class="secondary" data-format="${cmd}" aria-pressed="false">${label}</button>`).join("")}</div>
      <div id="material-editor" contenteditable="true" role="textbox" aria-labelledby="material-caption" aria-multiline="true"
        aria-required="true" aria-describedby="material-count" data-placeholder="输入、粘贴或导入材料原文">${html}</div>
      <p id="material-count" class="field-hint"></p>
      <textarea name="material" hidden>${safe(previous?.text || "")}</textarea>
      <input name="richHTML" type="hidden" value="${safe(html)}"></div>`;
  }

  function showState(form, message) {
    const status = form.querySelector("#upload-state");
    status.hidden = false;
    status.textContent = message;
  }

  function check(value) {
    if (value.text.length > limit || value.text.includes("\0") || value.html.length > 1500000) throw Error("材料最多可包含 2 万字，请缩短内容后再导入。");
  }

  function sync(form, reset = false) {
    const editor = form.querySelector("#material-editor");
    if (reset) editor.innerHTML = annotated({ text: form.elements.material.value, richHTML: form.elements.richHTML.value });
    const value = normalize(editor.innerHTML);
    try { check(value); }
    catch (error) {
      editor.innerHTML = valid.get(form)?.html || "";
      showState(form,error.message);
      return;
    }
    valid.set(form,value);
    form.elements.material.value = value.text;
    form.elements.richHTML.value = value.html;
    form.querySelector("#material-count").textContent = `${value.text.length.toLocaleString("zh-CN")} / 20,000 字`;
  }

  function setText(form, text) {
    form.elements.material.value = text;
    form.elements.richHTML.value = "";
    sync(form, true);
  }

  function load(form, name, value) {
    check(value);
    if (!value.text.trim()) throw Error("文件中没有可送审的文本。");
    form.elements.title.value = name.replace(/\.(html?|txt)$/i, "").slice(0,100);
    form.elements.material.value = value.text;
    form.elements.richHTML.value = value.html;
    sync(form,true);
    form.querySelector("#material-folder").close();
    showState(form, "已导入 " + name);
    form.querySelector("#material-editor").focus();
  }

  function refreshToolbar(form) {
    for (const control of form.querySelectorAll("[data-format]")) {
      control.setAttribute("aria-pressed", String(document.queryCommandState(control.dataset.format)));
    }
  }

  const selections = new WeakMap();
  document.addEventListener("selectionchange", () => {
    const editor = document.getElementById("material-editor");
    const selection = document.getSelection();
    if (!editor || !selection.rangeCount || !editor.contains(selection.anchorNode) || !editor.contains(selection.focusNode)) return;
    const form = editor.closest("form");
    selections.set(form,selection.getRangeAt(0).cloneRange());
    refreshToolbar(form);
  });

  document.addEventListener("input", event => {
    if (event.target.id === "material-editor") sync(event.target.closest("form"));
  });
  document.addEventListener("pointerdown", event => {
    if (event.target.closest("#material-form [data-format]")) event.preventDefault();
  });
  document.addEventListener("click", event => {
    const control = event.target.closest("#material-form button");
    if (!control) return;
    const form = control.closest("form");
    const dialog = form.querySelector("#material-folder");
    if (control.id === "open-material-folder") { dialog.showModal(); return; }
    if (control.hasAttribute("data-folder-close")) { dialog.close(); return; }
    if (control.id === "browse-local-file") { form.querySelector("#material-upload").click(); return; }
    if (control.hasAttribute("data-preset-file")) {
      const file = presets()[Number(control.dataset.presetFile)];
      const value = file.isHTML ? normalize(file.body) : { text:file.body, html:renderLines(fromText(file.body)) };
      load(form,file.name,value);
      return;
    }
    if (control.hasAttribute("data-format")) {
      const editor = form.querySelector("#material-editor");
      const range = selections.get(form);
      editor.focus();
      if (range && editor.contains(range.commonAncestorContainer)) {
        const selection = document.getSelection();
        selection.removeAllRanges(); selection.addRange(range);
      }
      document.execCommand("styleWithCSS", false, false);
      document.execCommand(control.dataset.format, false);
      sync(form);
      refreshToolbar(form);
    }
  });
  document.addEventListener("paste", event => {
    if (!event.target.closest("#material-editor")) return;
    event.preventDefault();
    const form = event.target.closest("form");
    const rich = event.clipboardData.getData("text/html");
    const text = event.clipboardData.getData("text/plain");
    if (rich.length > 1500000 || text.length > limit) { showState(form,"粘贴内容超过材料长度限制。"); return; }
    const value = rich ? normalize(rich) : {text, html:renderLines(fromText(text))};
    try { check(value); document.execCommand("insertHTML", false, value.html); sync(form); }
    catch (error) { showState(form,error.message); }
  });
  document.addEventListener("drop", event => {
    if (event.target.closest("#material-editor")) { event.preventDefault(); showState(event.target.closest("form"),"请使用「上传文件」导入本地材料。"); }
  });
  document.addEventListener("change", async event => {
    const input = event.target;
    if (input.id !== "material-upload" || !input.files.length) return;
    const file = input.files[0], form = input.form;
    const submit = form.querySelector("[type=submit]");
    const before = form.elements.richHTML.value;
    const current = () => form.isConnected && input.files[0] === file;
    submit.disabled = true;
    try {
      if (!/\.(txt|html?)$/i.test(file.name)) throw Error("请选择 UTF-8 编码的 TXT 或 HTML 文件。");
      if (file.size > 1500000) throw Error("文件过大，请先精简材料。");
      const bytes = await file.arrayBuffer();
      let source;
      try { source = new TextDecoder("utf-8", {fatal:true}).decode(bytes); }
      catch { throw Error("无法识别文本编码，请将文件另存为 UTF-8。"); }
      if (!current()) return;
      if (form.elements.richHTML.value !== before) throw Error("材料已被编辑，请重新选择要导入的文件。");
      const value = /\.html?$/i.test(file.name) ? normalize(source) : { text:plain(fromText(source)), html:renderLines(fromText(source)) };
      load(form,file.name,value);
    } catch (error) {
      if (current()) { form.querySelector("#material-folder").close(); showState(form,error.message); }
    } finally { if (current()) { submit.disabled = false; input.value = ""; } }
  });

  window.BankMaterialEditor = { fields, sync, setText, normalize, annotated, presets };
})();

