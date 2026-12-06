"use strict";
window.BankCredits = (() => {
  const storageKey = "bank-consumer-demo-credits-v1";
  const amounts = [100, 300, 500];
  function journal() {
    return JSON.parse(localStorage.getItem(storageKey) || "[]");
  }
  function balance(username) {
    const initial = Number(window.BankUsers.find(username)?.points || 0);
    try { return journal().reduce((sum, entry) => sum + (entry.username === username ? entry.amount : 0), initial); }
    catch { return initial; }
  }
  function section(username) {
    return `<section id="credit-section" tabindex="-1" class="panel credit-panel">
      <h2>积分充值</h2><p class="credit-total">当前余额 <strong>${balance(username)}</strong> 积分</p>
      <p class="field-hint">本地演示充值，仅增加此浏览器中当前账号的积分。</p>
      <form id="credit-form"><label>充值积分<select name="amount">${amounts.map(n=>`<option value="${n}">${n} 积分</option>`).join("")}</select></label>
      <button type="submit">确认演示充值</button></form></section>`;
  }
  document.addEventListener("submit", event => {
    if (event.target.id !== "credit-form") return;
    event.preventDefault();
    if (role !== "applicant" || view !== "profile") return;
    const username = currentUserName();
    const amount = Number(new FormData(event.target).get("amount"));
    if (!amounts.includes(amount)) return;
    try {
      const entries = journal();
      entries.push({username, amount, at: new Date().toISOString()});
      localStorage.setItem(storageKey, JSON.stringify(entries));
      render();
      report(`演示充值成功，已增加 ${amount} 积分。当前余额 ${balance(username)} 积分。`);
    } catch { report("积分保存失败，请查看浏览器存储设置后重试。", true); }
  });
  return { balance, section };
})();
