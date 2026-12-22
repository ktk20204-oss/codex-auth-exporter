// popup.js — Codex 凭证导出助手交互逻辑（纯本地处理）

const DEPLOY_COMMANDS = {
  ps: 'New-Item -ItemType Directory -Force "$env:USERPROFILE\\.codex" | Out-Null; Move-Item -Force "$env:USERPROFILE\\Downloads\\auth.json" "$env:USERPROFILE\\.codex\\auth.json"',
  cmd: 'if not exist "%USERPROFILE%\\.codex" mkdir "%USERPROFILE%\\.codex" && move /Y "%USERPROFILE%\\Downloads\\auth.json" "%USERPROFILE%\\.codex\\auth.json"',
  unix: 'mkdir -p ~/.codex && mv -f ~/Downloads/auth.json ~/.codex/auth.json && chmod 600 ~/.codex/auth.json'
};

let currentSession = null;
let countdownTimer = null;
let toastTimer = null;
let copyResetTimer = null;
let activeOs = detectDefaultOs();

document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  setActiveOsTab(activeOs);
  initSessionFetch();
});

function detectDefaultOs() {
  const ua = (navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || '').toLowerCase();
  if (ua.includes('mac') || ua.includes('linux') || ua.includes('x11')) {
    return 'unix';
  }
  return 'ps';
}

function bindEvents() {
  document.getElementById('btn-refresh').addEventListener('click', () => {
    initSessionFetch();
  });

  document.getElementById('btn-login').addEventListener('click', openChatGPTAndClose);
  document.getElementById('btn-open-chatgpt-error').addEventListener('click', openChatGPTAndClose);

  document.getElementById('btn-retry-unauth').addEventListener('click', () => {
    initSessionFetch();
  });

  document.getElementById('btn-retry-error').addEventListener('click', () => {
    initSessionFetch();
  });

  document.getElementById('btn-download').addEventListener('click', downloadAuthJson);

  document.getElementById('btn-copy-cmd').addEventListener('click', async () => {
    const cmd = DEPLOY_COMMANDS[activeOs] || DEPLOY_COMMANDS.ps;
    const ok = await copyText(cmd);
    if (ok) {
      markCopyButtonSuccess();
      showToast('部署命令已复制到剪贴板');
    } else {
      showToast('复制失败，请手动选取命令');
    }
  });

  document.querySelectorAll('.os-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const os = tab.dataset.os;
      if (os && DEPLOY_COMMANDS[os]) {
        setActiveOsTab(os);
      }
    });
  });
}

function openChatGPTAndClose() {
  chrome.tabs.create({ url: 'https://chatgpt.com/' });
  window.close();
}

function setActiveOsTab(os) {
  activeOs = os;
  document.querySelectorAll('.os-tab').forEach((tab) => {
    const isActive = tab.dataset.os === os;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });
  document.getElementById('deploy-command').textContent = DEPLOY_COMMANDS[os];
}

function showState(state) {
  const panels = {
    loading: document.getElementById('state-loading'),
    unauthorized: document.getElementById('state-unauthorized'),
    error: document.getElementById('state-error'),
    authorized: document.getElementById('state-authorized')
  };

  Object.entries(panels).forEach(([key, el]) => {
    el.classList.toggle('is-active', key === state);
  });
}

function setRefreshSpinning(spinning) {
  const btn = document.getElementById('btn-refresh');
  btn.classList.toggle('is-spinning', spinning);
  btn.disabled = spinning;
}

function clearCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function initSessionFetch() {
  clearCountdown();
  currentSession = null;
  setRefreshSpinning(true);
  showState('loading');

  chrome.runtime.sendMessage({ action: 'fetch_session' }, (response) => {
    setRefreshSpinning(false);

    if (chrome.runtime.lastError) {
      renderErrorState(`扩展通信失败：${chrome.runtime.lastError.message}`);
      showState('error');
      return;
    }

    if (response?.success && response.data) {
      currentSession = response.data;
      renderAuthorizedState(response.data);
      showState('authorized');
      return;
    }

    if (response?.code === 'UNAUTHORIZED') {
      showState('unauthorized');
      return;
    }

    renderErrorState(response?.error || '无法连接到 ChatGPT 服务，请稍后重试。');
    showState('error');
  });
}

function renderErrorState(message) {
  document.getElementById('error-message').textContent = message;
}

function renderAuthorizedState(session) {
  const user = session.user || {};
  const account = session.account || {};

  const displayName = user.name || 'ChatGPT 用户';
  const email = user.email || '未绑定邮箱';

  document.getElementById('user-name').textContent = displayName;
  document.getElementById('user-email').textContent = email;

  renderAvatar(user.image, displayName, email);

  const rawPlan = String(account.planType || account.plan_type || 'free').trim();
  const upperPlan = rawPlan.toUpperCase();
  const planEl = document.getElementById('badge-plan');
  planEl.textContent = upperPlan;
  planEl.className = 'plan-pill ' + getPlanClass(upperPlan);

  const expiresEl = document.getElementById('token-expires');
  const countdownEl = document.getElementById('token-countdown');

  if (session.expires) {
    const expiresDate = new Date(session.expires);
    if (!Number.isNaN(expiresDate.getTime())) {
      expiresEl.textContent = formatLocalDate(expiresDate);
      startCountdown(expiresDate);
      return;
    }
  }

  expiresEl.textContent = '未知';
  countdownEl.textContent = '-';
  countdownEl.className = 'meta-value mono';
}

