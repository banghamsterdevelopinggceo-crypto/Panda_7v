/* V7 打包外观配置入口：在面板右下角显示悬浮按钮（背景图/引导页文字/颜色） */
(function () {
  function addEntry() {
    if (document.getElementById('v7cfg-entry-btn')) return;
    var a = document.createElement('a');
    a.id = 'v7cfg-entry-btn';
    a.href = '/v7cfg/';
    a.target = '_blank';
    a.rel = 'noopener';
    a.title = '配置打包背景图 / 引导页文字 / 颜色（下一次打包生效）';
    a.textContent = '🎨 打包外观配置';
    a.style.cssText = [
      'position:fixed',
      'right:18px',
      'bottom:18px',
      'z-index:2147483000',
      'display:flex',
      'align-items:center',
      'gap:6px',
      'padding:11px 16px',
      'border-radius:999px',
      'background:linear-gradient(135deg,#2f81f7,#1f6feb)',
      'color:#fff',
      'font-size:13px',
      'font-weight:600',
      'letter-spacing:.2px',
      'text-decoration:none',
      'font-family:inherit',
      'box-shadow:0 8px 24px rgba(31,111,235,.45)',
      'cursor:pointer',
      'user-select:none'
    ].join(';');
    a.addEventListener('mouseenter', function () { a.style.transform = 'translateY(-1px)'; a.style.boxShadow = '0 10px 28px rgba(31,111,235,.55)'; });
    a.addEventListener('mouseleave', function () { a.style.transform = ''; a.style.boxShadow = '0 8px 24px rgba(31,111,235,.45)'; });
    document.body.appendChild(a);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addEntry);
  } else {
    addEntry();
  }
})();
