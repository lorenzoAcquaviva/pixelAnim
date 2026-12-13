// users.js: utenti e ruoli.
//   - schermata di accesso (o di creazione del primo amministratore se non esiste nessun utente);
//   - nell'intestazione: nome dell'utente collegato, finestra "Utenti" ed ESCI;
//   - admin: crea, modifica (ruolo e password) ed elimina gli utenti; base: cambia la propria password.
// Auth.ready è una promessa con l'utente collegato (o null): api.getAnimations la attende per filtrare.
// I permessi valgono solo nell'interfaccia: le API non chiedono credenziali.
(function () {
  'use strict';

  const KEY = 'pixelanim.user';
  const $ = id => document.getElementById(id);

  async function request(url, options) {
    const r = await fetch(url, Object.assign({ headers: { 'Content-Type': 'application/json' } }, options || {}));
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.detail || ('HTTP ' + r.status));
    return data;
  }

  function stored() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }
  function remember(user) {
    try {
      if (user) localStorage.setItem(KEY, JSON.stringify(user));
      else localStorage.removeItem(KEY);
    } catch (e) {}
  }

  const Auth = window.Auth = {
    user: null,
    isAdmin() { return !!(Auth.user && Auth.user.role === 'admin'); },
    logout() { remember(null); location.reload(); }
  };

  // Ricontrolla sul server l'utente salvato nel browser (ruolo cambiato, utente eliminato).
  Auth.ready = (async function () {
    const saved = stored();
    if (!saved || !saved.id) return null;
    try {
      const r = await fetch('/api/users/' + saved.id);
      if (r.status === 404) { remember(null); return null; }
      if (!r.ok) throw new Error();
      const user = await r.json();
      remember(user);
      return user;
    } catch (e) {
      return saved;                      // server non raggiungibile: resta l'utente salvato
    }
  })().then(user => { Auth.user = user; return user; });

  /* ── Schermata di accesso ── */
  function showLogin(setup) {
    const ov = document.createElement('div');
    ov.className = 'auth-overlay';
    ov.innerHTML =
      '<form class="auth-box" id="authForm" autocomplete="on">' +
        '<div class="logo">PIXEL<span>ANIM</span></div>' +
        '<div class="auth-title">' + (setup ? 'CREA L\'AMMINISTRATORE' : 'ACCEDI') + '</div>' +
        (setup ? '<div class="auth-hint">Nessun utente registrato: il primo account è l\'amministratore.</div>' : '') +
        '<label>NOME UTENTE<input type="text" id="authUser" autocomplete="username" maxlength="40" required></label>' +
        '<label>PASSWORD<input type="password" id="authPass" autocomplete="' + (setup ? 'new-password' : 'current-password') + '" required></label>' +
        (setup ? '<label>RIPETI PASSWORD<input type="password" id="authPass2" autocomplete="new-password" required></label>' : '') +
        '<div class="auth-status" id="authStatus"></div>' +
        '<button type="submit" class="btn primary">' + (setup ? 'CREA E ACCEDI' : 'ACCEDI') + '</button>' +
      '</form>';
    document.body.appendChild(ov);
    $('authUser').focus();
    $('authForm').addEventListener('submit', async ev => {
      ev.preventDefault();
      const username = $('authUser').value.trim(), password = $('authPass').value;
      const st = $('authStatus');
      st.textContent = '';
      if (setup && password !== $('authPass2').value) { st.textContent = '✗ Le password non coincidono'; return; }
      try {
        if (setup) await request('/api/users', { method: 'POST', body: JSON.stringify({ username, password, role: 'admin' }) });
        const user = await request('/api/login', { method: 'POST', body: JSON.stringify({ username, password }) });
        remember(user);
        location.reload();
      } catch (e) {
        st.textContent = '✗ ' + e.message;
      }
    });
  }

  /* ── Intestazione ── */
  function showHeader(user) {
    const box = document.createElement('div');
    box.className = 'user-box';
    box.innerHTML =
      '<button type="button" class="btn user-chip" id="btnUsers" title="' +
        (user.role === 'admin' ? 'Gestisci gli utenti' : 'Cambia la password') + '">👤 ' + esc(user.username) +
        (user.role === 'admin' ? ' <span class="role-tag">ADMIN</span>' : '') + '</button>' +
      '<button type="button" class="btn" id="btnLogout" title="Esci">ESCI</button>';
    document.querySelector('header .status-dot').before(box);
    $('btnUsers').addEventListener('click', openManager);
    $('btnLogout').addEventListener('click', () => { if (confirm('Uscire?')) Auth.logout(); });
  }

  /* ── Finestra Utenti ── */
  const ov = document.createElement('div');
  ov.className = 'modal-overlay';
  ov.id = 'usersModal';
  ov.innerHTML =
    '<div class="modal users-modal">' +
      '<h3 id="umTitle">👤 UTENTI</h3>' +
      '<div class="users-list" id="usersList"></div>' +
      '<form class="users-form" id="usersForm" autocomplete="off">' +
        '<div class="bf-title" id="ufTitle">NUOVO UTENTE</div>' +
        '<div class="bf-row" id="ufNameRow"><div style="flex:1"><label>NOME UTENTE</label><input type="text" id="ufName" maxlength="40"></div></div>' +
        '<div class="bf-row">' +
          '<div style="flex:1"><label id="ufPassLabel">PASSWORD</label><input type="password" id="ufPass" autocomplete="new-password"></div>' +
          '<div id="ufRoleWrap"><label>RUOLO</label><select id="ufRole"><option value="base">base</option><option value="admin">admin</option></select></div>' +
        '</div>' +
        '<div class="bf-status" id="ufStatus"></div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn" id="ufNew">+ NUOVO</button>' +
          '<button type="button" class="btn" id="ufClose">CHIUDI</button>' +
          '<button type="submit" class="btn bf-save" id="ufSave">SALVA</button>' +
        '</div>' +
      '</form>' +
    '</div>';

  let users = [];
  let editing = null;                    // utente in modifica, null = nuovo

  function status(msg, type) {
    const el = $('ufStatus');
    el.textContent = msg || '';
    el.dataset.type = type || '';
  }

  function fillForm(u) {
    editing = u;
    const admin = Auth.isAdmin();
    $('ufTitle').textContent = u ? (admin ? 'MODIFICA "' + u.username + '"' : 'CAMBIA LA PASSWORD') : 'NUOVO UTENTE';
    $('ufNameRow').style.display = u ? 'none' : '';
    $('ufName').value = '';
    $('ufPass').value = '';
    $('ufPassLabel').textContent = u ? 'NUOVA PASSWORD' + (admin ? ' (vuota = invariata)' : '') : 'PASSWORD';
    $('ufRoleWrap').style.display = admin ? '' : 'none';
    $('ufRole').value = u ? u.role : 'base';
    $('ufNew').style.display = admin ? '' : 'none';
    status('');
    renderList();
  }

  function renderList() {
    const list = $('usersList');
    list.textContent = '';
    if (!Auth.isAdmin()) return;
    users.forEach(u => {
      const row = document.createElement('div');
      row.className = 'board-item' + (editing && editing.id === u.id ? ' editing' : '');
      const txt = document.createElement('div');
      txt.style.flex = '1';
      const name = document.createElement('div');
      name.className = 'bi-name';
      name.textContent = u.username + (u.id === Auth.user.id ? ' (tu)' : '');
      const meta = document.createElement('div');
      meta.className = 'bi-meta';
      meta.textContent = u.role === 'admin' ? 'amministratore' : 'base';
      txt.append(name, meta);
      const edit = document.createElement('button');
      edit.type = 'button'; edit.className = 'btn'; edit.textContent = '✎'; edit.title = 'Modifica';
      edit.onclick = () => fillForm(u);
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'btn bi-del'; del.textContent = '🗑'; del.title = 'Elimina';
      del.disabled = u.id === Auth.user.id;
      del.onclick = () => removeUser(u);
      row.append(txt, edit, del);
      list.appendChild(row);
    });
  }

  async function load() {
    try { users = await request('/api/users'); } catch (e) { users = []; status('✗ ' + e.message, 'err'); }
    renderList();
  }

  async function save(ev) {
    ev.preventDefault();
    const password = $('ufPass').value;
    $('ufSave').disabled = true;
    try {
      if (editing) {
        const body = { password: password || null };
        if (Auth.isAdmin()) body.role = $('ufRole').value;
        else if (!password) throw new Error('Inserisci la nuova password');
        const saved = await request('/api/users/' + editing.id, { method: 'PUT', body: JSON.stringify(body) });
        if (saved.id === Auth.user.id && saved.role !== Auth.user.role) {   // ha cambiato il proprio ruolo
          remember(saved);
          location.reload();
          return;
        }
        if (Auth.isAdmin()) { await load(); fillForm(users.find(u => u.id === saved.id) || null); }
        else fillForm(Auth.user);
        status('✓ Salvato', 'ok');
      } else {
        const saved = await request('/api/users', {
          method: 'POST', body: JSON.stringify({ username: $('ufName').value.trim(), password, role: $('ufRole').value })
        });
        await load();
        fillForm(null);
        status('✓ Utente "' + saved.username + '" creato', 'ok');
      }
    } catch (e) {
      status('✗ ' + e.message, 'err');
    } finally {
      $('ufSave').disabled = false;
    }
  }

  async function removeUser(u) {
    if (!confirm('Eliminare l\'utente "' + u.username + '"? Le sue animazioni restano, visibili solo agli amministratori.')) return;
    try {
      await request('/api/users/' + u.id, { method: 'DELETE' });
      if (editing && editing.id === u.id) editing = null;
      await load();
      fillForm(editing);
      status('Utente eliminato', 'ok');
    } catch (e) {
      status('✗ ' + e.message, 'err');
    }
  }

  function openManager() {
    ov.classList.add('open');
    $('umTitle').textContent = Auth.isAdmin() ? '👤 UTENTI' : '👤 ' + Auth.user.username;
    if (Auth.isAdmin()) { fillForm(null); load(); } else fillForm(Auth.user);
  }
  function closeManager() { ov.classList.remove('open'); }

  /* ── Avvio ── */
  Auth.ready.then(async user => {
    if (user) {
      document.body.appendChild(ov);
      $('usersForm').addEventListener('submit', save);
      $('ufNew').addEventListener('click', () => fillForm(null));
      $('ufClose').addEventListener('click', closeManager);
      ov.addEventListener('click', e => { if (e.target === ov) closeManager(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && ov.classList.contains('open')) closeManager(); });
      showHeader(user);
      if (typeof renderSidebar === 'function') renderSidebar();   // nome del proprietario per l'admin
      return;
    }
    let setup = false;
    try { setup = (await request('/api/auth/status')).setup; } catch (e) {}
    showLogin(setup);
  });
})();
