/* PandaV7 theme switcher v4
 * Pure ASCII to avoid any encoding issue with nosniff / missing charset.
 * Strategy:
 *   1. Inject override CSS as runtime <style id="panda-light-css">, keep it last in <head>
 *   2. Own data-theme, hijack Element.prototype.setAttribute so host app cannot write it
 *   3. Persist in localStorage with DOM fallback
 */
(function () {
  "use strict";

  var KEY = "theme";
  var LIGHT = "light";
  var DARK = "dark";
  var CSS_ID = "panda-light-css";
  var BTN_ID = "panda-theme-toggle";
  var CSS_URL = "/theme-light.css";
  var ICON_SUN = "\u2600\uFE0F";
  var ICON_MOON = "\uD83C\uDF19";

  var cssText = null;
  var cssLoading = false;
  var selfWrite = false;

  /* ---------- attribute hijack ---------- */
  function hijack() {
    if (window.__pdHijack) return;
    window.__pdHijack = true;
    try {
      var proto = window.Element && window.Element.prototype;
      if (!proto || typeof proto.setAttribute !== "function") return;
      var origSet = proto.setAttribute;
      proto.setAttribute = function (name, value) {
        try {
          if (String(name).toLowerCase() === "data-theme" && !selfWrite) return;
        } catch (e) {}
        return origSet.apply(this, arguments);
      };
    } catch (e) {}
  }

  /* ---------- theme read/write ---------- */
  function domTheme() {
    try {
      return document.documentElement.getAttribute("data-theme");
    } catch (e) {
      return null;
    }
  }

  function readTheme() {
    // cookie is the most durable store here (localStorage can be sandboxed)
    var c = readCookie();
    if (c === LIGHT || c === DARK) return c;
    var d = domTheme();
    if (d === LIGHT || d === DARK) return d;
    try {
      var v = localStorage.getItem(KEY);
      if (v === LIGHT || v === DARK) return v;
    } catch (e) {}
    return DARK;
  }

  function persist(mode) {
    writeCookie(mode);
    try {
      if (localStorage.getItem(KEY) !== mode) localStorage.setItem(KEY, mode);
    } catch (e) {}
  }

  /* ---------- cookie mirror (localStorage can be blocked) ---------- */
  function readCookie() {
    try {
      var m = document.cookie.match(/(?:^|;\s*)pd_theme=(light|dark)/);
      return m ? m[1] : null;
    } catch (e) {
      return null;
    }
  }

  function writeCookie(mode) {
    try {
      if (readCookie() === mode) return;
      document.cookie = "pd_theme=" + mode + "; Path=/; Max-Age=31536000; SameSite=Lax";
    } catch (e) {}
  }

  function forceTheme(mode) {
    var html = document.documentElement;
    if (!html) return;
    selfWrite = true;
    try {
      if (html.getAttribute("data-theme") !== mode) html.setAttribute("data-theme", mode);
      if (mode === DARK) {
        if (!html.classList.contains("dark")) html.classList.add("dark");
      } else if (html.classList.contains("dark")) {
        html.classList.remove("dark");
      }
    } finally {
      selfWrite = false;
    }
  }

  /* ---------- CSS injection ---------- */
  function ensureLast() {
    if (!cssText) return;
    var head = document.head;
    if (!head) return;
    var el = document.getElementById(CSS_ID);
    if (!el) {
      el = document.createElement("style");
      el.id = CSS_ID;
      el.textContent = cssText;
      head.appendChild(el);
      return;
    }
    if (head.lastElementChild !== el) head.appendChild(el);
  }

  function loadCss() {
    if (cssText || cssLoading) return;
    cssLoading = true;
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", CSS_URL + "?t=" + Date.now(), true);
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) return;
        cssLoading = false;
        if (xhr.status >= 200 && xhr.status < 300 && xhr.responseText) {
          cssText = xhr.responseText;
          ensureLast();
        }
      };
      xhr.onerror = function () {
        cssLoading = false;
      };
      xhr.send();
    } catch (e) {
      cssLoading = false;
    }
  }

  /* ---------- button ---------- */
  function syncBtn(mode) {
    var b = document.getElementById(BTN_ID);
    if (!b) return;
    var icon = mode === DARK ? ICON_SUN : ICON_MOON;
    if (b.textContent !== icon) b.textContent = icon;
  }

  function toggle() {
    var next = readTheme() === DARK ? LIGHT : DARK;
    forceTheme(next);
    persist(next);
    ensureLast();
    syncBtn(next);
    try {
      if (next === LIGHT) { patchInlinePanels(); lightenInline(); }
      else restoreInline();
    } catch (e) {}
    try {
      document.documentElement.classList.add("ant-theme-anim");
      setTimeout(function () {
        try {
          document.documentElement.classList.remove("ant-theme-anim");
        } catch (e) {}
      }, 260);
    } catch (e) {}
  }

  function makeBtn() {
    if (document.getElementById(BTN_ID)) return true;
    if (!document.body) return false;
    var b = document.createElement("button");
    b.id = BTN_ID;
    b.type = "button";
    b.setAttribute("aria-label", "theme");
    b.addEventListener("click", function (ev) {
      try {
        ev.preventDefault();
        ev.stopPropagation();
      } catch (e) {}
      toggle();
    });
    var host = findHeaderSlot();
    if (host) {
      host.parentNode.insertBefore(b, host);
      b.setAttribute("data-pd-mode", "inline");
    } else {
      document.body.appendChild(b);
      b.removeAttribute("data-pd-mode");
    }
    syncBtn(readTheme());
    return true;
  }

  /* ---------- find the header slot just before the online badge ----------
   * Header layout: [collapse] [title] [spacer] [badge 1 + online text] [avatar].
   * Place the toggle right before the badge group.
   */
  function findHeaderSlot() {
    try {
      var header = document.querySelector(".ant-layout-header");
      if (!header) return null;
      // the badge group: div whose first child is .ant-badge and contains online label text
      var divs = header.querySelectorAll(":scope > div");
      for (var i = 0; i < divs.length; i++) {
        var d = divs[i];
        if (d.querySelector(".ant-badge") && /\u5728\u7ebf|online/i.test(d.textContent || "")) return d;
      }
      // fallback: any element with .ant-badge inside header
      var badge = header.querySelector(".ant-badge");
      if (badge) {
        var p = badge.parentNode;
        if (p && p !== header) return p;
        return badge;
      }
    } catch (e) {}
    return null;
  }

  /* ---------- keep button in the right place ---------- */
  function placeBtn() {
    var b = document.getElementById(BTN_ID);
    if (!b) return;
    var host = findHeaderSlot();
    if (host && host.parentNode) {
      if (b.nextSibling !== host || b.parentNode !== host.parentNode) {
        host.parentNode.insertBefore(b, host);
      }
      if (b.getAttribute("data-pd-mode") !== "inline") {
        b.setAttribute("data-pd-mode", "inline");
        b.classList.add("pd-inline");
      }
    } else if (!host) {
      if (b.parentNode !== document.body) document.body.appendChild(b);
      if (b.getAttribute("data-pd-mode") !== "fixed") {
        b.setAttribute("data-pd-mode", "fixed");
        b.classList.remove("pd-inline");
      }
    }
  }

  /* ---------- patch inline translucent panels ----------
   * The host app sets inline `background: rgba(255,255,255,0.75)` on device list
   * containers, which beats any class-based CSS. We rewrite the inline value per theme.
   */
  var INLINE_SEEN = "data-pd-inline-bg";
  /* inline dark colors used by the host app on control clusters */
  var DARK_MAP = [
    [/rgb\(\s*15,\s*23,\s*42\s*\)/g, "rgb(240, 245, 252)"],
    [/rgb\(\s*26,\s*36,\s*54\s*\)/g, "rgb(247, 250, 255)"],
    [/rgb\(\s*21,\s*29,\s*44\s*\)/g, "rgb(250, 252, 255)"],
    [/rgb\(\s*28,\s*33,\s*40\s*\)/g, "rgb(255, 255, 255)"],
    [/rgba\(\s*255,\s*255,\s*255,\s*0?\.(?:0[1-9]|1\d|2\d|3\d)\)/g, "rgba(16, 40, 90, 0.06)"]
  ];

  function lightenInline() {
    if (readTheme() !== LIGHT) return;
    try {
      var nodes = document.querySelectorAll(".ant-layout-content [style]");
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        var st = el.getAttribute("style");
        if (!st || st.indexOf("background") === -1) continue;
        var orig = el.getAttribute("data-pd-orig");
        if (!orig) {
          el.setAttribute("data-pd-orig", st);
        } else {
          st = orig;
        }
        var next = st;
        for (var k = 0; k < DARK_MAP.length; k++) next = next.replace(DARK_MAP[k][0], DARK_MAP[k][1]);
        if (next !== st) el.setAttribute("style", next);
      }
    } catch (e) {}
  }

  /* restore inline styles to their original values when switching back to dark */
  function restoreInline() {
    try {
      var a = document.querySelectorAll("[data-pd-orig]");
      for (var i = 0; i < a.length; i++) {
        try {
          a[i].setAttribute("style", a[i].getAttribute("data-pd-orig"));
          a[i].removeAttribute("data-pd-orig");
        } catch (e) {}
      }
      var b = document.querySelectorAll("[" + INLINE_SEEN + "]");
      for (var j = 0; j < b.length; j++) {
        try {
          if (b[j].getAttribute(INLINE_SEEN) === "light") {
            b[j].setAttribute(
              "style",
              (b[j].getAttribute("style") || "")
                .replace(/rgba\(255,\s*255,\s*255,\s*0?\.96\)/g, "rgba(255, 255, 255, 0.75)")
                .replace(/border:\s*1px solid rgba\(16,\s*40,\s*90,\s*0?\.08\)/g, "border: 1px solid rgb(232, 232, 232)")
            );
          }
          b[j].removeAttribute(INLINE_SEEN);
        } catch (e) {}
      }
    } catch (e) {}
  }
  function patchInlinePanels() {
    try {
      var zones = document.querySelectorAll(".ant-layout-content div[style]");
      var mode = readTheme();
      for (var i = 0; i < zones.length; i++) {
        var el = zones[i];
        var st = el.getAttribute("style") || "";
        if (st.indexOf("rgba(255, 255, 255, 0.75)") === -1 && st.indexOf("rgba(255,255,255,0.75)") === -1) {
          if (el.getAttribute(INLINE_SEEN) === "light") {
            // we changed it before and host re-rendered with its own value or none
            el.removeAttribute(INLINE_SEEN);
          }
          continue;
        }
        if (mode === LIGHT) {
          if (el.getAttribute(INLINE_SEEN) !== "light") {
            el.setAttribute(
              "style",
              st
                .replace(/rgba\(255,\s*255,\s*255,\s*0?\.75\)/g, "rgba(255, 255, 255, 0.96)")
                .replace(/border:\s*1px solid rgb\(232,\s*232,\s*232\)/g, "border: 1px solid rgba(16, 40, 90, 0.08)")
            );
            el.setAttribute(INLINE_SEEN, "light");
          }
        }
      }
    } catch (e) {}
  }

  /* ---------- start ---------- */
  hijack();
  forceTheme(readTheme());
  loadCss();

  function start() {
    makeBtn();
    placeBtn();
    ensureLast();
    loadCss();
    if (typeof MutationObserver === "function") {
      try {
        new MutationObserver(function () {
          ensureLast();
          if (!document.getElementById(BTN_ID)) makeBtn();
          placeBtn();
          patchInlinePanels();
        }).observe(document.head || document.documentElement, { childList: true });
      } catch (e) {}
    }
    setInterval(function () {
      var want = readTheme();
      if (domTheme() !== want) forceTheme(want);
      ensureLast();
      if (!document.getElementById(BTN_ID)) makeBtn();
      placeBtn();
      if (want === LIGHT) {
        patchInlinePanels();
        lightenInline();
      }
      syncBtn(want);
      if (!cssText) loadCss();
    }, 600);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  window.PandaTheme = {
    get: readTheme,
    set: function (m) {
      var v = m === LIGHT ? LIGHT : DARK;
      forceTheme(v);
      persist(v);
      syncBtn(v);
    },
    toggle: toggle,
    reloadCss: function () {
      cssText = null;
      loadCss();
    }
  };
})();
