(function shellControls(){
  "use strict";

  const bench = document.getElementById("workbench");
  const side = document.getElementById("side-nav");
  const mobile = window.matchMedia("(max-width: 700px)");
  const brand = side.querySelector(".wordmark");
  const sideBrand = side.querySelector(".sidebar-brand-row");
  const mobileBrand = document.getElementById("mobile-brand-slot");
  const navToggle = document.getElementById("nav-toggle");
  const profile = bench.querySelector(".account-profile");
  const accountToggle = document.getElementById("account-menu-toggle");
  const accountMenu = document.getElementById("account-menu");
  const portalSwitch = document.getElementById("portal-switch");
  const logout = document.getElementById("logout");

  function toggleAccount(open, returnFocus = false) {
    accountMenu.hidden = !open;
    accountToggle.setAttribute("aria-expanded", String(open));
    if (open) logout.focus();
    else if (returnFocus) accountToggle.focus();
  }

  function layoutNavigation() {
    const opened = mobile.matches && bench.classList.contains("nav-open");
    const slot = mobile.matches && !opened ? mobileBrand : sideBrand;
    if (brand.parentElement !== slot) slot.prepend(brand);
    side.inert = mobile.matches && !opened;
    navToggle.setAttribute("aria-expanded", String(opened));
    navToggle.setAttribute("aria-label", opened ? "收起导航" : "展开导航");
  }

  function toggleNavigation(open, restore = false) {
    bench.classList.toggle("nav-open", mobile.matches && open);
    if (open) toggleAccount(false);
    layoutNavigation();
    if (open && mobile.matches) {
      const first = side.querySelector('nav [aria-current="page"]:not([hidden])') ||
        side.querySelector("nav button:not([hidden])");
      first?.focus();
    } else if (restore) navToggle.focus();
  }

  layoutNavigation();
  mobile.addEventListener("change", () => { toggleNavigation(false); toggleAccount(false); });
  navToggle.addEventListener("click", () => toggleNavigation(!bench.classList.contains("nav-open")));
  document.getElementById("nav-close").addEventListener("click", () => toggleNavigation(false, true));
  document.getElementById("nav-backdrop").addEventListener("click", () => toggleNavigation(false, true));
  side.querySelector("nav").addEventListener("click", event => {
    if (!event.target.closest("[data-view]")) return;
    if (mobile.matches) {
      toggleNavigation(false);
      document.getElementById("page-name").focus({ preventScroll: true });
    }
  });

  accountToggle.addEventListener("click", () => toggleAccount(accountMenu.hidden));
  accountToggle.addEventListener("keydown", event => {
    if (["ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      toggleAccount(true);
    }
  });
  accountMenu.addEventListener("keydown", event => {
    if (["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      logout.focus();
    }
  });
  profile.addEventListener("focusout", event => {
    if (event.relatedTarget && !profile.contains(event.relatedTarget)) toggleAccount(false);
  });
  document.addEventListener("pointerdown", event => {
    if (!profile.contains(event.target)) toggleAccount(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !accountMenu.hidden) {
      event.preventDefault();
      toggleAccount(false, true);
    } else if (event.key === "Escape" && bench.classList.contains("nav-open")) {
      event.preventDefault();
      toggleNavigation(false, true);
    } else if (event.key === "Tab" && bench.classList.contains("nav-open")) {
      const buttons = [...side.querySelectorAll("button:not([hidden])")];
      const first = buttons[0];
      const last = buttons.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  });

  portalSwitch.addEventListener("click", event => {
    const option = event.target.closest("[data-portal-option]");
    if (!option || option.dataset.portalOption === bench.dataset.portal) return;
    toggleAccount(false);
    toggleNavigation(false);
    window.BankPortal.switchTo(option.dataset.portalOption);
  });
  document.getElementById("account-points").addEventListener("click", () => {
    if (bench.dataset.portal !== "user") return;
    toggleAccount(false);
    toggleNavigation(false);
    navigate("profile");
    const section = document.getElementById("credit-section");
    section?.focus();
    section?.scrollIntoView({ block: "center" });
  });
  logout.addEventListener("click", () => {
    toggleAccount(false);
    toggleNavigation(false);
  });
})();

