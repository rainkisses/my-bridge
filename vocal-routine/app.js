/* ============================================================
   보컬루틴 v1.0 — app.js (단일 파일 SPA, 외부 라이브러리 0)
   화면: 홈 · 루틴(프리셋 5종 + 내 루틴 편성) · 음역(마이크/피아노) · 영상(유튜브)
   저장: localStorage (악보와 공유하는 vocal_shared_range_v1 포함)
   ============================================================ */
'use strict';

/* ===== 제작사·브랜드 설정 (제작사 미정 — 이 한 곳만 바꾸면 화면 전체에 반영) ===== */
const BRAND_CONFIG = {
  appName: '보컬루틴',
  tagline: '매일의 목소리 연습',
  studio: 'Blue Forest Studio',
  version: '1.0.1',
};

/* ===== localStorage 키 ===== */
const KEY = {
  range: 'vocal_shared_range_v1',       // 연습 악보(vocal/)와 공유하는 내 음역
  history: 'vocal_routine_history_v1',  // 연습 기록
  custom: 'vocal_routine_custom_v1',    // 내가 만든 루틴
  favs: 'vocal_routine_favs_v1',        // 즐겨찾는 루틴 키
  yt: 'vocal_routine_yt_v1',            // 유튜브 즐겨찾기
  settings: 'vocal_routine_settings_v1',// 볼륨 등
};

/* ===== 작은 유틸 ===== */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function lsGet(key, def) { try { const v = localStorage.getItem(key); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
function lsSet(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; } }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function pad2(n) { return String(n).padStart(2, '0'); }
function todayStr(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function addDays(dateStr, n) { const p = dateStr.split('-').map(Number); const dt = new Date(p[0], p[1] - 1, p[2]); dt.setDate(dt.getDate() + n); return todayStr(dt); }
function fmtDate(iso) { const d = new Date(iso); if (isNaN(d)) return ''; return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
function durText(sec) {
  sec = Math.max(0, Math.round(sec));
  if (sec < 60) return sec + '초';
  const m = Math.floor(sec / 60), s = sec % 60;
  return s ? m + '분 ' + s + '초' : m + '분';
}
function mmss(sec) { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + pad2(sec % 60); }
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const STAGE_ORDER = ['breath', 'hum', 'trill', 'scale', 'cooldown'];
const STAGES = {
  breath: { label: '복식호흡', short: '호흡', color: '#38bdf8' },
  hum: { label: '허밍', short: '허밍', color: '#34d399' },
  trill: { label: '립·텅트릴', short: '트릴', color: '#a78bfa' },
  scale: { label: '스케일', short: '스케일', color: '#f6c56b' },
  cooldown: { label: '쿨다운', short: '쿨다운', color: '#fb7185' },
};

/* ===== 음 이름 / 주파수 ===== */
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function midiToName(m) { m = Math.round(m); return NOTE_NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); }
function nameToMidi(name) { const m = /^([A-G]#?)(-?\d+)$/.exec(String(name || '').trim()); if (!m) return null; const i = NOTE_NAMES.indexOf(m[1]); if (i < 0) return null; return i + (Number(m[2]) + 1) * 12; }
function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function freqToMidi(f) { return 69 + 12 * Math.log2(f / 440); }
function noteFreqText(m) { return Math.round(midiToFreq(m)) + 'Hz'; }

/* ===== 음역 유형 (참고용 '가까운 유형') ===== */
const VOICE_TYPES = [
  { name: '베이스', low: 40, high: 64 },
  { name: '바리톤', low: 45, high: 69 },
  { name: '테너', low: 48, high: 72 },
  { name: '알토', low: 53, high: 77 },
  { name: '메조소프라노', low: 57, high: 81 },
  { name: '소프라노', low: 60, high: 84 },
];
function classifyVoice(lo, hi) {
  let best = '', bestScore = Infinity;
  const mid = (lo + hi) / 2;
  for (const t of VOICE_TYPES) {
    const dist = (m) => (m < t.low ? t.low - m : m > t.high ? m - t.high : 0);
    // 양 끝이 유형 범위 안에 있는지 + 각 끝·중심이 그 유형의 기준 위치에 얼마나 가까운지
    const score = dist(lo) + dist(hi) + Math.abs(lo - t.low) * 0.25 + Math.abs(hi - t.high) * 0.15 +
      Math.abs(mid - (t.low + t.high) / 2) * 0.15;
    if (score < bestScore) { bestScore = score; best = t.name; }
  }
  return best;
}
function rangeWidthText(lo, hi) {
  const d = hi - lo, o = Math.floor(d / 12), r = d % 12;
  const parts = [];
  if (o) parts.push(o + '옥타브');
  if (r) parts.push(r + '반음');
  return parts.join(' ') || '반음 없음';
}

/* ===== 오디오 설정 ===== */
const AUDIO_CFG = {
  breath46: { mode: 'breath', inhale: 4, exhale: 6 },
  breath48: { mode: 'breath', inhale: 4, exhale: 8 },
  metro56: { mode: 'metronome', bpm: 56 },
  metro66: { mode: 'metronome', bpm: 66 },
  metro72: { mode: 'metronome', bpm: 72 },
  sirenUp: { mode: 'siren', dir: 'up' },
  sirenDown: { mode: 'siren', dir: 'down' },
  penta: { mode: 'scale', semis: [0, 2, 4, 5, 7, 5, 4, 2, 0], noteMs: 430, restMs: 1300 },
  pentaSlow: { mode: 'scale', semis: [0, 2, 4, 5, 7, 5, 4, 2, 0], noteMs: 540, restMs: 1400 },
  arp: { mode: 'scale', semis: [0, 4, 7, 4, 0], noteMs: 460, restMs: 1300 },
  arp8: { mode: 'scale', semis: [0, 4, 7, 12, 7, 4, 0], noteMs: 440, restMs: 1300 },
  octave: { mode: 'scale', semis: [0, 2, 4, 5, 7, 9, 11, 12, 13, 12, 11, 9, 7, 5, 4, 2, 0], noteMs: 240, restMs: 900 },
};

/* ===== 운동 항목 라이브러리 (5단계) ===== */
const ITEMS = [
  // 1단계 복식호흡
  { id: 'relax-breath', stage: 'breath', title: '어깨·목 풀고 복식호흡', sec: 60, audio: 'breath46',
    guide: '어깨를 툭 내리고 코로 4초 들이마셔 배와 옆구리를 넓힌 뒤, ‘스—’로 6초 내보내요.',
    tip: '배가 부풀면 들숨, 서서히 모이면 날숨이에요.', video: '복식호흡 보컬 연습' },
  { id: 'breath-4-8', stage: 'breath', title: '길게 내쉬는 복식호흡', sec: 60, audio: 'breath48',
    guide: '4초 들이마시고 8초로 천천히 내보내요. 어깨는 들리지 않게 편하게 둬요.',
    tip: '내쉴 때 옆구리가 살며시 모이는 걸 느껴 보세요.', video: '복식호흡 길게 내쉬기 연습' },
  { id: 's-hold', stage: 'breath', title: '스— 지속', sec: 60, audio: 'none',
    guide: '한 호흡에 ‘스—’로 최대한 길고 일정하게 내보내요. 3번 반복해요.',
    tip: '목표 20초. 숨이 끊기기 전에 멈춰요.', video: '보컬 스 지속 호흡 연습' },
  // 2단계 허밍
  { id: 'hum-m', stage: 'hum', title: '허밍 ㅁ (음~)', sec: 45, audio: 'metro66',
    guide: '입술을 붙이고 ‘음~’ 편한 음으로 길게. 앞니와 코 주변의 떨림에 집중해요.',
    tip: '작고 편하게, 크게 하지 않아요.', video: '허밍 발성 연습' },
  { id: 'hum-mn', stage: 'hum', title: '허밍 ㅁ→ㄴ→ㅇ', sec: 45, audio: 'metro66',
    guide: '‘음~ → 느~ → 응~’ 입술과 혀의 닫는 위치만 바꿔요. 앞쪽 울림은 그대로 유지해요.',
    tip: '응~은 고음으로 갈 때 도움이 돼요.', video: '허밍 엠 엔 응 발성 연습' },
  { id: 'ng-siren', stage: 'hum', title: '응~ 사이렌', sec: 45, audio: 'sirenUp',
    guide: '‘응~’으로 가장 낮은 음부터 편한 높은 음까지 부드럽게 오르내려요.',
    tip: '높은 곳에서 목이 조이면 더 낮게 멈춰요.', video: '허밍 사이렌 고음 연습' },
  // 3단계 립·텅트릴
  { id: 'lip-trill', stage: 'trill', title: '립트릴 (브르르)', sec: 45, audio: 'metro72',
    guide: '입술을 편하게 두고 ‘브르르~’ 입술을 떨어요. 공기는 일정하게 내보내요.',
    tip: '입술이 안 떨리면 손가락으로 볼을 살짝 받쳐 줘요.', video: '립트릴 보컬 연습' },
  { id: 'tongue-trill', stage: 'trill', title: '텅트릴 (르르르)', sec: 45, audio: 'metro72',
    guide: '혀를 굴려 ‘르르르~’ 소리를 내요. 턱은 힘을 빼고 편하게 둬요.',
    tip: '혀가 안 굴러가면 ‘드드드’ 혀끝 트릴로 바꿔요.', video: '텅트릴 발성 연습' },
  { id: 'straw', stage: 'trill', title: '빨대 발성 (우~)', sec: 60, audio: 'sirenUp',
    guide: '가는 빨대를 물고 ‘우~’로 낮은 음에서 높은 음으로 미끄러져요.',
    tip: '빨대는 가늘수록 좋아요. 물컵에 꽂아 기포를 보면 흐름이 보여요.', video: '빨대 발성 연습' },
  // 4단계 스케일
  { id: 'scale5-mum', stage: 'scale', title: '5음계 Mum (머~)', sec: 90, audio: 'penta', syllable: '머',
    guide: '‘머-머-머-머-머-머-머-머-머’ 1-2-3-4-5-4-3-2-1. 가이드 음을 따라 반음씩 올라가요.',
    tip: '편한 중저음에서 시작해요. 음색은 예쁘지 않아도 괜찮아요.', video: '보컬 5음계 스케일 연습' },
  { id: 'scale5-mee', stage: 'scale', title: '5음계 다섯 모음', sec: 90, audio: 'pentaSlow', syllable: '미-메-마-모-무',
    guide: '‘미-메-마-모-무’ 모음을 바꿔 가며 5음계를 반음씩 올려요.',
    tip: '발음이 바뀌어도 앞쪽 울림은 그대로 유지해요.', video: '보컬 모음 발성 5음계 연습' },
  { id: 'arp-nay', stage: 'scale', title: '아르페지오 Nay', sec: 60, audio: 'arp', syllable: '네이',
    guide: '‘네이-네이-네이-네이-네이’ 1-3-5-3-1. 밝고 또렷하게, 조금 째는 듯이요.',
    tip: '예쁜 노래 소리가 아니어도 괜찮아요. 조율용 소리예요.', video: 'Nay 아르페지오 보컬 연습' },
  { id: 'arp-nay8', stage: 'scale', title: '아르페지오 Nay 8음', sec: 75, audio: 'arp8', syllable: '네이',
    guide: '‘네이’로 1-3-5-8-5-3-1, 한 옥타브 아르페지오를 반음씩 올려요.',
    tip: '편한 상한에 닿으면 거기서 멈춰요.', video: '아르페지오 고음 믹스 연습' },
  { id: 'scale-octave', stage: 'scale', title: '8음계~1.5옥타브', sec: 75, audio: 'octave', syllable: '아',
    guide: '‘아’로 1-2-3-4-5-6-7-8-9-8-7-6-5-4-3-2-1. 브릿지를 부드럽게 통과해요.',
    tip: '중급 이상 추천. 목이 조이기 전에 멈춰요.', video: '보컬 1.5옥타브 스케일 연습' },
  // 5단계 쿨다운
  { id: 'cooldown-massage', stage: 'cooldown', title: '후두 마사지', sec: 45, audio: 'none',
    guide: '목 주변을 부드럽게 문지르고, 하품하듯 입을 크게 벌려 턱과 목을 편하게 풀어요.',
    tip: '아프지 않을 만큼만, 아주 가볍게요.', video: '후두 마사지 보컬 쿨다운' },
  { id: 'cooldown-hum', stage: 'cooldown', title: '가벼운 낮은 허밍', sec: 45, audio: 'metro56',
    guide: '낮은 음으로 ‘음~’ 아주 가볍게 울려요. 큰 소리는 내지 않아요.',
    tip: '오늘 많이 쓴 목소리의 반대 방향으로 돌려줘요.', video: '보컬 쿨다운 허밍' },
  { id: 'cooldown-glide', stage: 'cooldown', title: '하행 글라이드', sec: 60, audio: 'sirenDown',
    guide: '‘우~’ 또는 ‘응~’으로 높은 음에서 낮은 음으로 부드럽게 내려와요. 범위를 점점 좁혀요.',
    tip: '천천히, 힘을 빼고 내려와요.', video: '보컬 쿨다운 하행 글라이드' },
  { id: 'cooldown-talk', stage: 'cooldown', title: '말소리 정리', sec: 45, audio: 'none',
    guide: '음절 → 단어 → 문장 순서로 편한 말소리로 바꿔요. 물 한 모금 마셔도 좋아요.',
    tip: '마무리 후에는 목을 많이 쓰지 말고 물을 마셔요.', video: '보컬 쿨다운 말소리 연습' },
];
const ITEM_MAP = {};
ITEMS.forEach((it) => { ITEM_MAP[it.id] = it; });

/* ===== 프리셋 5종 ===== */
const PRESETS = [
  { id: 'commute5', name: '출근 전 5분 목풀기', sub: '아침에 목을 가볍게 깨우는 짧은 루틴', flow: '호흡·허밍 중심 짧은 목풀기', level: '초급', emoji: '🌅', tint: 'mint',
    blocks: [
      { item: 'relax-breath', sec: 60 }, { item: 'hum-m', sec: 45 }, { item: 'hum-mn', sec: 45 },
      { item: 'lip-trill', sec: 60 }, { item: 'scale5-mum', sec: 60 }, { item: 'cooldown-hum', sec: 30 },
    ] },
  { id: 'basic15', name: '기본기 15분', sub: '호흡부터 스케일·쿨다운까지 5가지 구성을 고르게', flow: '5가지 구성 고르게', level: '초급~중급', emoji: '🎯', tint: 'accent',
    blocks: [
      { item: 'relax-breath', sec: 90 }, { item: 's-hold', sec: 60 }, { item: 'hum-m', sec: 60 }, { item: 'hum-mn', sec: 60 },
      { item: 'lip-trill', sec: 75 }, { item: 'tongue-trill', sec: 60 }, { item: 'scale5-mum', sec: 120 }, { item: 'scale5-mee', sec: 90 },
      { item: 'arp-nay', sec: 105 }, { item: 'cooldown-hum', sec: 60 }, { item: 'cooldown-glide', sec: 60 }, { item: 'cooldown-talk', sec: 60 },
    ] },
  { id: 'karaoke10', name: '노래방 전 워밍업 10분', sub: '노래 부르기 직전, 몸 → 호흡 → 소리 순서로', flow: '호흡·발성 → 스케일 워밍업', level: '초급', emoji: '🎤', tint: 'amber',
    blocks: [
      { item: 'relax-breath', sec: 60 }, { item: 'breath-4-8', sec: 60 }, { item: 'hum-m', sec: 60 }, { item: 'ng-siren', sec: 45 },
      { item: 'lip-trill', sec: 60 }, { item: 'straw', sec: 60 }, { item: 'scale5-mum', sec: 120 }, { item: 'arp-nay', sec: 90 },
      { item: 'cooldown-hum', sec: 45 },
    ] },
  { id: 'high20', name: '고음 준비 20분', sub: '빨대·립트릴 같은 가벼운 발성(SOVT)과 아르페지오로 고음의 문턱을 넓혀요', flow: '트릴·스케일 중심 고음 준비', level: '중급~고급', emoji: '🚀', tint: 'coral',
    blocks: [
      { item: 'relax-breath', sec: 90 }, { item: 's-hold', sec: 60 }, { item: 'hum-m', sec: 60 }, { item: 'hum-mn', sec: 60 },
      { item: 'lip-trill', sec: 75 }, { item: 'straw', sec: 75 }, { item: 'ng-siren', sec: 75 }, { item: 'arp-nay8', sec: 150 },
      { item: 'scale5-mee', sec: 120 }, { item: 'scale5-mum', sec: 120 }, { item: 'scale-octave', sec: 135 },
      { item: 'cooldown-hum', sec: 60 }, { item: 'cooldown-glide', sec: 60 }, { item: 'cooldown-talk', sec: 60 },
    ] },
  { id: 'cooldown5', name: '쿨다운 5분', sub: '노래·연습 후 목을 부드럽게 마무리', flow: '쿨다운 → 복식호흡 마무리', level: '회복', emoji: '🌿', tint: 'sky',
    blocks: [
      { item: 'cooldown-massage', sec: 60 }, { item: 'cooldown-glide', sec: 75 }, { item: 'cooldown-hum', sec: 60 },
      { item: 'cooldown-talk', sec: 45 }, { item: 'relax-breath', sec: 60 },
    ] },
];
const PRESET_MAP = {};
PRESETS.forEach((p) => { PRESET_MAP[p.id] = p; });
function presetSec(p) { return p.blocks.reduce((a, b) => a + b.sec, 0); }
function blockAccent(stage) { return STAGES[stage] ? STAGES[stage].color : '#7c8cff'; }
// 요일별 오늘의 추천 (일0 월1 화2 수3 목4 금5 토6)
const ROTATION = ['basic15', 'commute5', 'basic15', 'high20', 'karaoke10', 'commute5', 'karaoke10'];

/* ===== 상태 ===== */
function loadSharedRange() {
  let r = lsGet(KEY.range, null);
  if (!r || typeof r !== 'object') return null;
  let lo = Number.isFinite(+r.lowMidi) ? Math.round(+r.lowMidi) : nameToMidi(r.lowNote);
  let hi = Number.isFinite(+r.highMidi) ? Math.round(+r.highMidi) : nameToMidi(r.highNote);
  if (lo == null || hi == null || lo >= hi) return null;
  return {
    lowMidi: lo, highMidi: hi, lowNote: midiToName(lo), highNote: midiToName(hi),
    voiceType: r.voiceType || classifyVoice(lo, hi), updatedAt: r.updatedAt || new Date().toISOString(),
  };
}
function loadArray(key) { const v = lsGet(key, []); return Array.isArray(v) ? v : []; }
function loadSettings() {
  const s = lsGet(KEY.settings, null);
  return { volume: s && Number.isFinite(+s.volume) ? Math.max(0, Math.min(100, Math.round(+s.volume))) : 80 };
}

const state = {
  tab: 'home',
  routineSeg: 'presets',
  range: loadSharedRange(),
  history: loadArray(KEY.history),
  custom: loadArray(KEY.custom),
  favs: loadArray(KEY.favs),
  yt: loadArray(KEY.yt),
  settings: loadSettings(),
  measureTarget: 'low',
  manual: { low: null, high: null, role: 'low', octBase: 48 },
  builder: null,
  builderView: 'edit',
  confirmDel: null,
};
if (state.range) {
  state.manual.low = state.range.lowMidi;
  state.manual.high = state.range.highMidi;
  state.manual.octBase = state.range.lowMidi >= 60 ? 60 : state.range.lowMidi >= 48 ? 48 : 36;
}
if (state.manual.octBase === 36) state.manual.octBase = 48;

/* ============================================================
   사운드 엔진 (Web Audio: 피아노 톤 · 비프 · 호흡 · 메트로놈 · 사이렌 · 스케일)
   ============================================================ */
function volToGain(v) { return Math.pow(Math.max(0, Math.min(100, v)) / 100, 1.6) * 0.9; }

const Sound = {
  ctx: null, master: null, comp: null, guide: null,
  nodes: new Set(),
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
        this.comp = this.ctx.createDynamicsCompressor();
        this.comp.threshold.value = -20; this.comp.knee.value = 18; this.comp.ratio.value = 4;
        this.comp.attack.value = 0.004; this.comp.release.value = 0.2;
        this.master = this.ctx.createGain();
        this.master.gain.value = volToGain(state.settings.volume);
        this.master.connect(this.comp);
        this.comp.connect(this.ctx.destination);
      } catch (e) { this.ctx = null; return null; }
    }
    if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) { /* noop */ } }
    return this.ctx;
  },
  track(o) { this.nodes.add(o); o.addEventListener('ended', () => this.nodes.delete(o)); },
  haltAll() {
    this.nodes.forEach((o) => { try { o.stop(); } catch (e) { /* already stopped */ } });
    this.nodes.clear();
  },
  setVolume(v) {
    state.settings.volume = Math.max(0, Math.min(100, Math.round(v)));
    lsSet(KEY.settings, state.settings);
    if (this.master) this.master.gain.value = volToGain(state.settings.volume);
  },
  tone(freq, when, dur, level) {
    const ctx = this.ensure(); if (!ctx) return;
    level = level == null ? 1 : level;
    const t0 = Math.max(when || 0, ctx.currentTime + 0.02);
    const out = ctx.createGain(); out.connect(this.master);
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.85 * level), t0 + 0.012);
    out.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.12, dur * 1.12));
    const partials = [[1, 1, 'triangle'], [2, 0.34, 'sine'], [3, 0.14, 'sine'], [4, 0.06, 'sine']];
    partials.forEach((p) => {
      const o = ctx.createOscillator(); o.type = p[2]; o.frequency.value = freq * p[0];
      const g = ctx.createGain(); g.gain.value = p[1];
      o.connect(g); g.connect(out);
      o.start(t0); o.stop(t0 + Math.max(0.15, dur * 1.2) + 0.06);
      this.track(o);
    });
  },
  blip(freq, when, dur, level) {
    const ctx = this.ensure(); if (!ctx) return;
    dur = dur || 0.09; level = level == null ? 0.5 : level;
    const t0 = Math.max(when || 0, ctx.currentTime + 0.01);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.34 * level), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.04);
    this.track(o);
  },
  chime(kind) {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    if (kind === 'done') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.blip(f, t + i * 0.11, 0.5, 0.55));
    } else {
      this.blip(783.99, t, 0.2, 0.5);
      this.blip(1046.5, t + 0.09, 0.26, 0.45);
    }
  },
  stopGuide() {
    if (this.guide) { try { this.guide.stop(); } catch (e) { /* noop */ } this.guide = null; }
    this.haltAll();
  },
  startGuide(item, onInfo) {
    this.stopGuide();
    const ctx = this.ensure(); if (!ctx) return;
    const cfg = AUDIO_CFG[item.audio];
    if (!cfg || cfg.mode === 'none') { if (onInfo) onInfo(null); return; }
    if (cfg.mode === 'breath') this.guide = breathGuide(cfg);
    else if (cfg.mode === 'metronome') this.guide = metroGuide(cfg);
    else if (cfg.mode === 'siren') this.guide = sirenGuide(cfg, onInfo);
    else if (cfg.mode === 'scale') this.guide = scaleGuide(cfg, item, onInfo);
  },
};

