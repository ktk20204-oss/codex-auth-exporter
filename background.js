// background.js — Service Worker for local ChatGPT session retrieval

const SESSION_ENDPOINT = 'https://chatgpt.com/api/auth/session';
const REQUEST_TIMEOUT_MS = 10000;

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.action !== 'fetch_session') {
    return false;
  }

  fetchChatGPTSession()
    .then((data) => {
      sendResponse({ success: true, data });
    })
    .catch((error) => {
      const isTimeout = error?.name === 'AbortError';
      const code = isTimeout ? 'TIMEOUT' : (error?.code || 'NETWORK_ERROR');
      const errorMessage = isTimeout
        ? '请求超时，请检查网络连接或稍后重试。'
        : (error?.message || '无法连接到 ChatGPT 服务。');

      sendResponse({ success: false, code, error: errorMessage });
    });

  return true; // Keep message channel open for async response
});

function createTypedError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

async function fetchChatGPTSession() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(SESSION_ENDPOINT, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: {
        Accept: 'application/json'
      },
      signal: controller.signal
    });

    if (response.status === 401 || response.status === 403) {
      throw createTypedError('UNAUTHORIZED', '当前未登录或会话已失效。');
    }

    if (!response.ok) {
      throw createTypedError('HTTP_ERROR', `HTTP ${response.status}`);
    }

    const contentType = response.headers.get('content-type') || '';
    const rawText = await response.text();

    let data;
    try {
      data = JSON.parse(rawText);
    } catch {
      const hint = contentType.includes('text/html')
        ? '页面返回非 JSON 数据（可能需要先在 ChatGPT 网页完成验证）'
        : '页面返回非 JSON 数据（可能需要先在 ChatGPT 网页完成验证）';
      throw createTypedError('CHALLENGE_OR_INVALID', hint);
    }

    if (!data || !data.accessToken) {
      throw createTypedError('UNAUTHORIZED', '当前未登录 ChatGPT 账号。');
    }

    return data;
  } finally {
    clearTimeout(timeoutId);
  }
}
