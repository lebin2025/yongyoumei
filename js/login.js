/**
 * 单据模板录入系统 — 用户登录 / 注册模块
 * 使用 WorkBuddy 云服务认证：手机号 + 密码（注册需短信验证）
 * 跨设备共享账号，数据按用户隔离
 */

const Auth = {
  SESSION_KEY: 'doc_current_user',

  /** 归一化手机号：去掉空格与 +86 前缀 */
  _phone(raw) {
    let p = String(raw || '').replace(/[\s-]/g, '');
    if (p.startsWith('+86')) p = p.slice(3);
    else if (p.startsWith('86') && p.length === 13) p = p.slice(2);
    return p;
  },

  /** 把底层异常翻译成能指认原因的提示 */
  _authError(e) {
    if (CLOUD_INIT_ERROR) return CLOUD_INIT_ERROR + '（检查网络/代理后刷新）';
    const raw = (e && (e.message || e.msg)) || String(e || '');
    if (/fetch|network|timeout|timed out|ENOTFOUND|ERR_|Load failed|connection/i.test(raw)) {
      return '连接服务器失败，请检查网络后重试';
    }
    return raw || '操作失败，请重试';
  },

  /** 校验手机号（大陆 11 位） */
  validPhone(phone) {
    return /^1\d{10}$/.test(phone);
  },

  /** 注册第一步：发送短信验证码 */
  async sendCode(rawPhone) {
    const phone = this._phone(rawPhone);
    if (!this.validPhone(phone)) return { ok: false, msg: '请输入正确的 11 位手机号' };
    try {
      if (!cloud) return { ok: false, msg: this._authError() };
      const { data, error } = await cloud.auth.sendOtp({ phone });
      if (error) return { ok: false, msg: this._authError(error) };
      return { ok: true, data };
    } catch (e) {
      return { ok: false, msg: this._authError(e) };
    }
  },

  /** 注册第二步：验证码 + 密码完成注册 */
  async register(rawPhone, password, code, pending) {
    const phone = this._phone(rawPhone);
    if (!this.validPhone(phone)) return { ok: false, msg: '请输入正确的 11 位手机号' };
    if (!password || password.length < 6) return { ok: false, msg: '密码至少 6 位' };
    if (!code) return { ok: false, msg: '请输入短信验证码' };
    if (!pending || pending.phone !== phone) return { ok: false, msg: '请先获取验证码' };
    if (pending.isExistingUser) return { ok: false, msg: '该手机号已有账号，请直接登录' };

    try {
      if (!cloud) return { ok: false, msg: this._authError() };
      const { data, error } = await cloud.auth.verifyOtp({
        phone,
        verificationId: pending.verificationId,
        isExistingUser: pending.isExistingUser,
        token: code,
        password
      });
      if (error) return { ok: false, msg: this._authError(error) };
      sessionStorage.setItem(this.SESSION_KEY, phone);
      return { ok: true };
    } catch (e) {
      return { ok: false, msg: this._authError(e) };
    }
  },

  /** 登录：手机号 + 密码 */
  async login(rawPhone, password) {
    const phone = this._phone(rawPhone);
    if (!phone || !password) return { ok: false, msg: '请填写手机号和密码' };
    if (!this.validPhone(phone)) return { ok: false, msg: '请输入正确的 11 位手机号' };

    try {
      if (!cloud) return { ok: false, msg: this._authError() };
      const { data: session, error } = await cloud.auth.signInWithPassword({ phone, password });
      if (error) return { ok: false, msg: '手机号或密码错误' };
      if (!session) return { ok: false, msg: '登录失败，请重试' };
      sessionStorage.setItem(this.SESSION_KEY, phone);
      return { ok: true };
    } catch (e) {
      return { ok: false, msg: this._authError(e) };
    }
  },

  currentUser() {
    return sessionStorage.getItem(this.SESSION_KEY);
  },

  isLoggedIn() {
    return !!this.currentUser();
  },

  async logout() {
    sessionStorage.removeItem(this.SESSION_KEY);
    try { if (cloud) await cloud.auth.signOut(); } catch (e) { /* 本地已登出 */ }
  }
};