function scaleStartMidi() {
  // 내 음역이 있으면 '편한 아래쪽'에서 시작, 없으면 남성 기본 G3(55)
  let m = 55;
  if (state.range) m = state.range.lowMidi + 7;
  return Math.max(43, Math.min(67, m));
}

function breathGuide(cfg) {
  const ctx = Sound.ensure();
  let stopped = false, phase = 'in';
  const timers = [];
  const step = () => {
    if (stopped) return;
    const dur = phase === 'in' ? cfg.inhale : cfg.exhale;
    const t = ctx.currentTime + 0.05;
    if (phase === 'in') { Sound.blip(523.25, t, 0.16, 0.5); Sound.blip(659.25, t + 0.1, 0.2, 0.45); }
    else { Sound.blip(587.33, t, 0.16, 0.5); Sound.blip(440, t + 0.1, 0.24, 0.45); }
    for (let s = 1; s < dur; s++) Sound.blip(phase === 'in' ? 740 : 520, t + s, 0.05, 0.22);
    timers.push(setTimeout(() => { phase = phase === 'in' ? 'out' : 'in'; step(); }, dur * 1000));
  };
  step();
  return { stop() { stopped = true; timers.forEach(clearTimeout); } };
}

function metroGuide(cfg) {
  const ctx = Sound.ensure();
  let stopped = false, beat = 0;
  const timers = [];
  const interval = 60 / cfg.bpm;
  let nextTime = ctx.currentTime + 0.08;
  const tick = () => {
    if (stopped) return;
    const now = ctx.currentTime;
    while (nextTime < now + 0.25) {
      const acc = beat % 4 === 0;
      Sound.blip(acc ? 1318.5 : 987.8, nextTime, 0.05, acc ? 0.5 : 0.3);
      beat++; nextTime += interval;
    }
    timers.push(setTimeout(tick, 90));
  };
  tick();
  return { stop() { stopped = true; timers.forEach(clearTimeout); } };
}

function scaleGuide(cfg, item, onInfo) {
  const ctx = Sound.ensure();
  let stopped = false, cycle = 0;
  const timers = [];
  const startMidi = scaleStartMidi();
  const patMax = Math.max.apply(null, cfg.semis);
  let maxOff = 6;
  if (state.range && state.range.highMidi) maxOff = Math.max(0, Math.min(6, state.range.highMidi - startMidi - patMax));
  const seq = [];
  if (maxOff <= 0) seq.push(0);
  else { for (let i = 0; i <= maxOff; i++) seq.push(i); for (let i = maxOff - 1; i >= 1; i--) seq.push(i); }
  const run = () => {
    if (stopped) return;
    const off = seq[cycle % seq.length];
    const keyMidi = startMidi + off;
    if (onInfo) onInfo({ type: 'scale', note: midiToName(keyMidi), off });
    let t = ctx.currentTime + 0.07;
    cfg.semis.forEach((semi) => {
      Sound.tone(midiToFreq(keyMidi + semi), t, cfg.noteMs / 1000, 0.85);
      t += (cfg.noteMs + 20) / 1000;
    });
    cycle++;
    timers.push(setTimeout(run, cfg.semis.length * (cfg.noteMs + 20) + cfg.restMs));
  };
  run();
  return { stop() { stopped = true; timers.forEach(clearTimeout); } };
}

