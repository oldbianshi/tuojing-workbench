"use strict";
(() => {
  const { createApp, h, ref } = Vue;
  const { ElInput, ElButton } = ElementPlus;
  const demoUser = "user";
  const demoPassword = "Demo@123";
  const username = ref(demoUser);
  const password = ref(demoPassword);
  const showPassword = ref(false);
  const form = document.querySelector("#login-form");
  const toggle = document.querySelector("#toggle-password");

  function mountInput(name, value, properties) {
    createApp({
      render() {
        return h(ElInput, {
          ...properties,
          name, id: name, required: true, size: "large",
          type: name === "password" && !showPassword.value ? "password" : "text",
          modelValue: value.value,
          "onUpdate:modelValue": text => { value.value = text; }
        }, {
          prefix: () => h("svg", {viewBox:"0 0 24 24",class:"entry-field-icon","aria-hidden":"true",focusable:"false"},
            name === "username" ? [
              h("circle",{cx:12,cy:7,r:4}),
              h("path",{d:"M3 22v-1a8 6 0 0 1 8-6h2a8 6 0 0 1 8 6v1"})
            ] : [
              h("rect",{x:3.5,y:10,width:17,height:12,rx:2}),
              h("path",{d:"M7.5 10V7a4.5 4.5 0 0 1 9 0v3m-4.5 6v2"}),
              h("circle",{cx:12,cy:15,r:.8})
            ])
        });
      }
    }).mount("#" + name + "-control");
  }

  mountInput("username", username, {
    autocomplete: "username", autocapitalize: "none", spellcheck: false, placeholder: "请输入账号"
  });
  mountInput("password", password, { autocomplete: "current-password", placeholder: "请输入密码" });
  form.elements.username.defaultValue = demoUser;
  form.elements.password.defaultValue = demoPassword;
  createApp({
    render: () => h(ElButton, { nativeType: "submit", type: "primary", class: "login-submit", size: "large" }, () => "登录")
  }).mount("#submit-control");

  function setVisibility(visible) {
    showPassword.value = visible;
    toggle.setAttribute("aria-pressed", String(visible));
    toggle.setAttribute("aria-label", visible ? "隐藏密码" : "显示密码");
  }
  toggle.addEventListener("click", () => setVisibility(!showPassword.value));
  form.addEventListener("reset", () => {
    username.value = demoUser;
    password.value = demoPassword;
    setVisibility(false);
  });

  const nav = document.querySelector("#side-nav nav");
  const entries = Array.from(nav.querySelectorAll("[data-view]"), element => ({
    view: element.dataset.view,
    label: element.textContent.trim(),
    icon: element.querySelector("i").className
  }));
  const visibleEntries = ref([]);
  const currentView = ref();
  createApp({
    render() {
      return visibleEntries.value.map(entry => h(ElButton, {
        key: entry.view, nativeType: "button", "data-view": entry.view,
        "aria-current": entry.view === currentView.value ? "page" : undefined
      }, () => [h("i", { class: entry.icon, "aria-hidden": "true" }), entry.label]));
    }
  }).mount(nav);
  window.renderWorkbenchNavigation = (canNavigate, activeView) => {
    visibleEntries.value = entries.filter(entry => canNavigate(entry.view));
    currentView.value = activeView;
  };
})();
