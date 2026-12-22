/* 똑띠 버퍼 채팅 v1.0 — 크레딧 막혔을 때 생각난 말을 툭툭 남겨 두고, 한 번에 똑띠에게 넘기는 개인 채팅 버퍼 */
(function () {
  'use strict';

  const STORAGE_KEY = 'ttoktti_memo_v1';
  const THEME_KEY = 'ttoktti-memo-theme';
  const MAIL_TO = 'blueforest.note@gmail.com';
  const WD = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  const CONFIRM_MAX_AGE = 12 * 60 * 60 * 1000; // 12시간이 지난 확인 제안은 버림
  const EMPTY_GUIDE = '크레딧 막혔을 때 생각난 걸 툭툭 남겨 두세요. 여기 쌓인 말풍선을 똑띠에게 한 번에 넘길 수 있어요.';
  const DOTS_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>';

  const $ = function (id) { return document.getElementById(id); };

  const state = {
    version: 1,
    messages: [],   // { id, text, createdAt, delivered, deliveredAt }
    enterToSend: false,
    confirm: null   // { ids: [], at: number } — 복사/전달 직후 '전달됨으로 표시' 대기
  };

  const ui = {
    menuId: null,
    editId: null,
    confirmOk: null,
    fallbackIds: [],
    toastTimer: null,
    toastAction: null,
    toastDismiss: null
  };

  /* ───────── 저장 ───────── */
  function normalizeMsg(m) {
    return {
      id: String(m.id || ('m' + Math.random().toString(36).slice(2) + Date.now().toString(36))),
      text: String(m.text == null ? '' : m.text),
      createdAt: Number(m.createdAt) || Date.now(),
      delivered: !!m.delivered,
      deliveredAt: m.deliveredAt ? Number(m.deliveredAt) : null
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.messages)) {
        state.messages = d.messages.filter(function (m) { return m && typeof m.text === 'string'; }).map(normalizeMsg);
        state.enterToSend = !!d.enterToSend;
        state.confirm = (d.confirm && Array.isArray(d.confirm.ids) && d.confirm.ids.length) ? { ids: d.confirm.ids.map(String), at: Number(d.confirm.at) || 0 } : null;
      }
    } catch (err) { /* ignore */ }
    state.messages.sort(function (a, b) { return a.createdAt - b.createdAt; });
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: state.version,
        messages: state.messages,
        enterToSend: state.enterToSend,
        confirm: state.confirm
      }));
    } catch (err) { /* ignore */ }
  }

  /* ───────── 날짜·텍스트 ───────── */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clock(ts) { const d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function ymd(ts) { const d = new Date(ts); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function full(ts) { return ymd(ts) + ' ' + clock(ts); }
  function dayLabel(ts) { const d = new Date(ts); return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WD[d.getDay()]; }

  function cleanText(raw) {
    return String(raw == null ? '' : raw)
      .replace(/\r\n?/g, '\n')
      .replace(/^\n+/, '')
      .replace(/[ \t]+$/gm, '')
      .replace(/\s+$/, '');
  }

  function pendingMsgs() { return state.messages.filter(function (m) { return !m.delivered; }); }

  /* ───────── 전달용 텍스트 ───────── */
  function buildSubject(msgs, nowTs) {
    return '[똑띠 버퍼] ' + full(nowTs) + ' (' + msgs.length + '건)';
  }

  function buildText(msgs, nowTs) {
    const head = buildSubject(msgs, nowTs);
    const blocks = msgs.map(function (m) {
      const body = m.text.replace(/\n/g, '\n  ');
      return '[' + full(m.createdAt) + '] ' + body;
    });
    return head + '\n\n' + blocks.join('\n\n');
  }

  function buildMailto(msgs, nowTs) {
    return 'mailto:' + MAIL_TO +
      '?subject=' + encodeURIComponent(buildSubject(msgs, nowTs)) +
      '&body=' + encodeURIComponent(buildText(msgs, nowTs));
  }

  /* ───────── 그리기: 채팅 영역 ───────── */
  function buildDaySep(ts) {
    const el = document.createElement('div');
    el.className = 'day-sep';
    const span = document.createElement('span');
    span.textContent = dayLabel(ts);
    el.appendChild(span);
    return el;
  }

  function buildBoundary() {
    const el = document.createElement('div');
    el.className = 'boundary';
    el.setAttribute('role', 'separator');
    el.setAttribute('aria-label', '여기까지 전달됨');
    const span = document.createElement('span');
    span.textContent = '여기까지 전달됨';
    el.appendChild(span);
    return el;
  }

  function buildMsg(m) {
    const row = document.createElement('div');
    row.className = 'msg' + (m.delivered ? ' done' : '');
    row.dataset.id = m.id;

    const meta = document.createElement('div');
    meta.className = 'msg-meta';

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'msg-menu';
    menuBtn.dataset.menu = m.id;
    menuBtn.setAttribute('aria-label', '말풍선 메뉴 — 수정·삭제');
    menuBtn.innerHTML = DOTS_SVG;

    const time = document.createElement('span');
    time.className = 'msg-time';
    time.textContent = clock(m.createdAt);
    time.title = full(m.createdAt);

    meta.appendChild(menuBtn);
    meta.appendChild(time);

    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.textContent = m.text;

    row.appendChild(meta);
    row.appendChild(bubble);
    return row;
  }

  function renderChat(scrollMode) {
    const chat = $('chat');
    const inner = $('chatInner');
    const prevTop = chat.scrollTop;

    inner.innerHTML = '';

    if (!state.messages.length) {
      inner.classList.add('empty');
      const g = document.createElement('p');
      g.className = 'empty-guide';
      g.textContent = EMPTY_GUIDE;
      inner.appendChild(g);
      return;
    }
    inner.classList.remove('empty');

    const msgs = state.messages;
    const hasDelivered = msgs.some(function (m) { return m.delivered; });
    const allDelivered = msgs.every(function (m) { return m.delivered; });
    let boundaryIdx = msgs.findIndex(function (m) { return !m.delivered; });
    if (boundaryIdx === -1) boundaryIdx = msgs.length;

    let lastDay = '';
    let boundaryShown = false;

    msgs.forEach(function (m, i) {
      if (!boundaryShown && i === boundaryIdx && hasDelivered) {
        // 앞에 전달된 말풍선이 있을 때만 경계선을 그린다
        const before = msgs.slice(0, i).some(function (x) { return x.delivered; });
        if (before) { inner.appendChild(buildBoundary()); boundaryShown = true; }
      }
      const dk = ymd(m.createdAt);
      if (dk !== lastDay) { inner.appendChild(buildDaySep(m.createdAt)); lastDay = dk; }
      inner.appendChild(buildMsg(m));
    });

    if (allDelivered && !boundaryShown) inner.appendChild(buildBoundary());

    requestAnimationFrame(function () {
      if (scrollMode === 'bottom') chat.scrollTop = chat.scrollHeight;
      else chat.scrollTop = prevTop;
    });
  }

  function updateHeader() {
    const pend = pendingMsgs();
    const n = pend.length;
    const deliveredN = state.messages.length - n;

    const status = $('pendingStatus');
    status.textContent = '미전달 ' + n + '개';
    status.classList.toggle('has-pending', n > 0);

    // 복사
    $('btnCopy').disabled = n === 0;

    // 전달(mailto)
    const mail = $('btnMail');
    if (n === 0) {
      mail.removeAttribute('href');
      mail.setAttribute('aria-disabled', 'true');
      mail.classList.add('off');
    } else {
      mail.href = buildMailto(pend, Date.now());
      mail.removeAttribute('aria-disabled');
      mail.classList.remove('off');
    }

    // 설정 화면 요소
    const clearBtn = $('btnClearDelivered');
    if (clearBtn) {
      clearBtn.disabled = deliveredN === 0;
      clearBtn.textContent = deliveredN === 0 ? '전달된 말풍선 비우기' : '전달된 말풍선 비우기 (' + deliveredN + '개)';
    }
    updateEnterUI();
  }

  function renderAll(scrollMode) {
    renderChat(scrollMode || 'keep');
    updateHeader();
  }

  /* ───────── 토스트 ───────── */
  function showToast(msg, opts) {
    opts = opts || {};
    const t = $('toast');
    $('toastMsg').textContent = msg;

    const act = $('toastAct');
    if (opts.action && opts.onAction) {
      act.hidden = false;
      act.textContent = opts.action;
      ui.toastAction = opts.onAction;
    } else {
      act.hidden = true;
      act.textContent = '';
      ui.toastAction = null;
    }

    const x = $('toastX');
    if (opts.dismissible) {
      x.hidden = false;
      ui.toastDismiss = opts.onDismiss || null;
    } else {
      x.hidden = true;
      ui.toastDismiss = null;
    }

    clearTimeout(ui.toastTimer);
    t.classList.add('show');
    ui.toastTimer = setTimeout(hideToast, opts.duration || 2800);
  }

  function hideToast() {
    clearTimeout(ui.toastTimer);
    ui.toastTimer = null;
    ui.toastAction = null;
    ui.toastDismiss = null;
    $('toast').classList.remove('show');
  }

  /* ───────── 전달 확인(전달됨으로 표시) ───────── */
  function startConfirm(ids, msg) {
    const now = Date.now();
    state.confirm = { ids: ids.slice(), at: now };
    save();
    showToast(msg, {
      action: '전달됨으로 표시',
      dismissible: true,
      duration: 9000,
      onAction: function () { markDelivered(ids); },
      onDismiss: function () { state.confirm = null; save(); }
    });
  }

  function markDelivered(ids) {
    const set = {};
    ids.forEach(function (id) { set[id] = true; });
    const now = Date.now();
    let n = 0;
    state.messages.forEach(function (m) {
      if (set[m.id] && !m.delivered) { m.delivered = true; m.deliveredAt = now; n++; }
    });
    state.confirm = null;
    save();
    renderAll('keep');
    if (!n) return;
    showToast(n + '개를 전달됨으로 표시했어요', {
      action: '되돌리기',
      duration: 6000,
      onAction: function () {
        state.messages.forEach(function (m) {
          if (set[m.id] && m.delivered) { m.delivered = false; m.deliveredAt = null; }
        });
        save();
        renderAll('keep');
        showToast('미전달로 되돌렸어요');
      }
    });
  }

  function maybeRemindConfirm() {
    const c = state.confirm;
    if (!c) return;
    if (Date.now() - c.at > CONFIRM_MAX_AGE) { state.confirm = null; save(); return; }
    const ids = c.ids.filter(function (id) {
      return state.messages.some(function (m) { return m.id === id && !m.delivered; });
    });
    if (!ids.length) { state.confirm = null; save(); return; }
    showToast('아까 넘긴 ' + ids.length + '개를 전달됨으로 표시할까요?', {
      action: '전달됨으로 표시',
      dismissible: true,
      duration: 9000,
      onAction: function () { markDelivered(ids); },
      onDismiss: function () { state.confirm = null; save(); }
    });
  }

  /* ───────── 복사 ───────── */
  async function copyText(text) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) { /* fallback */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (err) { return false; }
  }

  function openFallback(text, ids) {
    ui.fallbackIds = ids;
    $('fallbackText').value = text;
    openModal('fallbackModal');
  }

  /* ───────── 말풍선 추가 ───────── */
  function addMessage(raw) {
    const text = cleanText(raw);
    if (!text) return false;
    state.messages.push({
      id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      text: text,
      createdAt: Date.now(),
      delivered: false,
      deliveredAt: null
    });
    save();
    renderAll('bottom');
    return true;
  }

  function autoGrow() {
    const el = $('input');
    el.style.height = 'auto';
    const next = Math.min(el.scrollHeight, 132);
    el.style.height = next + 'px';
    el.style.overflowY = el.scrollHeight > 132 ? 'auto' : 'hidden';
    $('btnSend').classList.toggle('off', !el.value.trim());
  }

  function sendFromInput() {
    const el = $('input');
    if (!el.value.trim()) { el.focus({ preventScroll: true }); return; }
    addMessage(el.value);
    el.value = '';
    autoGrow();
    el.focus({ preventScroll: true });
  }

  /* ───────── 모달 ───────── */
  function openModal(id) {
    const el = $(id);
    if (!el) return;
    el.classList.add('open');
  }

  function closeModal(id) {
    const el = $(id);
    if (!el) return;
    el.classList.remove('open');
    if (id === 'menuModal') ui.menuId = null;
    if (id === 'editModal') ui.editId = null;
  }

  function closeAllModals() {
    Array.prototype.forEach.call(document.querySelectorAll('.modal.open'), function (el) { closeModal(el.id); });
  }

  function openMenu(id) {
    const m = state.messages.find(function (x) { return x.id === id; });
    if (!m) return;
    ui.menuId = id;
    $('menuPreview').textContent = m.text;
    openModal('menuModal');
  }

  function openEdit(id) {
    const m = state.messages.find(function (x) { return x.id === id; });
    if (!m) return;
    ui.editId = id;
    $('editText').value = m.text;
    $('editSub').textContent = full(m.createdAt) + '에 남긴 말';
    openModal('editModal');
    setTimeout(function () {
      const ta = $('editText');
      ta.focus({ preventScroll: true });
      try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (err) { /* noop */ }
    }, 60);
  }

  function askConfirm(msg, previewText, onOk) {
    $('confirmMsg').textContent = msg;
    const pv = $('confirmPreview');
    if (previewText) { pv.hidden = false; pv.textContent = previewText; }
    else { pv.hidden = true; pv.textContent = ''; }
    ui.confirmOk = onOk || null;
    openModal('confirmModal');
  }

  function deleteMessage(id) {
    const idx = state.messages.findIndex(function (m) { return m.id === id; });
    if (idx < 0) return;
    const removed = state.messages[idx];
    state.messages.splice(idx, 1);
    if (state.confirm) {
      state.confirm.ids = state.confirm.ids.filter(function (x) { return x !== id; });
      if (!state.confirm.ids.length) state.confirm = null;
    }
    save();
    renderAll('keep');
    showToast('삭제했어요', {
      action: '되돌리기',
      duration: 6000,
      onAction: function () {
        if (state.messages.some(function (m) { return m.id === removed.id; })) return;
        const at = Math.min(idx, state.messages.length);
        state.messages.splice(at, 0, removed);
        save();
        renderAll('keep');
        showToast('되돌렸어요');
      }
    });
  }

  /* ───────── 테마 ───────── */
  function applyTheme(opt) {
    const v = (opt === 'light' || opt === 'dark') ? opt : 'auto';
    if (v === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.dataset.theme = v;
    try { localStorage.setItem(THEME_KEY, v); } catch (err) { /* ignore */ }
    updateThemeUI(v);
  }

  function currentThemeOpt() {
    let t = 'auto';
    try { t = localStorage.getItem(THEME_KEY) || 'auto'; } catch (err) { /* ignore */ }
    return (t === 'light' || t === 'dark') ? t : 'auto';
  }

  function updateThemeUI(v) {
    Array.prototype.forEach.call(document.querySelectorAll('#segTheme [data-theme-opt]'), function (b) {
      const on = b.dataset.themeOpt === v;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function updateEnterUI() {
    Array.prototype.forEach.call(document.querySelectorAll('#segEnter [data-enter]'), function (b) {
      const on = (b.dataset.enter === 'send') === !!state.enterToSend;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const input = $('input');
    if (input) input.setAttribute('enterkeyhint', state.enterToSend ? 'send' : 'enter');
  }

  /* ───────── 이벤트 연결 ───────── */
  function bind() {
    const input = $('input');
    const chat = $('chat');
    const chatInner = $('chatInner');

    input.addEventListener('input', autoGrow);
    input.addEventListener('keydown', function (e) {
      if (e.isComposing || e.keyCode === 229) return; // 한글 조합 중 Enter는 무시
      if (e.key !== 'Enter') return;
      if ((e.ctrlKey || e.metaKey) && !e.altKey) { e.preventDefault(); sendFromInput(); return; }
      if (state.enterToSend && !e.shiftKey && !e.altKey) { e.preventDefault(); sendFromInput(); }
    });
    $('btnSend').addEventListener('click', sendFromInput);

    /* 복사 */
    $('btnCopy').addEventListener('click', async function () {
      const pend = pendingMsgs();
      if (!pend.length) return;
      const text = buildText(pend, Date.now());
      const ids = pend.map(function (m) { return m.id; });
      const ok = await copyText(text);
      if (ok) {
        startConfirm(ids, '미전달 ' + pend.length + '개를 복사했어요! 보낸 뒤 \'전달됨으로 표시\'를 눌러 두세요');
      } else {
        openFallback(text, ids);
      }
    });

    /* 전달(mailto) */
    $('btnMail').addEventListener('click', function (e) {
      const pend = pendingMsgs();
      if (!pend.length) { e.preventDefault(); return; }
      const now = Date.now();
      $('btnMail').href = buildMailto(pend, now);
      startConfirm(pend.map(function (m) { return m.id; }), '메일 앱을 열었어요 · 보낸 뒤 \'전달됨으로 표시\'를 눌러 주세요');
    });

    /* 설정 열기 */
    $('btnMore').addEventListener('click', function () {
      updateEnterUI();
      updateThemeUI(currentThemeOpt());
      updateHeader();
      openModal('settingsModal');
    });

    /* 설정: Enter 동작 */
    Array.prototype.forEach.call(document.querySelectorAll('#segEnter [data-enter]'), function (b) {
      b.addEventListener('click', function () {
        state.enterToSend = b.dataset.enter === 'send';
        save();
        updateEnterUI();
      });
    });

    /* 설정: 테마 */
    Array.prototype.forEach.call(document.querySelectorAll('#segTheme [data-theme-opt]'), function (b) {
      b.addEventListener('click', function () { applyTheme(b.dataset.themeOpt); });
    });

    /* 설정: 전달된 말풍선 비우기 */
    $('btnClearDelivered').addEventListener('click', function () {
      const deliveredN = state.messages.filter(function (m) { return m.delivered; }).length;
      if (!deliveredN) return;
      askConfirm('전달된 말풍선 ' + deliveredN + '개를 지울까요?\n미전달 말풍선은 그대로 남아요.', null, function () {
        state.messages = state.messages.filter(function (m) { return !m.delivered; });
        save();
        renderAll('keep');
        closeModal('settingsModal');
        showToast('전달된 말풍선을 지웠어요');
      });
    });

    /* 토스트 */
    $('toastAct').addEventListener('click', function () {
      const fn = ui.toastAction;
      hideToast();
      if (fn) fn();
    });
    $('toastX').addEventListener('click', function () {
      const fn = ui.toastDismiss;
      hideToast();
      if (fn) fn();
    });

    /* 말풍선 메뉴 버튼(위임) */
    chatInner.addEventListener('click', function (e) {
      const btn = e.target.closest ? e.target.closest('.msg-menu') : null;
      if (!btn) return;
      openMenu(btn.dataset.menu);
    });

    /* 길게 누르기 → 말풍선 메뉴 */
    let lpTimer = null;
    let lpStart = null;
    let lpId = null;
    function clearLp() { clearTimeout(lpTimer); lpTimer = null; lpStart = null; lpId = null; }

    chatInner.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const row = e.target.closest ? e.target.closest('.msg') : null;
      if (!row) return;
      if (e.target.closest('.msg-menu')) return;
      lpId = row.dataset.id;
      lpStart = { x: e.clientX, y: e.clientY };
      clearTimeout(lpTimer);
      lpTimer = setTimeout(function () {
        lpTimer = null;
        if (lpId) openMenu(lpId);
      }, 480);
    });
    chatInner.addEventListener('pointermove', function (e) {
      if (!lpTimer || !lpStart) return;
      if (Math.abs(e.clientX - lpStart.x) > 8 || Math.abs(e.clientY - lpStart.y) > 8) clearLp();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
      chatInner.addEventListener(ev, function () { if (lpTimer) clearLp(); });
    });
    chatInner.addEventListener('contextmenu', function (e) {
      const row = e.target.closest ? e.target.closest('.msg') : null;
      if (!row) return;
      e.preventDefault();
      if (lpTimer) clearLp();
      openMenu(row.dataset.id);
    });

    /* 말풍선 메뉴 → 수정 / 삭제 */
    $('btnMenuEdit').addEventListener('click', function () {
      const id = ui.menuId;
      closeModal('menuModal');
      if (id) openEdit(id);
    });
    $('btnMenuDelete').addEventListener('click', function () {
      const id = ui.menuId;
      const m = state.messages.find(function (x) { return x.id === id; });
      closeModal('menuModal');
      if (!m) return;
      askConfirm('이 말풍선을 삭제할까요?', m.text, function () { deleteMessage(m.id); });
    });

    /* 수정 저장 */
    $('btnEditSave').addEventListener('click', function () {
      const id = ui.editId;
      const m = state.messages.find(function (x) { return x.id === id; });
      if (!m) { closeModal('editModal'); return; }
      const text = cleanText($('editText').value);
      if (!text) { showToast('내용을 입력해 주세요'); return; }
      m.text = text;
      save();
      closeModal('editModal');
      renderAll('keep');
      showToast('수정했어요');
    });

    /* 확인 모달 */
    $('btnConfirmOk').addEventListener('click', function () {
      const fn = ui.confirmOk;
      ui.confirmOk = null;
      closeModal('confirmModal');
      if (fn) fn();
    });

    /* 복사 수동 대체 */
    $('btnFallbackSelect').addEventListener('click', function () {
      const ta = $('fallbackText');
      ta.focus();
      ta.select();
      try { ta.setSelectionRange(0, ta.value.length); } catch (err) { /* noop */ }
    });
    $('btnFallbackDone').addEventListener('click', function () {
      const ids = ui.fallbackIds.slice();
      closeModal('fallbackModal');
      if (ids.length) startConfirm(ids, '미전달 ' + ids.length + '개를 복사했어요! 보낸 뒤 \'전달됨으로 표시\'를 눌러 두세요');
    });

    /* 모달 닫기: ✕·배경·Esc */
    document.addEventListener('click', function (e) {
      const closer = e.target.closest ? e.target.closest('[data-close]') : null;
      if (closer) {
        const modal = closer.closest('.modal');
        if (modal) closeModal(modal.id);
        return;
      }
      if (e.target.classList && e.target.classList.contains('modal')) closeModal(e.target.id);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if ($('toast').classList.contains('show') && !$('toastX').hidden) { hideToast(); if (ui.toastDismiss) { const fn = ui.toastDismiss; ui.toastDismiss = null; fn(); } return; }
        const open = document.querySelectorAll('.modal.open');
        if (open.length) closeModal(open[open.length - 1].id);
      }
    });

    /* 화면으로 돌아오면 전달 확인 토스트 다시 보여 주기 / 맨 아래로 */
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      maybeRemindConfirm();
      const nearBottom = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 90;
      if (nearBottom) requestAnimationFrame(function () { chat.scrollTop = chat.scrollHeight; });
    });

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', function () {
        const nearBottom = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 90;
        if (nearBottom) requestAnimationFrame(function () { chat.scrollTop = chat.scrollHeight; });
      });
    }
  }

  /* ───────── 서비스 워커 ───────── */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    const go = function () { navigator.serviceWorker.register('./sw.js').catch(function () { /* ignore */ }); };
    if (document.readyState === 'complete') go();
    else window.addEventListener('load', go);
  }

  /* ───────── 시작 ───────── */
  function init() {
    load();
    applyTheme(currentThemeOpt());
    bind();
    autoGrow();
    renderAll('bottom');
    maybeRemindConfirm();
    registerSW();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