function sirenGuide(cfg, onInfo) {
  const ctx = Sound.ensure();
  let stopped = false;
  const timers = [];
  const low = scaleStartMidi(), high = low + 12;
  if (onInfo) onInfo({ type: 'siren', dir: cfg.dir });
  const run = () => {
    if (stopped) return;
    const t0 = ctx.currentTime + 0.05;
    const o = ctx.createOscillator(); o.type = 'triangle';
    const g = ctx.createGain();
    const a = cfg.dir === 'down' ? midiToFreq(high) : midiToFreq(low);
    const b = cfg.dir === 'down' ? midiToFreq(low) : midiToFreq(high);
    o.frequency.setValueAtTime(a, t0);
    o.frequency.linearRampToValueAtTime(b, t0 + 2.2);
    o.frequency.linearRampToValueAtTime(a, t0 + 4.4);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.3, t0 + 0.18);
    g.gain.setValueAtTime(0.3, t0 + 4.1);
    g.gain.linearRampToValueAtTime(0.0001, t0 + 4.4);
    o.connect(g); g.connect(Sound.master);
    o.start(t0); o.stop(t0 + 4.5);
    Sound.track(o);
    timers.push(setTimeout(run, 4700));
  };
  run();
  return { stop() { stopped = true; timers.forEach(clearTimeout); } };
}

/* ============================================================
   음정 검출 (YIN) + 마이크 측정
   ============================================================ */
function yinDetect(buf, sr) {
  const n = buf.length, half = n >> 1;
  const minTau = Math.max(2, Math.floor(sr / 1100));
  const maxTau = Math.min(half - 1, Math.floor(sr / 62));
  const diff = new Float32Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    for (let j = 0; j < half; j++) { const d = buf[j] - buf[j + tau]; sum += d * d; }
    diff[tau] = sum;
  }
  const cmndf = new Float32Array(maxTau + 1);
  cmndf[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    running += diff[tau];
    cmndf[tau] = running === 0 ? 1 : (diff[tau] * tau) / running;
  }
  let tauEst = -1;
  for (let tau = minTau; tau < maxTau; tau++) {
    if (cmndf[tau] < 0.15) {
      while (tau + 1 < maxTau && cmndf[tau + 1] < cmndf[tau]) tau++;
      tauEst = tau; break;
    }
  }
  if (tauEst < 0) {
    let best = minTau, bestV = 1;
    for (let tau = minTau; tau < maxTau; tau++) if (cmndf[tau] < bestV) { bestV = cmndf[tau]; best = tau; }
    if (bestV < 0.32) tauEst = best; else return null;
  }
  let better = tauEst;
  if (tauEst > 1 && tauEst < maxTau - 1) {
    const s0 = cmndf[tauEst - 1], s1 = cmndf[tauEst], s2 = cmndf[tauEst + 1];
    const denom = s0 - 2 * s1 + s2;
    if (Math.abs(denom) > 1e-9) better = tauEst + (s0 - s2) / (2 * denom);
  }
  const freq = sr / better;
  if (!isFinite(freq) || freq < 55 || freq > 1100) return null;
  return { freq: freq, conf: 1 - cmndf[tauEst] };
}

const Meas = {
  active: false, stream: null, ctx: null, src: null, an: null, buf: null, raf: 0,
  lastTs: 0, lastFrame: 0, stableMidi: null, stableMs: 0, cooldownUntil: 0, recent: [],
  async start() {
    if (this.active) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      measureMsg('err', '이 브라우저에서는 마이크를 쓸 수 없어요. 아래 ②에서 피아노나 드롭다운으로 직접 골라 주세요.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0;
      src.connect(an);
      this.stream = stream; this.ctx = ctx; this.src = src; this.an = an;
      this.buf = new Float32Array(an.fftSize);
      this.active = true; this.stableMidi = null; this.stableMs = 0; this.recent = []; this.lastFrame = performance.now(); this.lastTs = 0;
      this.loop();
      refreshMeasureUI();
      measureMsg('', '‘아~’ 소리를 1.5초 정도 같은 음으로 길게 내 보세요. 지금은 <b>' + (state.measureTarget === 'low' ? '가장 편한 낮은 음' : '편한 높은 음') + '</b> 차례예요.');
    } catch (err) {
      this.active = false;
      measureMsg('err', '마이크 권한이 없거나 지원되지 않아요. 아래 ②에서 피아노나 드롭다운으로 직접 골라 주세요.');
      refreshMeasureUI();
    }
  },
  stop() {
    this.active = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    try { if (this.stream) this.stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* noop */ }
    try { if (this.ctx && this.ctx.state !== 'closed') this.ctx.close(); } catch (e) { /* noop */ }
    this.stream = null; this.ctx = null; this.src = null; this.an = null;
    refreshMeasureUI();
  },
  resetStability() { this.stableMidi = null; this.stableMs = 0; this.recent = []; },
  handleSilence(text) {
    this.stableMidi = null; this.stableMs = 0; this.recent = [];
    setMeter('–', '', text || '소리를 기다리는 중…', 50, 0);
  },
  loop() {
    if (!this.active) return;
    this.raf = requestAnimationFrame(() => this.loop());
    const now = performance.now();
    if (now - this.lastTs < 42) return;
    const dt = Math.min(250, now - this.lastFrame);
    this.lastFrame = now; this.lastTs = now;
    if (!this.an) return;
    this.an.getFloatTimeDomainData(this.buf);
    let rms = 0;
    for (let i = 0; i < this.buf.length; i++) rms += this.buf[i] * this.buf[i];
    rms = Math.sqrt(rms / this.buf.length);
    if (rms < 0.012) { this.handleSilence(); return; }
    const res = yinDetect(this.buf, this.ctx.sampleRate);
    if (!res) { this.handleSilence('음정을 읽는 중… 조금 더 길게 소리 내 보세요'); return; }
    let midi = freqToMidi(res.freq);
    // 중앙값 스무딩 (최근 5개)
    const last = this.recent.length ? this.recent[this.recent.length - 1] : null;
    if (last != null && Math.abs(midi - last) > 1.6) this.recent = [];
    this.recent.push(midi);
    if (this.recent.length > 5) this.recent.shift();
    const sorted = this.recent.slice().sort((a, b) => a - b);
    midi = sorted[Math.floor(sorted.length / 2)];
    const noteMidi = Math.round(midi);
    const cents = Math.round((midi - noteMidi) * 100);
    const stab = Math.abs(cents) <= 45 && res.conf > 0.55;
    if (stab) {
      if (this.stableMidi == null || Math.abs(midi - this.stableMidi) > 0.65) { this.stableMidi = midi; this.stableMs = 0; }
      else { this.stableMidi = this.stableMidi * 0.85 + midi * 0.15; this.stableMs += dt; }
    } else { this.stableMidi = null; this.stableMs = 0; }
    const pct = Math.min(100, Math.round((this.stableMs / 1500) * 100));
    setMeter(midiToName(noteMidi), noteMidi >= 67 ? 'high' : noteMidi <= 52 ? 'low' : 'mid',
      res.freq.toFixed(1) + ' Hz · ' + (cents >= 0 ? '+' : '') + cents + '¢', 50 + Math.max(-44, Math.min(44, cents)) * 0.95, pct);
    if (this.stableMs >= 1500 && now > this.cooldownUntil) {
      this.cooldownUntil = now + 1200;
      onPitchCaptured(state.measureTarget, noteMidi);
      this.resetStability();
    }
  },
};

function setMeter(note, cls, hzText, needlePct, stabPct) {
  const nEl = $('#meterNote'); if (!nEl) return;
  nEl.textContent = note;
  nEl.className = 'meter-note' + (cls ? ' is-' + cls : '');
  $('#meterHz').textContent = hzText;
  $('#pitchNeedle').style.left = Math.max(6, Math.min(94, needlePct)) + '%';
  $('#stFill').style.width = Math.max(0, Math.min(100, stabPct)) + '%';
  $('#stPct').textContent = Math.max(0, Math.min(100, Math.round(stabPct))) + '%';
}
function measureMsg(kind, html) {
  const el = $('#measureMsg'); if (!el) return;
  if (!html) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  el.className = 'measure-msg' + (kind ? ' ' + kind : '');
  el.innerHTML = html;
}
function refreshMeasureUI() {
  const btn = $('#btnMeasure');
  if (btn) { btn.textContent = Meas.active ? '측정 멈추기' : '마이크 켜고 측정'; btn.classList.toggle('danger', Meas.active); }
  $$('.measure-target button').forEach((b) => b.classList.toggle('is-active', b.dataset.v === state.measureTarget));
}
function onPitchCaptured(target, midi) {
  state.manual[target] = midi;
  try { if (navigator.vibrate) navigator.vibrate(35); } catch (e) { /* noop */ }
  refreshRangeInputs();
  if (target === 'low') {
    state.measureTarget = 'high';
    measureMsg('ok', '최저음 <b>' + midiToName(midi) + '</b> 감지! 이어서 편한 <b>최고음</b>을 길게 내 보세요.');
  } else {
    measureMsg('ok', '최고음 <b>' + midiToName(midi) + '</b> 감지! 아래 <b>음역 저장</b>을 눌러 등록하세요.');
  }
  refreshMeasureUI();
}

/* ============================================================
   기록(히스토리)·통계
   ============================================================ */
function weekStats() {
  const today = todayStr();
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const date = addDays(today, -i);
    const recs = state.history.filter((h) => h.date === date);
    const sec = recs.reduce((a, r) => a + (Number(r.durationSec) || 0), 0);
    const wd = WEEKDAYS[new Date(date + 'T12:00:00').getDay()];
    days.push({ date: date, wd: wd, sec: sec, min: Math.round(sec / 60), count: recs.length, isToday: date === today });
  }
  const totalSec = days.reduce((a, d) => a + d.sec, 0);
  const totalCount = days.reduce((a, d) => a + d.count, 0);
  const hasDay = (ds) => state.history.some((h) => h.date === ds);
  let cursor = today, streak = 0;
  if (!hasDay(today)) cursor = addDays(today, -1);
  while (hasDay(cursor)) { streak++; cursor = addDays(cursor, -1); }
  return { days: days, totalSec: totalSec, totalMin: Math.round(totalSec / 60), totalCount: totalCount, todayDone: hasDay(today), streak: streak };
}

/* ============================================================
   토스트 · 시트
   ============================================================ */
let toastTimer = null;
function toast(msg) {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
function openSheet(inner) {
  $('#sheetRoot').innerHTML = '<div class="sheet-backdrop"><div class="sheet" role="dialog" aria-modal="true">' + inner + '</div></div>';
}
function closeSheet() { $('#sheetRoot').innerHTML = ''; }

/* ============================================================
   페이지: 홈
   ============================================================ */
function favStar(key) {
  const on = state.favs.indexOf(key) >= 0;
  return '<button type="button" class="preset-star' + (on ? ' on' : '') + '" data-act="toggle-fav" data-key="' + esc(key) + '" aria-label="즐겨찾기" aria-pressed="' + on + '">' + (on ? '★' : '☆') + '</button>';
}
function getFavRoutines() {
  const out = [];
  state.favs.forEach((key) => {
    if (typeof key !== 'string') return;
    if (key.indexOf('preset:') === 0) {
      const p = PRESET_MAP[key.slice(7)];
      if (p) out.push({ key: key, type: 'preset', id: p.id, name: p.name, sub: p.sub, blocks: p.blocks, emoji: p.emoji, tint: p.tint });
    } else if (key.indexOf('custom:') === 0) {
      const c = state.custom.find((x) => x.id === key.slice(7));
      if (c) out.push({ key: key, type: 'custom', id: c.id, name: c.name, sub: '내 루틴', blocks: c.blocks, emoji: '⭐', tint: 'accent' });
    }
  });
  return out;
}

/* ===== PWA 앱 설치 (이미 설치된 standalone 모드에서는 자동 숨김) ===== */
const Install = {
  deferred: null,
  dismissed: false,
  isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  },
  isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  },
  canPrompt() { return !!this.deferred; },
  showBanner() { return !this.isStandalone() && !this.dismissed && (!!this.deferred || this.isIOS()); },
  async prompt() {
    if (this.isStandalone()) { toast('이미 앱으로 설치되어 실행 중이에요'); return; }
    if (this.deferred) {
      const ev = this.deferred; this.deferred = null;
      try {
        ev.prompt();
        const choice = await ev.userChoice;
        if (choice && choice.outcome === 'accepted') toast('앱을 설치했어요');
      } catch (e) { /* noop */ }
      if (state.tab === 'home') renderView();
      return;
    }
    if (this.isIOS()) {
      openSheet(
        '<div class="sheet-grip"></div>' +
        '<div class="sheet-head"><h3>홈 화면에 추가하기</h3><button class="icon-btn" type="button" data-act="sheet-close" aria-label="닫기">✕</button></div>' +
        '<div class="sheet-body">' +
          '<p class="small muted" style="line-height:1.6">아이폰·아이패드는 브라우저의 공유 버튼으로 홈 화면에 앱처럼 추가할 수 있어요.</p>' +
          '<ol class="install-steps">' +
            '<li>사파리 아래쪽 <b>공유 버튼</b>(⬆)을 누릅니다.</li>' +
            '<li>목록을 내려 <b>홈 화면에 추가</b>를 고릅니다.</li>' +
            '<li>오른쪽 위 <b>추가</b>를 누르면 홈 화면에 보컬루틴 아이콘이 생겨요.</li>' +
          '</ol>' +
        '</div>' +
        '<div class="sheet-foot"><button class="btn primary block" type="button" data-act="sheet-close">알겠어요</button></div>'
      );
      return;
    }
    toast('브라우저 메뉴(⋮) → 앱 설치 / 홈 화면에 추가를 눌러 주세요');
  },
};
function installBannerHTML() {
  if (!Install.showBanner()) return '';
  const viaPrompt = Install.canPrompt();
  return '<section class="install-banner" aria-label="앱 설치 안내">' +
    '<span class="ib-ic" aria-hidden="true">📲</span>' +
    '<span class="ib-text"><b>' + (viaPrompt ? '앱으로 설치해 바로 열기' : '홈 화면에 추가해 앱처럼 쓰기') + '</b> ' +
      (viaPrompt ? '홈 화면에 아이콘을 만들면 주소를 찾지 않고 한 번에 열려요.' : '사파리 공유(⬆) → 홈 화면에 추가를 누르면 돼요.') + '</span>' +
    '<button class="btn sm primary" type="button" data-act="install-app">' + (viaPrompt ? '앱 설치' : '방법 보기') + '</button>' +
    '<button class="btn sm ghost ib-close" type="button" data-act="install-dismiss" aria-label="설치 안내 닫기">✕</button>' +
  '</section>';
}

