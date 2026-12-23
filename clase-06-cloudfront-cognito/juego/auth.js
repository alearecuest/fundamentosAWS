// ROXS RUNNER · Autenticación con Amazon Cognito (Authorization Code + PKCE S256)
// Guarda los tokens únicamente en sessionStorage (sin client_secret en el navegador).
(() => {
  'use strict';

  const STORAGE_TOKENS = 'roxs_auth_tokens';
  const STORAGE_VERIFIER = 'roxs_pkce_verifier';
  const STORAGE_STATE = 'roxs_oauth_state';

  const cfg = window.COGNITO_CONFIG || {};
  const domain = (cfg.domain || '').replace(/\/+$/, '');
  const clientId = cfg.clientId || '';
  const scopes = cfg.scopes || 'openid email profile';
  const getRedirectUri = () => cfg.redirectUri || `${window.location.origin}/`;

  // Estilos del bloque de autenticación en la barra superior (sin modificar style.css)
  const style = document.createElement('style');
  style.textContent = `
    .topbar-right { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: flex-end; }
    .auth-controls { display: flex; align-items: center; gap: 8px; }
    .auth-user { font-size: 11px; color: #00f5ff; border: 1px solid #00f5ff55; background: #0c1724; padding: 8px 10px; max-width: 210px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .auth-btn { border: 1px solid #8b5cf6; background: #1c1330; color: #f9f5ff; padding: 10px 13px; font: 800 11px ui-monospace, monospace; letter-spacing: 1px; cursor: pointer; transition: .2s; }
    .auth-btn:hover { border-color: #00f5ff; color: #00f5ff; }
    .auth-btn:focus-visible { outline: 3px solid #00f5ff; outline-offset: 2px; }
    @media (max-width: 650px) {
      .auth-btn { font-size: 9px; padding: 8px 9px; }
      .auth-user { font-size: 9px; padding: 6px 8px; max-width: 140px; }
    }
  `;
  document.head.appendChild(style);

  function base64UrlEncode(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function randomString(byteLength) {
    const arr = new Uint8Array(byteLength);
    crypto.getRandomValues(arr);
    return base64UrlEncode(arr);
  }

  async function sha256Base64Url(input) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return base64UrlEncode(new Uint8Array(digest));
  }

  function decodeJwtPayload(token) {
    try {
      const part = token.split('.')[1];
      if (!part) return null;
      const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
      const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
      const bin = atob(padded);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      return null;
    }
  }

  function readSession() {
    try {
      const raw = sessionStorage.getItem(STORAGE_TOKENS);
      if (!raw) return null;
      const session = JSON.parse(raw);
      if (!session || !session.id_token || !session.expires_at) return null;
      if (Date.now() >= session.expires_at - 30_000) {
        sessionStorage.removeItem(STORAGE_TOKENS);
        return null;
      }
      return session;
    } catch {
      return null;
    }
  }

  function getToken() {
    const session = readSession();
    return session ? session.id_token : null;
  }

  function getUser() {
    const token = getToken();
    if (!token) return null;
    const payload = decodeJwtPayload(token);
    if (!payload) return null;
    const email = payload.email || '';
    const label = email || payload['cognito:username'] || payload.sub || 'Jugador';
    return { email, sub: payload.sub || '', label };
  }

  function isAuthenticated() {
    return Boolean(getToken());
  }

  function emitAuthChange() {
    renderTopbar();
    window.dispatchEvent(new CustomEvent('roxs:authchange', { detail: { user: getUser() } }));
  }

  function clearLocalSession() {
    try {
      sessionStorage.removeItem(STORAGE_TOKENS);
      sessionStorage.removeItem(STORAGE_VERIFIER);
      sessionStorage.removeItem(STORAGE_STATE);
    } catch {}
    emitAuthChange();
  }

  async function login() {
    if (!domain || !clientId) {
      alert('Cognito no está configurado en config.js.');
      return;
    }
    const verifier = randomString(32);
    const challenge = await sha256Base64Url(verifier);
    const state = randomString(16);

    sessionStorage.setItem(STORAGE_VERIFIER, verifier);
    sessionStorage.setItem(STORAGE_STATE, state);

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: getRedirectUri(),
      scope: scopes,
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });

    window.location.assign(`${domain}/oauth2/authorize?${params.toString()}`);
  }

  function logout() {
    try {
      sessionStorage.removeItem(STORAGE_TOKENS);
      sessionStorage.removeItem(STORAGE_VERIFIER);
      sessionStorage.removeItem(STORAGE_STATE);
    } catch {}
    if (!domain || !clientId) {
      emitAuthChange();
      return;
    }
    const params = new URLSearchParams({
      client_id: clientId,
      logout_uri: getRedirectUri(),
    });
    window.location.assign(`${domain}/logout?${params.toString()}`);
  }

  async function handleCallback() {
    const url = new URL(window.location.href);
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    const err = url.searchParams.get('error');

    if (err) {
      console.error('Error de autenticación Cognito:', err, url.searchParams.get('error_description'));
      window.history.replaceState({}, document.title, url.pathname);
      clearLocalSession();
      return;
    }

    if (!code) return;

    const expectedState = sessionStorage.getItem(STORAGE_STATE);
    const verifier = sessionStorage.getItem(STORAGE_VERIFIER);
    sessionStorage.removeItem(STORAGE_STATE);
    sessionStorage.removeItem(STORAGE_VERIFIER);
    window.history.replaceState({}, document.title, url.pathname);

    if (!expectedState || state !== expectedState || !verifier) {
      console.error('Validación PKCE/state fallida.');
      clearLocalSession();
      return;
    }

    try {
      const body = new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        code,
        redirect_uri: getRedirectUri(),
        code_verifier: verifier,
      });

      const res = await fetch(`${domain}/oauth2/token`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const tokens = await res.json();
      if (!tokens.id_token) throw new Error('Sin id_token en la respuesta');

      const payload = decodeJwtPayload(tokens.id_token);
      const expiresAt = payload && payload.exp
        ? payload.exp * 1000
        : Date.now() + (Number(tokens.expires_in) || 3600) * 1000;

      sessionStorage.setItem(STORAGE_TOKENS, JSON.stringify({
        id_token: tokens.id_token,
        access_token: tokens.access_token || '',
        expires_at: expiresAt,
      }));
    } catch (ex) {
      console.error('No se pudo intercambiar el código OAuth2:', ex);
      sessionStorage.removeItem(STORAGE_TOKENS);
    }

    emitAuthChange();
  }

  function renderTopbar() {
    const userEl = document.getElementById('authUser');
    const btnEl = document.getElementById('authBtn');
    if (!btnEl || !userEl) return;

    const user = getUser();
    if (user) {
      userEl.textContent = `👤 ${user.label}`;
      userEl.title = user.label;
      userEl.classList.remove('hidden');
      btnEl.textContent = 'CERRAR SESIÓN';
    } else {
      userEl.textContent = '';
      userEl.classList.add('hidden');
      btnEl.textContent = '🔐 INICIAR SESIÓN';
    }
  }

  function bindTopbar() {
    const btnEl = document.getElementById('authBtn');
    if (btnEl) {
      btnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        btnEl.blur();
        if (isAuthenticated()) logout();
        else login();
      });
    }
    renderTopbar();
  }

  const ready = (async () => {
    bindTopbar();
    await handleCallback();
    renderTopbar();
  })();

  window.ROXS_AUTH = {
    login,
    logout,
    clearLocalSession,
    getToken,
    getUser,
    isAuthenticated,
    ready,
  };
})();
