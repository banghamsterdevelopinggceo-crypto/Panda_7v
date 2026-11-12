/*𝘾𝙧𝙤𝙭𝙋𝙖𝙮 正品交换  Telegram: https://t.me/CroxPay */
(function () {
  var LINK = 'https://t.me/CroxPay';

  function buildBtn() {
    var a = document.createElement('a');
    a.id = 'contact-kf-btn';
    a.href = LINK;
    a.target = '_blank';
    a.rel = 'noopener';
    a.title = '𝘾𝙧𝙤𝙭𝙋𝙖𝙮 正品交换';
    a.innerHTML = '<span style="font-size:15px;line-height:1;">💬</span><span>𝘾𝙧𝙤𝙭𝙋𝙖𝙮 正品交换</span>';
    a.style.cssText = [
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'gap:7px',
      'width:100%',
      'margin-top:14px',
      'padding:12px 16px',
      'border-radius:10px',
      'background:linear-gradient(180deg,#22c55e 0%,#16a34a 60%,#15803d 100%)',
      'color:#fff',
      'font-size:14px',
      'font-weight:600',
      'letter-spacing:.2px',
      'text-decoration:none',
      'font-family:inherit',
      'box-shadow:0 6px 18px rgba(22,163,74,.4)',
      'cursor:pointer',
      'user-select:none',
      'box-sizing:border-box',
      'transition:transform .15s ease, box-shadow .15s ease'
    ].join(';');
    a.addEventListener('mouseenter', function () { a.style.transform = 'translateY(-1px)'; a.style.boxShadow = '0 10px 24px rgba(22,163,74,.55)'; });
    a.addEventListener('mouseleave', function () { a.style.transform = ''; a.style.boxShadow = '0 6px 18px rgba(22,163,74,.4)'; });
    return a;
  }

  // 查找登录主按钮：优先 .login-card-3d .btn-3d-primary，其次 .login-card-3d .ant-btn-primary
  function findLoginBtn() {
    var btn = document.querySelector('.login-card-3d .btn-3d-primary')
      || document.querySelector('.login-card-3d .ant-btn-primary');
    if (btn) return btn;
    // 兜底：遍历按钮，匹配文案含“登录”的
    var all = document.querySelectorAll('button, .ant-btn');
    for (var i = 0; i < all.length; i++) {
      var t = (all[i].textContent || '').trim();
      if (t.indexOf('登录') !== -1) {
        return all[i];
      }
    }
    return null;
  }

  function insert() {
    if (document.getElementById('contact-kf-btn')) return;
    var loginBtn = findLoginBtn();
    if (!loginBtn) return; // 登录按钮尚未渲染，等待
    var btn = buildBtn();
    // 始终紧贴登录按钮正下方插入
    loginBtn.insertAdjacentElement('afterend', btn);
  }

  function start() {
    insert();
    if (document.getElementById('contact-kf-btn')) return;
    var mo = new MutationObserver(function () {
      insert();
      if (document.getElementById('contact-kf-btn')) mo.disconnect();
    });
    mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