function pageHome() {
  const now = new Date();
  const rec = PRESET_MAP[ROTATION[now.getDay()]] || PRESETS[1];
  const ws = weekStats();
  const recTotal = presetSec(rec);
  const maxSec = Math.max(600, Math.max.apply(null, ws.days.map((d) => d.sec)));
  const favs = getFavRoutines();
  const r = state.range;

  const bars = ws.days.map((d) => {
    const h = d.sec > 0 ? Math.max(8, Math.round((d.sec / maxSec) * 100)) : 0;
    return '<div class="wb' + (d.isToday ? ' is-today' : '') + '" title="' + d.min + '분">' +
      '<div class="wb-track"><div class="wb-fill" style="height:' + h + '%"></div></div>' +
      '<span class="wb-lbl">' + d.wd + '</span></div>';
  }).join('');

  const favHTML = favs.length ? (
    '<div class="section-head"><h3>즐겨찾는 루틴</h3><button class="more" data-tab="routines">전체 보기 →</button></div>' +
    '<div class="preset-list">' + favs.map((f) => {
      const total = f.blocks.reduce((a, b) => a + b.sec, 0);
      return '<article class="preset-card"><div class="preset-head">' +
        '<div class="preset-ic ' + f.tint + '">' + f.emoji + '</div>' +
        '<div style="min-width:0;flex:1"><div class="preset-name">' + esc(f.name) + '</div><div class="preset-sub">' + esc(f.sub || '') + '</div></div>' +
        favStar(f.key) + '</div>' +
        '<div class="preset-foot"><span class="preset-steps">' + f.blocks.length + '단계 · ' + durText(total) + '</span>' +
        '<button class="preset-play" data-act="start-fav" data-key="' + esc(f.key) + '">▶ 시작</button></div></article>';
    }).join('') + '</div>'
  ) : '';

  return '<div class="tab-pane">' +
    '<div class="home-greet"><div><h1>오늘의 목소리 루틴</h1>' +
    '<p>' + (now.getMonth() + 1) + '월 ' + now.getDate() + '일 ' + WEEKDAYS[now.getDay()] + '요일 · ' + (ws.todayDone ? '오늘 연습 완료 ✓' : '아직 오늘 연습 전이에요') + '</p></div></div>' +

    '<section class="hero-card" aria-label="오늘의 추천 루틴">' +
      '<span class="hero-kicker">✦ 오늘의 추천</span>' +
      '<h2 class="hero-title">' + esc(rec.name) + '</h2>' +
      '<p class="hero-sub">' + esc(rec.sub) + '</p>' +
      '<div class="hero-chips"><span class="chip">⏱ ' + durText(recTotal) + '</span><span class="chip">' + rec.blocks.length + '단계</span><span class="chip">' + esc(rec.level) + '</span></div>' +
      '<div class="hero-steps">' + rec.blocks.map((b) => '<i style="background:' + blockAccent(ITEM_MAP[b.item].stage) + '"></i>').join('') + '</div>' +
      '<div class="hero-actions">' +
        '<button class="btn white" type="button" data-act="start-preset" data-id="' + rec.id + '">▶ 연습 시작</button>' +
        '<button class="btn ghost" type="button" data-act="open-preset" data-id="' + rec.id + '">단계 미리보기</button>' +
      '</div>' +
    '</section>' +

    '<div class="home-grid">' +
      '<div class="card week-card">' +
        '<div class="week-top">' +
          '<div class="week-streak"><span class="flame">🔥</span> ' + (ws.streak > 0 ? ws.streak + '일 연속' : '오늘부터 시작') + '</div>' +
          '<span class="chip accent">최근 7일 ' + ws.totalMin + '분</span>' +
        '</div>' +
        '<div class="week-bars" role="img" aria-label="최근 7일 연습 기록">' + bars + '</div>' +
        '<div class="week-foot">' + (ws.totalCount ? '최근 7일 동안 <b>' + ws.totalCount + '번</b> 연습했어요.' : '첫 연습을 마치면 여기에 기록이 쌓여요.') + '</div>' +
      '</div>' +

      '<div class="quick-stack">' +
        '<a class="quick-card" href="../vocal/">' +
          '<span class="quick-ic">🎼</span>' +
          '<span class="quick-body"><strong>보컬 연습 악보 열기</strong><span>가사·음정·호흡 악보 · 이 기기에서 같은 값으로 이어져요</span></span>' +
          '<span class="quick-arrow">→</span>' +
        '</a>' +
        '<button type="button" class="quick-card" data-tab="range">' +
          '<span class="quick-ic mint">🎤</span>' +
          '<span class="quick-body"><strong>내 음역 ' + (r ? '<span style="color:var(--mint)">' + esc(r.lowNote) + ' – ' + esc(r.highNote) + '</span>' : '측정·등록') + '</strong>' +
          '<span>' + (r ? esc(r.voiceType) + ' · ' + rangeWidthText(r.lowMidi, r.highMidi) : '마이크로 재 보거나 피아노에서 직접 골라요') + '</span></span>' +
          '<span class="quick-arrow">→</span>' +
        '</button>' +
      '</div>' +
    '</div>' +

    favHTML +
    installBannerHTML() +
    '<div class="section-head"><h3>루틴 프리셋 5종</h3><button class="more" data-tab="routines">모두 보기 →</button></div>' +
    '<div class="preset-list">' + PRESETS.map(presetCardHTML).join('') + '</div>' +
    '<footer class="foot">' + esc(BRAND_CONFIG.appName) + ' v' + esc(BRAND_CONFIG.version) + ' · ' + esc(BRAND_CONFIG.studio) + '<br>연습 도구예요. 통증이나 쉰 목소리가 2주 이상 이어지면 진료를 받으세요.</footer>' +
  '</div>';
}

/* ============================================================
   페이지: 루틴 (프리셋 + 내 루틴)
   ============================================================ */
function presetCardHTML(p) {
  const total = presetSec(p);
  const key = 'preset:' + p.id;
  const fav = state.favs.indexOf(key) >= 0;
  return '<article class="preset-card" data-preset="' + p.id + '">' +
    '<div class="preset-head">' +
      '<div class="preset-ic ' + p.tint + '">' + p.emoji + '</div>' +
      '<div style="min-width:0;flex:1"><div class="preset-name">' + esc(p.name) + '</div><div class="preset-sub">' + esc(p.sub) + '</div></div>' +
      '<button type="button" class="preset-star' + (fav ? ' on' : '') + '" data-act="toggle-fav" data-key="' + key + '" aria-label="' + esc(p.name) + ' 즐겨찾기" aria-pressed="' + fav + '">' + (fav ? '★' : '☆') + '</button>' +
    '</div>' +
    '<div class="preset-meta"><span class="chip">⏱ ' + durText(total) + '</span><span class="chip">' + p.blocks.length + '단계</span><span class="chip">' + esc(p.level) + '</span></div>' +
    '<div class="preset-stages" title="단계 구성">' + p.blocks.map((b) => '<i style="background:' + blockAccent(ITEM_MAP[b.item].stage) + '"></i>').join('') + '</div>' +
    '<div class="preset-foot">' +
      '<span class="preset-steps">' + stageSummary(p) + '</span>' +
      '<div style="display:flex;gap:6px">' +
        '<button class="btn sm ghost" type="button" data-act="open-preset" data-id="' + p.id + '">보기</button>' +
        '<button class="preset-play" type="button" data-act="start-preset" data-id="' + p.id + '">▶ 시작</button>' +
      '</div>' +
    '</div>' +
  '</article>';
}
function stageSummary(p) {
  if (p && p.flow) return p.flow;
  const blocks = (p && p.blocks) || [];
  const first = blocks.length && ITEM_MAP[blocks[0].item] ? ITEM_MAP[blocks[0].item].stage : null;
  const last = blocks.length && ITEM_MAP[blocks[blocks.length - 1].item] ? ITEM_MAP[blocks[blocks.length - 1].item].stage : null;
  if (!first || !last) return '';
  if (first === last) return STAGES[first].short + ' 중심';
  return STAGES[first].short + ' → ' + STAGES[last].short;
}

function customCardHTML(c) {
  const total = c.blocks.reduce((a, b) => a + b.sec, 0);
  const key = 'custom:' + c.id;
  const fav = state.favs.indexOf(key) >= 0;
  const confirmed = state.confirmDel === c.id;
  return '<article class="custom-card" data-custom="' + esc(c.id) + '">' +
    '<div class="custom-top">' +
      '<div class="preset-ic accent">🧩</div>' +
      '<div style="min-width:0;flex:1"><div class="custom-name">' + esc(c.name) + '</div>' +
      '<div class="custom-sub">' + c.blocks.length + '단계 · ' + durText(total) + ' · ' + fmtDate(c.updatedAt || c.createdAt || Date.now()) + ' 저장</div></div>' +
      favStar(key) +
    '</div>' +
    '<div class="preset-stages">' + c.blocks.map((b) => '<i style="background:' + blockAccent(ITEM_MAP[b.item] ? ITEM_MAP[b.item].stage : 'breath') + '"></i>').join('') + '</div>' +
    '<div class="custom-acts">' +
      '<button class="btn primary sm" type="button" data-act="start-custom" data-id="' + esc(c.id) + '">▶ 시작</button>' +
      '<button class="btn ghost sm" type="button" data-act="edit-custom" data-id="' + esc(c.id) + '">수정</button>' +
      '<button class="btn ' + (confirmed ? 'danger' : 'ghost') + ' sm" type="button" data-act="del-custom" data-id="' + esc(c.id) + '">' + (confirmed ? '정말 삭제?' : '삭제') + '</button>' +
    '</div>' +
  '</article>';
}

function pageRoutines() {
  const seg = state.routineSeg;
  const presets = '<div class="preset-list">' + PRESETS.map(presetCardHTML).join('') + '</div>' +
    '<p class="tiny" style="margin-top:12px;line-height:1.55">대부분 프리셋은 복식호흡 → 허밍 → 립·텅트릴 → 스케일 → 쿨다운 5가지 구성 순서로 짜여 있어요. 쿨다운 프리셋은 쿨다운 항목으로 시작해 복식호흡으로 마무리해요. 카드를 누르면 단계별 안내를 미리 볼 수 있어요.</p>';
  const customs = '<div class="custom-toolbar">' +
      '<span class="small muted">마이크 안내를 원하는 항목만 골라 내 루틴을 만들어 보세요.</span>' +
      '<button class="btn primary sm" type="button" data-act="new-custom">＋ 새 루틴</button>' +
    '</div>' +
    (state.custom.length
      ? '<div class="custom-list">' + state.custom.map(customCardHTML).join('') + '</div>'
      : '<div class="empty"><span class="emo">🧩</span><strong>아직 만든 루틴이 없어요</strong><p>항목을 추가하고 순서·시간을 바꿔 나만의 루틴을 저장해 보세요. 프리셋을 복사해서 시작해도 좋아요.</p><button class="btn primary sm" type="button" data-act="new-custom">첫 루틴 만들기</button></div>');
  return '<div class="tab-pane">' +
    '<div class="seg" role="tablist">' +
      '<button type="button" role="tab" class="' + (seg === 'presets' ? 'is-active' : '') + '" data-act="routine-seg" data-seg="presets">프리셋 5종</button>' +
      '<button type="button" role="tab" class="' + (seg === 'custom' ? 'is-active' : '') + '" data-act="routine-seg" data-seg="custom">내 루틴</button>' +
    '</div>' +
    (seg === 'presets' ? presets : customs) +
    '<footer class="foot">' + esc(BRAND_CONFIG.appName) + ' v' + esc(BRAND_CONFIG.version) + ' · ' + esc(BRAND_CONFIG.studio) + '</footer>' +
  '</div>';
}

