// boards.js: board salvate (come in PixelAnim Broadcast).
//   - menu "Board" nella finestra INVIA A ESP e nella barra dello streaming (sempre sincronizzati);
//   - finestra "Board" per creare, modificare ed eliminare le board;
//   - espTarget(): la destinazione scelta, usata da esp.js, send-color.js e stream.js.
// La chiave noise_psk resta sul server: il browser manda solo board_id.
// Voce "Manuale": IP, porta e chiave scritti a mano nella finestra (come prima).
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const KEY = 'pixelanim.board';
  const SIZES = [[8, 8], [32, 8], [16, 16]];
  let boards = [];
  let loaded = false;                      // elenco già letto dal server
  let selected = '';                       // '' = manuale, altrimenti id della board (stringa)
  try { selected = localStorage.getItem(KEY) || ''; } catch (e) {}

  const current = () => boards.find(b => String(b.id) === selected) || null;
  const anim = () => (typeof animations !== 'undefined' && animations.find(a => a.id === currentAnimId)) || null;
  const sizeText = b => b.width + '×' + b.height;

  /* ── Menu di scelta (finestra di invio + barra dello streaming) ── */
  const modalRow = document.createElement('div');
  modalRow.className = 'esp-board-row';
  modalRow.innerHTML =
    '<div style="flex:1"><label for="espBoard">BOARD</label><select id="espBoard"></select></div>' +
    '<button type="button" class="btn" id="btnBoards" title="Gestisci le board salvate">⚙ BOARD</button>';
  $('espManual').before(modalRow);
  const modalSel = $('espBoard');

  const barSel = document.createElement('select');
  barSel.id = 'streamBoard';
  barSel.className = 'stream-color stream-board';
  barSel.title = 'Board di destinazione';
  const liveBtn = $('btnLive');
  if (liveBtn) liveBtn.before(barSel);

  function fillSelect(sel) {
    sel.textContent = '';
    boards.forEach(b => {
      const o = document.createElement('option');
      o.value = String(b.id);
      o.textContent = b.name + ' (' + sizeText(b) + (b.color ? ', colore' : '') + ')';
      sel.appendChild(o);
    });
    const m = document.createElement('option');
    m.value = '';
    m.textContent = 'Manuale (IP)';
    sel.appendChild(m);
    sel.value = current() || !selected ? selected : '';
  }

  function render() {
    if (loaded && selected && !current()) selected = '';   // board eliminata nel frattempo
    fillSelect(modalSel);
    fillSelect(barSel);
    $('espManual').style.display = selected ? 'none' : 'flex';
  }

  // Scelta della board: aggiorna i due menu e imposta rotazione e modalità colore della board.
  function choose(value, applySettings) {
    selected = value;
    try { localStorage.setItem(KEY, selected); } catch (e) {}
    render();
    const b = current();
    let restarted = false;                 // il cambio di colore riapre già lo stream
    if (b && applySettings) {
      const rot = $('espRotate');
      if (rot && rot.checked !== b.rotate) {
        rot.checked = b.rotate;
        rot.dispatchEvent(new Event('change'));
      }
      const mode = $('streamColor');
      const want = b.color ? 'multi' : 'single';
      if (mode && mode.value !== want) {
        mode.value = want;
        mode.dispatchEvent(new Event('change'));
        restarted = true;
      }
    }
    if (!restarted) document.dispatchEvent(new Event('pixelanim:boardchange'));
    showSizeWarning();
  }
  modalSel.addEventListener('change', () => choose(modalSel.value, true));
  barSel.addEventListener('change', () => choose(barSel.value, true));

  /* ── Avviso se l'animazione non ha le dimensioni della board ── */
  function sizeWarning() {
    const b = current(), a = anim();
    if (!b || !a) return '';
    const w = Number(a.width) || 8, h = Number(a.height) || 8;
    return (w !== b.width || h !== b.height)
      ? '⚠ L\'animazione è ' + w + '×' + h + ', la board "' + b.name + '" è ' + sizeText(b)
      : '';
  }
  function showSizeWarning() {
    const st = $('espStatus');
    if (!st || !$('espModal').classList.contains('open')) return;
    const w = sizeWarning();
    if (w) setEspStatus(w, 'err');
    else if (st.textContent.startsWith('⚠')) setEspStatus('', 'info');
  }

  /* ── Destinazione per invii e streaming ── */
  // { board_id, label } con una board salvata, { ip, port, key, label } in manuale, oppure { error }.
  window.espTarget = function () {
    const b = current();
    if (b) return { board_id: b.id, label: b.name, warning: sizeWarning() };
    if (selected) return { error: "Elenco delle board non caricato: ricarica la pagina o scegli \"Manuale\"" };
    const ip = $('espIp').value.trim();
    if (!ip) return { error: "Scegli una board oppure inserisci l'IP del dispositivo" };
    return { ip: ip, port: parseInt($('espPort').value, 10) || 6053, key: $('espApiKey').value.trim(), label: ip };
  };

  const _open = window.openSendModal;
  window.openSendModal = function () {
    const r = _open.apply(this, arguments);
    showSizeWarning();
    return r;
  };

  /* ── Finestra di gestione ── */
  const ov = document.createElement('div');
  ov.className = 'modal-overlay';
  ov.id = 'boardsModal';
  ov.innerHTML =
    '<div class="modal boards-modal">' +
      '<h3>⚙ BOARD</h3>' +
      '<div class="boards-list" id="boardsList"></div>' +
      '<form class="boards-form" id="boardsForm" autocomplete="off">' +
        '<div class="bf-title" id="bfTitle">NUOVA BOARD</div>' +
        '<div class="bf-row">' +
          '<div style="flex:1"><label>NOME</label><input type="text" id="bfName" maxlength="80" required></div>' +
        '</div>' +
        '<div class="bf-row">' +
          '<div style="flex:1"><label>IP O NOME HOST</label><input type="text" id="bfHost" placeholder="es. 192.168.1.50 o ledboard.local" required></div>' +
          '<div style="width:80px"><label>PORTA</label><input type="number" id="bfPort" min="1" max="65535" value="6053"></div>' +
        '</div>' +
        '<div class="bf-row">' +
          '<div style="flex:1"><label>CHIAVE API (noise_psk)</label><input type="password" id="bfKey" placeholder="vuoto = ESP_API_KEY del server"></div>' +
        '</div>' +
        '<label class="bf-check" id="bfClearWrap" style="display:none"><input type="checkbox" id="bfClear"> cancella la chiave salvata (usa ESP_API_KEY)</label>' +
        '<div class="bf-row">' +
          '<div><label>DIMENSIONI</label><select id="bfSize">' +
            SIZES.map(s => '<option value="' + s[0] + 'x' + s[1] + '">' + s[0] + '×' + s[1] + '</option>').join('') +
          '</select></div>' +
          '<label class="bf-check"><input type="checkbox" id="bfColor"> a colori</label>' +
          '<label class="bf-check"><input type="checkbox" id="bfRotate"> ruotata 180°</label>' +
        '</div>' +
        '<div class="bf-status" id="bfStatus"></div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn" id="bfNew">+ NUOVA</button>' +
          '<button type="button" class="btn" id="bfClose">CHIUDI</button>' +
          '<button type="submit" class="btn bf-save" id="bfSave">SALVA</button>' +
        '</div>' +
      '</form>' +
    '</div>';
  document.body.appendChild(ov);

  let editing = null;                      // board in modifica, null = nuova

  function status(msg, type) {
    const el = $('bfStatus');
    el.textContent = msg || '';
    el.dataset.type = type || '';
  }

  function fillForm(b) {
    editing = b;
    $('bfTitle').textContent = b ? 'MODIFICA "' + b.name + '"' : 'NUOVA BOARD';
    $('bfName').value = b ? b.name : '';
    $('bfHost').value = b ? b.host : '';
    $('bfPort').value = b ? b.port : 6053;
    $('bfKey').value = '';
    $('bfKey').placeholder = b && b.has_key ? 'chiave salvata: lascia vuoto per non cambiarla' : 'vuoto = ESP_API_KEY del server';
    $('bfClear').checked = false;
    $('bfClearWrap').style.display = b && b.has_key ? 'flex' : 'none';
    $('bfSize').value = (b ? b.width + 'x' + b.height : '8x8');
    $('bfColor').checked = !!(b && b.color);
    $('bfRotate').checked = !!(b && b.rotate);
    status('');
    renderList();
  }

  // Nuova board dai campi manuali della finestra di invio, se compilati.
  function fillFromManual() {
    fillForm(null);
    const ip = $('espIp').value.trim();
    if (!ip) return;
    $('bfHost').value = ip;
    $('bfPort').value = parseInt($('espPort').value, 10) || 6053;
    $('bfKey').value = $('espApiKey').value.trim();
    $('bfRotate').checked = $('espRotate').checked;
    const a = anim();
    if (a && SIZES.some(s => s[0] === Number(a.width) && s[1] === Number(a.height))) $('bfSize').value = a.width + 'x' + a.height;
    $('bfColor').checked = ($('streamColor') || {}).value === 'multi';
  }

  function renderList() {
    const list = $('boardsList');
    list.textContent = '';
    if (!boards.length) {
      const p = document.createElement('div');
      p.className = 'boards-empty';
      p.textContent = 'Nessuna board salvata.';
      list.appendChild(p);
      return;
    }
    boards.forEach(b => {
      const row = document.createElement('div');
      row.className = 'board-item' + (editing && editing.id === b.id ? ' editing' : '');
      const name = document.createElement('div');
      name.className = 'bi-name';
      name.textContent = b.name;
      const meta = document.createElement('div');
      meta.className = 'bi-meta';
      meta.textContent = b.host + ':' + b.port + ' · ' + sizeText(b) + (b.color ? ' · colore' : ' · mono') +
        (b.rotate ? ' · 180°' : '') + (b.has_key ? ' · 🔑' : ' · chiave del server');
      const txt = document.createElement('div');
      txt.style.flex = '1';
      txt.append(name, meta);
      const edit = document.createElement('button');
      edit.type = 'button'; edit.className = 'btn'; edit.textContent = '✎'; edit.title = 'Modifica';
      edit.onclick = () => fillForm(b);
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'btn bi-del'; del.textContent = '🗑'; del.title = 'Elimina';
      del.onclick = () => removeBoard(b);
      row.append(txt, edit, del);
      list.appendChild(row);
    });
  }

  async function load() {
    try {
      const r = await fetch('/api/boards');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      boards = await r.json();
      loaded = true;
    } catch (e) {
      boards = [];                         // server non raggiungibile: resta la scelta salvata
    }
    render();
    renderList();
  }

  async function save(ev) {
    ev.preventDefault();
    const size = $('bfSize').value.split('x').map(Number);
    const body = {
      name: $('bfName').value.trim(), host: $('bfHost').value.trim(),
      port: parseInt($('bfPort').value, 10) || 6053, api_key: $('bfKey').value.trim(),
      clear_key: $('bfClear').checked, width: size[0], height: size[1],
      color: $('bfColor').checked, rotate: $('bfRotate').checked
    };
    $('bfSave').disabled = true;
    try {
      const r = await fetch(editing ? '/api/boards/' + editing.id : '/api/boards', {
        method: editing ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) { status('✗ ' + (data.detail || 'HTTP ' + r.status), 'err'); return; }
      const wasNew = !editing;
      await load();
      const saved = boards.find(b => b.id === data.id);
      fillForm(saved || null);
      status('✓ Board salvata', 'ok');
      if (wasNew || String(data.id) === selected) choose(String(data.id), true);
    } catch (e) {
      status('✗ ' + e.message, 'err');
    } finally {
      $('bfSave').disabled = false;
    }
  }

  async function removeBoard(b) {
    if (!confirm('Eliminare la board "' + b.name + '"?')) return;
    const r = await fetch('/api/boards/' + b.id, { method: 'DELETE' });
    if (!r.ok) { status('✗ Eliminazione non riuscita (HTTP ' + r.status + ')', 'err'); return; }
    if (editing && editing.id === b.id) editing = null;
    await load();
    fillForm(editing);
    status('Board eliminata', 'ok');
  }

  function openManager() {
    ov.classList.add('open');
    const b = current();
    if (b) fillForm(b); else fillFromManual();
  }
  function closeManager() { ov.classList.remove('open'); }

  $('btnBoards').addEventListener('click', openManager);
  $('boardsForm').addEventListener('submit', save);
  $('bfNew').addEventListener('click', () => fillForm(null));
  $('bfClose').addEventListener('click', closeManager);
  ov.addEventListener('click', e => { if (e.target === ov) closeManager(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && ov.classList.contains('open')) closeManager(); });

  window.Boards = { reload: load, open: openManager, current: current, sizeWarning: sizeWarning };
  render();
  load();
})();