// ===================================================================
// 登录页面
// ===================================================================
(function initLogin() {
  const overlay = document.getElementById('loginOverlay');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const loginError = document.getElementById('loginError');
  const regError = document.getElementById('regError');

  if (Auth.isLoggedIn()) { overlay.classList.add('hidden'); return; }

  /** 给输入框打上错误态：红阴影 + 摇动（先移除再重加，保证连续失败也能重播动画） */
  function shakeField(el) {
    if (!el) return;
    el.classList.remove('input-error', 'shake');
    void el.offsetWidth; // 强制重排，重置 CSS 动画
    el.classList.add('input-error', 'shake');
  }
  function clearField(el) {
    if (el) el.classList.remove('input-error', 'shake');
  }
  const loginPhone = document.getElementById('loginPhone');
  const loginPwd = document.getElementById('loginPassword');
  // 用户重新输入即清除该框的错误态
  [loginPhone, loginPwd].forEach(el => el && el.addEventListener('input', () => clearField(el)));

  document.getElementById('switchToRegister').querySelector('a').addEventListener('click', e => {
    e.preventDefault();
    loginForm.style.display = 'none';
    registerForm.style.display = 'block';
    document.getElementById('switchToRegister').style.display = 'none';
    document.getElementById('switchToLogin').style.display = 'inline';
    loginError.textContent = ''; regError.textContent = '';
  });

  document.getElementById('switchToLogin').querySelector('a').addEventListener('click', e => {
    e.preventDefault();
    registerForm.style.display = 'none';
    loginForm.style.display = 'block';
    document.getElementById('switchToLogin').style.display = 'none';
    document.getElementById('switchToRegister').style.display = 'inline';
    loginError.textContent = ''; regError.textContent = '';
  });

  loginForm.addEventListener('submit', async e => {
    e.preventDefault(); loginError.textContent = '';
    clearField(loginPhone); clearField(loginPwd);
    const phone = loginPhone.value;
    const pwd = loginPwd.value;
    const btn = loginForm.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = '登录中...';
    const r = await Auth.login(phone, pwd);
    if (r.ok) location.reload();
    else {
      loginError.textContent = r.msg;
      btn.disabled = false; btn.textContent = '登 录';
      // 手机号格式问题只抖手机号框；账号/密码错误两个框都抖
      if (/手机号/.test(r.msg) && !/密码/.test(r.msg)) shakeField(loginPhone);
      else { shakeField(loginPhone); shakeField(loginPwd); }
    }
  });

  // 注册：手机号 + 短信验证码 + 密码
  let pendingOtp = null;
  let countdown = 0;
  let codeTimer = null;

  const sendBtn = document.getElementById('sendCodeBtn');
  const phoneInput = document.getElementById('regPhone');
  const codeInput = document.getElementById('regCode');

  function resetSendButton() {
    clearInterval(codeTimer);
    countdown = 0;
    sendBtn.disabled = false;
    sendBtn.textContent = '获取验证码';
  }

  phoneInput.addEventListener('input', () => { regError.textContent = ''; });

  sendBtn.addEventListener('click', async () => {
    regError.textContent = '';
    const phone = Auth._phone(phoneInput.value);
    if (!Auth.validPhone(phone)) { regError.textContent = '请输入正确的 11 位手机号'; return; }
    sendBtn.disabled = true; sendBtn.textContent = '发送中...';
    const r = await Auth.sendCode(phone);
    if (!r.ok) {
      regError.textContent = r.msg;
      resetSendButton();
      return;
    }
    pendingOtp = { phone, verificationId: r.data.verificationId, isExistingUser: r.data.isExistingUser };
    codeInput.focus();
    countdown = 60;
    sendBtn.textContent = countdown + 's 后重发';
    codeTimer = setInterval(() => {
      countdown--;
      if (countdown <= 0) resetSendButton();
      else sendBtn.textContent = countdown + 's 后重发';
    }, 1000);
  });

  registerForm.addEventListener('submit', async e => {
    e.preventDefault(); regError.textContent = '';
    const phone = document.getElementById('regPhone').value;
    const pwd = document.getElementById('regPassword').value;
    const pwd2 = document.getElementById('regPassword2').value;
    const code = document.getElementById('regCode').value;
    if (pwd !== pwd2) { regError.textContent = '两次密码不一致'; return; }
    const btn = registerForm.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = '注册中...';
    const r = await Auth.register(phone, pwd, code, pendingOtp);
    if (r.ok) {
      pendingOtp = null;
      resetSendButton();
      location.reload();
    } else {
      regError.textContent = r.msg;
      btn.disabled = false; btn.textContent = '注 册';
    }
  });
})();
