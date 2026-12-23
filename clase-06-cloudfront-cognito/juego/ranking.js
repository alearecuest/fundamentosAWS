// ROXS RUNNER · ranking global con AWS Lambda + DynamoDB + Cognito JWT
// GET /ranking es público; POST /ranking envía Authorization: Bearer <id_token>.
(() => {
  'use strict';
  const API = (window.RANKING_API || '').replace(/\/+$/, '');
  if (!API) return;

  const style = document.createElement('style');
  style.textContent = `
    .rk { margin-top: 12px; display: flex; flex-direction: column; gap: 8px; width: 100%; max-width: 360px; }
    .rk-form { display: flex; gap: 6px; }
    .rk-form input { flex: 1; min-width: 0; padding: 8px 10px; border-radius: 6px; border: 2px solid #8B5CF6; background: #090914; color: #fff; font: inherit; font-size: 14px; }
    .rk-form button, .rk-login-btn { padding: 8px 12px; border-radius: 6px; border: none; background: #00F5FF; color: #090914; font: inherit; font-weight: 800; font-size: 13px; cursor: pointer; }
    .rk-login-btn { width: 100%; background: #8B5CF6; color: #fff; }
    .rk-login-btn:hover { background: #a78bfa; }
    .rk-form button:disabled { opacity: .5; cursor: default; }
    .rk-title { font-size: 13px; letter-spacing: 1px; color: #00F5FF; }
    .rk-list { list-style: none; margin: 0; padding: 0; font-size: 14px; text-align: left; }
    .rk-list li { display: flex; justify-content: space-between; padding: 3px 8px; border-radius: 4px; }
    .rk-list li:nth-child(odd) { background: rgba(139, 92, 246, .18); }
    .rk-list li.me { outline: 2px solid #FF2D95; }
    .rk-msg { font-size: 12px; color: #D946EF; min-height: 14px; }
    .panel.rk-on .panel-avatar { display: none; }
    .panel.rk-on .rk { margin: 8px auto 4px; }
    .panel.rk-on .rk-list li { padding: 2px 8px; }
  `;
  document.head.appendChild(style);

  const results = document.getElementById('panelResults');
  const panel = document.getElementById('panel');
  document.getElementById('primaryBtn').addEventListener('click', () => panel.classList.remove('rk-on'));
  const escapeHtml = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let lastName = '';
  try { lastName = localStorage.getItem('roxsRunnerName') || ''; } catch {}

  async function getTop() {
    const res = await fetch(`${API}/ranking`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  function renderList(box, top, me) {
    const list = box.querySelector('.rk-list');
    if (!top.length) {
      list.innerHTML = '<li><span>Todavía no hay puntajes. ¡Sé la primera persona!</span></li>';
      return;
    }
    list.innerHTML = top.slice(0, 5).map((p, i) => {
      const mine = me && p.nombre === me.nombre && p.puntaje === me.puntaje ? ' class="me"' : '';
      return `<li${mine}><span>${i + 1}. ${escapeHtml(p.nombre)}</span><strong>${p.puntaje}</strong></li>`;
    }).join('');
  }

  function renderUploadArea(box, score, msgEl) {
    const slot = box.querySelector('.rk-upload');
    const auth = window.ROXS_AUTH;
    const isLoggedIn = Boolean(auth && auth.isAuthenticated());

    if (!isLoggedIn) {
      slot.innerHTML = `<button type="button" class="rk-login-btn">🔐 INICIAR SESIÓN PARA SUBIR PUNTAJE</button>`;
      const loginBtn = slot.querySelector('.rk-login-btn');
      loginBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (auth) auth.login();
      });
      return;
    }

    const user = auth.getUser();
    const suggested = lastName || (user && user.email ? user.email.split('@')[0].slice(0, 20) : '');
    slot.innerHTML = `
      <div class="rk-form">
        <input maxlength="20" placeholder="Tu nombre" aria-label="Tu nombre para el ranking" value="${escapeHtml(suggested)}">
        <button type="button">📤 SUBIR</button>
      </div>`;

    const input = slot.querySelector('input');
    const button = slot.querySelector('button');
    input.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter') button.click();
    });

    button.addEventListener('click', async () => {
      const nombre = input.value.trim();
      if (!nombre) { msgEl.textContent = 'Escribe tu nombre primero.'; input.focus(); return; }

      const token = auth.getToken();
      if (!token) {
        msgEl.textContent = 'Tu sesión expiró. Inicia sesión de nuevo para subir tu puntaje.';
        renderUploadArea(box, score, msgEl);
        return;
      }

      button.disabled = true;
      msgEl.textContent = 'Subiendo…';
      try {
        const res = await fetch(`${API}/ranking`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({ nombre, puntaje: score }),
        });

        if (res.status === 401) {
          auth.clearLocalSession();
          msgEl.textContent = 'Sesión no autorizada o expirada (401). Inicia sesión nuevamente.';
          renderUploadArea(box, score, msgEl);
          return;
        }

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        try { localStorage.setItem('roxsRunnerName', nombre); } catch {}
        lastName = nombre;
        msgEl.textContent = `¡Listo! Quedaste en el puesto ${data.posicion}.`;
        renderList(box, await getTop(), { nombre, puntaje: score });
      } catch (err) {
        msgEl.textContent = `No se pudo subir: ${err.message}`;
        button.disabled = false;
      }
    });
  }

  window.addEventListener('roxs:gameover', async (e) => {
    const { score } = e.detail;
    if (window.ROXS_AUTH && window.ROXS_AUTH.ready) {
      await window.ROXS_AUTH.ready;
    }

    const box = document.createElement('div');
    box.className = 'rk';
    panel.classList.add('rk-on');
    box.innerHTML = `
      <div class="rk-upload"></div>
      <div class="rk-msg" aria-live="polite"></div>
      <div class="rk-title">🏆 TOP 5 GLOBAL</div>
      <ol class="rk-list"><li><span>Cargando…</span></li></ol>`;
    results.appendChild(box);

    const msg = box.querySelector('.rk-msg');
    renderUploadArea(box, score, msg);

    try { renderList(box, await getTop()); }
    catch { msg.textContent = 'No se pudo cargar el ranking. Revisa la URL de la API o CORS.'; }
  });
})();