/* ---- 프리셋 상세 시트 ---- */
function openPresetSheet(id) {
  const p = PRESET_MAP[id]; if (!p) return;
  const total = presetSec(p);
  const key = 'preset:' + p.id;
  const fav = state.favs.indexOf(key) >= 0;
  const steps = p.blocks.map((b, i) => {
    const it = ITEM_MAP[b.item]; if (!it) return '';
    const st = STAGES[it.stage];
    return '<div class="dstep"><span class="dstep-idx">' + (i + 1) + '</span>' +
      '<div class="dstep-body"><div class="dstep-title">' + esc(it.title) +
      '<span class="stage-tag" style="color:' + st.color + '"><i></i>' + st.label + '</span></div>' +
      '<div class="dstep-guide">' + esc(it.guide) + '</div></div>' +
      '<span class="dstep-sec">' + durText(b.sec) + '</span></div>';
  }).join('');
  openSheet(
    '<div class="sheet-grip"></div>' +
    '<div class="sheet-head"><h3>' + esc(p.name) + '</h3><button class="icon-btn" type="button" data-act="sheet-close" aria-label="닫기">✕</button></div>' +
    '<div class="sheet-body">' +
      '<p class="small muted" style="line-height:1.55">' + esc(p.sub) + '</p>' +
      '<div class="preset-meta" style="margin-top:10px"><span class="chip">⏱ ' + durText(total) + '</span><span class="chip">' + p.blocks.length + '단계</span><span class="chip">' + esc(p.level) + '</span>' +
        '<button class="chip ' + (fav ? 'amber' : '') + '" type="button" data-act="toggle-fav" data-key="' + key + '">' + (fav ? '★ 즐겨찾기' : '☆ 즐겨찾기') + '</button></div>' +
      '<div class="detail-steps">' + steps + '</div>' +
    '</div>' +
    '<div class="sheet-foot">' +
      '<button class="btn ghost" type="button" data-act="copy-preset" data-id="' + p.id + '">내 루틴으로 복사</button>' +
      '<button class="btn primary" type="button" data-act="start-preset" data-id="' + p.id + '">▶ 이 루틴 시작</button>' +
    '</div>'
  );
}

/* ---- 내 루틴 빌더 ---- */
function openBuilder(builder) {
  state.builder = builder;
  state.builderView = 'edit';
  renderBuilderSheet();
}
function newBuilderFromPreset(p) {
  openBuilder({ id: null, name: p.name + ' (내 루틴)', blocks: p.blocks.map((b) => ({ item: b.item, sec: b.sec })) });
}
function builderTotal(b) { return b.blocks.reduce((a, x) => a + x.sec, 0); }

function renderBuilderSheet() {
  const b = state.builder; if (!b) return;
  const sc = $('.sheet-body') ? $('.sheet-body').scrollTop : 0;
  if (state.builderView === 'pick') {
    const groups = STAGE_ORDER.map((st) => {
      const list = ITEMS.filter((it) => it.stage === st);
      return '<div class="pick-stage"><h4><span class="dot" style="color:' + STAGES[st].color + '"></span>' + STAGES[st].label + '</h4>' +
        list.map((it) =>
          '<button type="button" class="pick-item" data-act="builder-add-item" data-id="' + it.id + '">' +
            '<span style="min-width:0;flex:1"><strong>' + esc(it.title) + '</strong><span>' + esc(it.guide) + '</span></span>' +
            '<span class="pick-add">＋</span></button>'
        ).join('') + '</div>';
    }).join('');
    openSheet(
      '<div class="sheet-grip"></div>' +
      '<div class="sheet-head"><button class="icon-btn" type="button" data-act="builder-view" data-view="edit" aria-label="뒤로">←</button><h3>항목 추가</h3><button class="icon-btn" type="button" data-act="builder-view" data-view="edit" aria-label="닫기">✓</button></div>' +
      '<div class="sheet-body">' + groups + '</div>' +
      '<div class="sheet-foot"><button class="btn primary" type="button" data-act="builder-view" data-view="edit">편집으로 돌아가기 (' + b.blocks.length + '개)</button></div>'
    );
  } else {
    const rows = b.blocks.length ? b.blocks.map((x, i) => {
      const it = ITEM_MAP[x.item]; if (!it) return '';
      const st = STAGES[it.stage];
      return '<div class="bitem" data-idx="' + i + '">' +
        '<div class="bitem-order">' +
          '<button type="button" class="ord-btn" data-act="builder-move" data-idx="' + i + '" data-dir="-1" aria-label="위로"' + (i === 0 ? ' disabled' : '') + '>▲</button>' +
          '<button type="button" class="ord-btn" data-act="builder-move" data-idx="' + i + '" data-dir="1" aria-label="아래로"' + (i === b.blocks.length - 1 ? ' disabled' : '') + '>▼</button>' +
        '</div>' +
        '<div class="bitem-body"><div class="bitem-title">' + esc(it.title) +
          '<span class="stage-tag" style="color:' + st.color + '"><i></i>' + st.short + '</span></div></div>' +
        '<div class="bitem-sec">' +
          '<button type="button" class="sec-btn" data-act="builder-sec" data-idx="' + i + '" data-delta="-15" aria-label="15초 줄이기">−</button>' +
          '<span class="sec-val">' + durText(x.sec) + '</span>' +
          '<button type="button" class="sec-btn" data-act="builder-sec" data-idx="' + i + '" data-delta="15" aria-label="15초 늘리기">＋</button>' +
        '</div>' +
        '<button type="button" class="bitem-del" data-act="builder-del" data-idx="' + i + '" aria-label="삭제">✕</button>' +
      '</div>';
    }).join('') : '<div class="empty" style="padding:22px 14px"><span class="emo">＋</span><strong>아직 항목이 없어요</strong><p>아래 <b>항목 추가</b>에서 운동을 골라 담아 보세요.</p></div>';
    openSheet(
      '<div class="sheet-grip"></div>' +
      '<div class="sheet-head"><h3>' + (b.id ? '내 루틴 수정' : '새 루틴 만들기') + '</h3><button class="icon-btn" type="button" data-act="builder-close" aria-label="닫기">✕</button></div>' +
      '<div class="sheet-body">' +
        '<input id="bName" class="builder-name" type="text" maxlength="30" placeholder="루틴 이름 (예: 아침 5분)" value="' + esc(b.name) + '" aria-label="루틴 이름" />' +
        '<div class="builder-list">' + rows + '</div>' +
        '<button type="button" class="btn ghost block" style="margin-top:9px" data-act="builder-view" data-view="pick">＋ 항목 추가</button>' +
        '<div class="builder-total"><span>총 시간 · ' + b.blocks.length + '단계</span><span>' + durText(builderTotal(b)) + '</span></div>' +
      '</div>' +
      '<div class="sheet-foot">' +
        '<button class="btn ghost" type="button" data-act="builder-close">취소</button>' +
        '<button class="btn primary" type="button" data-act="builder-save">저장</button>' +
      '</div>'
    );
  }
  const nb = $('.sheet-body'); if (nb) nb.scrollTop = sc;
}

/* ============================================================
   페이지: 내 음역
   ============================================================ */
const OCTAVES = [
  { label: 'C2–B2', base: 36, top: 47 },
  { label: 'C3–B3', base: 48, top: 59 },
  { label: 'C4–B4', base: 60, top: 71 },
  { label: 'C5–C6', base: 72, top: 84 },
];
const RANGE_MIN = 36, RANGE_MAX = 84; // C2 ~ C6

function noteOptionsHTML(sel) {
  let h = '<option value="">선택</option>';
  for (let m = RANGE_MAX; m >= RANGE_MIN; m--) {
    h += '<option value="' + m + '"' + (sel === m ? ' selected' : '') + '>' + midiToName(m) + ' · ' + noteFreqText(m) + '</option>';
  }
  return h;
}

function rangeTrackHTML(r) {
  let ticks = '';
  [36, 48, 60, 72, 84].forEach((m) => {
    const left = ((m - RANGE_MIN) / (RANGE_MAX - RANGE_MIN)) * 100;
    ticks += '<span class="tick' + (m === RANGE_MAX ? ' end' : '') + '" style="left:' + left + '%"><span>' + midiToName(m) + '</span></span>';
  });
  let seg = '', marks = '';
  if (r) {
    const l = ((r.lowMidi - RANGE_MIN) / (RANGE_MAX - RANGE_MIN)) * 100;
    const w = ((r.highMidi - r.lowMidi) / (RANGE_MAX - RANGE_MIN)) * 100;
    seg = '<span class="seg-hi" style="left:' + l + '%;width:' + w + '%"></span>';
    marks = '<span class="mark" style="left:' + l + '%"></span><span class="mark" style="left:' + (l + w) + '%"></span>';
  }
  return '<div class="range-track">' + ticks + seg + marks + '</div>';
}

function pianoHTML() {
  const man = state.manual;
  const oct = OCTAVES.find((o) => o.base === man.octBase) || OCTAVES[1];
  const whites = [0, 2, 4, 5, 7, 9, 11];
  if (oct.base === 72) whites.push(12); // C5–C6 구간은 마지막 C6까지
  let html = '';
  whites.forEach((semi) => {
    const m = oct.base + semi;
    const cls = ['wkey'];
    if (man.low === m) cls.push('has-low');
    if (man.high === m) cls.push('has-high');
    html += '<button type="button" class="' + cls.join(' ') + '" data-note="' + m + '" aria-label="' + midiToName(m) + ' 건반">' + midiToName(m) + '</button>';
  });
  whites.forEach((semi, i) => {
    if (i >= whites.length - 1) return;
    if ([0, 2, 5, 7, 9].indexOf(semi) < 0) return; // C D F G A 뒤에만 검은 건반
    const m = oct.base + semi + 1;
    const cls = ['bkey'];
    if (man.low === m) cls.push('has-low');
    if (man.high === m) cls.push('has-high');
    const left = ((i + 1) / whites.length) * 100;
    html += '<button type="button" class="' + cls.join(' ') + '" style="left:' + left + '%" data-note="' + m + '" aria-label="' + midiToName(m) + ' 건반">' + midiToName(m) + '</button>';
  });
  return html;
}

function previewState() {
  const { low, high } = state.manual;
  if (low == null || high == null) return { ok: false, text: (low != null ? '최저음 ' + midiToName(low) + ' 선택됨 · ' : '') + (high != null ? '최고음 ' + midiToName(high) + ' 선택됨 · ' : '') + '최저음과 최고음을 모두 골라 주세요.' };
  if (low >= high) return { ok: false, text: '최저음이 최고음보다 높아요. 다시 골라 주세요.' };
  if (high - low < 5) return { ok: false, text: '음역 폭이 너무 좁아요(5반음 미만). 최저·최고음을 다시 확인해 주세요.' };
  const vt = classifyVoice(low, high);
  const same = state.range && state.range.lowMidi === low && state.range.highMidi === high;
  return { ok: true, text: midiToName(low) + ' – ' + midiToName(high) + ' · ' + vt + ' · ' + rangeWidthText(low, high) + (same ? ' · 저장됨 ✓' : ' · 저장 전') };
}