function renderAvatar(imageUrl, name, email) {
  const imgEl = document.getElementById('user-avatar');
  const fallbackEl = document.getElementById('user-avatar-fallback');

  const initialSource = (name && name !== 'ChatGPT 用户' ? name : email).trim();
  const initialChar = initialSource ? initialSource.charAt(0).toUpperCase() : 'C';
  fallbackEl.textContent = initialChar;

  const showFallback = () => {
    imgEl.classList.add('is-hidden');
    fallbackEl.classList.add('is-visible');
  };

  if (!imageUrl) {
    imgEl.removeAttribute('src');
    showFallback();
    return;
  }

  imgEl.onerror = showFallback;
  imgEl.onload = () => {
    imgEl.classList.remove('is-hidden');
    fallbackEl.classList.remove('is-visible');
  };
  imgEl.src = imageUrl;
}

function getPlanClass(upperPlan) {
  if (upperPlan === 'PLUS') return 'plan-plus';
  if (upperPlan === 'PRO') return 'plan-pro';
  if (upperPlan === 'TEAM' || upperPlan === 'ENTERPRISE') return 'plan-team';
  return 'plan-free';
}

function startCountdown(expiresDate) {
  clearCountdown();
  const countdownEl = document.getElementById('token-countdown');

  const update = () => {
    const diff = expiresDate.getTime() - Date.now();
    if (diff <= 0) {
      countdownEl.textContent = '已过期';
      countdownEl.className = 'meta-value mono countdown-expired';
      clearCountdown();
      return;
    }

    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);

    let text = '';
    if (days > 0) text += `${days}天 `;
    if (days > 0 || hours > 0) text += `${hours}时 `;
    text += `${minutes}分 ${String(seconds).padStart(2, '0')}秒`;

    countdownEl.textContent = text;
    countdownEl.className = 'meta-value mono countdown-ok';
  };

  update();
  countdownTimer = setInterval(update, 1000);
}

function formatLocalDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function base64UrlEncode(obj) {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/=+$/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function generateCodexAuthJson(session) {
  const accountId = session.account?.id || '';
  const email = session.user?.email || '';
  const userId = session.user?.id || '';
  const planType = session.account?.planType || session.account?.plan_type || 'free';
  const iat = Math.floor(Date.now() / 1000);
  const parsedExp = session.expires ? Math.floor(new Date(session.expires).getTime() / 1000) : NaN;
  const exp = Number.isFinite(parsedExp) ? parsedExp : iat + 30 * 24 * 3600;

  const jwtHeader = {
    alg: 'none',
    typ: 'JWT',
    cpa_synthetic: true
  };

  const jwtPayload = {
    iat,
    exp,
    'https://api.openai.com/auth': {
      chatgpt_account_id: accountId,
      chatgpt_plan_type: planType,
      chatgpt_user_id: userId,
      user_id: userId
    },
    email
  };

  const syntheticIdToken = `${base64UrlEncode(jwtHeader)}.${base64UrlEncode(jwtPayload)}.synthetic`;

  const authConfig = {
    auth_mode: 'chatgpt',
    OPENAI_API_KEY: null,
    tokens: {
      id_token: syntheticIdToken,
      access_token: session.accessToken,
      refresh_token: '',
      account_id: accountId
    },
    last_refresh: new Date().toISOString()
  };

  return JSON.stringify(authConfig, null, 2);
}

function downloadAuthJson() {
  if (!currentSession) {
    showToast('当前没有可导出的会话');
    return;
  }

  const content = generateCodexAuthJson(currentSession);
  const dataUrl = 'data:application/json;charset=utf-8,' + encodeURIComponent(content);

  chrome.downloads.download(
    {
      url: dataUrl,
      filename: 'auth.json',
      conflictAction: 'overwrite',
      saveAs: false
    },
    () => {
      if (chrome.runtime.lastError) {
        showToast('导出失败，请重试');
        return;
      }
      showToast('auth.json 已导出（覆盖旧文件）');
    }
  );
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function markCopyButtonSuccess() {
  const btn = document.getElementById('btn-copy-cmd');
  const label = document.getElementById('copy-cmd-label');
  if (copyResetTimer) {
    clearTimeout(copyResetTimer);
  }

  btn.classList.add('is-copied');
  label.textContent = '已复制';

  copyResetTimer = setTimeout(() => {
    btn.classList.remove('is-copied');
    label.textContent = '复制命令';
    copyResetTimer = null;
  }, 1800);
}

function showToast(message) {
  const toast = document.getElementById('toast');
  const msgEl = document.getElementById('toast-message');
  if (toastTimer) {
    clearTimeout(toastTimer);
  }

  msgEl.textContent = message;
  toast.classList.add('is-visible');

  toastTimer = setTimeout(() => {
    toast.classList.remove('is-visible');
    toastTimer = null;
  }, 2200);
}
