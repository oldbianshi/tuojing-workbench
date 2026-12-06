(function bankUsers(){
  "use strict";

  const storageKey = "bank-consumer-protection-users-v1";
  const roles = {
    applicant: { label: "申请人", portal: "user", department: "零售金融部" },
    reviewer: { label: "审查员", portal: "review", department: "消费者权益保护部" },
    admin: { label: "管理员", portal: "admin", department: "系统管理部" }
  };
  const seeded = [
    { username: "user", name: "林悦", role: "applicant", portal: "user", phone: "", level: "普通用户", points: 120,
      salt: "c47cd98eed381793b5ffe1210ab7a992", verifier: "7963a528541b91fec28423d9bed52aed2e150f86fa9987c6fec5d3a6eb932760" },
    { username: "reviewer", name: "周宁", role: "reviewer", portal: "review", phone: "", level: "审查员", points: 260,
      salt: "9c75911199f652a13598802998e900b2", verifier: "df1186586361429db928705b5531af8321c0c583eb479a86a2e3f5e1eb8a9a4e" },
    { username: "admin", name: "许岚", role: "admin", portal: "admin", phone: "", level: "管理员", points: 0,
      salt: "e2cb6e454fe151b1d63cfad8ea7c3f72", verifier: "bf22caf2969576c3b436b0ed01a3c5daea999e1a3cd4b65300d8067d51d94b51" }
  ];

  function storedRows() {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(stored)) throw new Error("无法读取账号资料。");
    return stored;
  }

  function records(stored) {
    const all = new Map(seeded.map(user => [user.username, user]));
    for (const saved of stored) {
      let row = saved;
      if (row.username === "admin" && row.role === "reviewer" && row.schema !== 2) {
        row = { ...row, role: "admin", name: row.name === "周宁" ? "许岚" : row.name, authVersion: 1 };
      }
      if (row.username === "reviewer" && row.role === "applicant" && row.schema !== 2) {
        let alias = "reviewer-legacy";
        while (stored.some(item => item.username === alias && item.legacyUsername !== "reviewer")) alias += "-1";
        row = { ...row, username: alias, legacyUsername: "reviewer" };
      }
      all.set(row.username, row);
    }
    return [...all.values()].map(row => ({
      ...row, schema: 2, portal: roles[row.role].portal, department: row.department || roles[row.role].department,
      enabled: row.enabled !== false, authVersion: row.authVersion || 0
    }));
  }

  function publicProfile(record) {
    if (!record) return null;
    const { username, name, role, portal, phone, level, points, department, enabled, authVersion } = record;
    return { username, name, role, portal, phone, level, points, department, enabled, authVersion, avatar: Array.from(name)[0] || "用" };
  }

  function list() { return records(storedRows()).map(publicProfile); }
  function find(username) { return list().find(item => item.username === username) || null; }

  function hex(bytes) {
    return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
  }

  async function verifierFor(password, salt) {
    if (!globalThis.crypto?.subtle) throw new Error("请使用本机 localhost 或 HTTPS 地址登录。");
    const saltBytes = Uint8Array.from(salt.match(/../g), value => Number.parseInt(value, 16));
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", iterations: 150000, salt: saltBytes }, key, 256);
    return hex(new Uint8Array(bits));
  }

  async function makeVerifier(password) {
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    return { salt, verifier: await verifierFor(password, salt) };
  }

  async function authenticate(username, password) {
    const record = records(storedRows()).find(item => item.username === username);
    if (!record?.enabled || !password || String(password).length > 128) return null;
    if (await verifierFor(password, record.salt) !== record.verifier) return null;
    const current = records(storedRows()).find(item => item.username === username);
    return current?.enabled && current.authVersion === record.authVersion ? publicProfile(current) : null;
  }

  function balance(record) {
    return window.BankCredits?.balance(record.username) ?? record.points;
  }

  function roleOptions(value) {
    return Object.entries(roles).map(([code, info]) =>
      `<option value="${code}" ${code === value ? "selected" : ""}>${info.label}</option>`).join("");
  }

  function manageForm(user) {
    const seed = seeded.some(entry => entry.username === user.username);
    const self = user.username === currentUserName();
    return `<form id="manage-account" class="account-editor" data-user="${escapeHTML(user.username)}" data-revision="${user.authVersion}">
      <h3>编辑账号 · ${escapeHTML(user.username)}</h3>
      <div class="account-fields"><label>角色<select name="role" ${seed || self ? "disabled" : ""}>${roleOptions(user.role)}</select></label>
        <label>所属部门<input name="department" maxlength="60" required value="${escapeHTML(user.department)}"></label>
        <label>账号状态<select name="status" ${self ? "disabled" : ""}><option value="enabled" ${user.enabled ? "selected" : ""}>启用</option>
        <option value="disabled" ${user.enabled ? "" : "selected"}>停用</option></select></label></div>
      <button type="submit">保存变更</button> <button type="button" class="secondary" data-user-cancel>取消</button>
    </form>
    <form id="reset-account-password" class="account-editor" data-user="${escapeHTML(user.username)}" data-revision="${user.authVersion}">
      <h3>重置密码</h3><div class="account-fields"><label>新密码<input name="password" type="password" required minlength="8" maxlength="128" autocomplete="new-password"></label>
      <label>确认新密码<input name="confirmation" type="password" required minlength="8" maxlength="128" autocomplete="new-password"></label></div>
      <button type="submit" class="secondary">重置密码</button></form>`;
  }

  function page() {
    if (role !== "admin") return "";
    const rows = list().map(record =>
      `<tr><td><strong>${escapeHTML(record.name)}</strong><br>${escapeHTML(record.username)}</td>
       <td>${roles[record.role].label}<br>${escapeHTML(record.department)}</td><td>${escapeHTML(record.phone || "未填写")}</td>
       <td>${escapeHTML(record.level)}</td><td>${escapeHTML(balance(record))}</td><td>${record.enabled ? "启用" : "停用"}</td>
       <td><button type="button" class="secondary" data-user-manage value="${escapeHTML(record.username)}">管理</button></td></tr>`).join("");
    return `<h1>账号管理</h1><section class="panel"><div class="home-card-heading">
      <h2>账号列表</h2><button type="button" data-user-add aria-controls="user-editor" aria-expanded="false">添加账号</button></div>
      <form id="user-editor" class="account-editor" hidden>
        <h3>添加账号</h3><div class="account-fields">
          <label>姓名<input name="name" required maxlength="32" autocomplete="off"></label>
          <label>账号<input name="username" required minlength="2" maxlength="32" autocomplete="off" placeholder="2–32 位字母、数字、点、下划线或短横线"></label>
          <label>角色<select name="role">${roleOptions("applicant")}</select></label>
          <label>所属部门<input name="department" required maxlength="60" placeholder="请输入部门名称"></label>
          <label>手机号（选填）<input type="tel" name="phone" maxlength="11" placeholder="11 位手机号"></label>
          <label>等级<input name="level" required value="普通用户" maxlength="20"></label>
          <label>初始积分<input name="points" type="number" value="0" min="0" max="99999999" step="1" required></label>
          <label>初始密码<input name="password" type="password" required minlength="8" maxlength="128" autocomplete="new-password" placeholder="至少 8 位"></label>
        </div><div class="actions"><button type="submit">保存账号</button><button type="button" class="secondary" data-user-cancel>取消</button></div>
      </form><div id="account-management-editor"></div><div class="table-wrap manager-table"><table>
      <thead><tr><th>姓名 / 账号</th><th>角色 / 部门</th><th>手机号</th><th>等级</th><th>积分</th><th>状态</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
  }
  function profilePage(username) {
    const record = find(username);
    if (!record || currentUserName() !== username) return "";
    return `<h1>个人中心</h1>
      <section class="panel profile-section"><div class="profile-heading"><span class="profile-avatar">${escapeHTML(record.avatar)}</span>
      <div><h2>${escapeHTML(record.name)}</h2><p>${escapeHTML(record.level)} · ${escapeHTML(record.username)}</p></div></div>
      <form id="profile-editor"><div class="account-fields">
        <label>名字<input name="name" required maxlength="32" value="${escapeHTML(record.name)}" autocomplete="name"></label>
        <label>手机号<input name="phone" type="tel" maxlength="11" value="${escapeHTML(record.phone)}" autocomplete="tel-national" placeholder="11 位手机号"></label>
      </div><button type="submit" class="secondary">保存资料</button></form></section>
      <section class="panel"><details class="password-settings"><summary>修改密码</summary>
      <form id="password-editor"><label>当前密码<input name="previous" required type="password" autocomplete="current-password" maxlength="128"></label>
      <div class="account-fields"><label>新密码<input name="password" required type="password" minlength="8" maxlength="128" autocomplete="new-password" placeholder="至少 8 位"></label>
      <label>确认新密码<input name="confirmation" required type="password" minlength="8" maxlength="128" autocomplete="new-password"></label></div>
      <button type="submit">更新密码</button></form></details></section>
      ${window.BankCredits?.section?.(username) || ""}`;
  }

  function validateIdentity(name, phone) {
    if (!name || name.length > 32) throw new Error("请输入 1 至 32 字的名字。");
    if (phone && !/^1\d{10}$/.test(phone)) throw new Error("请输入 11 位手机号。");
  }

  function validPassword(password) {
    if (password.length < 8 || password.length > 128) throw new Error("密码长度应为 8 至 128 位。");
  }

  function departmentName(data) {
    const department = String(data.get("department") || "").trim();
    if (!department || department.length > 60) throw new Error("请输入 1 至 60 字的所属部门。");
    return department;
  }

  function requireAdmin() {
    if (role !== "admin" || view !== "users") throw new Error("请使用管理员账号进入账号管理。");
  }

  function upsert(stored, record) {
    const updated = stored.filter(item => item.username !== record.username);
    updated.push(record);
    localStorage.setItem(storageKey, JSON.stringify(updated));
  }

  async function writeUser(actor, update) {
    const originalActor = find(actor);
    const commit = () => {
      if (!actor || currentUserName() !== actor || !role) throw new Error("当前账号已变化，请重新操作。");
      const stored = storedRows();
      const all = records(stored);
      const currentActor = all.find(item => item.username === actor);
      if (!currentActor?.enabled || currentActor.role !== role || currentActor.authVersion !== originalActor?.authVersion) {
        throw new Error("当前账号的权限已发生变化，请重新登录。");
      }
      upsert(stored, update(all));
    };
    if (navigator.locks?.request) return navigator.locks.request(storageKey, commit);
    commit();
  }

  async function saveForm(form, actor, data) {
    if (form.id === "user-editor") {
      requireAdmin();
      const name = String(data.get("name")).trim();
      const username = String(data.get("username")).trim();
      const phone = String(data.get("phone") || "").trim();
      const level = String(data.get("level")).trim();
      const assignRole = String(data.get("role"));
      const department = departmentName(data);
      const points = Number(data.get("points"));
      const password = String(data.get("password"));
      validateIdentity(name, phone);
      if (!Object.hasOwn(roles, assignRole)) throw new Error("请选择有效的账号角色。");
      if (!/^[A-Za-z0-9_.-]{2,32}$/.test(username)) throw new Error("请使用 2 至 32 位字母、数字、点、下划线或短横线作为账号。");
      if (!level || level.length > 20) throw new Error("请输入 1 至 20 字的用户等级。");
      if (!Number.isSafeInteger(points) || points < 0 || points > 99999999) throw new Error("初始积分应为 0 至 99999999 的整数。");
      validPassword(password);
      const credential = await makeVerifier(password);
      await writeUser(actor, all => {
        requireAdmin();
        if (all.some(item => item.username.toLowerCase() === username.toLowerCase())) throw new Error("该账号已存在。");
        return { username, name, phone, level, points, ...credential, department, role: assignRole,
          portal: roles[assignRole].portal, enabled: true, authVersion: 0, schema: 2 };
      });
      return "已添加账号。";
    }
    if (form.id === "manage-account" || form.id === "reset-account-password") {
      requireAdmin();
      const reset = form.id === "reset-account-password";
      const target = form.dataset.user;
      let credential;
      if (reset) {
        const password = String(data.get("password"));
        validPassword(password);
        if (password !== data.get("confirmation")) throw new Error("两次输入的新密码不一致。");
        credential = await makeVerifier(password);
      }
      await writeUser(actor, all => {
        requireAdmin();
        const record = all.find(item => item.username === target);
        if (!record || record.authVersion !== Number(form.dataset.revision)) throw new Error("该账号已变化，请重新打开管理表单。");
        if (reset) return { ...record, ...credential, authVersion: record.authVersion + 1 };
        const assignRole = data.get("role") || record.role;
        const enabled = data.has("status") ? data.get("status") === "enabled" : record.enabled;
        const department = departmentName(data);
        if (!Object.hasOwn(roles, assignRole)) throw new Error("请选择有效的账号角色。");
        if (target === actor && (!enabled || assignRole !== "admin")) throw new Error("当前管理员须保留启用状态和管理员角色。");
        if (seeded.some(entry => entry.username === target && entry.role !== assignRole)) throw new Error("预设演示账号的角色固定。");
        const changed = department !== record.department || enabled !== record.enabled || assignRole !== record.role;
        return { ...record, role: assignRole, portal: roles[assignRole].portal, department, enabled, authVersion: record.authVersion + Number(changed) };
      });
      if (target === actor) window.BankPortal?.refreshSession?.();
      return reset ? "账号密码已重置。" : "账号信息已更新。";
    }
    if (form.id === "profile-editor") {
      const name = String(data.get("name")).trim();
      const phone = String(data.get("phone") || "").trim();
      validateIdentity(name, phone);
      await writeUser(actor, all => {
        const record = all.find(item => item.username === actor);
        if (!record) throw new Error("找不到当前账号。");
        return { ...record, name, phone };
      });
      return "个人资料已保存。";
    }
    const previous = String(data.get("previous"));
    const password = String(data.get("password"));
    validPassword(password);
    if (password !== data.get("confirmation")) throw new Error("两次输入的新密码不一致。");
    const original = records(storedRows()).find(item => item.username === actor);
    if (!original || await verifierFor(previous, original.salt) !== original.verifier) throw new Error("当前密码有误。");
    const credential = await makeVerifier(password);
    await writeUser(actor, all => {
      const current = all.find(item => item.username === actor);
      if (!current || current.verifier !== original.verifier) throw new Error("账号密码已发生变化，请重新操作。");
      return { ...current, ...credential, authVersion: current.authVersion + 1 };
    });
    window.BankPortal?.refreshSession?.();
    return "密码已更新。";
  }

  document.addEventListener("click", event => {
    const toggle = event.target.closest("#content [data-user-add], #content [data-user-cancel], #content [data-user-manage]");
    if (!toggle || role !== "admin" || view !== "users") return;
    const form = document.querySelector("#user-editor");
    const opener = document.querySelector("[data-user-add]");
    const editor = document.getElementById("account-management-editor");
    const manage = toggle.hasAttribute("data-user-manage");
    editor.innerHTML = manage ? manageForm(find(toggle.value)) : "";
    form.hidden = manage || toggle.hasAttribute("data-user-cancel") || !form.hidden;
    opener.setAttribute("aria-expanded", String(!form.hidden));
    if (manage) editor.querySelector("[name=department]").focus();
    else if (form.hidden) { form.reset(); opener.focus(); }
    else form.elements.name.focus();
  });

  document.addEventListener("submit", async event => {
    const form = event.target;
    if (!form.matches("#content :is(#user-editor, #profile-editor, #password-editor, #manage-account, #reset-account-password)")) return;
    event.preventDefault();
    const actor = currentUserName();
    if (!actor || form.dataset.saving) return;
    const submit = form.querySelector("[type=submit]");
    form.dataset.saving = "true";
    submit.disabled = true;
    try {
      const message = await saveForm(form, actor, new FormData(form));
      if (form.isConnected && currentUserName() === actor) {
        render();
        report(message);
      }
    } catch (error) {
      if (form.isConnected && currentUserName() === actor) report(error.message || "账号资料保存失败。", true);
    } finally {
      delete form.dataset.saving;
      submit.disabled = false;
    }
  });

  window.BankUsers = { list, find, authenticate, page, profilePage };
})();

