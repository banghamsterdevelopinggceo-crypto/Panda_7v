/**
 * TOTP 谷歌验证器模块 — 完整还原 bundle 中的 TOTP IIFE 模块
 * 支持：登录验证、绑定流程、管理员解绑、设置面板
 */
;(function () {
  'use strict'

  const BASE = window.location.origin
  const CSS_PREFIX = 'totp-mod'

  function getToken() {
    return localStorage.getItem('auth_token') || localStorage.getItem('token') || ''
  }

  function isDark() {
    const bg = getComputedStyle(document.body).backgroundColor
    const m = bg.match(/\d+/g)
    if (m && m.length >= 3) return (parseInt(m[0]) + parseInt(m[1]) + parseInt(m[2])) / 3 < 128
    return false
  }

  function dc(cls) { return isDark() ? cls + ' ' + cls + '-dark' : cls }

  // ── 样式注入 ──────────────────────────────────────────────────
  function injectStyles() {
    if (document.getElementById(CSS_PREFIX + '-style')) return
    const s = document.createElement('style')
    s.id = CSS_PREFIX + '-style'
    s.textContent = `
      .${CSS_PREFIX}-overlay {
        position: fixed; top: 0; left: 0; right: 0; bottom: 0;
        background: rgba(0,0,0,0.6); backdrop-filter: blur(4px);
        z-index: 999999; display: flex; align-items: center; justify-content: center;
      }
      .${CSS_PREFIX}-modal {
        background: #fff; border-radius: 12px; padding: 0;
        width: 400px; max-width: 95vw; box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        overflow: hidden;
      }
      .${CSS_PREFIX}-modal-dark { background: #161b22; border: 1px solid #30363d; }
      .${CSS_PREFIX}-header {
        display: flex; align-items: center; justify-content: space-between;
        padding: 18px 20px 14px; border-bottom: 1px solid #f0f0f0;
      }
      .${CSS_PREFIX}-modal-dark .${CSS_PREFIX}-header { border-color: #30363d; }
      .${CSS_PREFIX}-header h3 { margin: 0; font-size: 15px; font-weight: 600; color: #262626; }
      .${CSS_PREFIX}-modal-dark .${CSS_PREFIX}-header h3 { color: #e6edf3; }
      .${CSS_PREFIX}-close { background: none; border: none; cursor: pointer; font-size: 18px; color: #8c8c8c; padding: 0; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; border-radius: 6px; }
      .${CSS_PREFIX}-close:hover { background: rgba(255,0,0,0.1); color: #ff4d4f; }
      .${CSS_PREFIX}-body { padding: 20px; }
      .${CSS_PREFIX}-input {
        width: 100%; padding: 10px 12px; border: 1px solid #d9d9d9; border-radius: 8px;
        font-size: 22px; text-align: center; letter-spacing: 8px; font-weight: 700;
        outline: none; box-sizing: border-box; transition: border 0.2s;
      }
      .${CSS_PREFIX}-modal-dark .${CSS_PREFIX}-input { background: #21262d; border-color: #30363d; color: #e6edf3; }
      .${CSS_PREFIX}-input:focus { border-color: #2DB368; }
      .${CSS_PREFIX}-btn {
        width: 100%; padding: 10px; border: none; border-radius: 8px; font-size: 14px;
        font-weight: 600; cursor: pointer; margin-top: 12px; transition: all 0.2s;
      }
      .${CSS_PREFIX}-btn-primary { background: #2DB368; color: #fff; }
      .${CSS_PREFIX}-btn-primary:hover { background: #3DC378; }
      .${CSS_PREFIX}-btn-primary:disabled { background: #ccc; cursor: not-allowed; }
      .${CSS_PREFIX}-btn-default { background: #f5f5f5; color: #595959; }
      .${CSS_PREFIX}-btn-default:hover { background: #ebebeb; }
      .${CSS_PREFIX}-modal-dark .${CSS_PREFIX}-btn-default { background: #21262d; color: #8b949e; }
      .${CSS_PREFIX}-msg { padding: 8px 12px; border-radius: 6px; font-size: 13px; margin-bottom: 10px; }
      .${CSS_PREFIX}-msg-success { background: #f6ffed; color: #52c41a; border: 1px solid #b7eb8f; }
      .${CSS_PREFIX}-msg-error { background: #fff2f0; color: #ff4d4f; border: 1px solid #ffccc7; }
      .${CSS_PREFIX}-msg-info { background: #e6f4ff; color: #1677ff; border: 1px solid #91caff; }
      .${CSS_PREFIX}-secret-box {
        background: #f5f5f5; border: 1px solid #d9d9d9; border-radius: 6px;
        padding: 10px 12px; font-family: monospace; font-size: 14px; letter-spacing: 2px;
        word-break: break-all; cursor: pointer; text-align: center; color: #595959;
        transition: border-color 0.2s;
      }
      .${CSS_PREFIX}-modal-dark .${CSS_PREFIX}-secret-box { background: #21262d; border-color: #30363d; color: #e6edf3; }
      .${CSS_PREFIX}-qr { text-align: center; margin: 12px 0; }
      .${CSS_PREFIX}-qr img { max-width: 180px; border-radius: 8px; border: 4px solid #fff; }
      .${CSS_PREFIX}-desc { font-size: 12px; color: #8c8c8c; margin-bottom: 12px; line-height: 1.6; }
      .${CSS_PREFIX}-modal-dark .${CSS_PREFIX}-desc { color: #8b949e; }
    `
    document.head.appendChild(s)
  }

  // ── 工具函数 ────────────────────────────────────────────────────
  function createOverlay() {
    injectStyles()
    const ov = document.createElement('div')
    ov.className = CSS_PREFIX + '-overlay'
    return ov
  }

  function createModal(title, opts = {}) {
    const ov = createOverlay()
    const modal = document.createElement('div')
    modal.className = dc(CSS_PREFIX + '-modal')
    const hdr = document.createElement('div')
    hdr.className = CSS_PREFIX + '-header'
    const h3 = document.createElement('h3')
    h3.textContent = title
    hdr.appendChild(h3)
    if (opts.closable !== false) {
      const closeBtn = document.createElement('button')
      closeBtn.className = CSS_PREFIX + '-close'
      closeBtn.innerHTML = '&times;'
      closeBtn.onclick = () => ov.remove()
      hdr.appendChild(closeBtn)
    }
    modal.appendChild(hdr)
    const body = document.createElement('div')
    body.className = CSS_PREFIX + '-body'
    modal.appendChild(body)
    ov.appendChild(modal)
    if (opts.closable !== false) {
      ov.addEventListener('click', e => { if (e.target === ov) ov.remove() })
    }
    return { overlay: ov, modal, body, close: () => ov.remove() }
  }

  function showMsg(container, text, type) {
    let el = container.querySelector('.' + CSS_PREFIX + '-msg')
    if (!el) { el = document.createElement('div'); container.prepend(el) }
    el.className = CSS_PREFIX + '-msg ' + CSS_PREFIX + '-msg-' + type
    el.textContent = text
  }
  function clearMsg(container) {
    const el = container.querySelector('.' + CSS_PREFIX + '-msg')
    if (el) el.remove()
  }

  async function api(method, path, body) {
    const headers = { 'Content-Type': 'application/json' }
    const token = getToken()
    if (token) headers['Authorization'] = 'Bearer ' + token
    const r = await fetch(BASE + path, {
      method, headers,
      body: body ? JSON.stringify(body) : undefined,
    })
    return r.json()
  }

  // ── 1. TOTP 登录验证弹窗（已绑定，登录时输入验证码）────────────
  function showTotpLoginModal(data) {
    const { overlay, body, close } = createModal('🔐 谷歌验证器', { closable: true })
    body.innerHTML = `
      <p class="${CSS_PREFIX}-desc">您的账户已绑定谷歌验证器，请输入当前 6 位验证码以完成登录。</p>
      <input id="totp-code-input" class="${CSS_PREFIX}-input" type="text" inputmode="numeric"
        maxlength="6" placeholder="000000" autocomplete="one-time-code" />
      <button id="totp-submit-btn" class="${CSS_PREFIX}-btn ${CSS_PREFIX}-btn-primary" disabled>验证登录</button>
      <button id="totp-cancel-btn" class="${CSS_PREFIX}-btn ${CSS_PREFIX}-btn-default" style="margin-top:6px">取消</button>
    `
    const inp = body.querySelector('#totp-code-input')
    const submitBtn = body.querySelector('#totp-submit-btn')
    const cancelBtn = body.querySelector('#totp-cancel-btn')

    inp.addEventListener('input', () => {
      inp.value = inp.value.replace(/\D/g, '').slice(0, 6)
      submitBtn.disabled = inp.value.length !== 6
    })
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' && inp.value.length === 6) doSubmit() })
    cancelBtn.onclick = close

    async function doSubmit() {
      clearMsg(body)
      submitBtn.disabled = true
      submitBtn.textContent = '验证中..'
      try {
        const r = await api('POST', '/api/auth/totp/login', { tempToken: data.tempToken, code: inp.value })
        if (r.success && r.data && r.data.token) {
          localStorage.setItem('auth_token', r.data.token)
          localStorage.setItem('auth_user', JSON.stringify(r.data.user))
          close()
          window.location.reload()
        } else {
          throw new Error(r.message || '验证失败')
        }
      } catch (err) {
        showMsg(body, err.message || '验证失败，请重试', 'error')
        submitBtn.disabled = false
        submitBtn.textContent = '验证登录'
        inp.value = ''
        inp.focus()
      }
    }
    submitBtn.onclick = doSubmit
    document.body.appendChild(overlay)
    setTimeout(() => inp.focus(), 100)
  }

  // ── 2. TOTP 绑定流程（首次绑定）────────────────────────────────
  function showTotpSetupModal(data) {
    const { overlay, body, close } = createModal('🔒 绑定谷歌验证器', { closable: false })
    let step = 1

    async function renderStep1() {
      body.innerHTML = `<div class="${CSS_PREFIX}-desc">正在获取绑定信息...</div>`
      try {
        const r = await api('POST', '/api/auth/totp/setup', { tempToken: data.tempToken })
        if (!r.success) throw new Error(r.message)
        const setupData = r.data
        renderStep2(setupData)
      } catch (err) {
        body.innerHTML = `<div class="${CSS_PREFIX}-desc" style="color:#ff4d4f">${err.message}</div>`
      }
    }

    function renderStep2(setupData) {
      body.innerHTML = `
        <p class="${CSS_PREFIX}-desc">请使用谷歌验证器 App 扫描下方二维码，或手动输入密钥。</p>
        <div class="${CSS_PREFIX}-qr">
          ${setupData.qrCode ? `<img src="${setupData.qrCode}" alt="QR Code" />` : ''}
        </div>
        <p class="${CSS_PREFIX}-desc" style="text-align:center;margin-top:6px">密钥（点击复制）：</p>
        <div class="${CSS_PREFIX}-secret-box" id="totp-secret-box">${setupData.secret}</div>
        <p class="${CSS_PREFIX}-desc" style="margin-top:12px">扫码后输入验证码完成绑定：</p>
        <input id="totp-setup-code" class="${CSS_PREFIX}-input" type="text" inputmode="numeric"
          maxlength="6" placeholder="000000" />
        <button id="totp-setup-confirm" class="${CSS_PREFIX}-btn ${CSS_PREFIX}-btn-primary" disabled style="margin-top:10px">确认绑定</button>
        <button id="totp-setup-cancel" class="${CSS_PREFIX}-btn ${CSS_PREFIX}-btn-default" style="margin-top:6px">取消</button>
      `
      const secretBox = body.querySelector('#totp-secret-box')
      secretBox.addEventListener('click', () => {
        navigator.clipboard?.writeText(setupData.secret).then(() => {
          secretBox.style.borderColor = '#52c41a'
          setTimeout(() => secretBox.style.borderColor = '', 1500)
        })
      })
      const codeInp = body.querySelector('#totp-setup-code')
      const confirmBtn = body.querySelector('#totp-setup-confirm')
      const cancelBtn = body.querySelector('#totp-setup-cancel')
      codeInp.addEventListener('input', () => {
        codeInp.value = codeInp.value.replace(/\D/g, '').slice(0, 6)
        confirmBtn.disabled = codeInp.value.length !== 6
      })
      codeInp.addEventListener('keydown', e => { if (e.key === 'Enter' && codeInp.value.length === 6) doConfirm() })
      cancelBtn.onclick = () => overlay.remove()
      setTimeout(() => codeInp.focus(), 100)

      async function doConfirm() {
        clearMsg(body)
        confirmBtn.disabled = true
        confirmBtn.textContent = '绑定中..'
        try {
          const r = await api('POST', '/api/auth/totp/verify-setup', {
            tempToken: data.tempToken, code: codeInp.value,
          })
          if (r.success && r.data && r.data.token) {
            localStorage.setItem('auth_token', r.data.token)
            localStorage.setItem('auth_user', JSON.stringify(r.data.user))
            close()
            window.location.reload()
          } else if (r.success) {
            showMsg(body, '✅ 绑定成功！正在跳转...', 'success')
            setTimeout(() => window.location.reload(), 1000)
          } else {
            throw new Error(r.message || '绑定失败')
          }
        } catch (err) {
          showMsg(body, err.message || '验证码错误，请重试', 'error')
          confirmBtn.disabled = false
          confirmBtn.textContent = '确认绑定'
          codeInp.value = ''
          codeInp.focus()
        }
      }
      confirmBtn.onclick = doConfirm
    }

    renderStep1()
    document.body.appendChild(overlay)
  }

  // ── 3. TOTP 设置面板（已登录用户管理 TOTP）────────────────────
  function showTotpSettingsModal() {
    const { overlay, body, close } = createModal('🛡️ 谷歌验证器设置', { closable: true })
    body.innerHTML = `<div class="${CSS_PREFIX}-desc">正在加载...</div>`

    ;(async () => {
      try {
        const r = await api('GET', '/api/auth/totp/status')
        const bound = r.data?.enabled || r.enabled || false
        if (bound) {
          renderBound()
        } else {
          renderUnbound()
        }
      } catch { renderUnbound() }
    })()

    function renderBound() {
      body.innerHTML = `
        <div class="${CSS_PREFIX}-desc">✅ 已绑定谷歌验证器，登录时需要输入验证码。</div>
        <button id="totp-unbind-btn" class="${CSS_PREFIX}-btn ${CSS_PREFIX}-btn-default">解除绑定</button>
      `
      body.querySelector('#totp-unbind-btn').onclick = showUnbindFlow
    }

    function renderUnbound() {
      body.innerHTML = `
        <div class="${CSS_PREFIX}-desc">❌ 未绑定谷歌验证器，绑定后登录将更安全。</div>
        <button id="totp-bind-btn" class="${CSS_PREFIX}-btn ${CSS_PREFIX}-btn-primary">立即绑定</button>
      `
      body.querySelector('#totp-bind-btn').onclick = showBindFlow
    }

    function showUnbindFlow() {
      const { overlay: ov2, body: b2, close: close2 } = createModal('解除谷歌验证器绑定', { closable: true })
      b2.innerHTML = `
        <p class="${CSS_PREFIX}-desc">输入当前 6 位验证码确认解绑：</p>
        <input id="totp-unbind-code" class="${CSS_PREFIX}-input" type="text" inputmode="numeric" maxlength="6" placeholder="000000" />
        <button id="totp-unbind-confirm" class="${CSS_PREFIX}-btn ${CSS_PREFIX}-btn-primary" disabled style="margin-top:10px">确认解绑</button>
        <button id="totp-unbind-cancel" class="${CSS_PREFIX}-btn ${CSS_PREFIX}-btn-default" style="margin-top:6px">取消</button>
      `
      const inp = b2.querySelector('#totp-unbind-code')
      const confirmBtn = b2.querySelector('#totp-unbind-confirm')
      const cancelBtn = b2.querySelector('#totp-unbind-cancel')
      inp.addEventListener('input', () => {
        inp.value = inp.value.replace(/\D/g, '').slice(0, 6)
        confirmBtn.disabled = inp.value.length !== 6
      })
      cancelBtn.onclick = () => { ov2.remove(); showTotpSettingsModal() }
      confirmBtn.onclick = async () => {
        confirmBtn.disabled = true
        confirmBtn.textContent = '解绑中..'
        try {
          const r = await api('POST', '/api/auth/totp/disable', { code: inp.value })
          if (r.success) {
            showMsg(b2, '✅ 已解除谷歌验证器绑定', 'success')
            setTimeout(() => { ov2.remove(); showTotpSettingsModal() }, 1200)
          } else throw new Error(r.message)
        } catch (err) {
          showMsg(b2, err.message || '解绑失败', 'error')
          confirmBtn.disabled = false
          confirmBtn.textContent = '确认解绑'
          inp.value = ''; inp.focus()
        }
      }
      document.body.appendChild(ov2)
      setTimeout(() => inp.focus(), 100)
    }

    function showBindFlow() {
      close()
      const { overlay: ov2, body: b2, close: close2 } = createModal('🔒 绑定谷歌验证器', { closable: true })
      b2.innerHTML = `<div class="${CSS_PREFIX}-desc">正在获取绑定信息...</div>`
      ;(async () => {
        try {
          const r = await api('POST', '/api/auth/totp/setup')
          if (!r.success) throw new Error(r.message)
          const setupData = r.data
          b2.innerHTML = `
            <p class="${CSS_PREFIX}-desc">请使用谷歌验证器扫描二维码，或手动输入密钥。</p>
            ${setupData.qrCode ? `<div class="${CSS_PREFIX}-qr"><img src="${setupData.qrCode}" /></div>` : ''}
            <div class="${CSS_PREFIX}-secret-box" id="totp-bind-secret">${setupData.secret}</div>
            <p class="${CSS_PREFIX}-desc" style="margin-top:10px">输入验证码完成绑定：</p>
            <input id="totp-bind-code" class="${CSS_PREFIX}-input" type="text" inputmode="numeric" maxlength="6" placeholder="000000" />
            <button id="totp-bind-confirm" class="${CSS_PREFIX}-btn ${CSS_PREFIX}-btn-primary" disabled style="margin-top:10px">确认绑定</button>
            <button id="totp-bind-cancel" class="${CSS_PREFIX}-btn ${CSS_PREFIX}-btn-default" style="margin-top:6px">取消</button>
          `
          b2.querySelector('#totp-bind-secret').addEventListener('click', () => {
            navigator.clipboard?.writeText(setupData.secret).then(() => {
              b2.querySelector('#totp-bind-secret').style.borderColor = '#52c41a'
              setTimeout(() => b2.querySelector('#totp-bind-secret').style.borderColor = '', 1500)
            })
          })
          const inp = b2.querySelector('#totp-bind-code')
          const confirmBtn = b2.querySelector('#totp-bind-confirm')
          const cancelBtn = b2.querySelector('#totp-bind-cancel')
          inp.addEventListener('input', () => {
            inp.value = inp.value.replace(/\D/g, '').slice(0, 6)
            confirmBtn.disabled = inp.value.length !== 6
          })
          inp.addEventListener('keydown', e => { if (e.key === 'Enter' && inp.value.length === 6) doConfirm() })
          cancelBtn.onclick = close2
          setTimeout(() => inp.focus(), 100)

          async function doConfirm() {
            clearMsg(b2)
            confirmBtn.disabled = true
            confirmBtn.textContent = '绑定中..'
            try {
              const r2 = await api('POST', '/api/auth/totp/verify-setup', { code: inp.value })
              if (r2.success) {
                showMsg(b2, '✅ 谷歌验证器绑定成功！', 'success')
                setTimeout(close2, 1500)
              } else throw new Error(r2.message)
            } catch (err) {
              showMsg(b2, err.message || '验证码错误', 'error')
              confirmBtn.disabled = false
              confirmBtn.textContent = '确认绑定'
              inp.value = ''; inp.focus()
            }
          }
          confirmBtn.onclick = doConfirm
        } catch (err) {
          b2.innerHTML = `<div class="${CSS_PREFIX}-desc" style="color:#ff4d4f">${err.message}</div>`
        }
      })()
      document.body.appendChild(ov2)
    }

    document.body.appendChild(overlay)
  }

  // ── 4. 管理员 TOTP 管理面板 ────────────────────────────────────
  function showAdminTotpPanel() {
    const { overlay, body, close } = createModal('⚙️ TOTP 管理（管理员）', { closable: true })
    body.innerHTML = `<div class="${CSS_PREFIX}-desc">正在加载用户列表...</div>`
    ;(async () => {
      try {
        const r = await api('GET', '/api/users')
        const users = r.data || r.list || []
        const totpUsers = users.filter(u => u.totpEnabled)
        if (totpUsers.length === 0) {
          body.innerHTML = `<div class="${CSS_PREFIX}-desc">暂无已绑定 TOTP 的用户。</div>`
          return
        }
        body.innerHTML = `
          <p class="${CSS_PREFIX}-desc">以下用户已绑定谷歌验证器，点击可解除绑定：</p>
          <div id="totp-user-list"></div>
        `
        const list = body.querySelector('#totp-user-list')
        totpUsers.forEach(u => {
          const row = document.createElement('div')
          row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.06)'
          row.innerHTML = `
            <span style="font-size:13px">${u.username}</span>
            <button style="padding:4px 12px;font-size:12px;background:#ff4d4f;color:#fff;border:none;border-radius:4px;cursor:pointer">解除绑定</button>
          `
          row.querySelector('button').onclick = async () => {
            try {
              const r2 = await api('DELETE', `/api/auth/totp/admin-disable/${u.id}`)
              if (r2.success) {
                row.remove()
                showMsg(body, `✅ 已解除 ${u.username} 的 TOTP 绑定`, 'success')
              } else throw new Error(r2.message)
            } catch (err) {
              showMsg(body, err.message, 'error')
            }
          }
          list.appendChild(row)
        })
      } catch (err) {
        body.innerHTML = `<div class="${CSS_PREFIX}-desc" style="color:#ff4d4f">${err.message}</div>`
      }
    })()
    document.body.appendChild(overlay)
  }

  // ── 事件监听 ──────────────────────────────────────────────────
  window.addEventListener('totp:challenge', (e) => showTotpLoginModal(e.detail))
  window.addEventListener('totp:setup', (e) => showTotpSetupModal(e.detail))
  window.addEventListener('totp:settings', () => showTotpSettingsModal())
  window.addEventListener('totp:admin', () => showAdminTotpPanel())

  // 暴露给 React 组件调用
  window.__totpWidget = { showTotpSettingsModal, showAdminTotpPanel }
})()