function pageRange() {
  const r = state.range;
  const man = state.manual;
  const heroTop = r ?
    '<div class="range-hero-top">' +
      '<div><div class="tiny">내 음역</div><div class="range-notes"><span class="lo">' + esc(r.lowNote) + '</span><span class="dash">–</span><span class="hi">' + esc(r.highNote) + '</span></div></div>' +
      '<div style="text-align:right"><span class="chip accent">' + esc(r.voiceType) + '</span><div class="tiny" style="margin-top:5px">' + fmtDate(r.updatedAt) + ' 등록 · ' + rangeWidthText(r.lowMidi, r.highMidi) + '</div></div>' +
    '</div>' + rangeTrackHTML(r) +
    '<div class="share-note">✓ 연습 악보와 자동 공유 중 <span class="muted" style="font-weight:600">· 악보의 추천 키에 바로 쓰여요</span></div>'
    :
    '<div class="range-hero-top"><div><div class="tiny">내 음역</div><div class="range-notes"><span class="lo" style="color:var(--ink-faint)">–</span><span class="dash">–</span><span class="hi" style="color:var(--ink-faint)">–</span></div></div><span class="chip">미등록</span></div>' +
    rangeTrackHTML(null) +
    '<p class="range-empty">아직 내 음역을 등록하지 않았어요. 마이크로 재 보거나 피아노 건반에서 직접 골라 등록해 보세요. 등록하면 연습 악보(<b>가사·음정</b>)의 추천 키에 자동으로 쓰여요.</p>';

  const pv = previewState();
  return '<div class="tab-pane">' +
    '<div class="card range-hero">' + heroTop + '</div>' +
    '<div class="range-grid">' +
      // 1. 마이크 측정
      '<section class="card">' +
        '<h3 class="rcard-title"><span class="n">1</span>마이크로 측정</h3>' +
        '<p class="rcard-desc">편한 ‘아~’ 소리를 내면 음정을 읽어요. 1.5초 이상 같은 음이 안정되면 자동으로 잡아요. 마이크 소리는 기기 밖으로 나가지 않아요.</p>' +
        '<div class="measure-target">' +
          '<button type="button" class="' + (state.measureTarget === 'low' ? 'is-active' : '') + '" data-act="measure-target" data-v="low">최저음 측정</button>' +
          '<button type="button" class="' + (state.measureTarget === 'high' ? 'is-active' : '') + '" data-act="measure-target" data-v="high">최고음 측정</button>' +
        '</div>' +
        '<div class="meter-box">' +
          '<div class="meter-note" id="meterNote">–</div>' +
          '<div class="meter-hz" id="meterHz">마이크를 켜고 소리 내 보세요</div>' +
          '<div class="pitch-bar"><span class="zone"></span><span class="center"></span><span class="needle" id="pitchNeedle"></span></div>' +
          '<div class="stability"><div class="st-bar"><div class="st-fill" id="stFill"></div></div><div class="st-lbl"><span>안정도</span><span id="stPct">0%</span></div></div>' +
        '</div>' +
        '<div class="measure-actions"><button class="btn primary" id="btnMeasure" type="button" data-act="measure-toggle">마이크 켜고 측정</button></div>' +
        '<div class="measure-msg" id="measureMsg" hidden></div>' +
      '</section>' +

      // 2. 직접 선택
      '<section class="card span-2">' +
        '<h3 class="rcard-title"><span class="n">2</span>직접 선택</h3>' +
        '<p class="rcard-desc">드롭다운에서 고르거나, 피아노 건반을 눌러 소리를 들으며 최저음·최고음으로 지정해요.</p>' +
        '<div class="manual-row">' +
          '<div class="field"><label for="selLow">최저음</label><select id="selLow" aria-label="최저음">' + noteOptionsHTML(man.low) + '</select></div>' +
          '<div class="field"><label for="selHigh">최고음</label><select id="selHigh" aria-label="최고음">' + noteOptionsHTML(man.high) + '</select></div>' +
        '</div>' +
        '<div class="manual-role">' +
          '<button type="button" class="' + (man.role === 'low' ? 'is-active' : '') + '" data-act="manual-role" data-v="low">건반 → 최저음</button>' +
          '<button type="button" class="' + (man.role === 'high' ? 'is-active' : '') + '" data-act="manual-role" data-v="high">건반 → 최고음</button>' +
        '</div>' +
        '<div class="oct-row">' + OCTAVES.map((o) => '<button type="button" class="' + (man.octBase === o.base ? 'is-active' : '') + '" data-act="set-oct" data-v="' + o.base + '">' + o.label + '</button>').join('') + '</div>' +
        '<div class="piano" id="piano" role="group" aria-label="피아노 건반">' + pianoHTML() + '</div>' +
        '<div class="range-save-row">' +
          '<span class="small" id="previewLine" style="font-weight:700;color:' + (pv.ok ? 'var(--ink)' : 'var(--ink-dim)') + '">' + esc(pv.text) + '</span>' +
          '<button class="btn primary" id="btnSaveRange" type="button" data-act="save-range"' + (pv.ok ? '' : ' disabled') + '>음역 저장</button>' +
        '</div>' +
        (r ? '<button class="btn ghost sm" type="button" data-act="clear-range" style="margin-top:9px">등록 해제</button>' : '') +
      '</section>' +
    '</div>' +
    '<footer class="foot">' + esc(BRAND_CONFIG.appName) + ' v' + esc(BRAND_CONFIG.version) + ' · ' + esc(BRAND_CONFIG.studio) + '<br>음역 유형은 가까운 유형을 알려 주는 참고용이에요.</footer>' +
  '</div>';
}

function refreshRangeInputs() {
  const man = state.manual;
  const sLow = $('#selLow'), sHigh = $('#selHigh');
  if (sLow) sLow.value = man.low == null ? '' : String(man.low);
  if (sHigh) sHigh.value = man.high == null ? '' : String(man.high);
  const pno = $('#piano'); if (pno) pno.innerHTML = pianoHTML();
  $$('.manual-role button').forEach((b) => b.classList.toggle('is-active', b.dataset.v === man.role));
  $$('.oct-row button').forEach((b) => b.classList.toggle('is-active', Number(b.dataset.v) === man.octBase));
  const pv = previewState();
  const line = $('#previewLine');
  if (line) { line.textContent = pv.text; line.style.color = pv.ok ? 'var(--ink)' : 'var(--ink-dim)'; }
  const btn = $('#btnSaveRange'); if (btn) btn.disabled = !pv.ok;
}

function saveRange() {
  const { low, high } = state.manual;
  if (low == null || high == null) { toast('최저음과 최고음을 모두 골라 주세요'); return; }
  if (low >= high || high - low < 5) { toast('최저음과 최고음을 다시 확인해 주세요'); return; }
  const range = {
    lowMidi: low, highMidi: high,
    lowNote: midiToName(low), highNote: midiToName(high),
    voiceType: classifyVoice(low, high),
    updatedAt: new Date().toISOString(),
  };
  try { localStorage.setItem(KEY.range, JSON.stringify(range)); } catch (e) { toast('저장 공간을 쓸 수 없어요'); return; }
  state.range = range;
  Meas.stop();
  measureMsg('ok', '음역을 저장했어요. 연습 악보의 추천 키에 자동으로 반영돼요.');
  renderAppbar(); renderView();
  toast('음역 저장 완료 · 연습 악보와 공유돼요');
}
function clearRange() {
  try { localStorage.removeItem(KEY.range); } catch (e) { /* noop */ }
  state.range = null;
  renderAppbar(); renderView();
  toast('음역 등록을 해제했어요');
}

/* ============================================================
   페이지: 영상(유튜브)
   ============================================================ */
const YT_SEARCHES = [
  { emoji: '🔥', label: '보컬 워밍업 10분', q: '보컬 워밍업 10분' },
  { emoji: '🫁', label: '복식호흡 연습', q: '복식호흡 보컬 연습' },
  { emoji: '💋', label: '립트릴', q: '립트릴 보컬 연습' },
  { emoji: '👅', label: '텅트릴', q: '텅트릴 발성 연습' },
  { emoji: '🎵', label: '허밍 발성', q: '허밍 발성 연습' },
  { emoji: '🥤', label: '빨대 발성', q: '빨대 발성 연습' },
  { emoji: '🪜', label: '5음계 스케일', q: '보컬 5음계 스케일 연습' },
  { emoji: '🎼', label: '아르페지오', q: '보컬 아르페지오 연습' },
  { emoji: '🚀', label: '고음 뚫기', q: '고음 뚫는 법 발성 연습' },
  { emoji: '🌙', label: '보컬 쿨다운', q: '보컬 쿨다운' },
  { emoji: '🎤', label: '노래방 전 워밍업', q: '노래방 가기 전 워밍업 발성' },
  { emoji: '🎧', label: '남자 키 스케일', q: '남자 키 보컬 스케일 연습' },
];
function ytSearchUrl(q) { return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q); }
function parseYtId(s) {
  if (!s) return null;
  s = String(s).trim();
  const m = s.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  return null;
}
function pageVideos() {
  const tiles = YT_SEARCHES.map((s) =>
    '<a class="yt-tile" href="' + ytSearchUrl(s.q) + '" target="_blank" rel="noopener">' +
      '<span class="ic">' + s.emoji + '</span><span style="min-width:0"><strong>' + esc(s.label) + '</strong><small>YouTube 검색 ↗</small></span></a>'
  ).join('');
  const list = state.yt.length ? state.yt.map((y) => {
    const title = y.title || ('유튜브 영상 ' + y.vid);
    return '<div class="yt-card" data-yt="' + esc(y.id) + '">' +
      '<a class="yt-thumb" href="' + esc(y.url) + '" target="_blank" rel="noopener" aria-label="' + esc(title) + ' 열기">' +
        '<span class="play"><svg viewBox="0 0 24 24" width="14" height="14" fill="#fff"><path d="M7 4.8v14.4L19.5 12z"/></svg></span></a>' +
      '<div class="yt-info"><a class="yt-info-link" href="' + esc(y.url) + '" target="_blank" rel="noopener"><strong>' + esc(title) + '</strong></a>' +
        '<small>' + (y.author ? esc(y.author) + ' · ' : '') + '내 즐겨찾기</small>' +
        '<a class="yt-open" href="' + esc(y.url) + '" target="_blank" rel="noopener">YouTube에서 열기 ↗</a></div>' +
      '<button type="button" class="yt-del" data-act="yt-del" data-id="' + esc(y.id) + '" aria-label="즐겨찾기에서 삭제">✕</button>' +
    '</div>';
  }).join('') : '<div class="empty"><span class="emo">📺</span><strong>저장한 영상이 없어요</strong><p>자주 보는 유튜브 영상 링크를 붙여넣어 저장해 두세요. 앱을 설치하면 유튜브의 공유 버튼으로도 바로 저장할 수 있어요.</p></div>';

  return '<div class="tab-pane">' +
    '<div class="home-greet" style="margin-bottom:8px"><div><h1 style="font-size:23px">영상으로 연습</h1><p>검색으로 바로 찾거나, 자주 보는 유튜브 영상을 저장해 둬요.</p></div></div>' +
    '<div class="section-head" style="margin-top:12px"><h3>추천 검색</h3><span class="tiny">YouTube 앱/웹으로 열려요</span></div>' +
    '<div class="search-grid">' + tiles + '</div>' +
    '<div class="section-head" style="margin-top:22px"><h3>내 즐겨찾는 영상 ' + (state.yt.length ? '<span class="chip accent" style="margin-left:4px">' + state.yt.length + '</span>' : '') + '</h3></div>' +
    '<div class="card" style="padding:14px">' +
      '<div class="yt-form">' +
        '<input id="ytUrl" type="url" inputmode="url" autocomplete="off" placeholder="유튜브 링크 붙여넣기 (youtu.be / watch / shorts)" aria-label="유튜브 링크" />' +
        '<div class="row"><input id="ytTitle" type="text" maxlength="80" autocomplete="off" placeholder="제목 (선택 — 비워 두면 영상 ID로 표시)" aria-label="영상 제목" />' +
        '<button class="btn primary" type="button" data-act="yt-add" style="flex:0 0 auto">＋ 저장</button></div>' +
      '</div>' +
    '</div>' +
    '<div class="yt-list">' + list + '</div>' +
    '<footer class="foot">' + esc(BRAND_CONFIG.appName) + ' v' + esc(BRAND_CONFIG.version) + ' · ' + esc(BRAND_CONFIG.studio) + '<br>유튜브 재생은 외부 앱에서 열려요. 키를 바꾼 영상은 내장 피아노로 연습해 보세요.</footer>' +
  '</div>';
}

function addYtFavorite() {
  const urlEl = $('#ytUrl'), titleEl = $('#ytTitle');
  const raw = urlEl ? urlEl.value.trim() : '';
  if (!raw) { toast('유튜브 링크를 붙여넣어 주세요'); return; }
  const vid = parseYtId(raw);
  if (!vid) { toast('유튜브 링크를 확인해 주세요'); return; }
  if (state.yt.some((y) => y.vid === vid)) { toast('이미 저장된 영상이에요'); return; }
  const entry = { id: 'y' + uid(), vid: vid, title: titleEl ? titleEl.value.trim() : '', author: '', url: 'https://www.youtube.com/watch?v=' + vid, addedAt: Date.now() };
  state.yt.unshift(entry);
  lsSet(KEY.yt, state.yt);
  renderView();
  toast('영상 즐겨찾기에 저장했어요');
}
function delYtFavorite(id) {
  state.yt = state.yt.filter((y) => y.id !== id);
  lsSet(KEY.yt, state.yt);
  renderView();
  toast('즐겨찾기에서 삭제했어요');
}

/* ============================================================
   세션(진행) 타이머
   ============================================================ */
const RING_C = 2 * Math.PI * 104; // 653.45...
const Sess = {
  blocks: [], rawBlocks: [], name: '', source: '', idx: 0, results: [],
  running: false, paused: false, finished: false,
  elapsedMs: 0, stepRemainMs: 0, stepTotalMs: 0, lastTs: 0, timer: null, startedAt: 0,
};
let wakeLock = null;

