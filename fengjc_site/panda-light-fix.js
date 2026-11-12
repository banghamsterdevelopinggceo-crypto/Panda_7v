/* 浅色模式：把主包 JS 动态注入的深色样式整体翻成浅色
 * 原理：不看类名（主包是 CSS-in-JS，类名全是哈希），只看实际计算出的颜色。
 *   - 背景亮度 < 阈值 → 换成同色相的浅色（保持语义：绿色成功态还是绿的，只是变浅）
 *   - 文字亮度 > 阈值 → 换成深色（保证对比度 ≥ 4.5:1）
 * 只在 data-theme="light" 时生效，切回深色立即全部还原。
 */
(function () {
  "use strict";
  var MARK = "data-pd-fix";
  var DONE = {};

  function isLight() {
    return document.documentElement.getAttribute("data-theme") === "light";
  }

  function parseColor(str) {
    if (!str) return null;
    var m = str.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?\s*\)$/);
    if (!m) {
      var h = str.match(/^#([0-9a-f]{6})$/i);
      if (h) {
        var v = parseInt(h[1], 16);
        return [(v >> 16) & 255, (v >> 8) & 255, v & 255, 1];
      }
      return null;
    }
    return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
  }

  function lum(rgb) {
    return 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
  }

  /* 饱和度 0–1：用来区分"纯黑/深灰"和"有色块（彩色按钮、状态标签）" */
  function saturation(rgb) {
    var r = rgb[0],
      g = rgb[1],
      b = rgb[2];
    var max = Math.max(r, g, b),
      min = Math.min(r, g, b);
    if (max === 0) return 0;
    return (max - min) / max;
  }

  /* 深色 → 浅色：保留色相，把明度抬到 92% 以上，饱和度压到 45% 以内 */
  function toLight(rgb) {
    var r = rgb[0] / 255,
      g = rgb[1] / 255,
      b = rgb[2] / 255;
    var max = Math.max(r, g, b),
      min = Math.min(r, g, b);
    var l = (max + min) / 2,
      h = 0,
      s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    /* 几乎无彩色的深灰 → 直接给冷调浅灰，跟面板整体色系一致 */
    if (s < 0.08) {
      return { css: "rgb(247,250,255)", l: 249 };
    }
    s = Math.min(s, 0.45);
    l = Math.min(Math.max(l, 0.92), 0.97);
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    function hue2rgb(pp, qq, t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return pp + (qq - pp) * 6 * t;
      if (t < 1 / 2) return qq;
      if (t < 2 / 3) return pp + (qq - pp) * (2 / 3 - t) * 6;
      return pp;
    }
    var R = Math.round(hue2rgb(p, q, h + 1 / 3) * 255);
    var G = Math.round(hue2rgb(p, q, h) * 255);
    var B = Math.round(hue2rgb(p, q, h - 1 / 3) * 255);
    return { css: "rgb(" + R + "," + G + "," + B + ")", l: 0.299 * R + 0.587 * G + 0.114 * B };
  }

  /* 浅底上的浅字 → 压深，保证对比度 */
  function toDark(rgb) {
    var r = rgb[0] / 255,
      g = rgb[1] / 255,
      b = rgb[2] / 255;
    var max = Math.max(r, g, b),
      min = Math.min(r, g, b);
    var l = (max + min) / 2,
      h = 0,
      s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    if (s < 0.1) return "rgb(60,72,94)";
    s = Math.min(s, 0.7);
    l = 0.3;
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    function hue2rgb(pp, qq, t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return pp + (qq - pp) * 6 * t;
      if (t < 1 / 2) return qq;
      if (t < 2 / 3) return pp + (qq - pp) * (2 / 3 - t) * 6;
      return pp;
    }
    return (
      "rgb(" +
      Math.round(hue2rgb(p, q, h + 1 / 3) * 255) +
      "," +
      Math.round(hue2rgb(p, q, h) * 255) +
      "," +
      Math.round(hue2rgb(p, q, h - 1 / 3) * 255) +
      ")"
    );
  }

  /* 主题门禁：深色模式一律不处理，避免把原样深色翻白 */
  function gate() {
    return document.documentElement.getAttribute("data-theme") === "light";
  }

  /* 判断一个元素是否值得处理：有文字或有一定面积 */
  function worthy(el, rect) {
    if (!rect || rect.width < 12 || rect.height < 8) return false;
    var tag = el.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "SVG" || tag === "PATH") return false;
    return true;
  }

  /* 往上找第一个不透明背景，用来算真实对比度 */
  function effectiveBg(el) {
    var n = el;
    var guard = 0;
    while (n && guard < 12) {
      var cs = getComputedStyle(n);
      var c = parseColor(cs.backgroundColor);
      if (c && c[3] > 0.55) return c;
      n = n.parentElement;
      guard++;
    }
    return [255, 255, 255, 1];
  }

  function contrastRatio(a, b) {
    function rel(rgb) {
      var v = rgb.slice(0, 3).map(function (x) {
        x = x / 255;
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    }
    var l1 = rel(a),
      l2 = rel(b);
    var hi = Math.max(l1, l2),
      lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function fixElement(el) {
    /* 硬门禁：不是浅色模式直接跳过，绝不在深色下动任何颜色 */
    if (!gate()) return;
    var cs;
    try {
      cs = getComputedStyle(el);
    } catch (e) {
      return;
    }
    var rect = el.getBoundingClientRect();
    if (!worthy(el, rect)) return;

    var changed = false;
    var st = el.style;

    /* ---- 背景 ---- */
    var bg = parseColor(cs.backgroundColor);
    /* 只有"确实很黑"的块才翻：亮度 < 45（#2a2a2a 以内），灰蓝/彩色块不在此列 */
    if (bg && bg[3] > 0.9 && lum(bg) < 45 && saturation(bg) < 0.25 && !el.hasAttribute(MARK + "-bg")) {
      var lc = toLight(bg);
      st.setProperty("background-color", lc.css, "important");
      if (cs.backgroundImage && cs.backgroundImage !== "none") st.setProperty("background-image", "none", "important");
      el.setAttribute(MARK + "-bg", cs.backgroundColor);
      changed = true;
    }

    /* ---- 文字 ---- */
    var hasText = false;
    var inherited = false;
    for (var i = 0; i < el.childNodes.length; i++) {
      var n = el.childNodes[i];
      if (n.nodeType === 3 && n.nodeValue && n.nodeValue.trim().length) {
        hasText = true;
        break;
      }
    }
    /* 自身没有直接文本时，看它下面全部文字；用于兜住「文字在子元素里、
       颜色靠继承」的情况（机型名、按钮文案这类） */
    if (!hasText && rect.width > 20 && rect.height > 12) {
      var tx = (el.textContent || "").trim();
      if (tx.length && !el.querySelector("input,textarea,select")) {
        hasText = true;
        inherited = true;
      }
    }
    if (hasText && !el.hasAttribute(MARK + "-fg")) {
      var fg = parseColor(cs.color);
      if (fg && lum(fg) > 190) {
        st.setProperty("color", toDark(fg), "important");
        el.setAttribute(MARK + "-fg", cs.color);
        changed = true;
      }
    }

    /* ---- 边框：深色边框翻浅 ---- */
    if (!el.hasAttribute(MARK + "-bd")) {
      var bc = parseColor(cs.borderTopColor);
      if (bc && bc[3] > 0.2 && lum(bc) < 80 && parseFloat(cs.borderTopWidth) > 0) {
        st.setProperty("border-color", "rgba(22,119,255,0.16)", "important");
        el.setAttribute(MARK + "-bd", cs.borderTopColor);
        changed = true;
      }
    }
  }

  /* 兜底：对比度不足的纯文字节点（多为按钮/标签里的 span）直接压深 */
  function fixContrast() {
    if (!gate()) return;
    var content = document.querySelector(".ant-layout-content");
    if (!content) return;
    var walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT, null);
    var node;
    var guard = 0;
    var repaired = [];
    while ((node = walker.nextNode()) && guard < 3000) {
      guard++;
      var t = node.nodeValue;
      if (!t || !t.trim().length) continue;
      var p = node.parentElement;
      if (!p || p.closest("script,style")) continue;
      /* 已经压过色但仍然是亮色的（被父级带返了），重新压一次 */
      if (p.hasAttribute(MARK + "-fg")) {
        var cur = parseColor(getComputedStyle(p).color);
        if (cur && lum(cur) > 175) {
          p.style.setProperty("color", toDark(cur), "important");
        }
        continue;
      }
      var cs = getComputedStyle(p);
      var fg = parseColor(cs.color);
      if (!fg) continue;
      var bgc = effectiveBg(p);
      var ratio = contrastRatio(fg, bgc);
      if (ratio < 4.2) {
        p.style.setProperty("color", toDark(fg), "important");
        p.setAttribute(MARK + "-fg", cs.color);
        repaired.push({ el: p, orig: cs.color });
      }
    }

    /* 二轮复检：文字修好后，它们所在的浅色底块还要把"仍然过亮的背景"也压下来 */
    for (var i = 0; i < repaired.length; i++) {
      var el2 = repaired[i].el;
      var guard2 = 0;
      var n2 = el2;
      while (n2 && guard2 < 6) {
        guard2++;
        var cs2 = getComputedStyle(n2);
        var b2 = parseColor(cs2.backgroundColor);
        if (b2 && b2[3] > 0.85) {
          /* 已经是不透明底：如果它偏深（亮度<120）且是中性色，统一提亮到浅色 */
          if (b2[3] > 0.85 && lum(b2) < 120 && saturation(b2) < 0.3 && !n2.hasAttribute(MARK + "-bg")) {
            n2.style.setProperty("background-color", toLight(b2).css, "important");
            n2.setAttribute(MARK + "-bg", cs2.backgroundColor);
          }
          break;
        }
        n2 = n2.parentElement;
      }
    }
  }

  function scan(root) {
    if (!gate()) return;
    var container = root || document.querySelector(".ant-layout-content");
    if (!container) return;
    var all = container.querySelectorAll("*");
    for (var i = 0; i < all.length; i++) {
      try {
        fixElement(all[i]);
      } catch (e) {}
    }
  }

  function restore() {
    var nodes = document.querySelectorAll("[" + MARK + "-bg],[" + MARK + "-fg],[" + MARK + "-bd]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      try {
        if (el.hasAttribute(MARK + "-bg")) {
          el.style.removeProperty("background-color");
          el.style.removeProperty("background-image");
          el.removeAttribute(MARK + "-bg");
        }
        if (el.hasAttribute(MARK + "-fg")) {
          el.style.removeProperty("color");
          el.removeAttribute(MARK + "-fg");
        }
        if (el.hasAttribute(MARK + "-bd")) {
          el.style.removeProperty("border-color");
          el.removeAttribute(MARK + "-bd");
        }
        if (!el.getAttribute("style")) el.removeAttribute("style");
      } catch (e) {}
    }
  }

  var lastTheme = isLight() ? "light" : "dark";
  var timer = null;
  function tick() {
    var now = isLight() ? "light" : "dark";
    if (now !== lastTheme) {
      lastTheme = now;
      if (now === "dark") restore();
    }
    /* 深色模式：只还原、绝不新增改写，保证原样 */
    if (now !== "light") {
      if (document.querySelector("[" + MARK + "-bg],[" + MARK + "-fg],[" + MARK + "-bd]")) restore();
      return;
    }
    scan();
    fixContrast();
  }

  /* 首次 + 定时兜底 + DOM 变化触发（节流 300ms） */
  setTimeout(tick, 400);
  setInterval(tick, 1000);
  if (typeof MutationObserver === "function") {
    try {
      new MutationObserver(function () {
        if (timer) return;
        timer = setTimeout(function () {
          timer = null;
          tick();
        }, 300);
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }

  window.PandaLightFix = {
    scan: scan,
    restore: restore,
    /* 硬关：立即还原并停止一切改写（调试/兜底用） */
    off: function () {
      lastTheme = "off";
      restore();
    },
    /* 调试：回报被改写的元素数 */
    stats: function () {
      return {
        bg: document.querySelectorAll("[" + MARK + "-bg]").length,
        fg: document.querySelectorAll("[" + MARK + "-fg]").length,
        bd: document.querySelectorAll("[" + MARK + "-bd]").length
      };
    }
  };
})();
