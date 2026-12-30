/* 카드 실적 체크 v1.5 — 2026-12-30 최신 실적값 반영(12월 기본 시드·1회 마이그레이션) */
(function () {
  'use strict';

  const STORAGE_KEY = 'cards-tracker-v1';
  const THEME_KEY = 'cards-tracker-theme';
  const DAY = 86400000;
  const PALETTE = ['#6366f1', '#f43f5e', '#0d9488', '#2563eb', '#d97706', '#7c3aed', '#475569'];
  const WD = ['일', '월', '화', '수', '목', '금', '토'];

  const INITIAL_CARDS = [
    {
      id: 'woori', name: '우리카드', sub: 'LG전자 우리카드', last4: '0646', accent: '#6366f1',
      amount: 342100, inputMode: 'total', expected: false, goalIndex: 0,
      excludeItems: [
        {
          name: 'LG전자 구독료', principal: 36000, discount: 15000,
          presets: [
            { label: '미달 0원', amount: 0 },
            { label: '1구간 15,000원', amount: 15000 },
            { label: '2구간 21,000원', amount: 21000 }
          ],
          day: 10, enabled: true
        }
      ],
      tiers: [
        { target: 300000, benefit: 15000, note: '기본 1만 + 프로모션 5천' },
        { target: 700000, benefit: null, note: '' },
        { target: 1200000, benefit: null, note: '' }
      ],
      memo: '❌ LG전자 구독료 실적 제외 (캡처 확인: 인정 0원) · 결제예정금액에는 전달 실적 할인이 반영된 구독료가 들어있어요 — 전달 달성 구간을 고르면 차감액이 자동 계산됩니다 · 12/30 우리WON피드 근거: 12/28 257,100 + 12/29 4,000 + 12/30 60,000 = 321,100원',
      recentNote: ''
    },
    {
      id: 'lotte', name: '롯데카드', sub: 'LG구독엔로카', last4: '820', accent: '#f43f5e',
      amount: 350500, inputMode: 'total', expected: false, goalIndex: 0,
      excludeItems: [
        {
          name: 'LG전자 구독료', principal: 42600, discount: 16000,
          presets: [
            { label: '미달 0원', amount: 0 },
            { label: '1구간 16,000원', amount: 16000 },
            { label: '2구간 18,000원', amount: 18000 },
            { label: '3구간 26,000원', amount: 26000 }
          ],
          day: 10, enabled: true
        }
      ],
      tiers: [
        { target: 400000, benefit: 16000, note: 'LG전자 공지 최대 20,000원' },
        { target: 800000, benefit: 18000, note: '' },
        { target: 1600000, benefit: 26000, note: '' }
      ],
      memo: '❌ LG전자 구독료 실적 제외 (캡처 확인) · 결제예정금액에는 전달 실적 할인이 반영된 구독료가 들어있어요 — 전달 달성 구간을 고르면 차감액이 자동 계산됩니다 · 12/30 이용내역(매출전표) 12.01~12.30 366,500원 − 원금 42,600 = 323,900원 (12/28 286,100 + 할인 16,000 + 12/30 샤브올데이 63,700 + 훼미리타워 관리단 700)',
      recentNote: ''
    },
    {
      id: 'hana', name: '하나카드', sub: '대출 감면금리 · 필수', last4: '', accent: '#0d9488',
      amount: 1085955, inputMode: 'recognized', excludeItems: [], expected: true, goalIndex: 1,
      tiers: [
        { target: 300000, benefit: null, note: '[기본] 감면금리' },
        { target: 700000, benefit: null, note: '[기본]+[추가] 감면금리 · 필수 목표' }
      ],
      memo: '통장 실제 인출액 기준 (명세서 아님) · 아파트 관리비로 70만 충족 예정',
      recentNote: ''
    },
    {
      id: 'hyundai', name: '현대카드', sub: 'coway-M Edition3', last4: '012*', accent: '#2563eb',
      amount: 661803, inputMode: 'recognized', excludeItems: [], expected: false, goalIndex: 1,
      tiers: [
        { target: 500000, benefit: 15000, note: '' },
        { target: 1000000, benefit: 20000, note: '추가 혜택 +5,000원뿐 → 스톱 추천' }
      ],
      charge: { label: '코웨이 렌탈료', amount: 51700, day: 22 },
      memo: '✅ 코웨이 렌탈료·아파트관리비·세금·무이자할부 실적 포함 (공식 기준)',
      recentNote: '12/22 코웨이 51,700원 · 12/19 사미헌 579,500원'
    }
  ];

  /* v1.4(12/28) 시드의 기본 메모 — 사용자가 직접 고친 메모가 아닐 때만 v1.5 근거 메모로 1회 교체한다 */
  const V14_DEFAULT_MEMO = {
    woori: '❌ LG전자 구독료 실적 제외 (캡처 확인: 인정 0원) · 결제예정금액에는 전달 실적 할인이 반영된 구독료가 들어있어요 — 전달 달성 구간을 고르면 차감액이 자동 계산됩니다',
    lotte: '❌ LG전자 구독료 실적 제외 (캡처 확인) · 결제예정금액에는 전달 실적 할인이 반영된 구독료가 들어있어요 — 전달 달성 구간을 고르면 차감액이 자동 계산됩니다'
  };

  function normalizeCharge(ch) {
    if (!ch || typeof ch !== 'object') return null;
    const amount = Math.max(0, Number(ch.amount) || 0);
    if (!amount) return null;
    return {
      label: String(ch.label || '정기 결제'),
      amount,
      day: Math.max(1, Math.min(31, Number(ch.day) || 1))
    };
  }

  /* ───────── utilities ───────── */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
  const pad = (n) => String(n).padStart(2, '0');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const escAttr = esc;
  const deepCopy = (o) => JSON.parse(JSON.stringify(o));
  const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('ko-KR');
  const won = (n) => fmt(n) + '원';
  const parseNum = (v) => Number(String(v == null ? '' : v).replace(/[^0-9]/g, '')) || 0;
  const uid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function todayStr() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function parseDate(s) { const p = String(s).split('-').map(Number); return new Date(p[0], (p[1] || 1) - 1, p[2] || 1, 12); }
  function fmtDate(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function monthKey(dateStr) { return String(dateStr).slice(0, 7); }
  function monthTitle(dateStr) { const d = parseDate(dateStr); return `${d.getFullYear()}년 ${d.getMonth() + 1}월`; }
  function lastDayOfMonth(dateStr) { const d = parseDate(dateStr); return new Date(d.getFullYear(), d.getMonth() + 1, 0, 12); }
  function daysLeft(dateStr) { return Math.round((lastDayOfMonth(dateStr) - parseDate(dateStr)) / DAY); }
  function ddayBadge(dateStr) { const n = daysLeft(dateStr); return n > 0 ? `D-${n}` : n === 0 ? 'D-Day' : `D+${-n}`; }
  function nextMonthFirst(dateStr) { const d = parseDate(dateStr); return fmtDate(new Date(d.getFullYear(), d.getMonth() + 1, 1, 12)); }
  function prettyDate(dateStr) { const d = parseDate(dateStr); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})`; }
  function timeOf(iso) { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
  function stampOf(iso) { const d = new Date(iso); return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; }
  function shortWon(n) { return n % 10000 === 0 ? (n / 10000) + '만' : fmt(n); }
  function tierWonText(n) { const s = shortWon(n); return /만$/.test(s) ? s + ' 원' : s + '원'; }
  function cardLabel(c) { return c.last4 ? `${c.name}(${c.last4})` : c.name; }

  /* ───────── state ───────── */
  let state = null;

  function normalizeState(s) {
    if (!s || !Array.isArray(s.cards)) return null;
    if (!s.date) s.date = todayStr();
    s.snapshots = Array.isArray(s.snapshots) ? s.snapshots : [];
    s.archives = Array.isArray(s.archives) ? s.archives : [];
    if (!s.updatedAt) s.updatedAt = new Date().toISOString();
    s.cards = s.cards.map((c) => ({
      id: c.id || uid(),
      name: String(c.name || '카드'),
      sub: String(c.sub || ''),
      last4: String(c.last4 || ''),
      accent: c.accent || PALETTE[0],
      amount: Math.max(0, Number(c.amount) || 0),
      inputMode: c.inputMode === 'total' ? 'total' : 'recognized',
      excludeItems: Array.isArray(c.excludeItems) ? c.excludeItems.map((x) => ({
        name: String(x.name || '제외 항목'),
        principal: Math.max(0, Number(x.principal != null ? x.principal : x.amount) || 0),
        discount: Math.max(0, Number(x.discount) || 0),
        presets: Array.isArray(x.presets) && x.presets.length
          ? x.presets.map((p) => ({ label: String(p.label || ''), amount: Math.max(0, Number(p.amount) || 0) }))
          : [{ label: '미달 0원', amount: 0 }],
        day: Math.max(1, Math.min(31, Number(x.day) || 1)),
        enabled: x.enabled !== false,
        lastMonthDiscount: (x.lastMonthDiscount == null || x.lastMonthDiscount === '') ? null : Math.max(0, Number(x.lastMonthDiscount) || 0),
        autoSource: String(x.autoSource || '')
      })) : [],
      expected: !!c.expected,
      charge: normalizeCharge(c.charge),
      lastMonthDiscount: (c.lastMonthDiscount == null || c.lastMonthDiscount === '') ? null : Math.max(0, Number(c.lastMonthDiscount) || 0),
      autoSource: String(c.autoSource || ''),
      goalIndex: Math.max(0, Math.min(Number(c.goalIndex) || 0, (c.tiers && c.tiers.length ? c.tiers.length : 1) - 1)),
      tiers: Array.isArray(c.tiers) && c.tiers.length
        ? c.tiers.map((t) => ({ target: Math.max(0, Number(t.target) || 0), benefit: (t.benefit == null || t.benefit === '') ? null : Number(t.benefit), note: String(t.note || '') }))
        : [{ target: 300000, benefit: null, note: '' }],
      memo: String(c.memo || ''),
      recentNote: String(c.recentNote || '')
    }));
    if (!(s.schemaVersion >= 2)) {
      s.cards.forEach((c) => {
        if ((c.id === 'hyundai' || /coway/i.test(c.sub || '')) && !c.charge) {
          c.charge = { label: '코웨이 렌탈료', amount: 51700, day: 22 };
        }
      });
      s.schemaVersion = 2;
    }
    if (!(s.schemaVersion >= 3)) {
      /* v1.2: 현대카드 초기 기본 목표를 2구간 100만 원으로 한 번 올림 — 그 뒤 사용자가 1구간으로 바꾼 선택은 유지 */
      s.cards.forEach((c) => {
        if ((c.id === 'hyundai' || /coway/i.test(c.sub || '')) && Array.isArray(c.tiers) && c.tiers.length > 1 && (Number(c.goalIndex) || 0) === 0) {
          c.goalIndex = 1;
        }
      });
      s.schemaVersion = 3;
    }
    if (!(s.schemaVersion >= 4)) {
      /* v1.4 (2026-12-28): 12월 실적 최신값을 1회만 반영 — 2026년 12월 상태일 때만 금액·입력 방식을 시드값으로 갱신하고
         카드 설정·메모·스냅샷·지난 달 보관·다른 달 기록은 그대로 둡니다. */
      if (monthKey(s.date) === '2026-12') {
        const seedById = {};
        INITIAL_CARDS.forEach((c) => { seedById[c.id] = c; });
        let changed = false;
        s.cards.forEach((c) => {
          const seed = seedById[c.id];
          if (seed) {
            c.amount = seed.amount;
            c.inputMode = seed.inputMode;
            changed = true;
          }
        });
        if (changed) s.updatedAt = new Date().toISOString();
      }
      s.schemaVersion = 4;
    }
    if (!(s.schemaVersion >= 5)) {
      /* v1.5 (2026-12-30): 12월 실적 최신값을 1회만 반영 — 2026년 12월 상태일 때만 금액·입력 방식을 시드값으로 갱신하고,
         사용자가 손대지 않은 기본 메모만 최신 근거 메모로 바꿉니다. 카드 설정·직접 고친 메모·스냅샷·지난 달 보관·다른 달 기록은 그대로 둡니다. */
      if (monthKey(s.date) === '2026-12') {
        const seedById = {};
        INITIAL_CARDS.forEach((c) => { seedById[c.id] = c; });
        let changed = false;
        s.cards.forEach((c) => {
          const seed = seedById[c.id];
          if (seed) {
            c.amount = seed.amount;
            c.inputMode = seed.inputMode;
            if (V14_DEFAULT_MEMO[c.id] && c.memo === V14_DEFAULT_MEMO[c.id]) c.memo = seed.memo;
            changed = true;
          }
        });
        if (changed) s.updatedAt = new Date().toISOString();
      }
      s.schemaVersion = 5;
    }
    return s;
  }

  function freshState() {
    const today = todayStr();
    return {
      date: today, datePinned: false,
      cards: deepCopy(INITIAL_CARDS),
      snapshots: [], archives: [], schemaVersion: 5,
      updatedAt: new Date().toISOString()
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const s = normalizeState(JSON.parse(raw));
        if (s) {
          const today = todayStr();
          if (!s.datePinned && monthKey(today) === monthKey(s.date)) s.date = today;
          return s;
        }
      }
    } catch (err) { /* fall through */ }
    return normalizeState(freshState());
  }
  function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (err) { /* ignore */ } }
  function touch() { state.updatedAt = new Date().toISOString(); save(); }

  /* ───────── amount resolution: 인정 실적 vs 결제예정금액(할인 후 합계) ───────── */
  function shortItemName(name) { return String(name || '').replace(/\s*\(.*?\)\s*/g, '').trim() || String(name || '제외 항목'); }

  function excludeDeduct(item) {
    return Math.max(0, (Number(item.principal) || 0) - (Number(item.discount) || 0));
  }
  function memoForShare(memo) {
    return String(memo || '').split(' · 결제예정금액에는')[0].trim();
  }

  function resolveAmount(card, dateStr) {
    const d = parseDate(dateStr || state.date);
    const day = d.getDate();
    const maxDay = lastDayOfMonth(dateStr || state.date).getDate();
    const mode = card.inputMode === 'total' ? 'total' : 'recognized';
    const items = Array.isArray(card.excludeItems) ? card.excludeItems : [];
    if (mode !== 'total') {
      return { mode, input: card.amount, recognized: card.amount, applied: [], pending: [], day, deducted: 0 };
    }
    const applied = [], pending = [];
    items.forEach((it) => {
      if (it.enabled === false) return;
      const bday = Math.max(1, Math.min(31, Number(it.day) || 1));
      const effDay = Math.min(bday, maxDay);
      const entry = {
        name: it.name, principal: Number(it.principal) || 0, discount: Number(it.discount) || 0,
        deduct: excludeDeduct(it), day: effDay
      };
      if (day >= effDay) applied.push(entry);
      else pending.push(entry);
    });
    const deducted = applied.reduce((sum, it) => sum + it.deduct, 0);
    return { mode, input: card.amount, recognized: Math.max(0, card.amount - deducted), applied, pending, day, deducted };
  }
  function appliedDeductible(card, dateStr) { return resolveAmount(Object.assign({}, card, { inputMode: 'total' }), dateStr).deducted; }

  /* ───────── 전달 실적 → 다음 달 구독료 할인 자동 연동 ───────── */
  function primaryExcludeItem(card) {
    const items = Array.isArray(card.excludeItems) ? card.excludeItems : [];
    return items.find((x) => x.enabled !== false && (Number(x.principal) || 0) > 0) || null;
  }

  function computeAutoDiscount(card, dateStr) {
    const item = primaryExcludeItem(card);
    if (!item) return null;
    const resolved = resolveAmount(card, dateStr);
    const recognized = resolved.recognized;
    const tiers = Array.isArray(card.tiers) ? card.tiers : [];
    const achieved = [];
    tiers.forEach((t, i) => { if (t.target > 0 && recognized >= t.target) achieved.push(i); });
    const highestIdx = achieved.length ? achieved[achieved.length - 1] : -1;
    let benefit = 0;
    for (let i = achieved.length - 1; i >= 0; i--) {
      const b = tiers[achieved[i]].benefit;
      if (b != null) { benefit = Math.max(0, Number(b) || 0); break; }
    }
    const principal = Number(item.principal) || 0;
    const discount = Math.min(principal, benefit);
    const deduct = Math.max(0, principal - discount);
    const prevM = parseDate(dateStr).getMonth() + 1;
    const nextM = prevM % 12 + 1;
    const tierText = highestIdx >= 0 ? `(${highestIdx + 1}구간 달성)` : '(미달)';
    const autoSource = highestIdx >= 0
      ? `${prevM}월 실적 ${fmt(recognized)}원${tierText} → 할인 ${fmt(discount)}원 자동 반영`
      : `${prevM}월 실적 ${fmt(recognized)}원(미달) → 할인 0원 자동 반영`;
    return {
      card, item, recognized, highestIdx, benefit: discount, principal, discount, deduct,
      prevM, nextM, tierText, autoSource,
      previewLine: `${card.name}: ${prevM}월 ${fmt(recognized)}원${tierText} → ${nextM}월 구독료 차감 ${fmt(deduct)}원(할인 ${fmt(discount)}원)`
    };
  }

  function buildResetPlan() {
    return (state.cards || []).map((c) => computeAutoDiscount(c, state.date)).filter(Boolean);
  }

  /* ───────── analysis ───────── */
  function analyzeCard(card, dateStr) {
    const resolved = resolveAmount(card, dateStr);
    const amount = resolved.recognized;
    const tiers = card.tiers && card.tiers.length ? card.tiers : [{ target: 0, benefit: null, note: '' }];
    const gi = Math.max(0, Math.min(Number(card.goalIndex) || 0, tiers.length - 1));
    const goal = tiers[gi];
    const target = goal.target || 0;
    const short = Math.max(0, target - Math.max(0, amount));
    const achieved = target > 0 && amount >= target;
    const status = achieved ? 'done' : (card.expected ? 'expected' : 'short');
    const benefit = goal.benefit != null ? goal.benefit : null;
    /* 이미 달성한 아래 구간이 있으면 그 혜택은 확보된 것으로 보고, 목표 구간의 '추가 혜택'이 부족액의 몇 %인지(혜택 비율) 계산 */
    let lowerIdx = -1;
    for (let i = 0; i < gi; i++) {
      const t = tiers[i];
      if (t && t.target > 0 && amount >= t.target) lowerIdx = i;
    }
    const lowerTier = lowerIdx >= 0 ? tiers[lowerIdx] : null;
    const lowerBenefit = (lowerTier && lowerTier.benefit != null) ? Math.max(0, Number(lowerTier.benefit) || 0) : 0;
    const addBenefit = benefit != null ? Math.max(0, benefit - lowerBenefit) : null;
    const roi = (!achieved && short > 0 && addBenefit) ? (addBenefit / short * 100) : null;
    let next = null;
    for (let i = gi + 1; i < tiers.length; i++) {
      if (tiers[i].target > target) { next = { index: i, target: tiers[i].target, benefit: tiers[i].benefit, note: tiers[i].note || '' }; break; }
    }
    let nextInfo = null;
    if (achieved && next) {
      const addShort = Math.max(0, next.target - Math.max(amount, target));
      const addBenefit = (next.benefit != null && benefit != null) ? next.benefit - benefit : null;
      const addRoi = (addShort > 0 && addBenefit != null && addBenefit > 0) ? addBenefit / addShort * 100 : null;
      const stop = addBenefit != null ? (addBenefit <= 0 || (addRoi != null && addRoi < 5)) : false;
      nextInfo = { index: next.index, target: next.target, benefit: next.benefit, note: next.note, addShort, addBenefit, addRoi, stop };
    }
    return {
      card, gi, goal, target, short, achieved, status, benefit, addBenefit, roi, lowerIdx, lowerTier, lowerBenefit, nextInfo, resolved,
      amount, inputAmount: card.amount,
      pct: target > 0 ? Math.max(0, Math.min(100, amount / target * 100)) : 0
    };
  }

  function analyzeAll(data) {
    const items = (data.cards || []).map((c) => analyzeCard(c, data.date));
    const shorts = items.filter((i) => i.status === 'short');
    const ranked = shorts.filter((i) => i.roi != null).sort((a, b) => b.roi - a.roi);
    ranked.forEach((it, idx) => { it.rank = idx + 1; });
    const totalShort = shorts.reduce((sum, i) => sum + i.short, 0);
    const expectedDiscount = items.filter((i) => i.status !== 'done' && i.benefit).reduce((sum, i) => sum + i.benefit, 0);
    const counts = {
      short: shorts.length,
      expected: items.filter((i) => i.status === 'expected').length,
      done: items.filter((i) => i.status === 'done').length
    };
    const top = ranked[0] || shorts[0] || null;
    return { items, shorts, ranked, totalShort, expectedDiscount, counts, top, dday: daysLeft(data.date) };
  }

  function tipLine(a) {
    if (!a.items.length) return '카드를 추가해 실적을 기록해 보세요';
    if (a.top) {
      const t = a.top;
      if (t.benefit) return `다음 결제는 ${t.card.name} — ${fmt(t.short)}원 더 채우면 ${fmt(t.benefit)}원 할인${t.roi != null ? ` (${t.roi.toFixed(1)}% 혜택)` : ''}`;
      return `다음 결제는 ${t.card.name} — ${fmt(t.short)}원 남음 (필수 목표)`;
    }
    if (a.counts.expected) {
      const e = a.items.find((i) => i.status === 'expected');
      return `${e.card.name} ${fmt(e.short)}원 남음 — 충족 예정`;
    }
    return '이번 달 실적 목표를 모두 달성했어요';
  }

  /* ───────── render: hero & cards ───────── */
  function renderHero(a) {
    const dl = daysLeft(state.date);
    $('#heroMonth').textContent = monthTitle(state.date);
    $('#brandMonth').textContent = monthTitle(state.date);
    if (dl > 0) $('#heroSub').innerHTML = `월말까지 <b>${dl}일</b> 남음`;
    else if (dl === 0) $('#heroSub').innerHTML = '오늘이 <b>월말</b>이에요';
    else $('#heroSub').textContent = '이번 달이 지났어요';
    $('#heroDday').textContent = ddayBadge(state.date);

    const dateInput = $('#baseDate');
    if (dateInput.value !== state.date) dateInput.value = state.date;
    $('#updatedAt').textContent = '최근 수정 ' + stampOf(state.updatedAt);

    $('#sumShort').textContent = won(a.totalShort);
    $('#sumCounts').innerHTML =
      `<span class="nowrap">${a.counts.short}장 부족</span>` +
      `<span class="nowrap"><span class="cnt-sep" aria-hidden="true">·</span>${a.counts.expected}장 충족 예정</span>` +
      `<span class="nowrap"><span class="cnt-sep" aria-hidden="true">·</span>${a.counts.done}장 달성</span>`;
    $('#sumDiscount').textContent = won(a.expectedDiscount);
    const benParts = a.items.filter((i) => i.status !== 'done' && i.benefit).map((i) => ({ name: i.card.name, amount: fmt(i.benefit) }));
    const subEl = $('#sumDiscountSub');
    if (benParts.length) {
      subEl.innerHTML = benParts.map((p, i) => `<span class="nowrap">${i > 0 ? '<span class="ben-plus" aria-hidden="true">+</span>' : ''}${esc(p.name)} ${p.amount}</span>`).join('');
    } else {
      subEl.textContent = '달성 시 받는 혜택';
    }

    // 부족액 구성 한 줄 — 필수 목표와 선택 구간(이미 아래 구간을 달성한 목표)을 갈라서 표시
    const breakEl = $('#heroBreak');
    if (breakEl) {
      const base = [], extra = [];
      a.shorts.forEach((it) => {
        const shortName = it.card.name.replace(/카드$/, '');
        if (it.gi > 0 && it.lowerTier) extra.push({ text: `${shortName} ${shortWon(it.target)} 선택 시 +${fmt(it.short)}원`, opt: true });
        else base.push(it);
      });
      const parts = [];
      if (base.length) {
        const baseSum = base.reduce((s, it) => s + it.short, 0);
        parts.push({ text: `${base.map((it) => it.card.name.replace(/카드$/, '')).join('·')} 필수 ${fmt(baseSum)}원`, opt: false });
      }
      extra.forEach((p) => parts.push(p));
      if (parts.length) {
        breakEl.innerHTML = parts.map((p, i) => `<span class="hb-item${p.opt ? ' opt' : ''}">${i > 0 ? '<span class="hb-sep" aria-hidden="true">·</span>' : ''}${esc(p.text)}</span>`).join('');
        breakEl.hidden = false;
      } else {
        breakEl.hidden = true;
        breakEl.innerHTML = '';
      }
    }

    const tip = $('#heroTip');
    let tipTxt;
    if (a.top) {
      const t = a.top;
      if (t.benefit) {
        tipTxt = `<b>다음 결제는 ${esc(t.card.name)}</b> — <span class="nowrap">${fmt(t.short)}원</span> 더 채우면 <span class="nowrap">${fmt(t.benefit)}원 할인</span>${t.roi != null ? ` <span class="nowrap">(${t.roi.toFixed(1)}% 혜택)</span>` : ''}`;
      } else {
        tipTxt = `<b>다음 결제는 ${esc(t.card.name)}</b> — <span class="nowrap">${fmt(t.short)}원</span> 남음 (필수 목표)`;
      }
      tip.innerHTML = `<span class="tip-ico" aria-hidden="true">💡</span><span>${tipTxt}</span>`;
    } else if (a.counts.expected) {
      const e = a.items.find((i) => i.status === 'expected');
      tip.innerHTML = `<span class="tip-ico" aria-hidden="true">✅</span><span>부족한 카드 없음 — <b>${esc(e.card.name)}</b> <span class="nowrap">${fmt(e.short)}원</span> 남았지만 <b>충족 예정</b>이에요</span>`;
    } else if (a.items.length) {
      tip.innerHTML = `<span class="tip-ico" aria-hidden="true">🎉</span><span>이번 달 실적 목표를 모두 달성했어요</span>`;
    } else {
      tip.innerHTML = `<span class="tip-ico" aria-hidden="true">💡</span><span>‘+ 카드 추가’로 첫 카드를 등록해 보세요</span>`;
    }
  }

  function calcLineHTML(it) {
    const r = it.resolved;
    if (r.mode !== 'total') return '';
    const pendingDays = [...new Set(r.pending.map((x) => x.day))].join('·');
    let line;
    if (r.applied.length) {
      const ded = r.applied.map((x) => `${esc(shortItemName(x.name))} (<span class="nowrap">원금 ${fmt(x.principal)}</span> − <span class="nowrap">전달 할인 ${fmt(x.discount)}</span> = <span class="nowrap">${fmt(x.deduct)} · ${x.day}일 결제</span>)`).join(' − ');
      line = `입력 <b>${fmt(r.input)}원</b> − ${ded} = 인정 <b>${fmt(r.recognized)}원</b>`;
      if (r.pending.length) line += ` · <span class="nowrap">${pendingDays}일 결제 예정 (미차감)</span>`;
    } else if (r.pending.length) {
      line = `입력 <b>${fmt(r.input)}원</b> · <span class="nowrap">${pendingDays}일 결제 예정 (미차감)</span> = 인정 <b>${fmt(r.recognized)}원</b>`;
    } else {
      line = `입력 <b>${fmt(r.input)}원</b> = 인정 <b>${fmt(r.recognized)}원</b> (제외 항목 없음)`;
    }
    return `<div class="calc-line">${line}</div>`;
  }

  function autoSourceHTML(c) {
    if (!c.autoSource) return '';
    const manual = c.autoSource === '수동 지정';
    return `<div class="auto-source${manual ? ' manual' : ''}">${manual ? '✏️ 구독료 할인 출처 · 수동 지정' : '🔁 ' + esc(c.autoSource)}</div>`;
  }

  function chargeLineHTML(c) {
    const ch = c.charge;
    if (!ch || !(Number(ch.amount) > 0)) return '';
    const day = parseDate(state.date).getDate();
    const due = Math.max(1, Math.min(31, Number(ch.day) || 1));
    const upcoming = day < due;
    const main = `매월 ${due}일 ${ch.label} ${fmt(ch.amount)}원 결제 (실적 포함)`;
    const badge = upcoming
      ? `${due}일 결제 예정 (+${fmt(ch.amount)}원)`
      : (day === due ? `${due}일 결제일 (오늘)` : `${due}일 결제일`);
    return `<div class="charge-line ${upcoming ? 'upcoming' : 'done'}"><span class="ch-main">📅 ${esc(main)}</span><span class="ch-badge">${esc(badge)}</span></div>`;
  }

  function cardHTML(it) {
    const c = it.card;
    const statusText = it.status === 'short' ? `${won(it.short)} 부족` : it.status === 'expected' ? '충족 예정' : '달성';
    const isTotal = c.inputMode === 'total';

    let badge = '';
    if (it.status === 'short' && it.rank) {
      const roiBase = it.addBenefit != null ? it.addBenefit : it.benefit;
      badge = `<span class="rank-pill ${it.rank === 1 ? 'top' : ''}">${it.rank === 1 ? '다음 결제 추천 · ' : ''}최우선 ${it.rank}순위</span>
        <span class="roi" title="부족액 대비 할인 비율: ${fmt(roiBase)}원 ÷ ${fmt(it.short)}원 = ${it.roi.toFixed(1)}%"><span class="roi-k">혜택</span> <b>${it.roi.toFixed(1)}%</b></span>`;
    } else if (it.status === 'short') {
      badge = `<span class="rank-pill req">필수 목표</span><span class="roi muted">${esc(it.goal.note || '감면금리 조건')}</span>`;
    } else if (it.status === 'expected') {
      const tail = it.goal.note ? it.goal.note.split('·').pop().trim() : '';
      badge = `<span class="rank-pill exp">충족 예정 · ${won(it.short)} 남음</span>${tail ? `<span class="roi muted">${esc(tail)}</span>` : ''}`;
    } else if (it.nextInfo) {
      const ni = it.nextInfo;
      if (ni.stop) {
        badge = `<span class="rank-pill stop">스톱 추천</span><span class="next-text">${ni.index + 1}구간 ${fmt(ni.target)}원 · 추가 혜택 ${ni.addBenefit != null ? '+' + fmt(ni.addBenefit) + '원' : '없음'}뿐</span>`;
      } else if (ni.addBenefit != null) {
        badge = `<span class="rank-pill">추가 구간</span><span class="next-text">${fmt(ni.target)}원까지 ${fmt(ni.addShort)}원 · +${fmt(ni.addBenefit)}원${ni.addRoi != null ? ` (${ni.addRoi.toFixed(1)}%)` : ''}</span>`;
      } else {
        badge = `<span class="next-text">다음 ${ni.index + 1}구간 ${fmt(ni.target)}원</span>`;
      }
    } else {
      badge = `<span class="next-text">모든 구간 달성</span>`;
    }

    const tiers = c.tiers.map((t, i) => {
      const reached = it.amount >= t.target;
      const isGoal = i === it.gi;
      const cls = ['tier'];
      if (isGoal) cls.push('goal');
      else if (reached) cls.push('reached');
      const title = `${fmt(t.target)}원${t.benefit != null ? ` · 혜택 ${fmt(t.benefit)}원` : ''}${t.note ? ` · ${t.note}` : ''} · ${isGoal ? '현재 목표' : '탭해서 목표로 전환'}`;
      return `<button type="button" class="${cls.join(' ')}" data-act="goal" data-goal="${i}" aria-pressed="${isGoal}" title="${escAttr(title)}">${reached ? '✓ ' : ''}${i + 1}구간 ${shortWon(t.target)}${isGoal ? '·목표' : ''}</button>`;
    }).join('');

    // 이미 달성한 아래 구간이 목표를 받쳐 주는 카드(예: 현대 100만)는 상태에 함께 표시하고 안내 한 줄을 붙임
    const lowerDone = (it.gi > 0 && it.lowerTier && it.status !== 'done') ? it.lowerTier : null;
    const lowerBadge = lowerDone ? `<span class="lower-badge">✓ ${it.lowerIdx + 1}구간 달성</span>` : '';
    let guideHTML = '';
    if (lowerDone && it.goal.benefit != null && it.addBenefit != null) {
      const lowBen = lowerDone.benefit != null ? ` · ${fmt(lowerDone.benefit)}원` : '';
      const backHint = (it.status === 'short' && it.short > 0) ? ` (월말 포기 시 ${it.lowerIdx + 1}구간 칩 탭)` : '';
      guideHTML = `<div class="goal-guide"><span class="nowrap">${it.lowerIdx + 1}구간(${shortWon(lowerDone.target)}${lowBen})</span> 달성 완료 · <span class="nowrap">${shortWon(it.goal.target)} 추가 혜택 +${fmt(it.addBenefit)}원</span>${backHint ? `<span class="nowrap">${backHint}</span>` : ''}</div>`;
    }

    const remainHTML = it.status === 'done'
      ? '<span class="remain done">✓ 목표 달성</span>'
      : `<span class="remain"><b>${won(it.short)}</b> 남음</span>`;

    let notesHTML = '';
    if (c.memo) {
      let cls = 'note';
      if (c.memo.indexOf('❌') === 0) cls += ' excl';
      else if (c.memo.indexOf('✅') === 0) cls += ' incl';
      const text = /^[❌✅]/.test(c.memo) ? c.memo : 'ℹ️ ' + c.memo;
      notesHTML += `<div class="${cls}">${esc(text)}</div>`;
    }
    if (c.recentNote) notesHTML += `<div class="note recent">최근 참고 · ${esc(c.recentNote)}</div>`;

    return `<article class="card st-${it.status}${it.rank === 1 ? ' is-top' : ''}" data-id="${escAttr(c.id)}" style="--accent:${escAttr(c.accent || '#6366f1')}">
      <div class="card-head">
        <div class="card-title">
          <span class="dot" aria-hidden="true"></span>
          <div class="titles">
            <div class="name-line"><h3>${esc(c.name)}</h3>${c.last4 ? `<span class="last4">${esc(c.last4)}</span>` : ''}</div>
            ${c.sub ? `<div class="card-sub">${esc(c.sub)}</div>` : ''}
          </div>
        </div>
        <div class="status-wrap">
          ${lowerBadge}
          <span class="status">${statusText}</span>
        </div>
      </div>
      <div class="badge-line">${badge}</div>
      <div class="mode-row">
        <div class="mode-seg" role="group" aria-label="${escAttr(c.name)} 금액 입력 모드">
          <button type="button" class="${!isTotal ? 'active' : ''}" data-act="mode" data-mode="recognized" aria-pressed="${!isTotal}">인정 실적 입력</button>
          <button type="button" class="${isTotal ? 'active' : ''}" data-act="mode" data-mode="total" aria-pressed="${isTotal}" title="결제예정금액 입력 (할인 후 합계)">결제예정금액 입력</button>
        </div>
      </div>
      ${calcLineHTML(it)}
      ${chargeLineHTML(c)}
      ${autoSourceHTML(c)}
      <div class="amt-line">
        <button class="amt" type="button" data-act="amount" aria-label="${escAttr(c.name)} ${isTotal ? '결제예정금액' : '인정 실적'} 직접 입력">${isTotal ? '<span class="amt-cap">인정</span>' : ''}${fmt(it.amount)}<small>원</small></button>
        <span class="target">목표 ${won(it.target)}</span>
      </div>
      <div class="bar" role="progressbar" aria-label="${escAttr(c.name)} 목표 진행률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(it.pct)}"><span class="fill" style="width:${it.pct.toFixed(1)}%"></span></div>
      <div class="bar-info">
        <span class="pct">${Math.round(it.pct)}%</span>
        ${remainHTML}
      </div>
      <div class="tiers" role="group" aria-label="${escAttr(c.name)} 목표 구간 — 칩을 탭하면 목표 전환">${tiers}</div>
      ${guideHTML}
      <div class="quick" role="group" aria-label="${escAttr(c.name)} 금액 빠른 조정">
        <button type="button" data-delta="-10000">−1만</button>
        <button type="button" data-delta="10000">+1만</button>
        <button type="button" data-delta="50000">+5만</button>
        <button type="button" data-delta="100000">+10만</button>
        <button type="button" class="direct" data-act="amount">직접 입력</button>
      </div>
      ${notesHTML}
      <div class="card-foot">
        <button type="button" class="exp-toggle ${c.expected ? 'on' : ''}" data-act="toggle-expected" role="switch" aria-checked="${c.expected}">충족 예정</button>
        <div class="foot-actions">
          <button type="button" class="link-btn" data-act="edit">카드 설정</button>
          <button type="button" class="link-btn danger" data-act="delete">삭제</button>
        </div>
      </div>
    </article>`;
  }

  function render() {
    const a = analyzeAll(state);
    renderHero(a);
    $('#cardCount').textContent = `${state.cards.length}장`;
    const cardsEl = $('#cards');
    if (!state.cards.length) {
      cardsEl.innerHTML = '<div class="empty">아직 등록된 카드가 없어요.<br>위의 <b>+ 카드 추가</b> 버튼으로 첫 카드를 등록해 보세요.</div>';
    } else {
      cardsEl.innerHTML = a.items.map(cardHTML).join('');
    }
    const snaps = state.snapshots.slice().sort((x, y) => y.date.localeCompare(x.date) || y.savedAt.localeCompare(x.savedAt));
    $('#footSnapshot').textContent = snaps.length ? `최근 스냅샷 ${snaps[0].date} ${timeOf(snaps[0].savedAt)}` : '스냅샷 없음';
  }

  /* ───────── toast ───────── */
  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  /* ───────── modal helpers ───────── */
  function openModal(sel) { const m = $(sel); m.classList.add('open'); document.body.style.overflow = 'hidden'; }
  function closeModal(sel) {
    const m = $(sel); m.classList.remove('open');
    if (!document.querySelector('.modal.open')) document.body.style.overflow = '';
  }
  document.addEventListener('click', (e) => {
    const closer = e.target.closest('[data-close]');
    if (closer) { const m = closer.closest('.modal'); if (m) closeModal('#' + m.id); return; }
    if (e.target.classList && e.target.classList.contains('modal')) closeModal('#' + e.target.id);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const open = $$('.modal.open');
      if (open.length) closeModal('#' + open[open.length - 1].id);
    }
  });

  /* ───────── confirm ───────── */
  let confirmCb = null;
  function confirmAsk(title, msg, okLabel, cb, previewHTML) {
    $('#confirmTitle').textContent = title;
    $('#confirmMsg').textContent = msg;
    const pv = $('#confirmPreview');
    if (pv) { pv.innerHTML = previewHTML || ''; pv.hidden = !previewHTML; }
    $('#btnConfirmOk').textContent = okLabel;
    confirmCb = cb;
    openModal('#confirmModal');
  }
  $('#btnConfirmOk').addEventListener('click', () => {
    const cb = confirmCb; confirmCb = null;
    closeModal('#confirmModal');
    if (cb) cb();
  });

  /* ───────── amount edit ───────── */
  let amountCardId = null;
  function amountPreviewText(card, val) {
    const temp = Object.assign({}, card, { amount: val });
    if (temp.inputMode !== 'total') {
      const it = analyzeCard(temp, state.date);
      return `인정 실적 ${won(val)} · 목표 ${won(it.target)} · ${it.achieved ? '달성' : won(it.short) + ' 남음'}`;
    }
    const r = resolveAmount(temp, state.date);
    const nextDays = [...new Set(r.pending.map((x) => x.day))].join('·');
    if (r.applied.length) {
      const ded = r.applied.map((x) => `${shortItemName(x.name)}(원금 ${fmt(x.principal)} − 전달 할인 ${fmt(x.discount)} = ${fmt(x.deduct)} · ${x.day}일 결제)`).join(' − ');
      let t = `입력 ${fmt(r.input)}원 − ${ded} = 인정 ${fmt(r.recognized)}원`;
      if (r.pending.length) t += ` · ${nextDays}일 결제 예정 (미차감)`;
      return t;
    }
    if (r.pending.length) return `입력 ${fmt(r.input)}원 · ${nextDays}일 결제 예정 (미차감) = 인정 ${fmt(r.recognized)}원`;
    return `입력 ${fmt(r.input)}원 = 인정 ${fmt(r.recognized)}원 (제외 항목 없음)`;
  }
  function updateAmountPreview() {
    const card = state.cards.find((c) => c.id === amountCardId); if (!card) return;
    $('#amountPreview').textContent = amountPreviewText(card, parseNum($('#amountInput').value));
  }
  function openAmountModal(card) {
    if (!card) return;
    amountCardId = card.id;
    const it = analyzeCard(card, state.date);
    const isTotal = card.inputMode === 'total';
    $('#amountTitle').textContent = isTotal ? '결제예정금액 입력' : '인정 실적 입력';
    $('#amountSub').textContent = `${cardLabel(card)} · 목표 ${won(it.target)}`;
    const input = $('#amountInput');
    input.value = fmt(card.amount);
    updateAmountPreview();
    openModal('#amountModal');
    setTimeout(() => { input.focus(); try { input.setSelectionRange(input.value.length, input.value.length); } catch (err) {} }, 60);
  }
  $('#amountInput').addEventListener('input', () => {
    const digits = $('#amountInput').value.replace(/[^0-9]/g, '').slice(0, 12);
    $('#amountInput').value = digits ? Number(digits).toLocaleString('ko-KR') : '';
    updateAmountPreview();
  });
  $('#amountInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#btnAmountSave').click(); } });
  $('#amountQuick').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-add]'); if (!btn) return;
    const next = Math.max(0, parseNum($('#amountInput').value) + Number(btn.dataset.add));
    $('#amountInput').value = fmt(next);
    updateAmountPreview();
  });
  $('#btnAmountSave').addEventListener('click', () => {
    const card = state.cards.find((c) => c.id === amountCardId); if (!card) return;
    const val = parseNum($('#amountInput').value);
    card.amount = val;
    touch(); render(); closeModal('#amountModal');
    const r = resolveAmount(card, state.date);
    toast(card.inputMode === 'total' ? `${card.name} → 입력 ${won(val)} · 인정 ${won(r.recognized)}` : `${card.name} → ${won(val)}`);
  });

  function adjustAmount(card, delta) {
    const next = Math.max(0, card.amount + delta);
    if (next === card.amount) { toast('0원 아래로는 내릴 수 없어요'); return; }
    card.amount = next;
    touch(); render();
    if (card.inputMode === 'total') {
      const r = resolveAmount(card, state.date);
      toast(`${card.name} ${delta > 0 ? '+' : '−'}${fmt(Math.abs(delta))}원 → 입력 ${won(next)} · 인정 ${won(r.recognized)}`);
    } else {
      toast(`${card.name} ${delta > 0 ? '+' : '−'}${fmt(Math.abs(delta))}원 → ${won(next)}`);
    }
  }

  /* ───────── card modal ───────── */
  let cardDraft = null;
  let editingId = null;

  function renderPalette() {
    $('#cfPalette').innerHTML = PALETTE.map((col) =>
      `<button type="button" class="swatch${cardDraft.accent === col ? ' sel' : ''}" style="background:${col}" data-accent="${col}" role="radio" aria-checked="${cardDraft.accent === col}" aria-label="색상 ${col}"></button>`
    ).join('');
  }

  function renderModeEditor() {
    const mode = cardDraft.inputMode === 'total' ? 'total' : 'recognized';
    $$('#cfMode .seg-btn').forEach((b) => {
      const on = b.dataset.cfmode === mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $('#cfAmountLabel').textContent = mode === 'total' ? '결제예정금액 (원) *' : '인정 실적 (원) *';
    $('#cfModeHint').textContent = mode === 'total'
      ? '결제예정금액(할인 후 합계)을 그대로 넣으면, 기준 날짜가 결제일 이상일 때 아래 제외 항목의 차감액(원금 − 전달 할인)을 자동으로 빼서 인정 실적을 계산해요.'
      : '카드사 앱이 제외 후 보여 주는 인정 실적 숫자를 그대로 넣어요.';
  }

  function excludeCalcText(principal, discount) {
    const deduct = Math.max(0, (Number(principal) || 0) - (Number(discount) || 0));
    return `실제 차감액 = 원금 − 전달 할인 = <b>${fmt(deduct)}원</b>`;
  }
  function updateExcludeCalc(row) {
    if (!row) return;
    const principal = parseNum(row.querySelector('.e-principal').value);
    const sel = row.querySelector('.e-discount-sel');
    const discount = sel.value === '__custom' ? parseNum(row.querySelector('.e-discount').value) : Number(sel.value || 0);
    const el = row.querySelector('.ex-calc');
    if (el) el.innerHTML = excludeCalcText(principal, discount);
  }

  function renderExcludeEditor() {
    const wrap = $('#cfExcludes');
    const items = cardDraft.excludeItems || [];
    if (!items.length) { wrap.innerHTML = '<div class="ex-empty">등록된 제외 항목이 없어요.</div>'; return; }
    wrap.innerHTML = items.map((x, i) => {
      const presets = (Array.isArray(x.presets) && x.presets.length) ? x.presets : [{ label: '미달 0원', amount: 0 }];
      const disc = Number(x.discount) || 0;
      const matched = presets.find((p) => Number(p.amount) === disc);
      const isCustom = x.custom === true || !matched;
      const opts = presets.map((p) => `<option value="${Number(p.amount) || 0}" ${!isCustom && Number(p.amount) === disc ? 'selected' : ''}>${esc(p.label || ('할인 ' + fmt(p.amount) + '원'))}</option>`).join('')
        + `<option value="__custom" ${isCustom ? 'selected' : ''}>직접 입력</option>`;
      const principalStr = (x.principal === '' || x.principal == null) ? '' : fmt(parseNum(String(x.principal)));
      const deduct = excludeDeduct({ principal: x.principal, discount: disc });
      const autoTxt = x.autoSource ? (x.autoSource === '수동 지정' ? '✏️ 구독료 할인 출처 · 수동 지정' : '🔁 ' + x.autoSource) : '';
      return `<div class="ex-edit" data-i="${i}"${x.autoSource === '수동 지정' ? ' data-manual="1"' : ''}>
        <div class="ex-top">
          <label class="ex-en"><input type="checkbox" class="e-enabled" ${x.enabled !== false ? 'checked' : ''}> 사용</label>
          <button type="button" class="rm" data-rmex="${i}">삭제</button>
        </div>
        <div class="tg">
          <label class="tf full"><span>항목명</span><input class="e-name" value="${escAttr(x.name || '')}" placeholder="예: LG전자 구독료"></label>
          <label class="tf"><span>원금 (할인 전, 원)</span><input class="e-principal" inputmode="numeric" value="${escAttr(principalStr)}" placeholder="예: 36000"></label>
          <label class="tf"><span>매월 결제일 (1~31)</span><input class="e-day" type="number" min="1" max="31" value="${escAttr(x.day == null || x.day === '' ? 10 : x.day)}"></label>
          <label class="tf full"><span>전달 실적 할인액</span><select class="e-discount-sel">${opts}</select></label>
          <label class="tf full e-custom"${isCustom ? '' : ' hidden'}><span>직접 입력 할인액 (원)</span><input class="e-discount" inputmode="numeric" value="${disc ? fmt(disc) : ''}" placeholder="예: 15000"></label>
        </div>
        <div class="ex-calc">${excludeCalcText(x.principal, disc)}</div>
        ${autoTxt ? `<div class="ex-auto">${esc(autoTxt)}</div>` : ''}
      </div>`;
    }).join('');
  }

  function renderTierEditor() {
    const wrap = $('#cfTiers');
    wrap.innerHTML = cardDraft.tiers.map((t, i) => `
      <div class="tier-edit" data-i="${i}">
        <div class="tier-edit-top">
          <label class="radio${i === cardDraft.goalIndex ? ' goal' : ''}"><input type="radio" name="goalTier" value="${i}" ${i === cardDraft.goalIndex ? 'checked' : ''}> ${i === cardDraft.goalIndex ? `${i + 1}구간 · 대표 목표` : `${i + 1}구간을 목표로`}</label>
          ${cardDraft.tiers.length > 1 ? `<button type="button" class="rm" data-rmtier="${i}">구간 삭제</button>` : ''}
        </div>
        <div class="tg">
          <label class="tf"><span>목표 금액 (원) *</span><input class="t-target" inputmode="numeric" value="${escAttr(t.target)}" placeholder="예: 300000"></label>
          <label class="tf"><span>혜택 금액 (원, 선택)</span><input class="t-benefit" inputmode="numeric" value="${escAttr(t.benefit)}" placeholder="예: 15000"></label>
          <label class="tf full"><span>구간 메모 (선택)</span><input class="t-note" value="${escAttr(t.note || '')}" placeholder="예: 기본 1만 + 프로모션 5천"></label>
        </div>
      </div>`).join('');
  }

  function syncDraftFromFields() {
    if (!cardDraft) return;
    cardDraft.name = $('#cfName').value.trim();
    cardDraft.sub = $('#cfSub').value.trim();
    cardDraft.last4 = $('#cfLast4').value.trim();
    cardDraft.amount = $('#cfAmount').value;
    cardDraft.memo = $('#cfMemo').value.trim();
    cardDraft.recentNote = $('#cfRecent').value.trim();
    cardDraft.expected = $('#cfExpected').getAttribute('aria-checked') === 'true';
    const rows = $$('#cfTiers .tier-edit');
    if (rows.length) {
      cardDraft.tiers = rows.map((r) => ({
        target: r.querySelector('.t-target').value.replace(/[^0-9]/g, ''),
        benefit: r.querySelector('.t-benefit').value.replace(/[^0-9]/g, ''),
        note: r.querySelector('.t-note').value.trim()
      }));
    }
    const exRows = $$('#cfExcludes .ex-edit');
    cardDraft.excludeItems = exRows.map((r, i) => {
      const prev = (cardDraft.excludeItems || [])[i] || {};
      const sel = r.querySelector('.e-discount-sel');
      const custom = sel.value === '__custom';
      const discount = custom ? parseNum(r.querySelector('.e-discount').value) : Number(sel.value || 0);
      return {
        name: r.querySelector('.e-name').value.trim(),
        principal: r.querySelector('.e-principal').value.replace(/[^0-9]/g, ''),
        discount: String(discount),
        presets: Array.isArray(prev.presets) && prev.presets.length ? prev.presets : [{ label: '미달 0원', amount: 0 }],
        custom,
        day: r.querySelector('.e-day').value,
        enabled: r.querySelector('.e-enabled').checked,
        lastMonthDiscount: prev.lastMonthDiscount == null ? null : Number(prev.lastMonthDiscount),
        autoSource: r.dataset.manual === '1' ? '수동 지정' : (prev.autoSource || '')
      };
    });
    const checked = $('#cfTiers input[name="goalTier"]:checked');
    if (checked) cardDraft.goalIndex = Number(checked.value);
  }

  function openCardModal(card) {
    editingId = card ? card.id : null;
    if (card) {
      cardDraft = {
        id: card.id, name: card.name, sub: card.sub || '', last4: card.last4 || '', accent: card.accent || PALETTE[0],
        amount: String(card.amount), inputMode: card.inputMode === 'total' ? 'total' : 'recognized',
        excludeItems: (card.excludeItems || []).map((x) => {
          const presets = (x.presets && x.presets.length) ? x.presets.map((p) => ({ label: p.label, amount: p.amount })) : [{ label: '미달 0원', amount: 0 }];
          const disc = Number(x.discount) || 0;
          return {
            name: x.name || '', principal: String(x.principal != null ? x.principal : ''),
            discount: String(disc), presets,
            custom: !presets.some((p) => Number(p.amount) === disc),
            day: String(x.day != null ? x.day : 10), enabled: x.enabled !== false,
            lastMonthDiscount: x.lastMonthDiscount == null ? null : Number(x.lastMonthDiscount),
            autoSource: x.autoSource || ''
          };
        }),
        expected: !!card.expected, memo: card.memo || '', recentNote: card.recentNote || '',
        charge: card.charge ? Object.assign({}, card.charge) : null,
        goalIndex: Math.max(0, Math.min(card.goalIndex || 0, card.tiers.length - 1)),
        tiers: card.tiers.map((t) => ({ target: String(t.target || ''), benefit: t.benefit == null ? '' : String(t.benefit), note: t.note || '' }))
      };
    } else {
      cardDraft = {
        id: null, name: '', sub: '', last4: '', accent: PALETTE[0], amount: '', inputMode: 'recognized', excludeItems: [],
        expected: false, memo: '', recentNote: '', charge: null, goalIndex: 0,
        tiers: [{ target: '', benefit: '', note: '' }]
      };
    }
    $('#cardModalTitle').textContent = card ? '카드 설정' : '카드 추가';
    $('#cfName').value = cardDraft.name;
    $('#cfSub').value = cardDraft.sub;
    $('#cfLast4').value = cardDraft.last4;
    $('#cfAmount').value = cardDraft.amount ? fmt(parseNum(cardDraft.amount)) : '';
    $('#cfMemo').value = cardDraft.memo;
    $('#cfRecent').value = cardDraft.recentNote;
    $('#cfExpected').setAttribute('aria-checked', cardDraft.expected ? 'true' : 'false');
    const cfChargeField = $('#cfChargeField');
    if (cfChargeField) {
      const ch = cardDraft.charge;
      cfChargeField.hidden = !ch;
      if (ch) $('#cfChargeHint').textContent = `📅 매월 ${ch.day}일 ${ch.label} ${fmt(ch.amount)}원 결제 (실적 포함) — 제외 항목이 아니라 차감하지 않아요.`;
    }
    $('#btnCardDelete').hidden = !card;
    renderPalette();
    renderModeEditor();
    renderTierEditor();
    renderExcludeEditor();
    openModal('#cardModal');
  }

  $('#cfMode').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cfmode]'); if (!b) return;
    syncDraftFromFields();
    cardDraft.inputMode = b.dataset.cfmode === 'total' ? 'total' : 'recognized';
    renderModeEditor();
  });
  $('#btnAddExclude').addEventListener('click', () => {
    syncDraftFromFields();
    (cardDraft.excludeItems = cardDraft.excludeItems || []).push({
      name: '', principal: '', discount: '0', presets: [{ label: '미달 0원', amount: 0 }], custom: false, day: '10', enabled: true
    });
    renderExcludeEditor();
  });
  $('#cfExcludes').addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rmex]'); if (!rm) return;
    syncDraftFromFields();
    cardDraft.excludeItems.splice(Number(rm.dataset.rmex), 1);
    renderExcludeEditor();
  });
  $('#cfExcludes').addEventListener('change', (e) => {
    if (e.target.classList.contains('e-discount-sel')) {
      const row = e.target.closest('.ex-edit');
      const i = Number(row.dataset.i);
      syncDraftFromFields();
      const it = cardDraft.excludeItems[i]; if (!it) return;
      if (e.target.value === '__custom') { it.custom = true; if (!it.discount) it.discount = '0'; }
      else { it.custom = false; it.discount = String(Number(e.target.value) || 0); }
      it.autoSource = '수동 지정';
      it.lastMonthDiscount = Number(it.discount) || 0;
      renderExcludeEditor();
    } else {
      updateExcludeCalc(e.target.closest('.ex-edit'));
    }
  });
  $('#cfExcludes').addEventListener('input', (e) => {
    if (e.target.classList.contains('e-principal') || e.target.classList.contains('e-discount')) {
      const digits = e.target.value.replace(/[^0-9]/g, '').slice(0, 12);
      e.target.value = digits ? Number(digits).toLocaleString('ko-KR') : '';
      const row = e.target.closest('.ex-edit');
      if (row && e.target.classList.contains('e-discount')) row.dataset.manual = '1';
      updateExcludeCalc(row);
    }
  });

  $('#cfExpected').addEventListener('click', () => {
    const el = $('#cfExpected');
    el.setAttribute('aria-checked', el.getAttribute('aria-checked') === 'true' ? 'false' : 'true');
  });
  $('#cfPalette').addEventListener('click', (e) => {
    const b = e.target.closest('[data-accent]'); if (!b) return;
    cardDraft.accent = b.dataset.accent; renderPalette();
  });
  $('#cfTiers').addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rmtier]'); if (!rm) return;
    syncDraftFromFields();
    const i = Number(rm.dataset.rmtier);
    cardDraft.tiers.splice(i, 1);
    if (cardDraft.goalIndex >= cardDraft.tiers.length) cardDraft.goalIndex = cardDraft.tiers.length - 1;
    if (cardDraft.goalIndex > i) cardDraft.goalIndex -= 1;
    if (cardDraft.goalIndex < 0) cardDraft.goalIndex = 0;
    renderTierEditor();
  });
  $('#cfTiers').addEventListener('change', (e) => {
    if (e.target && e.target.name === 'goalTier') {
      syncDraftFromFields();
      cardDraft.goalIndex = Number(e.target.value);
      renderTierEditor();
    }
  });
  $('#btnAddTier').addEventListener('click', () => {
    syncDraftFromFields();
    cardDraft.tiers.push({ target: '', benefit: '', note: '' });
    renderTierEditor();
  });
  $('#cfAmount').addEventListener('input', () => {
    const digits = $('#cfAmount').value.replace(/[^0-9]/g, '').slice(0, 12);
    $('#cfAmount').value = digits ? Number(digits).toLocaleString('ko-KR') : '';
  });

  $('#btnCardSave').addEventListener('click', () => {
    syncDraftFromFields();
    const name = cardDraft.name;
    if (!name) { toast('카드명을 입력해 주세요'); $('#cfName').focus(); return; }
    const tierVals = cardDraft.tiers.map((t) => ({
      target: parseNum(t.target),
      benefit: t.benefit === '' ? null : parseNum(t.benefit),
      note: (t.note || '').trim()
    }));
    if (!tierVals.length || tierVals.some((t) => t.target <= 0)) { toast('모든 구간의 목표 금액을 입력해 주세요'); return; }
    tierVals.forEach((t) => { if (t.benefit != null && t.benefit <= 0) t.benefit = null; });
    const gi = Math.max(0, Math.min(Number(cardDraft.goalIndex) || 0, tierVals.length - 1));
    const excludeItems = (cardDraft.excludeItems || []).map((x) => {
      const principal = parseNum(x.principal);
      const discount = Math.min(principal, parseNum(x.discount));
      const autoSource = String(x.autoSource || '');
      return {
        name: String(x.name || '').trim() || '제외 항목',
        principal, discount,
        presets: (Array.isArray(x.presets) && x.presets.length ? x.presets : [{ label: '미달 0원', amount: 0 }])
          .map((p) => ({ label: String(p.label || ''), amount: Math.max(0, Number(p.amount) || 0) })),
        day: Math.max(1, Math.min(31, Number(x.day) || 10)),
        enabled: x.enabled !== false,
        lastMonthDiscount: autoSource === '수동 지정' ? discount : (x.lastMonthDiscount == null ? discount : Math.min(principal, Number(x.lastMonthDiscount) || 0)),
        autoSource
      };
    }).filter((x) => x.principal > 0);
    const autoItems = excludeItems.filter((x) => x.autoSource);
    const cardAutoSource = autoItems.length
      ? (autoItems.some((x) => x.autoSource === '수동 지정') ? '수동 지정' : autoItems.map((x) => x.autoSource).join(' · '))
      : '';
    const payload = {
      id: editingId || uid(),
      name, sub: cardDraft.sub || '', last4: cardDraft.last4 || '',
      accent: cardDraft.accent || PALETTE[0],
      amount: parseNum(cardDraft.amount),
      inputMode: cardDraft.inputMode === 'total' ? 'total' : 'recognized',
      excludeItems,
      expected: !!cardDraft.expected,
      charge: cardDraft.charge ? Object.assign({}, cardDraft.charge) : null,
      lastMonthDiscount: excludeItems.length ? excludeItems.reduce((sum, x) => sum + (x.lastMonthDiscount == null ? 0 : x.lastMonthDiscount), 0) : null,
      autoSource: cardAutoSource,
      memo: cardDraft.memo || '', recentNote: cardDraft.recentNote || '',
      goalIndex: gi, tiers: tierVals
    };
    if (editingId) {
      const idx = state.cards.findIndex((c) => c.id === editingId);
      if (idx >= 0) state.cards[idx] = payload; else state.cards.push(payload);
    } else {
      state.cards.push(payload);
    }
    touch(); render(); closeModal('#cardModal');
    toast(`${name} 카드 ${editingId ? '수정' : '추가'} 완료`);
  });

  $('#btnCardDelete').addEventListener('click', () => {
    if (!editingId) return;
    const card = state.cards.find((c) => c.id === editingId); if (!card) return;
    confirmAsk('카드 삭제', `${card.name} 카드를 삭제할까요?\n이 카드의 현재 금액 기록도 함께 사라져요.`, '삭제', () => {
      state.cards = state.cards.filter((c) => c.id !== card.id);
      touch(); render(); closeModal('#cardModal');
      toast(`${card.name} 카드를 삭제했어요`);
    });
  });

  /* ───────── snapshots & month reset ───────── */
  function saveSnapshot() {
    const date = state.date;
    const snap = { id: uid(), date, savedAt: new Date().toISOString(), cards: deepCopy(state.cards) };
    const idx = state.snapshots.findIndex((s) => s.date === date);
    let overwrite = false;
    if (idx >= 0) { snap.id = state.snapshots[idx].id; state.snapshots[idx] = snap; overwrite = true; }
    else state.snapshots.unshift(snap);
    state.snapshots.sort((a, b) => b.date.localeCompare(a.date) || b.savedAt.localeCompare(a.savedAt));
    save(); render();
    toast(`${date} 스냅샷을 ${overwrite ? '덮어썼어요' : '저장했어요'} (${timeOf(snap.savedAt)})`);
  }

  function askResetMonth() {
    const cur = monthTitle(state.date);
    const nd = nextMonthFirst(state.date);
    const plan = buildResetPlan();
    let preview;
    if (plan.length) {
      preview = '<div class="cp-title">📅 다음 달 자동 적용 미리보기 — 전달 실적 → 구독료 할인</div>'
        + plan.map((p) => `<div class="cp-line">${esc(p.previewLine)}</div>`).join('');
    } else {
      preview = '<div class="cp-title">📅 다음 달 자동 적용 미리보기</div><div class="cp-line">전달 실적과 연동할 구독료 제외 항목이 없어요.</div>';
    }
    confirmAsk('월 초기화', `${cur} 기록을 히스토리에 보관하고 ${monthTitle(nd)}을 새로 시작할까요?\n카드 금액은 0원으로 초기화되고, 카드 설정과 메모는 그대로 남아요.\n지난달 최종 인정실적으로 다음 달 구독료 할인(차감액)이 자동 반영돼요.`, '새 달 시작', () => {
      const doPlan = buildResetPlan();
      const byId = {};
      doPlan.forEach((p) => { byId[p.card.id] = p; });
      state.archives.unshift({
        id: uid(), month: monthKey(state.date), date: fmtDate(lastDayOfMonth(state.date)),
        archivedAt: new Date().toISOString(), cards: deepCopy(state.cards)
      });
      state.cards.forEach((c) => {
        const p = byId[c.id];
        if (p) {
          const it = primaryExcludeItem(c);
          if (it) {
            it.discount = p.discount;
            it.lastMonthDiscount = p.discount;
            it.autoSource = p.autoSource;
          }
          c.lastMonthDiscount = p.discount;
          c.autoSource = p.autoSource;
        }
        c.amount = 0; c.expected = false;
      });
      state.date = nd; state.datePinned = true;
      touch(); render();
      toast(`새 달을 시작했어요 · ${doPlan.length ? '구독료 할인 ' + doPlan.length + '건 자동 반영' : '이전 기록은 히스토리에 보관했어요'}`);
    }, preview);
  }

  /* ───────── history ───────── */
  function snapshotHTML(s) {
    const a = analyzeAll({ date: s.date, cards: s.cards });
    const cur = analyzeAll(state);
    const curById = {};
    cur.items.forEach((it) => { curById[it.card.id] = it; });
    const lines = a.items.map((it) => {
      const c0 = curById[it.card.id];
      let delta = '';
      if (c0) {
        const dv = it.amount - c0.amount;
        if (dv === 0) delta = '<span class="delta">현재와 같음</span>';
        else delta = `<span class="delta ${dv > 0 ? 'up' : 'down'}">현재 대비 ${dv > 0 ? '+' : '−'}${fmt(Math.abs(dv))}</span>`;
      }
      return `<div class="hist-card-line"><span>${esc(it.card.name)} <b>${won(it.amount)}</b></span>${delta}</div>`;
    }).join('');
    const curNote = a.totalShort === cur.totalShort ? '' : ` (현재 부족 ${won(cur.totalShort)})`;
    return `<div class="hist-item">
      <div class="hist-top"><span class="hist-date">${prettyDate(s.date)}<small>${timeOf(s.savedAt)} 저장</small></span><span class="hist-badge">${ddayBadge(s.date)}</span></div>
      <div class="hist-sum">부족 <b>${won(a.totalShort)}</b>${curNote} · 기대 할인 <b>${won(a.expectedDiscount)}</b></div>
      <div class="hist-cards">${lines}</div>
      <div class="hist-actions"><button type="button" data-hist-share="${escAttr(s.id)}">카톡 공유</button><button type="button" class="del" data-hist-del="${escAttr(s.id)}">삭제</button></div>
    </div>`;
  }

  function archiveHTML(ar) {
    const a = analyzeAll({ date: ar.date, cards: ar.cards });
    return `<div class="hist-item">
      <div class="hist-top"><span class="hist-date">${esc(monthTitle(ar.date))} 보관본<small>${stampOf(ar.archivedAt)} 보관</small></span><span class="hist-badge">${ar.date} 마감</span></div>
      <div class="hist-sum">부족 <b>${won(a.totalShort)}</b> · 기대 할인 <b>${won(a.expectedDiscount)}</b> · ${a.counts.done}장 달성</div>
      <div class="hist-actions"><button type="button" data-arch-share="${escAttr(ar.id)}">이 보관본으로 카톡 공유</button></div>
    </div>`;
  }

  function renderHistory() {
    const body = $('#historyBody');
    const snaps = state.snapshots.slice().sort((x, y) => y.date.localeCompare(x.date) || y.savedAt.localeCompare(x.savedAt));
    const parts = [`<div class="hist-section"><div class="hist-head">날짜별 스냅샷 <span class="n">${snaps.length}</span></div>`];
    if (!snaps.length) parts.push('<div class="hist-empty">아직 저장한 스냅샷이 없어요.<br>상단의 <b>스냅샷</b> 버튼을 누르면 오늘 기준 현황이 기록돼요.</div>');
    snaps.forEach((s) => parts.push(snapshotHTML(s)));
    parts.push('</div>');
    if (state.archives.length) {
      parts.push(`<div class="hist-section"><div class="hist-head">지난 달 보관 <span class="n">${state.archives.length}</span></div>`);
      state.archives.forEach((ar) => parts.push(archiveHTML(ar)));
      parts.push('</div>');
    }
    body.innerHTML = parts.join('');
  }

  $('#historyBody').addEventListener('click', (e) => {
    const sh = e.target.closest('[data-hist-share]');
    if (sh) {
      const s = state.snapshots.find((x) => x.id === sh.dataset.histShare); if (!s) return;
      closeModal('#historyModal');
      openShare({ date: s.date, cards: s.cards }, `${s.date} ${prettyDate(s.date)} 스냅샷 · ${timeOf(s.savedAt)} 저장`);
      return;
    }
    const del = e.target.closest('[data-hist-del]');
    if (del) {
      const s = state.snapshots.find((x) => x.id === del.dataset.histDel); if (!s) return;
      confirmAsk('스냅샷 삭제', `${prettyDate(s.date)} 스냅샷(${timeOf(s.savedAt)} 저장)을 삭제할까요?`, '삭제', () => {
        state.snapshots = state.snapshots.filter((x) => x.id !== s.id);
        save(); render(); renderHistory();
        toast('스냅샷을 삭제했어요');
      });
      return;
    }
    const ash = e.target.closest('[data-arch-share]');
    if (ash) {
      const ar = state.archives.find((x) => x.id === ash.dataset.archShare); if (!ar) return;
      closeModal('#historyModal');
      openShare({ date: ar.date, cards: ar.cards }, `${ar.date} ${monthTitle(ar.date)} 보관본`);
    }
  });

  /* ───────── share text ───────── */
  function buildShareText(data, variant) {
    const a = analyzeAll(data);
    const m = parseDate(data.date).getMonth() + 1;
    const dl = daysLeft(data.date);
    const dd = ddayBadge(data.date);
    const ddText = dl > 0 ? `월말까지 ${dl}일 남았어요` : dl === 0 ? '오늘이 월말이에요' : '이번 달 기준이에요';
    const lines = [`${m}월 카드 실적 현황이에요. (${data.date} 기준 · ${dd})`, ''];

    if (variant === 'short') {
      lines.push('지금 채우면 좋은 카드만 정리했어요.');
      if (!a.shorts.length) {
        lines.push(a.counts.expected ? '• 부족한 카드는 없고, 충족 예정인 카드가 있어요.' : '• 부족한 카드 없이 모두 채웠어요.');
      }
      a.shorts.forEach((it) => {
        const ben = it.benefit ? ` → ${fmt(it.benefit)}원 혜택` : (it.goal.note ? ` → ${it.goal.note}` : '');
        lines.push(`• ${cardLabel(it.card)} ${fmt(it.short)}원 남음${ben}`);
      });
      if (a.shorts.length && a.totalShort > 0) {
        lines.push('');
        const cnt = a.shorts.length === 1 ? '이 카드' : `${a.shorts.length}장 합계`;
        let sumLine = `${cnt} ${fmt(a.totalShort)}원만 더 채우면 `;
        sumLine += a.expectedDiscount > 0 ? `${fmt(a.expectedDiscount)}원 혜택을 받을 수 있어요.` : '목표를 채울 수 있어요.';
        lines.push(sumLine);
      }
      const cautions = a.items.filter((it) => (it.card.memo || '').indexOf('❌') === 0);
      if (cautions.length) {
        lines.push('', '참고해 주세요.');
        cautions.forEach((it) => lines.push(`• ${it.card.name} ${memoForShare(it.card.memo)}`));
      }
    } else {
      lines.push('[카드별 현황]');
      a.items.forEach((it) => {
        let st;
        if (it.status === 'done') {
          st = `달성${it.benefit ? ` (${fmt(it.benefit)}원 혜택)` : ''}`;
          if (it.nextInfo && it.nextInfo.stop) st += ` · 다음 구간은 추가 혜택 ${it.nextInfo.addBenefit != null ? '+' + fmt(it.nextInfo.addBenefit) + '원' : '없음'}뿐이라 스톱 추천`;
        } else if (it.status === 'expected') {
          st = `${fmt(it.short)}원 남음 (충족 예정)`;
        } else {
          st = `${fmt(it.short)}원 남음${it.benefit ? ` (${fmt(it.benefit)}원 혜택)` : ''}`;
        }
        lines.push(`• ${cardLabel(it.card)} ${fmt(it.amount)}원 / 목표 ${fmt(it.target)}원 — ${st}`);
      });
      lines.push('');
      if (a.top) {
        const t = a.top;
        let tip = `다음 결제는 ${t.card.name}${t.roi != null ? ` (${t.roi.toFixed(1)}% 혜택)` : ''} 순서예요.`;
        if (a.totalShort > 0) {
          const cnt = a.shorts.length === 1 ? '이 카드' : `${a.shorts.length}장 합계`;
          tip += ` ${cnt} ${fmt(a.totalShort)}원을 더 채우면 `;
          tip += a.expectedDiscount > 0 ? `${fmt(a.expectedDiscount)}원 혜택을 받을 수 있어요.` : '목표를 달성해요.';
        }
        lines.push(tip);
      } else if (a.counts.short === 0) {
        lines.push('이번 달 실적 목표를 모두 채웠어요.');
      }
      const notes = a.items.filter((it) => it.card.memo);
      if (notes.length) {
        lines.push('', '[참고]');
        notes.forEach((it) => lines.push(`• ${it.card.name}: ${memoForShare(it.card.memo)}`));
      }
    }
    if (dl > 0) lines.push('', ddText + '.');
    return lines.join('\n').replace(/\n+$/, '');
  }

  /* ───────── share canvas (1080px PNG) ───────── */
  const CANVAS_FONT = "'Pretendard Variable', Pretendard, 'Noto Sans CJK KR', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
  const F = (size, weight) => `${weight || 500} ${size}px ${CANVAS_FONT}`;
  const ST = {
    short: { soft: 'rgba(255,138,76,.17)', border: 'rgba(255,150,96,.55)', text: '#ffb583', f1: '#ffb066', f2: '#fb7a45' },
    expected: { soft: 'rgba(96,165,250,.17)', border: 'rgba(96,165,250,.55)', text: '#93c5fd', f1: '#7cb8ff', f2: '#3b82f6' },
    done: { soft: 'rgba(52,211,153,.17)', border: 'rgba(52,211,153,.55)', text: '#6ee7b7', f1: '#4ade9f', f2: '#10b981' }
  };

  function rr(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
  function ellipsis(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    let s = text;
    while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
  }
  function cardHasMemo(c) { return !!(c.memo || c.recentNote); }
  function canvasCardH(it) { return cardHasMemo(it.card) ? 244 : 196; }

  function computeCanvasHeight(a) {
    let h = 64 + 52 + 30 + 66 + 14 + 28 + 32; // hero header → summary top (286)
    h += 196 + 34; // summary + gap
    if (a.items.length) {
      a.items.forEach((it) => { h += canvasCardH(it) + 20; });
      h -= 20;
      h += 12 + 104;
    }
    h += 44 + 22 + 44;
    return Math.round(h);
  }

  function drawShareCanvas() {
    if (!shareData) return;
    const canvas = $('#shareCanvas');
    const ctx = canvas.getContext('2d');
    const W = 1080, PAD = 64, CW = W - PAD * 2;
    const data = shareData;
    const a = analyzeAll(data);
    const d = parseDate(data.date);
    const m = d.getMonth() + 1;
    const dl = daysLeft(data.date);
    const H = computeCanvasHeight(a);
    canvas.width = W; canvas.height = H;

    // background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0a1124'); bg.addColorStop(0.55, '#131c3c'); bg.addColorStop(1, '#0c2b3d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    let gl = ctx.createRadialGradient(W * 0.92, 30, 0, W * 0.92, 30, 560);
    gl.addColorStop(0, 'rgba(99,102,241,.50)'); gl.addColorStop(1, 'rgba(99,102,241,0)');
    ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
    gl = ctx.createRadialGradient(W * 0.05, H * 0.84, 0, W * 0.05, H * 0.84, 600);
    gl.addColorStop(0, 'rgba(45,212,191,.26)'); gl.addColorStop(1, 'rgba(45,212,191,0)');
    ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);

    let y = 64;
    // month pill + D-day
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = F(27, 700);
    const mpTxt = `${d.getFullYear()}년 ${m}월`;
    const mpW = ctx.measureText(mpTxt).width + 44;
    rr(ctx, PAD, y, mpW, 52, 26); ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.17)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillText(mpTxt, PAD + 22, y + 27);

    const ddTxt = ddayBadge(data.date);
    ctx.font = F(36, 800);
    const ddW = Math.max(124, ctx.measureText(ddTxt).width + 60);
    const ddX = W - PAD - ddW;
    rr(ctx, ddX, y - 3, ddW, 58, 20);
    const ddg = ctx.createLinearGradient(ddX, y, ddX + ddW, y + 58);
    ddg.addColorStop(0, '#5eead4'); ddg.addColorStop(1, '#34d399');
    ctx.fillStyle = ddg; ctx.fill();
    ctx.fillStyle = '#062a26'; ctx.textAlign = 'center'; ctx.fillText(ddTxt, ddX + ddW / 2, y + 27);

    // title & subtitle
    y += 52 + 30; // 146
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = F(70, 800); ctx.fillStyle = '#ffffff';
    ctx.fillText(`${m}월 카드 실적 현황`, PAD, y + 64);
    const subTxt = dl > 0 ? `${data.date} 기준 · 월말까지 ${dl}일 남음` : dl === 0 ? `${data.date} 기준 · 오늘이 월말` : `${data.date} 기준`;
    ctx.font = F(28, 500); ctx.fillStyle = 'rgba(255,255,255,.62)';
    ctx.fillText(subTxt, PAD, y + 64 + 42);
    y += 64 + 42 + 34; // 286 summary top

    // summary panel
    const sumH = 196;
    rr(ctx, PAD, y, CW, sumH, 34);
    ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 2; ctx.stroke();
    const sx = PAD + 40;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = F(26, 600); ctx.fillStyle = 'rgba(255,255,255,.60)';
    ctx.fillText('채워야 할 부족액', sx, y + 50);
    ctx.font = F(62, 800); ctx.fillStyle = '#ffffff';
    ctx.fillText(won(a.totalShort), sx, y + 126);
    ctx.font = F(24, 500); ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.fillText(`${a.counts.short}장 부족 · ${a.counts.expected}장 충족 예정 · ${a.counts.done}장 달성`, sx, y + 170);
    const divX = PAD + CW * 0.60;
    ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(divX, y + 34); ctx.lineTo(divX, y + sumH - 34); ctx.stroke();
    const rx = PAD + CW - 40;
    ctx.textAlign = 'right';
    ctx.font = F(26, 600); ctx.fillStyle = 'rgba(255,255,255,.60)';
    ctx.fillText('기대 할인', rx, y + 50);
    ctx.font = F(58, 800); ctx.fillStyle = '#5fe3b0';
    ctx.fillText(won(a.expectedDiscount), rx, y + 124);
    ctx.font = F(24, 500); ctx.fillStyle = 'rgba(255,255,255,.52)';
    ctx.fillText('달성 시 받는 혜택', rx, y + 170);
    y += sumH + 34; // 516

    // card blocks
    a.items.forEach((it) => {
      const c = it.card;
      const st = ST[it.status];
      const ch = canvasCardH(it);
      rr(ctx, PAD, y, CW, ch, 30);
      ctx.fillStyle = 'rgba(255,255,255,.055)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = 2; ctx.stroke();
      const ix = PAD + 36, ir = PAD + CW - 36;
      const cy = y + 56;

      ctx.beginPath(); ctx.arc(ix + 10, cy, 10, 0, Math.PI * 2); ctx.fillStyle = c.accent || '#818cf8'; ctx.fill();
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = F(38, 700); ctx.fillStyle = '#ffffff';
      ctx.fillText(c.name, ix + 34, cy + 1);
      const nameW = ctx.measureText(c.name).width;
      if (c.last4) {
        ctx.font = F(24, 700);
        const lw = ctx.measureText(c.last4).width + 28;
        rr(ctx, ix + 34 + nameW + 14, cy - 20, lw, 40, 12);
        ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.76)';
        ctx.fillText(c.last4, ix + 34 + nameW + 14 + 14, cy + 1);
      }
      const stTxt = it.status === 'short' ? `${won(it.short)} 부족` : it.status === 'expected' ? '충족 예정' : '달성';
      ctx.font = F(26, 800);
      const bw = ctx.measureText(stTxt).width + 40;
      const bx = ir - bw;
      rr(ctx, bx, cy - 25, bw, 50, 25);
      ctx.fillStyle = st.soft; ctx.fill();
      ctx.strokeStyle = st.border; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = st.text; ctx.textAlign = 'center';
      ctx.fillText(stTxt, bx + bw / 2, cy + 1);

      // progress bar
      const barY = y + 108, barH = 18, barW = ir - ix;
      rr(ctx, ix, barY, barW, barH, barH / 2); ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.fill();
      if (it.pct > 0) {
        const fw = Math.max(barH, barW * Math.min(1, it.pct / 100));
        const bgr = ctx.createLinearGradient(ix, 0, ix + barW, 0);
        bgr.addColorStop(0, st.f1); bgr.addColorStop(1, st.f2);
        rr(ctx, ix, barY, fw, barH, barH / 2); ctx.fillStyle = bgr; ctx.fill();
      }

      // current → target | remaining
      const ay = y + 172;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = F(29, 700); ctx.fillStyle = 'rgba(255,255,255,.92)';
      const curTxt = won(it.amount);
      ctx.fillText(curTxt, ix, ay);
      const cw2 = ctx.measureText(curTxt).width;
      const arrow = '  →  ';
      ctx.font = F(29, 500); ctx.fillStyle = 'rgba(255,255,255,.45)';
      ctx.fillText(arrow, ix + cw2, ay);
      const aw = ctx.measureText(arrow).width;
      ctx.fillStyle = 'rgba(255,255,255,.64)';
      ctx.fillText(`목표 ${won(it.target)}`, ix + cw2 + aw, ay);
      ctx.textAlign = 'right'; ctx.font = F(34, 800); ctx.fillStyle = st.text;
      const remTxt = it.status === 'done' ? '✓ 달성' : `${won(it.short)} 남음`;
      ctx.fillText(remTxt, ir, ay);

      if (cardHasMemo(c)) {
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.font = F(21, 500); ctx.fillStyle = 'rgba(255,255,255,.46)';
        let memo = c.memo || '';
        if (!memo && c.recentNote) memo = '최근 ' + c.recentNote;
        memo = memoForShare(memo);
        ctx.fillText(ellipsis(ctx, memo, CW - 72), ix, y + 214);
      }
      y += ch + 20;
    });
    y -= 20;

    // tip band
    if (a.items.length) {
      y += 12;
      const tipTxt = tipLine(a);
      const tipH = 104;
      rr(ctx, PAD, y, CW, tipH, 28);
      const tg = ctx.createLinearGradient(PAD, y, PAD + CW, y + tipH);
      tg.addColorStop(0, 'rgba(99,102,241,.42)'); tg.addColorStop(1, 'rgba(45,212,191,.24)');
      ctx.fillStyle = tg; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = F(25, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tipW = ctx.measureText('TIP').width + 34;
      rr(ctx, PAD + 30, y + tipH / 2 - 23, tipW, 46, 14); ctx.fillStyle = '#5eead4'; ctx.fill();
      ctx.fillStyle = '#062a28'; ctx.fillText('TIP', PAD + 30 + tipW / 2, y + tipH / 2 + 1);
      ctx.textAlign = 'left';
      const tx = PAD + 30 + tipW + 22, maxTW = PAD + CW - 30 - tx;
      let fs = 31; ctx.font = F(fs, 700);
      while (fs > 20 && ctx.measureText(tipTxt).width > maxTW) { fs -= 1; ctx.font = F(fs, 700); }
      ctx.fillStyle = '#f2fffc';
      ctx.fillText(ellipsis(ctx, tipTxt, maxTW), tx, y + tipH / 2 + 1);
      y += tipH;
    }

    // footer
    const fy = y + 44;
    ctx.font = F(22, 500); ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,.34)';
    ctx.textAlign = 'left'; ctx.fillText(`카드 실적 체크 · ${data.date} 기준`, PAD, fy);
    ctx.textAlign = 'right'; ctx.fillText('rainkisses.github.io/my-bridge/cards', PAD + CW, fy);
  }

  function canvasBlob(canvas) {
    return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
  }

  /* ───────── share modal ───────── */
  let shareData = null;
  let textVariant = 'short';

  function openShare(data, contextText) {
    shareData = data ? { date: data.date, cards: deepCopy(data.cards) } : { date: state.date, cards: deepCopy(state.cards) };
    $('#shareContext').textContent = contextText || `${shareData.date} 기준 · ${ddayBadge(shareData.date)}`;
    textVariant = 'short';
    $$('#textVariant .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.variant === 'short'));
    switchShareTab('image');
    updateTextPreview();
    drawShareCanvas();
    updateShareHints();
    openModal('#shareModal');
  }

  function switchShareTab(tab) {
    $$('#shareModal .seg[role="tablist"] > .seg-btn').forEach((b) => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('#paneImage').hidden = tab !== 'image';
    $('#paneText').hidden = tab !== 'text';
  }

  function updateTextPreview() {
    if (!shareData) return;
    $('#textPreview').textContent = buildShareText(shareData, textVariant);
  }

  function canShareFiles() {
    try {
      const f = new File([new Blob(['x'], { type: 'image/png' })], 'a.png', { type: 'image/png' });
      return !!(navigator.canShare && navigator.canShare({ files: [f] }) && navigator.share);
    } catch (err) { return false; }
  }

  function updateShareHints() {
    $('#shareImageHint').textContent = canShareFiles()
      ? '카톡을 고르면 이미지 카드가 그대로 전송돼요.'
      : "이 브라우저에서는 이미지 바로 공유가 어려워요. ‘이미지 저장’을 누른 뒤 카톡 대화방에 붙여넣어 주세요.";
    $('#shareTextHint').textContent = navigator.share
      ? '공유 창에서 카카오톡을 선택해 보내세요.'
      : '공유 기능이 없는 브라우저예요 · ‘텍스트 복사’ 후 카톡에 붙여넣어 주세요.';
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
    } catch (err) { /* fallback */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (err) { return false; }
  }

  $('#btnShare').addEventListener('click', () => openShare(null));
  $('#btnSnapshot').addEventListener('click', saveSnapshot);
  $('#btnHistory').addEventListener('click', () => { renderHistory(); openModal('#historyModal'); });
  $('#btnAdd').addEventListener('click', () => openCardModal(null));
  $('#btnReset').addEventListener('click', askResetMonth);

  $('#shareModal .seg[role="tablist"]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]'); if (!b) return;
    switchShareTab(b.dataset.tab);
  });
  $('#textVariant').addEventListener('click', (e) => {
    const b = e.target.closest('[data-variant]'); if (!b) return;
    textVariant = b.dataset.variant;
    $$('#textVariant .seg-btn').forEach((x) => x.classList.toggle('active', x === b));
    updateTextPreview();
  });

  $('#btnShareImage').addEventListener('click', async () => {
    if (!shareData) return;
    const canvas = $('#shareCanvas');
    const blob = await canvasBlob(canvas);
    const file = new File([blob], `카드실적_${shareData.date}.png`, { type: 'image/png' });
    if (canShareFiles()) {
      try {
        await navigator.share({
          files: [file],
          title: '카드 실적 현황',
          text: `${parseDate(shareData.date).getMonth() + 1}월 카드 실적 현황 (${shareData.date} · ${ddayBadge(shareData.date)})`
        });
      } catch (err) {
        if (!err || err.name !== 'AbortError') toast('공유 창을 열지 못했어요');
      }
    } else {
      toast("이 브라우저는 이미지 바로 공유가 안 돼요 · ‘이미지 저장’ 후 카톡에 붙여넣어 주세요");
    }
  });

  $('#btnSaveImage').addEventListener('click', async () => {
    if (!shareData) return;
    const blob = await canvasBlob($('#shareCanvas'));
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = `카드실적_${shareData.date}.png`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast(`카드실적_${shareData.date}.png 이미지를 저장했어요`);
  });

  $('#btnShareText').addEventListener('click', async () => {
    if (!shareData) return;
    const text = buildShareText(shareData, textVariant);
    if (navigator.share) {
      try { await navigator.share({ title: '카드 실적 현황', text }); }
      catch (err) { if (err && err.name !== 'AbortError') toast('공유 창을 열지 못했어요'); }
    } else {
      const ok = await copyText(text);
      toast(ok ? '공유 기능이 없는 브라우저라 텍스트를 복사했어요' : '텍스트를 복사하지 못했어요');
    }
  });

  $('#btnCopyText').addEventListener('click', async () => {
    const text = buildShareText(shareData, textVariant);
    const ok = await copyText(text);
    toast(ok ? '텍스트를 복사했어요' : '텍스트를 복사하지 못했어요');
    if (ok) {
      const btn = $('#btnCopyText');
      const prev = btn.textContent;
      btn.textContent = '복사됨 ✓';
      setTimeout(() => { btn.textContent = prev; }, 1600);
    }
  });

  /* ───────── cards events ───────── */
  $('#cards').addEventListener('click', (e) => {
    const btn = e.target.closest('button'); if (!btn) return;
    const cardEl = btn.closest('.card');
    const card = cardEl ? state.cards.find((c) => c.id === cardEl.dataset.id) : null;
    if (!card) return;
    if (btn.dataset.delta) { adjustAmount(card, Number(btn.dataset.delta)); return; }
    const act = btn.dataset.act;
    if (act === 'goal') {
      const gi = Number(btn.dataset.goal);
      if (Number.isInteger(gi) && gi >= 0 && gi < card.tiers.length) {
        const pick = card.tiers[gi];
        if (gi === card.goalIndex) {
          toast(`${card.name} 목표는 이미 ${gi + 1}구간 ${tierWonText(pick.target)}이에요`);
        } else {
          card.goalIndex = gi;
          touch(); render();
          toast(`${card.name} 목표를 ${gi + 1}구간 ${tierWonText(pick.target)}으로 바꿨어요`);
        }
      }
      return;
    }
    if (act === 'amount') openAmountModal(card);
    else if (act === 'mode') {
      const mode = btn.dataset.mode === 'total' ? 'total' : 'recognized';
      const curMode = card.inputMode === 'total' ? 'total' : 'recognized';
      if (mode === curMode) return;
      const before = resolveAmount(card, state.date).recognized;
      if (mode === 'total') {
        card.inputMode = 'total';
        card.amount = before + appliedDeductible(card, state.date);
      } else {
        card.inputMode = 'recognized';
        card.amount = before;
      }
      touch(); render();
      toast(mode === 'total' ? `${card.name} · 결제예정금액 입력 모드 (인정 ${won(before)} 유지)` : `${card.name} · 인정 실적 입력 모드`);
    }
    else if (act === 'toggle-expected') {
      card.expected = !card.expected;
      touch(); render();
      toast(`${card.name} 충족 예정 ${card.expected ? '켬' : '끔'}`);
    } else if (act === 'edit') openCardModal(card);
    else if (act === 'delete') {
      confirmAsk('카드 삭제', `${card.name} 카드를 삭제할까요?\n이 카드의 현재 금액 기록도 함께 사라져요.`, '삭제', () => {
        state.cards = state.cards.filter((c) => c.id !== card.id);
        touch(); render();
        toast(`${card.name} 카드를 삭제했어요`);
      });
    }
  });

  $('#baseDate').addEventListener('change', () => {
    const v = $('#baseDate').value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
    state.date = v;
    state.datePinned = v !== todayStr();
    touch(); render();
    toast(`기준 날짜 ${v} · ${ddayBadge(v)}`);
  });

  /* ───────── theme ───────── */
  function effectiveTheme() {
    const attr = document.documentElement.dataset.theme;
    if (attr) return attr;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function updateThemeBtn() {
    const btn = $('#btnTheme');
    const dark = effectiveTheme() === 'dark';
    btn.setAttribute('aria-label', dark ? '라이트 테마로 전환' : '다크 테마로 전환');
    btn.innerHTML = dark
      ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2l-1.7 1.7M6.9 17.1l-1.7 1.7"/></svg>'
      : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.2A8.2 8.2 0 0 1 9.8 3.5a8.2 8.2 0 1 0 10.7 10.7z"/></svg>';
  }
  $('#btnTheme').addEventListener('click', () => {
    const next = effectiveTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(THEME_KEY, next); } catch (err) { /* ignore */ }
    updateThemeBtn();
  });

  /* ───────── init ───────── */
  function init() {
    try {
      const t = localStorage.getItem(THEME_KEY);
      if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
    } catch (err) { /* ignore */ }
    updateThemeBtn();

    state = loadState();
    save();
    render();

    if ('serviceWorker' in navigator) {
      if (window.__swHadController === undefined) window.__swHadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!window.__swHadController || window.__swRefreshing) return;
        window.__swRefreshing = true;
        window.location.reload();
      });
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
          .then((reg) => reg.update().catch(() => {}))
          .catch(() => {});
      });
    }
  }

  init();
})();