function sessionEls() {
  return {
    root: $('#session'), main: $('#sessionMain'), done: $('#sessionDone'), endbar: $('#sesEndBar'),
    name: $('#sesName'), count: $('#sesCount'), wake: $('#wakePill'), steps: $('#sesSteps'),
    stage: $('#sesStage'), title: $('#sesStepTitle'), guide: $('#sesGuide'), ring: $('#ringFg'),
    orb: $('#breathOrb'), time: $('#sesTime'), phase: $('#sesPhase'), live: $('#sesLive'), tip: $('#sesTip'),
    pause: $('#btnPause'), icoPause: $('#icoPause'), icoPlay: $('#icoPlay'), pauseLabel: $('#pauseLabel'),
    vol: $('#sesVol'), volVal: $('#sesVolVal'), video: $('#sesVideoLink'), next: $('#sesNext'),
  };
}
function normalizeBlocks(blocks) {
  const out = [];
  (blocks || []).forEach((b) => { const it = ITEM_MAP[b.item]; if (it) out.push({ id: it.id, sec: Math.max(5, Math.round(+b.sec || it.sec)) }); });
  return out;
}
function startRoutine(name, blocks, source) {
  const nb = normalizeBlocks(blocks);
  if (!nb.length) { toast('항목이 없어요'); return; }
  closeSheet();
  if (state.tab === 'range') Meas.stop();
  clearInterval(Sess.timer);
  Sound.stopGuide(); Sound.haltAll();
  Sess.blocks = nb; Sess.rawBlocks = blocks.map((b) => ({ item: b.item, sec: b.sec }));
  Sess.name = name || '보컬 루틴'; Sess.source = source || 'preset';
  Sess.idx = 0; Sess.results = []; Sess.elapsedMs = 0;
  const first = ITEM_MAP[nb[0].id];
  Sess.stepTotalMs = nb[0].sec * 1000; Sess.stepRemainMs = Sess.stepTotalMs;
  Sess.running = true; Sess.paused = false; Sess.finished = false;
  Sess.startedAt = Date.now(); Sess.lastTs = performance.now();

  const e = sessionEls();
  e.root.hidden = false; e.main.hidden = false; e.done.hidden = true; e.endbar.hidden = true;
  e.root.classList.remove('is-paused');
  document.body.style.overflow = 'hidden';
  e.name.textContent = Sess.name;
  e.vol.value = state.settings.volume; e.volVal.textContent = state.settings.volume;
  buildStepBars();
  renderSessionStep();
  updatePauseUI();
  Sound.ensure();
  requestWakeLock();
  startStepAudio(first);
  updateSessionTickUI();
  Sess.timer = setInterval(sessionTick, 100);
  try { e.root.scrollTop = 0; } catch (err) { /* noop */ }
}
function buildStepBars() {
  const e = sessionEls();
  e.steps.innerHTML = Sess.blocks.map(() => '<i></i>').join('');
  const bars = Array.from(e.steps.children);
  Sess.blocks.forEach((b, i) => {
    const res = Sess.results[i];
    bars[i].className = i < Sess.idx ? (res === 'skip' ? 'skip' : 'done') : (i === Sess.idx && !Sess.finished ? 'cur' : '');
  });
}
function currentItem() { return ITEM_MAP[Sess.blocks[Sess.idx] ? Sess.blocks[Sess.idx].id : ''] || null; }
function renderSessionStep() {
  const e = sessionEls();
  const b = Sess.blocks[Sess.idx]; if (!b) return;
  const it = ITEM_MAP[b.id]; const st = STAGES[it.stage];
  e.stage.className = 'ses-stage s-' + it.stage;
  e.stage.innerHTML = '<i></i>' + st.label;
  e.title.textContent = it.title;
  e.guide.textContent = it.guide;
  e.tip.textContent = it.tip ? 'TIP · ' + it.tip : '';
  e.count.textContent = (Sess.idx + 1) + ' / ' + Sess.blocks.length + ' 단계 · ' + durText(b.sec);
  e.live.innerHTML = '';
  e.video.href = ytSearchUrl(it.video || (it.title + ' 보컬 연습'));
  const nx = Sess.blocks[Sess.idx + 1];
  e.next.textContent = nx ? '다음 · ' + (ITEM_MAP[nx.id] ? ITEM_MAP[nx.id].title : '') + ' (' + durText(nx.sec) + ')' : '마지막 단계예요';
  const cfg = AUDIO_CFG[it.audio];
  const isBreath = !!(cfg && cfg.mode === 'breath');
  e.root.classList.toggle('is-breath', isBreath);
  if (cfg && cfg.mode === 'metronome') e.live.innerHTML = '<span class="note-pill">♩ ' + cfg.bpm + ' BPM</span>';
  else if (cfg && cfg.mode === 'siren') e.live.innerHTML = '<span class="note-pill">' + (cfg.dir === 'down' ? '높은 음 → 낮은 음' : '낮은 음 → 높은 음') + '</span>';
  else if (cfg && cfg.mode === 'scale') e.live.innerHTML = '<span class="note-pill">♪ 준비 중…</span>';
  e.orb.style.transform = 'scale(0.8)';
  buildStepBars();
}
function startStepAudio(it) {
  if (!it || Sess.paused) return;
  Sound.startGuide(it, (info) => {
    const e = sessionEls();
    if (!e.live) return;
    if (!info) { return; }
    if (info.type === 'scale') {
      e.live.innerHTML = '<span class="note-pill">♪ ' + info.note + (info.off ? ' · +' + info.off + '반음' : '') + '</span>';
    } else if (info.type === 'siren') {
      e.live.innerHTML = '<span class="note-pill">' + (info.dir === 'down' ? '높은 음 → 낮은 음' : '낮은 음 → 높은 음') + '</span>';
    }
  });
}
function sessionTick() {
  if (!Sess.running || Sess.paused || Sess.finished) return;
  const now = performance.now();
  const dt = Math.max(0, now - Sess.lastTs);
  Sess.lastTs = now;
  Sess.elapsedMs += dt;
  Sess.stepRemainMs -= dt;
  if (Sess.stepRemainMs <= 0) {
    Sess.results[Sess.idx] = 'done';
    advanceStep(true);
    return;
  }
  updateSessionTickUI();
}
function updateSessionTickUI() {
  const e = sessionEls();
  const b = Sess.blocks[Sess.idx]; if (!b) return;
  const it = ITEM_MAP[b.id];
  const remainSec = Math.max(0, Sess.stepRemainMs / 1000);
  e.time.textContent = mmss(remainSec);
  const frac = Sess.stepTotalMs > 0 ? Math.max(0, Math.min(1, Sess.stepRemainMs / Sess.stepTotalMs)) : 0;
  e.ring.style.strokeDashoffset = String(RING_C * (1 - frac));
  const cfg = AUDIO_CFG[it.audio];
  if (cfg && cfg.mode === 'breath') {
    const cycle = (cfg.inhale + cfg.exhale) * 1000;
    const pos = ((Sess.stepTotalMs - Sess.stepRemainMs) % cycle + cycle) % cycle;
    if (Sess.paused) { e.phase.textContent = '일시정지'; return; }
    if (pos < cfg.inhale * 1000) {
      const left = Math.ceil((cfg.inhale * 1000 - pos) / 1000);
      e.phase.textContent = '들이쉬세요 ' + left;
      const t = pos / (cfg.inhale * 1000);
      e.orb.style.transform = 'scale(' + (0.78 + 0.42 * t).toFixed(3) + ')';
    } else {
      const t = (pos - cfg.inhale * 1000) / (cfg.exhale * 1000);
      const left = Math.ceil((cfg.exhale * 1000 - (pos - cfg.inhale * 1000)) / 1000);
      e.phase.textContent = '내쉬세요 ' + left;
      e.orb.style.transform = 'scale(' + (1.2 - 0.42 * t).toFixed(3) + ')';
    }
  } else {
    e.phase.textContent = Sess.paused ? '일시정지' : '남은 시간';
  }
}
function advanceStep(withChime) {
  if (Sess.finished) return;
  Sess.idx++;
  if (Sess.idx >= Sess.blocks.length) { finishSession(true); return; }
  const b = Sess.blocks[Sess.idx];
  Sess.stepTotalMs = b.sec * 1000; Sess.stepRemainMs = Sess.stepTotalMs;
  Sess.lastTs = performance.now();
  renderSessionStep();
  updatePauseUI();
  startStepAudio(ITEM_MAP[b.id]);
  updateSessionTickUI();
  if (withChime) Sound.chime('step');
}
function togglePause() {
  if (Sess.finished || !Sess.running) return;
  Sess.paused = !Sess.paused;
  if (Sess.paused) {
    Sound.stopGuide();
  } else {
    Sess.lastTs = performance.now();
    startStepAudio(currentItem());
  }
  updatePauseUI();
  updateSessionTickUI();
}
function updatePauseUI() {
  const e = sessionEls();
  e.root.classList.toggle('is-paused', Sess.paused);
  // SVG는 hidden IDL 프로퍼티가 없으므로 속성으로 직접 바꿔요
  if (Sess.paused) { e.icoPause.setAttribute('hidden', ''); e.icoPlay.removeAttribute('hidden'); }
  else { e.icoPause.removeAttribute('hidden'); e.icoPlay.setAttribute('hidden', ''); }
  e.pauseLabel.textContent = Sess.paused ? '계속하기' : '일시정지';
  e.pause.setAttribute('aria-label', Sess.paused ? '계속하기' : '일시정지');
}
function skipStep() {
  if (Sess.finished || !Sess.running) return;
  Sess.results[Sess.idx] = 'skip';
  advanceStep();
}
function nextStepManual() {
  if (Sess.finished || !Sess.running) return;
  Sess.results[Sess.idx] = 'done';
  advanceStep();
}
function finishSession(natural) {
  if (Sess.finished) return;
  Sess.finished = true; Sess.running = false;
  clearInterval(Sess.timer); Sess.timer = null;
  Sound.stopGuide(); Sound.haltAll();
  if (natural) Sound.chime('done');
  releaseWakeLock();
  const e = sessionEls();
  e.endbar.hidden = true;
  const totalSec = Math.max(0, Math.round(Sess.elapsedMs / 1000));
  const stepsDone = Sess.results.filter((r) => r === 'done').length;
  const stepsSkipped = Sess.results.filter((r) => r === 'skip').length;
  const recorded = (natural || totalSec >= 20);
  if (recorded) {
    const rec = {
      id: 'h' + uid(), date: todayStr(), ts: new Date().toISOString(), name: Sess.name, source: Sess.source,
      durationSec: totalSec, stepsDone: stepsDone, stepsSkipped: stepsSkipped, stepsTotal: Sess.blocks.length,
    };
    state.history.push(rec);
    if (state.history.length > 200) state.history = state.history.slice(-200);
    lsSet(KEY.history, state.history);
  }
  showDone(natural, totalSec, stepsDone, stepsSkipped, recorded);
}
function showDone(natural, totalSec, stepsDone, stepsSkipped, recorded) {
  const e = sessionEls();
  const ws = weekStats();
  const rows = Sess.blocks.map((b, i) => {
    const it = ITEM_MAP[b.id]; const res = Sess.results[i];
    const lbl = res === 'done' ? '완료' : res === 'skip' ? '건너뜀' : '남음';
    const cls = res === 'done' ? 'done' : res === 'skip' ? 'skip' : 'none';
    return '<div class="done-step"><span>' + esc(it ? it.title : b.id) + '</span><span class="st ' + cls + '">' + lbl + '</span></div>';
  }).join('');
  e.done.innerHTML =
    '<div class="done-emo">' + (natural ? '🎉' : '👏') + '</div>' +
    '<div class="done-title">' + (natural ? '오늘의 루틴 완료!' : '여기까지 했어요') + '</div>' +
    '<div class="done-sub">' + esc(Sess.name) + ' · ' + durText(totalSec) + (recorded ? '' : ' · 20초 미만은 기록에 남기지 않아요') + '</div>' +
    (recorded && ws.streak > 0 ? '<div class="done-streak">🔥 ' + ws.streak + '일 연속 연습 중</div>' : '') +
    '<div class="done-stats">' +
      '<div class="done-stat"><b>' + stepsDone + '</b><span>완료 단계</span></div>' +
      '<div class="done-stat"><b>' + stepsSkipped + '</b><span>건너뜀</span></div>' +
      '<div class="done-stat"><b>' + durText(totalSec) + '</b><span>연습 시간</span></div>' +
    '</div>' +
    '<div class="done-steps">' + rows + '</div>' +
    '<div class="done-actions">' +
      '<button class="btn ghost" type="button" data-act="done-again">↻ 한 번 더</button>' +
      '<button class="btn primary" type="button" data-act="done-close">확인</button>' +
    '</div>';
  e.main.hidden = true;
  e.endbar.hidden = true;
  e.done.hidden = false;
}
function closeSession() {
  const e = sessionEls();
  e.root.hidden = true; e.main.hidden = false; e.done.hidden = true; e.endbar.hidden = true;
  e.root.classList.remove('is-paused', 'is-breath');
  document.body.style.overflow = '';
  clearInterval(Sess.timer); Sess.timer = null;
  Sound.stopGuide(); Sound.haltAll();
  releaseWakeLock();
  Sess.finished = true; Sess.running = false;
  renderAppbar(); renderView();
}
async function requestWakeLock() {
  const pill = $('#wakePill');
  try {
    if (navigator.wakeLock && navigator.wakeLock.request) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { /* 다음 가시 전환 때 다시 요청 */ });
      if (pill) pill.hidden = false;
    }
  } catch (e) { wakeLock = null; if (pill) pill.hidden = true; }
}
function releaseWakeLock() {
  try { if (wakeLock && wakeLock.release) wakeLock.release(); } catch (e) { /* noop */ }
  wakeLock = null;
  const pill = $('#wakePill'); if (pill) pill.hidden = true;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !$('#session').hidden && Sess.running && !Sess.paused && !Sess.finished && !wakeLock) requestWakeLock();
});

