/* PandaV7 CDN panel: Tencent COS / Qiniu Kodo / AWS / Aliyun
 * Pure DOM injection; hooks the existing "CDN 下载加速" modal and adds an
 * extra launcher so all four providers can be configured.
 */
(function () {
  "use strict";
  if (window.__pandaCdnUi) return;
  window.__pandaCdnUi = true;

  var PANEL_ID = "panda-cdn-panel";
  var BTN_ID = "panda-cdn-open";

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
    opts = opts || {};
    var headers = { "Content-Type": "application/json" };
    var t = token();
    if (t) headers["Authorization"] = "Bearer " + t;
    return fetch(path, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    }).then(function (r) {
      return r.json();
    });
  }

  function isLight() {
    return document.documentElement.getAttribute("data-theme") === "light";
  }

  function injectStyle() {
    if (document.getElementById("panda-cdn-style")) return;
    var st = document.createElement("style");
    st.id = "panda-cdn-style";
    st.textContent = [
      "#" + PANEL_ID + "{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(4,10,22,.55);backdrop-filter:blur(4px);}",
      "#" + PANEL_ID + " .pc-box{width:520px;max-width:calc(100vw - 32px);max-height:calc(100vh - 40px);overflow:auto;border-radius:14px;padding:20px 22px 16px;font-family:inherit;color:#e6edf7;background:linear-gradient(180deg,rgba(16,26,46,.98),rgba(10,18,34,.98));border:1px solid rgba(80,140,255,.22);box-shadow:0 24px 60px rgba(0,0,0,.55);}",
      "html[data-theme='light'] #" + PANEL_ID + " .pc-box{color:#16233d;background:linear-gradient(180deg,#fff,#f4f8ff);border-color:rgba(22,119,255,.18);box-shadow:0 24px 60px rgba(16,40,90,.22);}",
      "#" + PANEL_ID + " h3{margin:0 0 4px;font-size:16px;font-weight:600;letter-spacing:.2px;}",
      "#" + PANEL_ID + " .pc-sub{font-size:12px;opacity:.62;margin-bottom:14px;}",
      "#" + PANEL_ID + " label{display:block;font-size:12px;margin:10px 0 4px;opacity:.78;}",
      "#" + PANEL_ID + " input,#" + PANEL_ID + " select{width:100%;height:34px;border-radius:8px;padding:0 10px;font-size:13px;outline:none;color:inherit;background:rgba(255,255,255,.05);border:1px solid rgba(120,160,255,.22);}",
      "html[data-theme='light'] #" + PANEL_ID + " input,html[data-theme='light'] #" + PANEL_ID + " select{background:#fff;border-color:rgba(22,119,255,.22);}",
      "#" + PANEL_ID + " input:focus,#" + PANEL_ID + " select:focus{border-color:#1677ff;box-shadow:0 0 0 2px rgba(22,119,255,.18);}",
      "#" + PANEL_ID + " .pc-row{display:flex;gap:10px;}",
      "#" + PANEL_ID + " .pc-row>div{flex:1;min-width:0;}",
      "#" + PANEL_ID + " .pc-actions{display:flex;gap:10px;justify-content:flex-end;margin-top:18px;}",
      "#" + PANEL_ID + " button{height:34px;padding:0 16px;border-radius:8px;border:1px solid transparent;font-size:13px;cursor:pointer;transition:.15s;}",
      "#" + PANEL_ID + " .pc-primary{background:#1677ff;color:#fff;}",
      "#" + PANEL_ID + " .pc-primary:hover{background:#4096ff;}",
      "#" + PANEL_ID + " .pc-ghost{background:transparent;color:inherit;border-color:rgba(120,160,255,.3);}",
      "#" + PANEL_ID + " .pc-ghost:hover{border-color:#1677ff;color:#1677ff;}",
      "#" + PANEL_ID + " .pc-status{margin-top:12px;font-size:12px;min-height:18px;line-height:1.5;word-break:break-all;}",
      "#" + PANEL_ID + " .pc-ok{color:#22c55e;}",
      "#" + PANEL_ID + " .pc-err{color:#f87171;}",
      "#" + PANEL_ID + " .pc-toggle{display:flex;align-items:center;gap:8px;margin-top:6px;}",
      "#" + PANEL_ID + " .pc-toggle input{width:16px;height:16px;}",
      ".panda-cdn-toolbar{height:32px;padding:0 13px;margin-right:8px;border-radius:6px;border:1px solid rgba(120,160,255,.35);background:rgba(20,32,56,.72);color:#dbe7ff;font-size:14px;cursor:pointer;transition:.15s;white-space:nowrap;}",
      ".panda-cdn-toolbar:hover{border-color:#1677ff;color:#1677ff;background:rgba(22,119,255,.12);}",
      "html[data-theme='light'] .panda-cdn-toolbar{background:#fff;color:#16233d;border-color:rgba(22,119,255,.25);}",
      ".panda-cdn-floating{position:fixed;right:24px;bottom:96px;z-index:2147482550;height:36px;padding:0 14px;border-radius:18px;border:1px solid rgba(120,160,255,.35);background:rgba(20,32,56,.9);color:#dbe7ff;font-size:12px;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.3);backdrop-filter:blur(6px);}",
      "html[data-theme='light'] .panda-cdn-floating{background:#fff;color:#16233d;border-color:rgba(22,119,255,.25);}",
      ".panda-cdn-floating:hover{border-color:#1677ff;color:#1677ff;}",
    ].join("\n");
    document.head.appendChild(st);
  }

  var ZONES = [
    ["z0", "华东 (z0)"],
    ["z1", "华北 (z1)"],
    ["z2", "华南 (z2)"],
    ["na0", "北美 (na0)"],
    ["as0", "东南亚 (as0)"],
    ["cn-east-2", "华东-浙江2 (cn-east-2)"]
  ];

  function openPanel() {
    injectStyle();
    var old = document.getElementById(PANEL_ID);
    if (old) old.remove();
    var root = document.createElement("div");
    root.id = PANEL_ID;
    root.innerHTML =
      '<div class="pc-box">' +
      "<h3>CDN 下载加速 · 全服务商</h3>" +
      '<div class="pc-sub">密钥 AES-256-GCM 加密存于 settings，接口回显仅显示掩码。</div>' +
      '<div class="pc-toggle"><input type="checkbox" id="pc-enabled"><span>启用 CDN</span></div>' +
      "<label>服务商</label>" +
      '<select id="pc-provider">' +
      '<option value="aws">AWS (S3 + CloudFront)</option>' +
      '<option value="aliyun">阿里云 (OSS + CDN)</option>' +
      '<option value="tencent">腾讯云 (COS + CDN)</option>' +
      '<option value="qiniu">七牛云 (Kodo + CDN)</option>' +
      "</select>" +
      "<label>AccessKey / SecretId</label>" +
      '<input id="pc-ak" autocomplete="off" placeholder="AKID...">' +
      "<label>SecretKey / SecretAccessKey</label>" +
      '<input id="pc-sk" type="password" autocomplete="new-password" placeholder="已加密保存，留空则不变">' +
      '<div class="pc-row">' +
      '<div><label id="pc-appid-label">APPID（腾讯云必填）</label><input id="pc-appid" placeholder="1250000000"></div>' +
      "</div>" +
      '<div class="pc-row">' +
      '<div><label id="pc-region-label">区域 (Region)</label><input id="pc-region" placeholder="ap-guangzhou"></div>' +
      '<div><label id="pc-zone-label">存储区域 (Zone)</label><select id="pc-zone"></select></div>' +
      "</div>" +
      "<label>存储桶 (Bucket)</label>" +
      '<input id="pc-bucket" placeholder="my-bucket-1250000000">' +
      '<label id="pc-domain-label">CDN 加速域名</label>' +
      '<input id="pc-domain" placeholder="cdn.example.com">' +
      '<div class="pc-sub" id="pc-hint"></div>' +
      "<label>路径前缀</label>" +
      '<input id="pc-prefix" placeholder="apk/">' +
      '<div class="pc-status" id="pc-status"></div>' +
      '<div class="pc-actions">' +
      '<button class="pc-ghost" id="pc-close">关闭</button>' +
      '<button class="pc-ghost" id="pc-test">测试上传</button>' +
      '<button class="pc-primary" id="pc-save">保存</button>' +
      "</div></div>";
    document.body.appendChild(root);

    var zoneSel = root.querySelector("#pc-zone");
    ZONES.forEach(function (z) {
      var o = document.createElement("option");
      o.value = z[0];
      o.textContent = z[1];
      zoneSel.appendChild(o);
    });

    function syncProvider() {
      var p = root.querySelector("#pc-provider").value;
      var isQiniu = p === "qiniu";
      var isTencent = p === "tencent";
      var isAws = p === "aws";
      root.querySelector("#pc-zone-label").style.display = isQiniu ? "" : "none";
      root.querySelector("#pc-zone").style.display = isQiniu ? "" : "none";
      root.querySelector("#pc-region-label").style.display = isQiniu ? "none" : "";
      root.querySelector("#pc-region").style.display = isQiniu ? "none" : "";
      root.querySelector("#pc-appid").style.display = isTencent ? "" : "none";
      root.querySelector("#pc-appid-label").style.display = isTencent ? "" : "none";
      var ph = {
        aws: "ap-southeast-1",
        aliyun: "oss-ap-southeast-1",
        tencent: "ap-guangzhou",
      };
      root.querySelector("#pc-region").placeholder = ph[p] || "";
      var ak = root.querySelector("#pc-ak");
      var sk = root.querySelector("#pc-sk");
      var bk = root.querySelector("#pc-bucket");
      var dm = root.querySelector("#pc-domain");
      var dl = root.querySelector("#pc-domain-label");
      var hint = root.querySelector("#pc-hint");
      if (isTencent) {
        ak.placeholder = "SecretId（AKID 开头）";
        sk.placeholder = "SecretKey";
        bk.placeholder = "存储桶名，如 apk-1250000000";
        dl.textContent = "CDN 加速域名（可空）";
        dm.placeholder = "cdn.example.com，留空则用 COS 源站域名";
        hint.textContent = "Bucket 写成纯名称时会用 APPID 自动拼成 name-appid。地域填 ap-guangzhou / ap-shanghai 等。";
      } else if (isQiniu) {
        ak.placeholder = "AccessKey（个人中心-密钥管理）";
        sk.placeholder = "SecretKey";
        bk.placeholder = "空间名，如 myapk";
        dl.textContent = "访问域名（强烈建议填）";
        dm.placeholder = "七牛测试域名或自定义 CDN 域名";
        hint.textContent = "七牛没有通用下载域名：不填访问域名时只能用 <空间名>.<zone> 默认域，多数空间会被拒绝访问。";
      } else if (isAws) {
        ak.placeholder = "AccessKey ID";
        sk.placeholder = "Secret Access Key";
        bk.placeholder = "my-bucket";
        dl.textContent = "CDN 加速域名";
        dm.placeholder = "cdn.example.com";
        hint.textContent = "";
      } else {
        ak.placeholder = "AccessKeyId";
        sk.placeholder = "AccessKeySecret";
        bk.placeholder = "my-bucket";
        dl.textContent = "CDN 加速域名";
        dm.placeholder = "cdn.example.com";
        hint.textContent = "Endpoint 留空时自动用 oss-<region>.aliyuncs.com。";
      }
    }
    root.querySelector("#pc-provider").addEventListener("change", syncProvider);

    root.querySelector("#pc-close").addEventListener("click", function () {
      root.remove();
    });
    root.addEventListener("click", function (e) {
      if (e.target === root) root.remove();
    });

    function setStatus(msg, ok) {
      var el = root.querySelector("#pc-status");
      el.textContent = msg || "";
      el.className = "pc-status " + (ok ? "pc-ok" : msg ? "pc-err" : "");
    }

    api("/api/apk/cdn-config").then(function (res) {
      if (!res || !res.success || !res.config) return;
      var c = res.config;
      root.querySelector("#pc-enabled").checked = !!c.enabled;
      root.querySelector("#pc-provider").value = c.provider || "aws";
      root.querySelector("#pc-ak").value = c.accessKey || "";
      root.querySelector("#pc-sk").placeholder = c.secretAccessKey
        ? "已保存: " + c.secretAccessKey
        : "未设置";
      root.querySelector("#pc-region").value = c.region || "";
      root.querySelector("#pc-appid").value = c.appId || "";
      root.querySelector("#pc-zone").value = c.zone || "z0";
      root.querySelector("#pc-bucket").value = c.bucket || "";
      root.querySelector("#pc-domain").value = c.domain || "";
      root.querySelector("#pc-prefix").value = c.pathPrefix || "apk/";
      syncProvider();
    }).catch(function () {});

    function collect() {
      var o = {
        enabled: root.querySelector("#pc-enabled").checked,
        provider: root.querySelector("#pc-provider").value,
        accessKey: root.querySelector("#pc-ak").value.trim(),
        region: root.querySelector("#pc-region").value.trim(),
        appId: root.querySelector("#pc-appid").value.trim(),
        zone: root.querySelector("#pc-zone").value,
        bucket: root.querySelector("#pc-bucket").value.trim(),
        domain: root.querySelector("#pc-domain").value.trim(),
        pathPrefix: root.querySelector("#pc-prefix").value.trim() || "apk/",
      };
      /* 关键：SecretKey 输入框留空时绝不能发空串过来，
       * 否则后端 saveConfig 会把已加密保存的密钥清掉（旧前端固定发空串）。 */
      var sk = root.querySelector("#pc-sk").value;
      if (sk && sk.replace(/\s+/g, "")) o.secretAccessKey = sk.replace(/\s+/g, "");
      return o;
    }

    root.querySelector("#pc-save").addEventListener("click", function () {
      setStatus("保存中...", false);
      api("/api/apk/cdn-config", { method: "POST", body: collect() })
        .then(function (r) {
          if (r && r.success) {
            setStatus("已保存", true);
            if (r.config) {
              root.querySelector("#pc-sk").value = "";
              root.querySelector("#pc-sk").placeholder = "已保存: " + r.config.secretAccessKey;
            }
          } else {
            setStatus((r && r.message) || "保存失败", false);
          }
        })
        .catch(function (e) {
          setStatus("保存失败: " + e.message, false);
        });
    });

    root.querySelector("#pc-test").addEventListener("click", function () {
      var body = collect();
      /* 表单里有新填的密钥就先落库，再跑上传，避免「填了没保存」直接测出旧值 */
      var pre = body.secretAccessKey
        ? api("/api/apk/cdn-config", { method: "POST", body: body })
        : Promise.resolve({ success: true });
      setStatus("上传测试中...", false);
      pre
        .then(function (sv) {
          if (sv && sv.success === false) throw new Error(sv.message || "保存失败");
          var tb = {};
          for (var k in body) tb[k] = body[k];
          delete tb.secretAccessKey;
          return api("/api/apk/cdn-test", { method: "POST", body: tb });
        })
        .then(function (r) {
          if (r && r.success) {
            setStatus("上传成功\n" + (r.url || "") + "\n对象: " + (r.key || ""), true);
          } else {
            var tk = r && r.token;
            var diag = tk
              ? "\n诊断 AK 长度 " + tk.akLen + " / SK 长度 " + tk.skLen + " / key " + (r.key || "")
              : "";
            setStatus(((r && r.message) || "失败") + "\n" + ((r && r.response) || "") + diag, false);
          }
        })
        .catch(function (e) {
          setStatus("测试失败: " + e.message, false);
        });
    });
  }

  // Insert the launcher into the APK toolbar, immediately left of "新建APK".
  // Falls back to a fixed pill when that toolbar is not on screen.
  function findApkToolbar() {
    var bs = document.querySelectorAll("button");
    for (var i = 0; i < bs.length; i++) {
      var t = (bs[i].textContent || "").replace(/\s+/g, "");
      if (t === "新建APK") {
        var wrap = bs[i].closest ? bs[i].closest(".ant-space-item") : null;
        if (wrap && wrap.parentNode && (wrap.parentNode.className || "").indexOf("ant-space") >= 0) {
          return { space: wrap.parentNode, anchor: wrap };
        }
      }
    }
    return null;
  }

  function makeLauncher() {
    var b = document.createElement("button");
    b.id = BTN_ID;
    b.type = "button";
    b.textContent = "CDN 全服务商（腾讯/七牛）";
    b.title = "腾讯云 COS / 七牛 Kodo / AWS / 阿里云";
    b.addEventListener("click", openPanel);
    return b;
  }

  /* 只在「已登录 + APK 构建页」才挂入口；
   * 登录页 / 其他页面一律不显示，避免首页出现浮动按钮。 */
  function isLoggedIn() {
    if (document.querySelector(".ant-menu-item")) return true;
    try {
      var t = localStorage.getItem("token") || localStorage.getItem("pv7_token") ||
        sessionStorage.getItem("token");
      if (t && t.length > 20) return true;
    } catch (e) {}
    for (var i = 0; i < document.cookie.split(";").length; i++) {
      if (/^\s*(token|pv7_token)=/.test(document.cookie.split(";")[i])) return true;
    }
    return false;
  }

  function removeLauncher() {
    var b = document.getElementById(BTN_ID);
    if (b && b.parentNode) b.parentNode.removeChild(b);
  }

  function ensureLauncher() {
    if (!document.body) return;
    if (!isLoggedIn()) {
      removeLauncher();
      return;
    }
    var hit = findApkToolbar();
    var b = document.getElementById(BTN_ID);
    if (!hit) {
      /* 登录后但不在 APK 页：不挂浮动按钮，等切到 APK 页再出 */
      removeLauncher();
      return;
    }
    if (b && b.parentNode === hit.space && b === hit.anchor.previousSibling) return;
    if (!b) b = makeLauncher();
    b.className = "panda-cdn-toolbar";
    b.removeAttribute("style");
    hit.space.insertBefore(b, hit.anchor);
  }

  injectStyle();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      ensureLauncher();
    });
  } else {
    ensureLauncher();
  }
  window.addEventListener("hashchange", function () { ensureLauncher(); });
  window.addEventListener("popstate", function () { ensureLauncher(); });
  setInterval(ensureLauncher, 1200);


  // Mirror Tencent/Qiniu into the native CDN modal's provider <select>
  function patchNativeSelect() {
    var sels = document.querySelectorAll("select");
    for (var i = 0; i < sels.length; i++) {
      var s = sels[i];
      if (s.__pandaPatched) continue;
      var txt = (s.textContent || "").toLowerCase();
      if (txt.indexOf("s3") < 0 && txt.indexOf("cloudfront") < 0 && txt.indexOf("oss") < 0) continue;
      s.__pandaPatched = true;
      var hasT = false, hasQ = false;
      for (var k = 0; k < s.options.length; k++) {
        var v = (s.options[k].value || "").toLowerCase();
        if (v.indexOf("tencent") >= 0 || v.indexOf("cos") >= 0) hasT = true;
        if (v.indexOf("qiniu") >= 0 || v.indexOf("kodo") >= 0) hasQ = true;
      }
      if (!hasT) {
        var o1 = document.createElement("option");
        o1.value = "tencent";
        o1.textContent = "腾讯云 (COS + CDN)";
        s.appendChild(o1);
      }
      if (!hasQ) {
        var o2 = document.createElement("option");
        o2.value = "qiniu";
        o2.textContent = "七牛云 (Kodo + CDN)";
        s.appendChild(o2);
      }
      s.addEventListener("change", function () {
        var v = this.value;
        window.__pandaCdnProvider = v;
        // The native modal posts the AWS field names; the provider value is
        // the only field that must survive the click, so stamp it on Save.
        try {
          var saveBtn = document.querySelector(".ant-modal-footer button.ant-btn-primary");
          if (saveBtn) saveBtn.setAttribute("data-panda-provider", v);
        } catch (e) {}
        if (v === "tencent" || v === "qiniu") {
          window.__pandaCdnProviderHint = v;
        }
      });
    }
  }

  setInterval(function () {
    try { patchNativeSelect(); } catch (e) {}
  }, 1200);
  window.PandaCdn = { open: openPanel };
})();
