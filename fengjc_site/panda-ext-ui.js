/* PandaV7 扩展前端 —— 纯 DOM 注入，不改主包
 * 1) 侧边栏新增「TG 配置」菜单 + 右侧抽屉（主/代理机器人、ChatID、测试、上下线开关）
 * 2) AI 数据分析下拉里新增 DeepSeek 选项（同款密钥录入方式）
 * 3) 设备上下线 TG 通知文案预览
 * 依赖后端 /api/tg/* /api/ai/deepseek* /api/device/quick-stats （已挂载，需 Bearer token）
 */
(function () {
  "use strict";
  if (window.__pandaExtLoaded) return;
  window.__pandaExtLoaded = true;

  var API = "";
  var COLORS = {
    blue: "#1677ff",
    green: "#22c55e",
    red: "#ef4444",
    orange: "#f59e0b"
  };

  /* ---------------- 基础工具 ---------------- */
  function token() {
    try {
      var t = localStorage.getItem("token");
      if (t) return t;
    } catch (e) {}
    try {
      var m = document.cookie.match(/(?:^|;\s*)token=([^;]+)/);
      if (m) return decodeURIComponent(m[1]);
    } catch (e) {}
    var keys = ["pd_token", "auth_token", "jwt"];
    for (var i = 0; i < keys.length; i++) {
      try {
        var v = localStorage.getItem(keys[i]);
        if (v) return v;
      } catch (e) {}
    }
    return "";
  }

  function api(path, opts) {
    var o = opts || {};
    var headers = { "Content-Type": "application/json" };
    var t = token();
    if (t) headers.Authorization = "Bearer " + t;
    return fetch(path, {
      method: o.method || "GET",
      headers: headers,
      body: o.body ? JSON.stringify(o.body) : undefined,
      credentials: "same-origin"
    }).then(function (r) {
      return r.json().catch(function () {
        return { success: false, message: "HTTP " + r.status };
      });
    });
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function elHtml(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    e.innerHTML = html;
    return e;
  }

  var ICON_PANDA =
    '<svg viewBox="0 0 64 64" width="1em" height="1em" fill="currentColor" aria-hidden="true">' +
    '<circle cx="16" cy="17" r="9"/><circle cx="48" cy="17" r="9"/>' +
    '<ellipse cx="32" cy="36" rx="21" ry="19"/>' +
    '<circle cx="24" cy="34" r="4.5" fill="#fff"/><circle cx="40" cy="34" r="4.5" fill="#fff"/>' +
    '<circle cx="24" cy="34" r="2.4" fill="#1b1b1b"/><circle cx="40" cy="34" r="2.4" fill="#1b1b1b"/>' +
    '<ellipse cx="32" cy="43" rx="3.4" ry="2.6" fill="#1b1b1b"/>' +
    "</svg>";

  /* ---------------- 主题感知 ---------------- */
  function isLight() {
    return document.documentElement.getAttribute("data-theme") === "light";
  }
  function T() {
    return isLight()
      ? {
          bg: "#ffffff",
          bg2: "#f5f9ff",
          bg3: "#eef4ff",
          border: "rgba(22,119,255,0.14)",
          text: "#14213d",
          sub: "#5a6b8c",
          inputBg: "#ffffff",
          shadow: "0 18px 50px rgba(16,40,90,0.18)"
        }
      : {
          bg: "#0d1729",
          bg2: "#111d33",
          bg3: "#16243d",
          border: "rgba(90,150,255,0.18)",
          text: "#e6edf3",
          sub: "#8b98b4",
          inputBg: "#0a1424",
          shadow: "0 18px 50px rgba(0,0,0,0.55)"
        };
  }

  /* ---------------- 抽屉 ---------------- */
  var drawerEl = null;
  var maskEl = null;
  var drawerThemeWatcher = null;

  /* 主题变化时重绘当前抽屉（颜色来自 T()，切换后必须重刷） */
  function watchThemeForDrawer() {
    if (drawerThemeWatcher) return;
    var last = isLight() ? "light" : "dark";
    drawerThemeWatcher = setInterval(function () {
      var now = isLight() ? "light" : "dark";
      if (now === last) return;
      last = now;
      if (!drawerEl) return;
      var c = T();
      drawerEl.style.background = c.bg;
      drawerEl.style.backgroundColor = c.bg;
      drawerEl.style.color = c.text;
      drawerEl.style.borderLeftColor = c.border;
      var head = drawerEl.firstChild;
      var body = drawerEl.lastChild;
      if (head) {
        head.style.background = c.bg;
        head.style.borderBottomColor = c.border;
      }
      if (body) {
        body.style.background = c.bg;
        var kids = body.querySelectorAll("div,pre,input,span,button");
        for (var i = 0; i < kids.length; i++) {
          var k = kids[i];
          var cls = k.getAttribute("data-pd-k");
          if (cls === "box") {
            k.style.background = c.bg2;
            k.style.borderColor = c.border;
          } else if (cls === "tip") {
            k.style.background = isLight() ? "#eef6ff" : "rgba(22,119,255,.12)";
            k.style.borderColor = c.border;
            k.style.color = c.sub;
          } else if (cls === "inp") {
            k.style.background = c.inputBg;
            k.style.borderColor = c.border;
            k.style.color = c.text;
          } else if (cls === "lbl") {
            k.style.color = c.text;
          } else if (cls === "hint") {
            k.style.color = c.sub;
          } else if (cls === "pre") {
            k.style.background = isLight() ? "#f5f9ff" : "#0a1424";
            k.style.borderColor = c.border;
            k.style.color = c.text;
          }
        }
      }
    }, 500);
  }

  function closeDrawer() {
    if (maskEl && maskEl.parentNode) maskEl.parentNode.removeChild(maskEl);
    if (drawerEl && drawerEl.parentNode) drawerEl.parentNode.removeChild(drawerEl);
    maskEl = null;
    drawerEl = null;
  }

  function openDrawer(title, contentNode, width) {
    closeDrawer();
    /* 内容先打好主题标记，方便切换主题时精确重刷 */
    markThemeNodes(contentNode);
    var c = T();
    maskEl = el("div");
    maskEl.id = "panda-ext-mask";
    maskEl.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:2147483200;";
    maskEl.addEventListener("click", closeDrawer);

    drawerEl = el("div");
    drawerEl.id = "panda-ext-drawer";
    drawerEl.style.cssText = [
      "position:fixed",
      "top:0",
      "right:0",
      "bottom:0",
      "width:" + (width || 560) + "px",
      "max-width:96vw",
      "background:" + c.bg + " !important",
      "background-color:" + c.bg + " !important",
      "opacity:1 !important",
      "color:" + c.text,
      "z-index:2147483201",
      "display:flex",
      "flex-direction:column",
      "box-shadow:" + c.shadow,
      "border-left:1px solid " + c.border,
      "font-family:inherit",
      "isolation:isolate",
      "animation:pandaSlideIn .22s ease"
    ].join(";");

    var head = el("div");
    head.style.cssText =
      "display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid " +
      c.border +
      ";flex:0 0 auto;";
    var h = el("div");
    h.style.cssText = "display:flex;align-items:center;gap:10px;font-size:16px;font-weight:700;";
    h.innerHTML = '<span style="display:inline-flex;width:22px;height:22px;">' + ICON_PANDA + "</span>" + title;
    var x = el("button", null, "✕");
    x.style.cssText =
      "border:none;background:transparent;color:" + c.sub + ";font-size:18px;cursor:pointer;line-height:1;padding:4px 8px;border-radius:6px;";
    x.addEventListener("click", closeDrawer);
    head.appendChild(h);
    head.appendChild(x);

    var body = el("div");
    body.style.cssText = "flex:1 1 auto;overflow:auto;padding:18px 20px 40px;";
    body.appendChild(contentNode);

    head.style.background = c.bg;
    body.style.background = c.bg;
    head.setAttribute("data-pd-k", "head");
    body.setAttribute("data-pd-k", "body");
    drawerEl.appendChild(head);
    drawerEl.appendChild(body);
    /* antd 的 CSS-in-JS 会往 body > div 上加样式，这里用内联 !important 兜住 */
    drawerEl.setAttribute("data-panda-ext", "1");
    watchThemeForDrawer();
    document.body.appendChild(maskEl);
    document.body.appendChild(drawerEl);
    return body;
  }

  /* 给内容里用到的容器/输入框/提示打上 data-pd-k，主题切换时按标记重刷 */
  function markThemeNodes(root) {
    if (!root) return;
    var all = root.querySelectorAll ? root.querySelectorAll("*") : [];
    for (var i = 0; i < all.length; i++) {
      var n = all[i];
      if (n.getAttribute("data-pd-k")) continue;
      var tag = n.tagName;
      if (tag === "INPUT") n.setAttribute("data-pd-k", "inp");
      else if (tag === "PRE") n.setAttribute("data-pd-k", "pre");
      else if (tag === "BUTTON") continue;
      else if (n.style && n.style.background && /rgb\(|rgba\(/.test(n.style.background)) n.setAttribute("data-pd-k", "box");
    }
  }

  /* ---------------- 表单控件 ---------------- */
  function field(label, inputEl, hint) {
    var wrap = el("div");
    wrap.style.cssText = "margin-bottom:16px;";
    var lb = el("div", null, label);
    lb.style.cssText = "font-size:13px;font-weight:600;margin-bottom:7px;color:" + T().text + ";";
    wrap.appendChild(lb);
    wrap.appendChild(inputEl);
    if (hint) {
      var ht = el("div", null, hint);
      ht.style.cssText = "font-size:12px;margin-top:5px;color:" + T().sub + ";line-height:1.5;";
      wrap.appendChild(ht);
    }
    return wrap;
  }

  function input(value, placeholder, type) {
    var c = T();
    var i = el("input");
    i.type = type || "text";
    i.value = value || "";
    i.placeholder = placeholder || "";
    i.style.cssText = [
      "width:100%",
      "box-sizing:border-box",
      "padding:10px 12px",
      "border-radius:8px",
      "border:1px solid " + c.border,
      "background:" + c.inputBg,
      "color:" + c.text,
      "font-size:13px",
      "font-family:inherit",
      "outline:none"
    ].join(";");
    i.addEventListener("focus", function () {
      i.style.borderColor = COLORS.blue;
    });
    i.addEventListener("blur", function () {
      i.style.borderColor = c.border;
    });
    return i;
  }

  function btn(text, kind) {
    var map = { primary: COLORS.blue, ok: COLORS.green, danger: COLORS.red, warn: COLORS.orange };
    var bg = map[kind || "primary"] || COLORS.blue;
    var b = el("button", null, text);
    b.style.cssText = [
      "padding:9px 18px",
      "border:none",
      "border-radius:8px",
      "background:" + bg,
      "color:#fff",
      "font-size:13px",
      "font-weight:600",
      "cursor:pointer",
      "font-family:inherit",
      "transition:opacity .15s"
    ].join(";");
    b.addEventListener("mouseenter", function () {
      b.style.opacity = "0.88";
    });
    b.addEventListener("mouseleave", function () {
      b.style.opacity = "1";
    });
    return b;
  }

  function switchEl(checked) {
    var c = T();
    var s = el("div");
    var on = !!checked;
    function paint() {
      s.style.cssText =
        "width:44px;height:24px;border-radius:999px;position:relative;cursor:pointer;transition:background .2s;flex:0 0 auto;background:" +
        (on ? COLORS.green : c.bg3) +
        ";border:1px solid " +
        (on ? COLORS.green : c.border) +
        ";";
      s.innerHTML =
        '<span style="position:absolute;top:2px;left:' +
        (on ? "22px" : "2px") +
        ';width:18px;height:18px;border-radius:50%;background:#fff;transition:left .2s;box-shadow:0 1px 3px rgba(0,0,0,.25);"></span>';
    }
    paint();
    s.addEventListener("click", function () {
      on = !on;
      paint();
      if (s.dataset.onChange) s.dataset.onChange(on);
    });
    s.getValue = function () {
      return on;
    };
    return s;
  }

  function toast(msg, ok) {
    var t = el("div", null, msg);
    t.style.cssText = [
      "position:fixed",
      "left:50%",
      "top:24px",
      "transform:translateX(-50%)",
      "z-index:2147483400",
      "padding:11px 20px",
      "border-radius:10px",
      "font-size:13px",
      "font-weight:600",
      "color:#fff",
      "background:" + (ok === false ? COLORS.red : ok === true ? COLORS.green : COLORS.blue),
      "box-shadow:0 10px 30px rgba(0,0,0,.28)",
      "font-family:inherit",
      "max-width:80vw",
      "line-height:1.5"
    ].join(";");
    document.body.appendChild(t);
    setTimeout(function () {
      if (t.parentNode) t.parentNode.removeChild(t);
    }, 2600);
  }

  /* ---------------- TG 配置面板 ---------------- */
  function botBlock(key, title, data) {
    var c = T();
    var box = el("div");
    box.style.cssText =
      "border:1px solid " + c.border + ";border-radius:12px;padding:16px;margin-bottom:16px;background:" + c.bg2 + ";";

    var head = el("div");
    head.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;";
    var ttl = el("div", null, title);
    ttl.style.cssText = "font-size:14px;font-weight:700;";
    var sw = switchEl(data.enabled);
    head.appendChild(ttl);
    head.appendChild(sw);
    box.appendChild(head);

    var tkIn = input("", data.hasToken ? "留空=不修改，填 - 清空" : "123456789:AAHxxxxxxxxxxxxxxxxxxx", "text");
    box.appendChild(
      field(
        "Bot Token" + (data.hasToken ? "（当前：" + data.tokenMasked + "）" : ""),
        tkIn,
        "找 @BotFather 创建机器人后获取"
      )
    );

    var cidIn = input(data.chatId || "", "个人填 123456789  群组填 -1001234567890");
    box.appendChild(field("Chat ID", cidIn, "个人 ID 与机器人对话一次后查 /getUpdates；群组为负数，需把机器人拉进群并设为管理员"));

    var thIn = input(data.threadId || "", "可选，话题 ID（群组开启了话题时填）");
    box.appendChild(field("话题 ID（可选）", thIn));

    var act = el("div");
    act.style.cssText = "display:flex;gap:10px;margin-top:4px;";
    var testB = btn("测试连接", "ok");
    var stat = el("span");
    stat.style.cssText = "font-size:12px;color:" + c.sub + ";align-self:center;";

    testB.addEventListener("click", function () {
      stat.textContent = "发送中…";
      api("/api/tg/test", {
        method: "POST",
        body: {
          target: key,
          token: tkIn.value.trim(),
          chatId: cidIn.value.trim(),
          threadId: thIn.value.trim()
        }
      })
        .then(function (r) {
          if (r.success) {
            stat.style.color = COLORS.green;
            stat.textContent = "✅ " + (r.message || "已发送");
            toast("已发送，请到 TG 查看", true);
          } else {
            stat.style.color = COLORS.red;
            stat.textContent = "❌ " + (r.message || "失败");
            toast(r.message || "发送失败", false);
          }
        })
        .catch(function (e) {
          stat.style.color = COLORS.red;
          stat.textContent = "❌ " + e.message;
        });
    });

    act.appendChild(testB);
    act.appendChild(stat);
    box.appendChild(act);

    box.__collect = function () {
      return {
        token: tkIn.value.trim(),
        chatId: cidIn.value.trim(),
        threadId: thIn.value.trim(),
        enabled: sw.getValue()
      };
    };
    return box;
  }

  function openTgPanel() {
    api("/api/tg/config")
      .then(function (r) {
        var cfg = (r && r.data) || { bots: { primary: {}, proxy: {} }, events: {}, brand: {} };
        var c = T();
        var wrap = el("div");

        var tip = el("div");
        tip.style.cssText = [
          "padding:12px 14px",
          "border-radius:10px",
          "font-size:12.5px",
          "line-height:1.7",
          "margin-bottom:18px",
          "background:" + (isLight() ? "#eef6ff" : "rgba(22,119,255,.12)"),
          "border:1px solid " + c.border,
          "color:" + c.sub
        ].join(";");
        tip.innerHTML =
          "🐼 设备上线 / 离线时自动推送通知到 Telegram。<br/>" +
          "主机器人给全部设备用；代理机器人可单独配置一套（例如发给下级代理）。";
        wrap.appendChild(tip);

        var b1 = botBlock("primary", "主机器人（个人 / 群组）", cfg.bots.primary || {});
        var b2 = botBlock("proxy", "代理机器人（单独通知）", cfg.bots.proxy || {});
        wrap.appendChild(b1);
        wrap.appendChild(b2);

        /* 事件开关 */
        var evBox = el("div");
        evBox.style.cssText =
          "border:1px solid " + c.border + ";border-radius:12px;padding:16px;margin-bottom:16px;background:" + c.bg2 + ";";
        var evTitle = el("div", null, "通知事件");
        evTitle.style.cssText = "font-size:14px;font-weight:700;margin-bottom:14px;";
        evBox.appendChild(evTitle);

        function row(label, sw, hint) {
          var r = el("div");
          r.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:8px 0;";
          var l = el("div");
          var a = el("div", null, label);
          a.style.cssText = "font-size:13px;";
          l.appendChild(a);
          if (hint) {
            var hh = el("div", null, hint);
            hh.style.cssText = "font-size:12px;color:" + c.sub + ";margin-top:3px;";
            l.appendChild(hh);
          }
          r.appendChild(l);
          r.appendChild(sw);
          return r;
        }

        var swOnline = switchEl(cfg.events && cfg.events.online !== false);
        var swOffline = switchEl(cfg.events && cfg.events.offline !== false);
        evBox.appendChild(row("设备上线通知", swOnline, "设备建立隧道时推送"));
        evBox.appendChild(row("设备离线通知", swOffline, "超过等待时长仍未恢复才推送，避免网络抖动误报"));

        var delayIn = input(String((cfg.events && cfg.events.offlineDelaySec) || 180), "180");
        delayIn.style.width = "120px";
        var delayRow = row("离线判定延迟（秒）", delayIn, "10–1800 秒，默认 180");
        evBox.appendChild(delayRow);
        wrap.appendChild(evBox);

        /* 文案预览 */
        var prevBtn = btn("预览通知文案", "warn");
        var prevBox = el("pre");
        prevBox.style.cssText = [
          "display:none",
          "margin-top:12px",
          "padding:14px",
          "border-radius:10px",
          "font-size:12px",
          "line-height:1.6",
          "white-space:pre-wrap",
          "word-break:break-all",
          "background:" + (isLight() ? "#f5f9ff" : "#0a1424"),
          "border:1px solid " + c.border,
          "color:" + c.text,
          "font-family:ui-monospace,Consolas,monospace"
        ].join(";");
        prevBtn.addEventListener("click", function () {
          api("/api/device/quick-stats")
            .then(function (rr) {
              var real = (rr && rr.data && rr.data.list) || [];
              var pick = null;
              for (var qi = 0; qi < real.length; qi++) {
                if (Number(real[qi].is_connected) === 1) {
                  pick = real[qi];
                  break;
                }
              }
              if (!pick) pick = real[0];
              var dev = pick || {
                device_id: "（暂无设备）",
                brand: "",
                model: "",
                battery_level: 0,
                network_type: "未知",
                public_ip: "未知"
              };
              var bat = Math.max(0, Math.min(100, Number(dev.battery_level) || 0));
              var filled = Math.round(bat / 10);
              var bar = "▮".repeat(filled) + "▯".repeat(10 - filled) + " " + bat + "%";
              prevBox.textContent =
                "🐼 熊猫面板\n🟢 设备上线\n\n" +
                "📱 设备：" + (dev.brand || "") + (dev.model || "") + " (" + dev.device_id + ")\n" +
                "🔋 电量：" + bar + "\n" +
                "📶 网络：" + (dev.network_type || "未知") + "\n" +
                "🌐 IP：" + (dev.public_ip || "未知") + "\n" +
                "🕐 时间：" + new Date().toLocaleString("zh-CN");
              prevBox.style.display = "block";
            })
            .catch(function () {
              prevBox.style.display = "block";
            });
        });
        wrap.appendChild(prevBtn);
        wrap.appendChild(prevBox);

        /* 保存 */
        var saveBar = el("div");
        saveBar.style.cssText = "margin-top:22px;display:flex;gap:12px;align-items:center;";
        var saveB = btn("保存配置", "primary");
        var saveMsg = el("span");
        saveMsg.style.cssText = "font-size:12px;color:" + c.sub + ";";
        saveB.addEventListener("click", function () {
          var p1 = b1.__collect();
          var p2 = b2.__collect();
          saveMsg.textContent = "保存中…";
          api("/api/tg/config", {
            method: "POST",
            body: {
              bots: {
                primary: { token: p1.token || "", chatId: p1.chatId, threadId: p1.threadId, enabled: p1.enabled },
                proxy: { token: p2.token || "", chatId: p2.chatId, threadId: p2.threadId, enabled: p2.enabled }
              },
              events: {
                online: swOnline.getValue(),
                offline: swOffline.getValue(),
                offlineDelaySec: Number(delayIn.value) || 180
              }
            }
          })
            .then(function (rr) {
              if (rr.success) {
                saveMsg.style.color = COLORS.green;
                saveMsg.textContent = "✅ 已保存";
                toast("配置已保存", true);
              } else {
                saveMsg.style.color = COLORS.red;
                saveMsg.textContent = "❌ " + (rr.message || "失败");
              }
            })
            .catch(function (e) {
              saveMsg.style.color = COLORS.red;
              saveMsg.textContent = "❌ " + e.message;
            });
        });
        saveBar.appendChild(saveB);
        saveBar.appendChild(saveMsg);
        wrap.appendChild(saveBar);

        openDrawer("TG 配置", wrap, 580);
      })
      .catch(function (e) {
        toast("读取 TG 配置失败：" + e.message, false);
      });
  }

  /* ---------------- DeepSeek 配置面板 ---------------- */
  function openDeepSeekPanel() {
    api("/api/ai/deepseek-config")
      .then(function (r) {
        var d = (r && r.data) || {};
        var c = T();
        var wrap = el("div");

        var tip = el("div");
        tip.style.cssText = [
          "padding:12px 14px",
          "border-radius:10px",
          "font-size:12.5px",
          "line-height:1.7",
          "margin-bottom:18px",
          "background:" + (isLight() ? "#eef6ff" : "rgba(22,119,255,.12)"),
          "border:1px solid " + c.border,
          "color:" + c.sub
        ].join(";");
        tip.innerHTML =
          "🐼 密钥录入方式和 Gemini 一样：粘贴 API Key → 保存 → 测试。<br/>" +
          "获取地址：<b>platform.deepseek.com</b> → API keys。";
        wrap.appendChild(tip);

        var keyIn = input("", d.hasKey ? "留空=不修改，填 - 清空" : "sk-xxxxxxxxxxxxxxxxxxxxxxxx");
        wrap.appendChild(
          field(
            "DeepSeek API Key" + (d.hasKey ? "（当前：" + d.apiKeyMasked + "）" : ""),
            keyIn,
            "保存在后端 settings 表，前端只回显掩码"
          )
        );

        var modelIn = input(d.model || "deepseek-chat", "deepseek-chat");
        wrap.appendChild(field("模型", modelIn, "deepseek-chat（通用）/ deepseek-reasoner（推理）"));

        var baseIn = input(d.baseUrl || "https://api.deepseek.com", "https://api.deepseek.com");
        wrap.appendChild(field("接口地址", baseIn, "用中转站时改成中转地址"));

        var act = el("div");
        act.style.cssText = "display:flex;gap:12px;align-items:center;margin-top:6px;";
        var testB = btn("测试连接", "ok");
        var saveB = btn("保存", "primary");
        var msg = el("span");
        msg.style.cssText = "font-size:12px;color:" + c.sub + ";";

        testB.addEventListener("click", function () {
          msg.textContent = "测试中…";
          api("/api/ai/deepseek-test", {
            method: "POST",
            body: { apiKey: keyIn.value.trim(), model: modelIn.value.trim() }
          })
            .then(function (rr) {
              if (rr.success) {
                msg.style.color = COLORS.green;
                msg.textContent = "✅ " + (rr.message || "正常") + " → " + (rr.reply || "");
              } else {
                msg.style.color = COLORS.red;
                msg.textContent = "❌ " + (rr.message || "失败");
              }
            })
            .catch(function (e) {
              msg.style.color = COLORS.red;
              msg.textContent = "❌ " + e.message;
            });
        });

        saveB.addEventListener("click", function () {
          api("/api/ai/deepseek-config", {
            method: "POST",
            body: {
              apiKey: keyIn.value.trim(),
              model: modelIn.value.trim(),
              baseUrl: baseIn.value.trim()
            }
          })
            .then(function (rr) {
              if (rr.success) {
                msg.style.color = COLORS.green;
                msg.textContent = "✅ 已保存";
                toast("DeepSeek 配置已保存", true);
              } else {
                msg.style.color = COLORS.red;
                msg.textContent = "❌ " + (rr.message || "失败");
              }
            })
            .catch(function (e) {
              msg.style.color = COLORS.red;
              msg.textContent = "❌ " + e.message;
            });
        });

        act.appendChild(testB);
        act.appendChild(saveB);
        act.appendChild(msg);
        wrap.appendChild(act);

        openDrawer("AI 分析 · DeepSeek", wrap, 540);
      })
      .catch(function (e) {
        toast("读取 DeepSeek 配置失败：" + e.message, false);
      });
  }

  /* ---------------- 侧边栏注入菜单 ---------------- */
  var TG_ITEM_ID = "panda-ext-menu-tg";

  function menuItem(id, iconSvg, label, onClick) {
    var li = el("li");
    li.id = id;
    li.className = "ant-menu-item";
    li.setAttribute("role", "menuitem");
    li.setAttribute("tabindex", "-1");
    li.style.cssText = "padding-left:24px;display:flex;align-items:center;gap:10px;cursor:pointer;";
    li.innerHTML =
      '<span role="img" class="anticon ant-menu-item-icon" style="display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;">' +
      iconSvg +
      '</span><span class="ant-menu-title-content">' +
      label +
      "</span>";
    li.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      onClick();
    });
    return li;
  }

  function injectMenu() {
    var menu = document.querySelector(".ant-menu-root") || document.querySelector("ul.ant-menu");
    if (!menu) return false;
    if (document.getElementById(TG_ITEM_ID)) return true;

    var items = menu.querySelectorAll(":scope > li.ant-menu-item");
    var anchor = null;
    for (var i = 0; i < items.length; i++) {
      var t = (items[i].textContent || "").trim();
      if (t.indexOf("设置管理") !== -1 || t.indexOf("用户管理") !== -1) {
        anchor = items[i];
        break;
      }
    }

    var tgLi = menuItem(
      TG_ITEM_ID,
      '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor"><path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg>',
      "TG 配置",
      openTgPanel
    );

    if (anchor && anchor.parentNode === menu) {
      menu.insertBefore(tgLi, anchor);
    } else {
      menu.appendChild(tgLi);
    }
    return true;
  }

  /* ---------------- DeepSeek 选项注入 ---------------- */
  var DS_OPT_ID = "panda-ext-ds-option";

  function injectDeepSeekOption() {
    /* 在 AI 数据分析页的模型下拉里补一个 DeepSeek */
    var selects = document.querySelectorAll(".ant-select");
    var done = false;
    for (var i = 0; i < selects.length; i++) {
      var sel = selects[i];
      var txt = (sel.textContent || "").toLowerCase();
      if (txt.indexOf("gemini") === -1 && txt.indexOf("模型") === -1) continue;
      if (sel.querySelector("." + DS_OPT_ID)) continue;
      var tag = el("span", DS_OPT_ID, "DeepSeek");
      tag.style.cssText =
        "margin-left:8px;padding:1px 8px;border-radius:999px;font-size:11px;background:linear-gradient(135deg,#1677ff,#5b9bff);color:#fff;cursor:pointer;";
      tag.title = "点击配置 DeepSeek";
      tag.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        openDeepSeekPanel();
      });
      sel.appendChild(tag);
      done = true;
    }
    return done;
  }

  /* ---------------- 启动 + 观察 ---------------- */
  function tick() {
    try {
      injectMenu();
      injectDeepSeekOption();
    } catch (e) {}
  }

  /* 抽屉样式动画 */
  if (!document.getElementById("panda-ext-style")) {
    var st = document.createElement("style");
    st.id = "panda-ext-style";
    st.textContent = [
      "@keyframes pandaSlideIn{from{transform:translateX(40px);opacity:.4}to{transform:translateX(0);opacity:1}}",
      /* 压住 antd 对 body 直系容器的全局样式 */
      "#panda-ext-drawer{opacity:1 !important;transform:none;visibility:visible !important;}",
      "#panda-ext-drawer *{box-sizing:border-box;}",
      "#panda-ext-drawer input::placeholder{color:#7b8aa8 !important;opacity:.85;}",
      "html[data-theme='light'] #panda-ext-drawer{background:#ffffff !important;}",
      "html[data-theme='dark'] #panda-ext-drawer{background:#0d1729 !important;}",
      "#panda-ext-mask{pointer-events:auto;}"
    ].join("\n");
    document.head.appendChild(st);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      tick();
    });
  } else {
    tick();
  }
  setInterval(tick, 1200);

  window.PandaExt = {
    openTgPanel: openTgPanel,
    openDeepSeekPanel: openDeepSeekPanel,
    close: closeDrawer
  };
})();