/* ============================================================
   탭 · 앱바 · 렌더
   ============================================================ */
function renderAppbar() {
  const bn = document.getElementById('brandName'); if (bn) bn.textContent = BRAND_CONFIG.appName;
  const bt = document.getElementById('brandTag'); if (bt) bt.textContent = BRAND_CONFIG.tagline;
  document.title = BRAND_CONFIG.appName + ' — ' + BRAND_CONFIG.tagline;
  const chip = document.getElementById('rangeChip');
  if (chip) {
    chip.innerHTML = state.range
      ? '<span aria-hidden="true">🎙</span> <b>' + esc(state.range.lowNote) + '–' + esc(state.range.highNote) + '</b>'
      : '<span aria-hidden="true">🎙</span> 음역 등록';
  }
  $$('.tab-btn').forEach((b) => {
    const on = b.dataset.tab === state.tab;
    b.classList.toggle('is-active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
}
function renderView() {
  const view = document.getElementById('view');
  if (!view) return;
  if (state.tab === 'home') view.innerHTML = pageHome();
  else if (state.tab === 'routines') view.innerHTML = pageRoutines();
  else if (state.tab === 'range') { view.innerHTML = pageRange(); refreshRangeInputs(); refreshMeasureUI(); }
  else if (state.tab === 'videos') view.innerHTML = pageVideos();
}

function switchTab(tab) {
  if (['home', 'routines', 'range', 'videos'].indexOf(tab) < 0) return;
  if (state.tab === 'range' && tab !== 'range') Meas.stop();
  const same = state.tab === tab;
  state.tab = tab;
  closeSheet();
  renderAppbar(); renderView();
  if (!same) window.scrollTo(0, 0);
  else window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ============================================================
   이벤트 (문서 위임)
   ============================================================ */
function toggleFav(key) {
  const i = state.favs.indexOf(key);
  let added;
  if (i >= 0) { state.favs.splice(i, 1); added = false; }
  else { state.favs.push(key); added = true; }
  lsSet(KEY.favs, state.favs);
  renderView();
  if (key.indexOf('preset:') === 0 && $('#sheetRoot').children.length) openPresetSheet(key.slice(7));
  toast(added ? '즐겨찾기에 추가했어요' : '즐겨찾기에서 뺐어요');
}
function assignManual(midi) {
  const man = state.manual;
  man[man.role] = midi;
  if (man.role === 'low' && man.high == null) man.role = 'high';
  refreshRangeInputs();
}
function flashKey(el) {
  const cls = el.classList.contains('bkey') ? 'bplay' : 'wplay';
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 220);
}
function handleAction(act, el) {
  switch (act) {
    case 'routine-seg': state.routineSeg = el.dataset.seg; renderView(); break;
    case 'install-app': Install.prompt(); break;
    case 'install-dismiss': Install.dismissed = true; renderView(); break;
    case 'open-preset': openPresetSheet(el.dataset.id); break;
    case 'start-preset': { const p = PRESET_MAP[el.dataset.id]; if (p) startRoutine(p.name, p.blocks, 'preset:' + p.id); break; }
    case 'start-fav': {
      const key = el.dataset.key;
      if (key.indexOf('preset:') === 0) { const p = PRESET_MAP[key.slice(7)]; if (p) startRoutine(p.name, p.blocks, key); }
      else if (key.indexOf('custom:') === 0) { const c = state.custom.find((x) => x.id === key.slice(7)); if (c) startRoutine(c.name, c.blocks, key); }
      break;
    }
    case 'toggle-fav': toggleFav(el.dataset.key); break;
    case 'copy-preset': { const p = PRESET_MAP[el.dataset.id]; if (p) newBuilderFromPreset(p); break; }
    case 'new-custom': openBuilder({ id: null, name: '내 루틴 ' + (state.custom.length + 1), blocks: [] }); break;
    case 'edit-custom': { const c = state.custom.find((x) => x.id === el.dataset.id); if (c) openBuilder({ id: c.id, name: c.name, blocks: c.blocks.map((b) => ({ item: b.item, sec: b.sec })) }); break; }
    case 'del-custom': {
      const id = el.dataset.id;
      if (state.confirmDel === id) {
        state.custom = state.custom.filter((c) => c.id !== id);
        state.favs = state.favs.filter((k) => k !== 'custom:' + id);
        lsSet(KEY.custom, state.custom); lsSet(KEY.favs, state.favs);
        state.confirmDel = null; renderView(); toast('루틴을 삭제했어요');
      } else {
        state.confirmDel = id; renderView();
        setTimeout(() => { if (state.confirmDel === id) { state.confirmDel = null; if (state.tab === 'routines') renderView(); } }, 3000);
      }
      break;
    }
    case 'start-custom': { const c = state.custom.find((x) => x.id === el.dataset.id); if (c) startRoutine(c.name, c.blocks, 'custom:' + c.id); break; }
    case 'builder-view': state.builderView = el.dataset.view; renderBuilderSheet(); break;
    case 'builder-close': state.builder = null; closeSheet(); break;
    case 'builder-add-item': {
      if (!state.builder) break;
      const it = ITEM_MAP[el.dataset.id]; if (!it) break;
      state.builder.blocks.push({ item: it.id, sec: it.sec });
      renderBuilderSheet(); toast(it.title + ' 추가');
      break;
    }
    case 'builder-move': {
      const b = state.builder; if (!b) break;
      const i = Number(el.dataset.idx), d = Number(el.dataset.dir), j = i + d;
      if (j < 0 || j >= b.blocks.length) break;
      const tmp = b.blocks[i]; b.blocks[i] = b.blocks[j]; b.blocks[j] = tmp;
      renderBuilderSheet();
      break;
    }
    case 'builder-sec': {
      const b = state.builder; if (!b) break;
      const i = Number(el.dataset.idx), delta = Number(el.dataset.delta);
      const x = b.blocks[i]; if (!x) break;
      x.sec = Math.max(15, Math.min(300, x.sec + delta));
      renderBuilderSheet();
      break;
    }
    case 'builder-del': {
      const b = state.builder; if (!b) break;
      b.blocks.splice(Number(el.dataset.idx), 1);
      renderBuilderSheet();
      break;
    }
    case 'builder-save': {
      const b = state.builder; if (!b) break;
      const name = (b.name || '').trim() || '내 루틴';
      if (!b.blocks.length) { toast('항목을 하나 이상 추가해 주세요'); break; }
      const blocks = b.blocks.map((x) => ({ item: x.item, sec: x.sec }));
      if (b.id) {
        const i = state.custom.findIndex((c) => c.id === b.id);
        if (i >= 0) state.custom[i] = Object.assign({}, state.custom[i], { name: name, blocks: blocks, updatedAt: Date.now() });
      } else {
        state.custom.unshift({ id: 'c' + uid(), name: name, blocks: blocks, createdAt: Date.now(), updatedAt: Date.now() });
      }
      lsSet(KEY.custom, state.custom);
      state.builder = null; closeSheet();
      state.routineSeg = 'custom';
      if (state.tab !== 'routines') { state.tab = 'routines'; }
      renderAppbar(); renderView();
      toast('내 루틴에 저장했어요');
      break;
    }
    case 'sheet-close': closeSheet(); break;
    // ---- 음역
    case 'measure-target': {
      state.measureTarget = el.dataset.v;
      Meas.resetStability();
      refreshMeasureUI();
      if (Meas.active) measureMsg('', '지금은 <b>' + (state.measureTarget === 'low' ? '가장 편한 낮은 음' : '편한 높은 음') + '</b> 차례예요. 1.5초 이상 같은 음으로 길게 내 보세요.');
      break;
    }
    case 'measure-toggle': if (Meas.active) Meas.stop(); else Meas.start(); break;
    case 'manual-role': state.manual.role = el.dataset.v; refreshRangeInputs(); break;
    case 'set-oct': state.manual.octBase = Number(el.dataset.v); refreshRangeInputs(); break;
    case 'save-range': saveRange(); break;
    case 'clear-range': clearRange(); break;
    // ---- 영상
    case 'yt-add': addYtFavorite(); break;
    case 'yt-del': delYtFavorite(el.dataset.id); break;
    // ---- 세션
    case 'done-close': closeSession(); break;
    case 'done-again': { const name = Sess.name, raw = Sess.rawBlocks.slice(), src = Sess.source; closeSession(); startRoutine(name, raw, src); break; }
    default: break;
  }
}

document.addEventListener('click', (e) => {
  if (e.target && e.target.classList && e.target.classList.contains('sheet-backdrop')) { closeSheet(); return; }
  const tabEl = e.target.closest('[data-tab]');
  if (tabEl) { e.preventDefault(); switchTab(tabEl.dataset.tab); return; }
  const noteEl = e.target.closest('.piano [data-note]');
  if (noteEl) {
    const midi = Number(noteEl.dataset.note);
    Sound.ensure();
    Sound.tone(midiToFreq(midi), 0, 0.55, 0.8);
    assignManual(midi);
    flashKey(noteEl);
    return;
  }
  const actEl = e.target.closest('[data-act]');
  if (actEl) { handleAction(actEl.dataset.act, actEl); return; }
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'selLow') { state.manual.low = e.target.value === '' ? null : Number(e.target.value); refreshRangeInputs(); }
  else if (e.target.id === 'selHigh') { state.manual.high = e.target.value === '' ? null : Number(e.target.value); refreshRangeInputs(); }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'bName' && state.builder) { state.builder.name = e.target.value; }
  else if (e.target.id === 'sesVol') {
    Sound.ensure(); Sound.setVolume(Number(e.target.value));
    const vv = $('#sesVolVal'); if (vv) vv.textContent = String(state.settings.volume);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if ($('#sheetRoot').children.length) closeSheet(); }
  if (e.key === 'Enter' && e.target && e.target.id === 'ytUrl') { e.preventDefault(); addYtFavorite(); }
});

/* 세션 버튼 */
function bindSessionButtons() {
  $('#btnEndSession').addEventListener('click', () => {
    if (Sess.finished) { closeSession(); return; }
    const bar = $('#sesEndBar');
    bar.hidden = !bar.hidden;
  });
  $('#btnKeep').addEventListener('click', () => { $('#sesEndBar').hidden = true; });
  $('#btnEndNow').addEventListener('click', () => {
    $('#sesEndBar').hidden = true;
    if (Sess.elapsedMs < 15000 && !Sess.results.some((r) => r === 'done' || r === 'skip')) { closeSession(); return; }
    finishSession(false);
  });
  $('#btnPause').addEventListener('click', togglePause);
  $('#btnSkip').addEventListener('click', skipStep);
  $('#btnNext').addEventListener('click', nextStepManual);
  const sv = $('#sesVol');
  if (sv) { sv.value = state.settings.volume; $('#sesVolVal').textContent = String(state.settings.volume); }
}

/* ============================================================
   공유(Share Target) 링크 처리 · 초기화
   ============================================================ */
function handleShareParams() {
  try {
    const qs = new URLSearchParams(location.search);
    const raw = (qs.get('url') || '') + ' ' + (qs.get('text') || '') + ' ' + (qs.get('title') || '');
    if (!raw.trim()) return;
    const vid = parseYtId(raw);
    if (vid) {
      state.tab = 'videos';
      setTimeout(() => {
        const u = $('#ytUrl'); if (u) { u.value = 'https://www.youtube.com/watch?v=' + vid; u.scrollIntoView({ block: 'center' }); }
      }, 30);
      try { history.replaceState({}, '', location.pathname); } catch (e) { /* noop */ }
    }
  } catch (e) { /* noop */ }
}

function init() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    Install.deferred = e;
    if (state.tab === 'home') renderView();
  });
  window.addEventListener('appinstalled', () => {
    Install.deferred = null;
    toast('앱을 설치했어요');
    if (state.tab === 'home') renderView();
  });
  renderAppbar();
  handleShareParams();
  renderView();
  bindSessionButtons();
  window.addEventListener('storage', (e) => {
    if (e.key === KEY.range) { state.range = loadSharedRange(); renderAppbar(); if (state.tab === 'home' || state.tab === 'routines' || state.tab === 'range') renderView(); }
  });
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
  }
}

/* 테스트·점검용 공개 핸들 (앱 동작에는 영향 없음) */
window.VocalRoutine = {
  version: BRAND_CONFIG.version,
  brand: BRAND_CONFIG,
  state: state,
  PRESETS: PRESETS, ITEMS: ITEMS, STAGES: STAGES, AUDIO_CFG: AUDIO_CFG,
  Sess: Sess, Sound: Sound, Meas: Meas, Install: Install,
  classifyVoice: classifyVoice, midiToName: midiToName, nameToMidi: nameToMidi,
  weekStats: weekStats, presetSec: presetSec,
  saveRange: saveRange, startRoutine: startRoutine,
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
