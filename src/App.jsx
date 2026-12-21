import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Building2, RefreshCw, Lock, ChevronRight, AlertTriangle, BarChart3, Home,
  Palette, Check, Delete, ArrowUpRight, ArrowDownRight, Minus, List, Sparkles,
  TrendingUp, Activity, Calendar, Clock, Crown, Layers, ShieldCheck, Flame, X,
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, Cell, AreaChart, Area, LineChart, Line,
  PieChart, Pie, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts';

/* ★ 비밀번호 & 허용 IP 직접 관리 */
const MASTER_PASSWORD = '821125';
const ALLOWED_IPS = { '115.136.113.62': '사장님 환영합니다.' };
const PW_SESSION_KEY = 'dearspoon_pw_ok_v2';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const WEEKDAY_ORDER = [
  { idx: 1, label: '월' }, { idx: 2, label: '화' }, { idx: 3, label: '수' },
  { idx: 4, label: '목' }, { idx: 5, label: '금' }, { idx: 6, label: '토' }, { idx: 0, label: '일' },
];

const THEMES = {
  obsidian: {
    id: 'obsidian', label: '옵시디언', desc: '블랙 · 골드', isDark: true, meta: '#07080B',
    swBg: '#0B0D12', swAc: '#F59E0B', acHex: '#F59E0B', popHex: '#141824', tipHex: '#141824', tipTxt: '#F8FAFC',
    page: 'bg-[#07080B] text-slate-50 ds-grid-dark', header: 'bg-[#07080B]/90 border-white/[0.08]',
    card: 'bg-[#10131B]/95 backdrop-blur-xl border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_18px_40px_-22px_rgba(0,0,0,0.85)]',
    welcome: 'bg-gradient-to-br from-[#171C29] via-[#10131C] to-[#1B141E] border-white/[0.11] shadow-2xl',
    titleGrad: 'from-amber-200 via-amber-400 to-orange-400',
    pill: 'bg-amber-500/15 border-amber-400/30 text-amber-300',
    sub: 'bg-white/[0.06]', subHov: 'hover:bg-white/[0.1]', muted: 'text-slate-400', div: 'border-white/[0.08]',
    navBox: 'bg-white/[0.05] border-white/[0.08]', navOn: 'bg-white text-slate-950 shadow-sm',
    btn: 'bg-white/[0.06] border-white/[0.1] text-slate-200 hover:bg-white/[0.12]',
    popBorder: 'border-white/[0.15] text-white',
    grid: 'rgba(255,255,255,0.06)', ax: '#CBD5E1', axSub: '#64748B',
    g1: 'rgba(245,158,11,0.16)', g2: 'rgba(59,130,246,0.14)',
  },
  porcelain: {
    id: 'porcelain', label: '포슬린', desc: '클린 화이트', isDark: false, meta: '#F3F5F8',
    swBg: '#FFFFFF', swAc: '#2563EB', acHex: '#2563EB', popHex: '#FFFFFF', tipHex: '#FFFFFF', tipTxt: '#0F172A',
    page: 'bg-[#F3F5F8] text-slate-900 ds-grid-light', header: 'bg-[#F3F5F8]/90 border-black/[0.06]',
    card: 'bg-white backdrop-blur-xl border border-slate-900/[0.06] shadow-[0_8px_28px_-14px_rgba(15,23,42,0.1)]',
    welcome: 'bg-gradient-to-br from-white via-[#FBFDFE] to-[#EEF5FF] border-slate-900/[0.07] shadow-lg shadow-blue-500/5',
    titleGrad: 'from-slate-900 via-blue-700 to-indigo-600',
    pill: 'bg-blue-50 border-blue-200 text-blue-700',
    sub: 'bg-slate-100', subHov: 'hover:bg-slate-200/80', muted: 'text-slate-500', div: 'border-slate-100',
    navBox: 'bg-white border-black/[0.06] shadow-sm', navOn: 'bg-slate-900 text-white shadow-sm',
    btn: 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm',
    popBorder: 'border-slate-200 text-slate-900',
    grid: 'rgba(15,23,42,0.07)', ax: '#334155', axSub: '#94A3B8',
    g1: 'rgba(59,130,246,0.13)', g2: 'rgba(16,185,129,0.09)',
  },
  midnight: {
    id: 'midnight', label: '미드나잇', desc: '네이비 · 사파이어', isDark: true, meta: '#060B18',
    swBg: '#0D1730', swAc: '#38BDF8', acHex: '#38BDF8', popHex: '#0E1934', tipHex: '#0E1934', tipTxt: '#F1F5F9',
    page: 'bg-[#060B18] text-slate-100 ds-grid-dark', header: 'bg-[#060B18]/90 border-sky-200/[0.08]',
    card: 'bg-[#0C1428]/95 backdrop-blur-xl border border-sky-200/[0.09] shadow-[inset_0_1px_0_rgba(186,230,253,0.07),0_18px_42px_-20px_rgba(2,6,23,0.9)]',
    welcome: 'bg-gradient-to-br from-[#101C3A] via-[#0B142B] to-[#121633] border-sky-300/[0.16] shadow-2xl',
    titleGrad: 'from-sky-200 via-cyan-300 to-blue-400',
    pill: 'bg-sky-500/15 border-sky-400/30 text-sky-300',
    sub: 'bg-sky-200/[0.07]', subHov: 'hover:bg-sky-200/[0.12]', muted: 'text-slate-400', div: 'border-sky-200/[0.08]',
    navBox: 'bg-sky-200/[0.06] border-sky-200/[0.1]', navOn: 'bg-sky-400 text-slate-950 shadow-sm',
    btn: 'bg-sky-200/[0.07] border-sky-200/[0.12] text-sky-100 hover:bg-sky-200/[0.14]',
    popBorder: 'border-sky-300/[0.2] text-white',
    grid: 'rgba(186,230,253,0.07)', ax: '#CBD5E1', axSub: '#64748B',
    g1: 'rgba(56,189,248,0.18)', g2: 'rgba(99,102,241,0.16)',
  },
  forest: {
    id: 'forest', label: '포레스트', desc: '딥 그린 · 민트', isDark: true, meta: '#06110E',
    swBg: '#0B201A', swAc: '#34D399', acHex: '#34D399', popHex: '#0D231C', tipHex: '#0D231C', tipTxt: '#ECFDF5',
    page: 'bg-[#06110E] text-emerald-50 ds-grid-dark', header: 'bg-[#06110E]/90 border-emerald-200/[0.08]',
    card: 'bg-[#0B1B16]/95 backdrop-blur-xl border border-emerald-200/[0.09] shadow-[inset_0_1px_0_rgba(167,243,208,0.07),0_18px_42px_-20px_rgba(0,0,0,0.88)]',
    welcome: 'bg-gradient-to-br from-[#0F261F] via-[#0A1A15] to-[#12201A] border-emerald-300/[0.16] shadow-2xl',
    titleGrad: 'from-emerald-200 via-teal-300 to-amber-200',
    pill: 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300',
    sub: 'bg-emerald-200/[0.07]', subHov: 'hover:bg-emerald-200/[0.12]', muted: 'text-emerald-100/60', div: 'border-emerald-200/[0.08]',
    navBox: 'bg-emerald-200/[0.06] border-emerald-200/[0.1]', navOn: 'bg-emerald-400 text-emerald-950 shadow-sm',
    btn: 'bg-emerald-200/[0.07] border-emerald-200/[0.12] text-emerald-100 hover:bg-emerald-200/[0.14]',
    popBorder: 'border-emerald-300/[0.2] text-emerald-50',
    grid: 'rgba(167,243,208,0.07)', ax: '#D1FAE5', axSub: '#6EE7B7',
    g1: 'rgba(16,185,129,0.18)', g2: 'rgba(245,158,11,0.12)',
  },
  espresso: {
    id: 'espresso', label: '에스프레소', desc: '브라운 · 골드', isDark: true, meta: '#120D0A',
    swBg: '#231812', swAc: '#FBBF24', acHex: '#FBBF24', popHex: '#231914', tipHex: '#231914', tipTxt: '#FAF5F0',
    page: 'bg-[#120D0A] text-[#FAF5F0] ds-grid-dark', header: 'bg-[#120D0A]/90 border-amber-200/[0.09]',
    card: 'bg-[#1B1410]/95 backdrop-blur-xl border border-amber-200/[0.09] shadow-[inset_0_1px_0_rgba(253,230,138,0.07),0_18px_42px_-20px_rgba(0,0,0,0.88)]',
    welcome: 'bg-gradient-to-br from-[#271C15] via-[#1B1410] to-[#241612] border-amber-300/[0.17] shadow-2xl',
    titleGrad: 'from-amber-100 via-amber-300 to-orange-400',
    pill: 'bg-amber-500/15 border-amber-400/30 text-amber-200',
    sub: 'bg-amber-100/[0.07]', subHov: 'hover:bg-amber-100/[0.12]', muted: 'text-stone-400', div: 'border-amber-200/[0.08]',
    navBox: 'bg-amber-100/[0.06] border-amber-200/[0.1]', navOn: 'bg-amber-300 text-stone-950 shadow-sm',
    btn: 'bg-amber-100/[0.07] border-amber-200/[0.12] text-amber-100 hover:bg-amber-100/[0.14]',
    popBorder: 'border-amber-300/[0.2] text-stone-100',
    grid: 'rgba(253,230,138,0.07)', ax: '#E7E5E4', axSub: '#A8A29E',
    g1: 'rgba(251,191,36,0.17)', g2: 'rgba(234,88,12,0.13)',
  },
  champagne: {
    id: 'champagne', label: '샴페인', desc: '아이보리 · 로즈', isDark: false, meta: '#FAF7F2',
    swBg: '#FDF6EC', swAc: '#E11D48', acHex: '#E11D48', popHex: '#FFFDF9', tipHex: '#FFFDF9', tipTxt: '#1C1917',
    page: 'bg-[#FAF7F2] text-stone-900 ds-grid-light', header: 'bg-[#FAF7F2]/90 border-stone-900/[0.06]',
    card: 'bg-[#FFFDF9] backdrop-blur-xl border border-stone-900/[0.06] shadow-[0_8px_28px_-14px_rgba(120,53,15,0.12)]',
    welcome: 'bg-gradient-to-br from-[#FFFDF9] via-[#FFF8F2] to-[#FFF0F3] border-rose-900/[0.08] shadow-lg shadow-rose-500/5',
    titleGrad: 'from-stone-900 via-rose-600 to-amber-600',
    pill: 'bg-rose-50 border-rose-200 text-rose-700',
    sub: 'bg-stone-100', subHov: 'hover:bg-stone-200/80', muted: 'text-stone-500', div: 'border-stone-200/70',
    navBox: 'bg-[#FFFDF9] border-stone-900/[0.06] shadow-sm', navOn: 'bg-stone-900 text-amber-50 shadow-sm',
    btn: 'bg-[#FFFDF9] border-stone-200 text-stone-700 hover:bg-stone-50 shadow-sm',
    popBorder: 'border-stone-200 text-stone-900',
    grid: 'rgba(28,25,23,0.07)', ax: '#44403C', axSub: '#A8A29E',
    g1: 'rgba(244,63,94,0.11)', g2: 'rgba(245,158,11,0.12)',
  },
};
const THEME_LIST = Object.values(THEMES);

const STORE_META = {
  all: { id: 'all', name: '전체 매장 합산', short: '전체 합산', color: '#3B82F6', sec: '#06B6D4', grad: 'from-blue-500 via-indigo-500 to-cyan-400', tag: 'TOTAL', holi: '통합 집계' },
  solsot_yeoksam: { id: 'solsot_yeoksam', name: '솔솥 역삼점', short: '솔솥 역삼', color: '#F59E0B', sec: '#EA580C', grad: 'from-amber-400 via-amber-500 to-orange-500', tag: 'YEOKSAM', holi: '연중무휴' },
  solsot_gfc: { id: 'solsot_gfc', name: '솔솥 GFC점', short: '솔솥 GFC', color: '#10B981', sec: '#14B8A6', grad: 'from-emerald-400 via-emerald-500 to-teal-500', tag: 'GFC', holi: '일요일 휴무' },
  goteat_seolleung: { id: 'goteat_seolleung', name: '갓잇 선릉점', short: '갓잇 선릉', color: '#FF5C38', sec: '#F43F5E', grad: 'from-orange-500 via-rose-500 to-pink-500', tag: 'SEOLLEUNG', holi: '연중무휴' },
};
const STORE_IDS = ['solsot_yeoksam', 'solsot_gfc', 'goteat_seolleung'];

const makeInitStore = (id, closedWeekdays = []) => ({
  name: STORE_META[id].name, shortName: STORE_META[id].short, connected: false,
  todaySales: 0, unpaidSales: 0, expectedSales: 0, monthSales: 0, monthExpectedSales: 0,
  monthDailyAvgSales: 0, activeDays: 0, prevWeekSales: 0, closedWeekdays,
  isClosedToday: false, dailySupported: true, dailySales: [], debugReason: '',
});
const INITIAL_STORES = {
  solsot_yeoksam: makeInitStore('solsot_yeoksam', []),
  solsot_gfc: makeInitStore('solsot_gfc', [0]),
  goteat_seolleung: makeInitStore('goteat_seolleung', []),
};

const getKstNow = () => {
  const n = new Date();
  return new Date(n.getTime() + n.getTimezoneOffset() * 60000 + 9 * 3600000);
};
const fmtDate = (d) => `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
const fmtClock = (d) => [d.getHours(), d.getMinutes(), d.getSeconds()].map((v) => String(v).padStart(2, '0')).join(':');
const fmtWon = (v) => `${Math.round(Number(v || 0)).toLocaleString('ko-KR')}원`;
const fmtMan = (v) => {
  const n = Number(v || 0);
  if (n <= 0) return '-';
  if (n >= 1000000) return `${Math.round(n / 10000)}만`;
  if (n >= 10000) return `${(n / 10000).toFixed(1)}만`;
  return `${Math.round(n / 1000)}천`;
};
const fmtAxis = (v) => (Number(v || 0) >= 10000 ? `${Math.round(v / 10000)}만` : `${v || 0}`);
const calcGrowth = (cur, prev) => {
  if (!prev || prev <= 0) return null;
  const pct = ((cur - prev) / prev) * 100;
  return { abs: Math.abs(pct).toFixed(1), isUp: pct > 0, isZero: Math.abs(pct) < 0.05 };
};
const getGreeting = (h) => {
  if (h >= 5 && h < 11) return { pill: 'MORNING BRIEFING', sub: '활기찬 오전입니다. 세 매장의 오늘 실매출을 한눈에 확인하세요.' };
  if (h >= 11 && h < 14) return { pill: 'LUNCH PEAK', sub: '점심 피크 타임입니다. 새로고침으로 3개 매장 최신 매출을 바로 조회할 수 있어요.' };
  if (h >= 14 && h < 17) return { pill: 'AFTERNOON PULSE', sub: '오후 구간입니다. 누적 실매출 페이스를 점검하고 저녁 피크를 대비해 보세요.' };
  if (h >= 17 && h < 22) return { pill: 'DINNER PRIME', sub: '저녁 메인 타임입니다. 갓잇 미결제 테이블까지 예상 실매출에 정확히 반영됩니다.' };
  return { pill: 'NIGHT WRAP-UP', sub: '오늘 하루도 수고 많으셨습니다. 마감 기준 실매출 현황을 정리했습니다.' };
};

const mergeStore = (prev, inc) =>
  inc ? { ...prev, ...inc, dailySales: Array.isArray(inc.dailySales) ? inc.dailySales : prev.dailySales || [] } : prev;

const buildCombinedDaily = (stores) => {
  const map = new Map();
  STORE_IDS.forEach((id) => {
    (stores[id]?.dailySales || []).forEach((it) => {
      if (!map.has(it.date)) {
        map.set(it.date, {
          date: it.date, day: it.day, weekday: it.weekday, weekdayIndex: it.weekdayIndex,
          isToday: Boolean(it.isToday), solsot_yeoksam: 0, solsot_gfc: 0, goteat_seolleung: 0,
          sales: 0, unpaidSales: 0, expectedSales: 0,
        });
      }
      const r = map.get(it.date);
      const s = Number(it.sales || 0);
      const u = Number(it.unpaidSales || 0);
      r[id] = s;
      r.sales += s;
      r.unpaidSales += u;
      r.expectedSales += s + u;
      if (it.isToday) r.isToday = true;
    });
  });
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
};

/* 전역 스타일: 모바일 우측 흰 여백 완전 차단 + 골드 시그니처 애니메이션 */
function GlobalStyles() {
  return (
    <style>{`
      html, body, #root {
        margin: 0; padding: 0; width: 100%; max-width: 100%;
        overflow-x: hidden; overflow-x: clip;
        -webkit-text-size-adjust: 100%;
      }
      *, *::before, *::after { box-sizing: border-box; }
      .ds-font { font-family: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, system-ui, sans-serif; }
      .ds-grid-dark { background-image: radial-gradient(circle at 1px 1px, rgba(255,255,255,0.045) 1px, transparent 0); background-size: 26px 26px; }
      .ds-grid-light { background-image: radial-gradient(circle at 1px 1px, rgba(15,23,42,0.045) 1px, transparent 0); background-size: 26px 26px; }
      @keyframes dsUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
      .ds-up { animation: dsUp 0.36s cubic-bezier(0.22,1,0.36,1) both; }
      @keyframes dsShake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-6px)} 50%{transform:translateX(6px)} 75%{transform:translateX(-4px)} }
      .ds-shake { animation: dsShake 0.32s ease; }
      @keyframes dsShimmer { 0%{background-position:0% 50%} 50%{background-position:100% 50%} 100%{background-position:0% 50%} }
      .ds-shimmer { background-size: 220% 220%; animation: dsShimmer 5.5s ease infinite; }
      .ds-gold-text {
        background: linear-gradient(110deg, #B47B1B 0%, #F6D365 28%, #FFF3B0 50%, #D99B26 72%, #F6D365 100%);
        background-size: 240% 240%;
        -webkit-background-clip: text; background-clip: text; color: transparent;
        animation: dsShimmer 5s ease infinite;
      }
      .no-scrollbar::-webkit-scrollbar { display: none; }
      .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      .tabular-nums { font-variant-numeric: tabular-nums; }
      .pb-safe { padding-bottom: max(12px, env(safe-area-inset-bottom)); }
    `}</style>
  );
}

/* 골드 시그니처 배지 */
function PoweredByBadge({ theme, compact = false }) {
  return (
    <div className={`flex justify-center ${compact ? 'mt-4' : 'pt-4 pb-2'}`}>
      <div
        className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 backdrop-blur-md ${
          theme.isDark
            ? 'bg-gradient-to-r from-[#1A1509]/90 via-[#15120B]/95 to-[#1A1509]/90 border-amber-400/25 shadow-[0_6px_22px_-10px_rgba(245,158,11,0.5)]'
            : 'bg-gradient-to-r from-[#FFFDF5] via-[#FFF9E6] to-[#FFFDF5] border-amber-400/40 shadow-[0_6px_18px_-10px_rgba(180,123,27,0.35)]'
        }`}
      >
        <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />
        <span className={`text-[10px] font-bold tracking-[0.22em] uppercase ${theme.isDark ? 'text-amber-200/70' : 'text-amber-800/75'}`}>
          POWERED BY
        </span>
        <span className="ds-gold-text text-[12px] font-black tracking-[0.1em]">
          hajin ahn
        </span>
      </div>
    </div>
  );
}

/* 둥근 막대 전용 SVG Shape: 갓잇도 미결제 없는 날은 모두 솔솥처럼 둥글게! */
function RoundedBarPath({ x, y, width, height, fill, topRadius = 8, bottomRadius = 4 }) {
  if (!height || height <= 0 || !width || width <= 0) return null;
  const rTop = Math.min(topRadius, width / 2, height / 2);
  const rBot = Math.min(bottomRadius, width / 2, height / 2);
  const d = [
    `M ${x + rTop},${y}`,
    `H ${x + width - rTop}`,
    `Q ${x + width},${y} ${x + width},${y + rTop}`,
    `V ${y + height - rBot}`,
    `Q ${x + width},${y + height} ${x + width - rBot},${y + height}`,
    `H ${x + rBot}`,
    `Q ${x},${y + height} ${x},${y + height - rBot}`,
    `V ${y + rTop}`,
    `Q ${x},${y} ${x + rTop},${y}`,
    'Z',
  ].join(' ');
  return <path d={d} fill={fill} />;
}

/* 테마 6종 선택기: Portal + 어두운 딤 + 100% 불투명 솔리드 배경으로 겹침 완전 차단 */
function ThemePicker({ themeId, onChange, theme }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        type="button" onClick={() => setOpen(true)} aria-label="테마 선택"
        className={`h-9 px-2.5 sm:px-3 rounded-xl flex items-center gap-2 text-[12px] font-bold border transition active:scale-95 ${theme.btn}`}
      >
        <span className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0" style={{ background: `linear-gradient(135deg, ${theme.swBg} 45%, ${theme.swAc} 55%)` }} />
        <span className="hidden sm:inline">{theme.label}</span>
        <Palette className="w-3.5 h-3.5 opacity-80 sm:hidden" />
      </button>

      {open && createPortal(
        <div
          className="ds-font fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-3 sm:p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.62)', backdropFilter: 'blur(6px)' }}
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: theme.popHex }}
            className={`w-full max-w-[360px] rounded-[26px] p-5 border shadow-2xl ds-up ${theme.popBorder}`}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4" style={{ color: theme.acHex }} />
                <span className="text-[15px] font-black tracking-tight">테마 선택</span>
                <span className={`text-[11px] font-semibold ${theme.muted}`}>6종</span>
              </div>
              <button
                type="button" onClick={() => setOpen(false)} aria-label="닫기"
                className={`w-8 h-8 rounded-full flex items-center justify-center transition ${theme.sub} ${theme.subHov}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {THEME_LIST.map((t) => {
                const active = t.id === themeId;
                return (
                  <button
                    key={t.id} type="button" onClick={() => { onChange(t.id); setOpen(false); }}
                    className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left transition active:scale-95 ${
                      active
                        ? theme.isDark ? 'bg-white/[0.12] border-amber-400/60' : 'bg-slate-900/[0.06] border-slate-900/40'
                        : theme.isDark ? 'bg-white/[0.04] border-white/[0.08] hover:bg-white/[0.09]' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-xl border border-black/15 shrink-0 flex items-center justify-center shadow-sm"
                      style={{ background: `linear-gradient(135deg, ${t.swBg} 48%, ${t.swAc} 52%)` }}
                    >
                      {active && <Check className="w-4 h-4 text-white drop-shadow" />}
                    </span>
                    <div className="min-w-0 leading-tight">
                      <p className="text-[12.5px] font-extrabold truncate">{t.label}</p>
                      <p className={`text-[10px] mt-0.5 truncate ${theme.muted}`}>{t.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

function ChartTip({ active, payload, label, theme, monthLabel }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload || {};
  return (
    <div
      style={{ backgroundColor: theme.tipHex, color: theme.tipTxt }}
      className={`rounded-2xl px-3.5 py-2.5 border shadow-2xl text-xs ${theme.popBorder}`}
    >
      <p className="font-extrabold mb-1.5 flex items-center gap-1.5">
        <span>{row.day ? `${monthLabel} ${row.day}일` : label}{row.weekday ? ` (${row.weekday})` : ''}</span>
        {row.isToday && <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400">오늘</span>}
      </p>
      <div className="space-y-1 tabular-nums">
        {payload.map((e, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 opacity-80">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: e.color || e.fill || '#3B82F6' }} />
              {e.name}
            </span>
            <span className="font-extrabold">{fmtWon(e.value)}</span>
          </div>
        ))}
        {payload.length > 1 && row.sales !== undefined && (
          <div className={`pt-1 mt-1 border-t flex justify-between gap-4 font-black ${theme.div}`}>
            <span>합계</span><span>{fmtWon(row.sales)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function DayTick({ x, y, payload, data, theme, accent }) {
  const item = data.find((d) => String(d.day) === String(payload.value));
  const wIdx = item?.weekdayIndex ?? 1;
  const wColor = wIdx === 0 ? '#FB7185' : wIdx === 6 ? '#38BDF8' : theme.axSub;
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={0} y={12} textAnchor="middle" fill={item?.isToday ? accent : theme.ax} fontSize={10.5} fontWeight={item?.isToday ? 800 : 600}>{payload.value}</text>
      <text x={0} y={24} textAnchor="middle" fill={wColor} fontSize={9.5} fontWeight={700}>{item?.weekday || ''}</text>
    </g>
  );
}

export default function App() {
  const [authed, setAuthed] = useState(false);
  const [byIp, setByIp] = useState(false);
  const [clientIp, setClientIp] = useState('');
  const [welcomeMsg, setWelcomeMsg] = useState('');
  const [checking, setChecking] = useState(true);

  const [themeId, setThemeId] = useState(() => {
    try {
      const s = localStorage.getItem('dearspoon_theme_v3');
      return s && THEMES[s] ? s : 'obsidian';
    } catch { return 'obsidian'; }
  });
  const theme = THEMES[themeId] || THEMES.obsidian;

  /* html/body 배경색까지 테마색으로 맞춰 모바일 우측·하단 흰 여백 원천 차단 */
  useEffect(() => {
    try { localStorage.setItem('dearspoon_theme_v3', themeId); } catch (_) {}
    document.documentElement.style.backgroundColor = theme.meta;
    document.body.style.backgroundColor = theme.meta;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme.meta);
  }, [themeId, theme.meta]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    (async () => {
      try {
        const res = await fetch('https://api.ipify.org?format=json', { cache: 'no-store', signal: controller.signal });
        if (res.ok) {
          const data = await res.json();
          const ip = String(data?.ip || '').trim();
          if (active) setClientIp(ip);
          if (ip && ALLOWED_IPS[ip]) {
            if (active) { setWelcomeMsg(ALLOWED_IPS[ip]); setByIp(true); setAuthed(true); }
            return;
          }
        }
      } catch (_) {} finally { clearTimeout(timeoutId); }

      let pwOk = false;
      try { pwOk = sessionStorage.getItem(PW_SESSION_KEY) === '1'; } catch (_) {}
      if (active) {
        if (pwOk) { setWelcomeMsg('사장님 환영합니다.'); setByIp(false); setAuthed(true); }
        setChecking(false);
      }
    })();

    return () => { active = false; clearTimeout(timeoutId); controller.abort(); };
  }, []);

  const handleLogout = () => {
    try { sessionStorage.removeItem(PW_SESSION_KEY); } catch (_) {}
    setAuthed(false); setByIp(false); setWelcomeMsg('');
  };

  return (
    <div className="ds-font w-full max-w-full overflow-x-hidden">
      <GlobalStyles />
      {checking && !authed ? (
        <div className={`min-h-[100dvh] w-full flex flex-col items-center justify-center ${theme.page}`}>
          <div className="w-9 h-9 rounded-full border-[3px] border-t-transparent animate-spin" style={{ borderColor: `${theme.acHex}33`, borderTopColor: theme.acHex }} />
          <p className={`mt-4 text-xs font-bold tracking-[0.2em] ${theme.muted}`}>보안 네트워크 확인 중</p>
        </div>
      ) : !authed ? (
        <LoginScreen
          theme={theme} themeId={themeId} onTheme={setThemeId} clientIp={clientIp}
          onSuccess={() => {
            try { sessionStorage.setItem(PW_SESSION_KEY, '1'); } catch (_) {}
            setWelcomeMsg('사장님 환영합니다.'); setByIp(false); setAuthed(true);
          }}
        />
      ) : (
        <DashboardShell
          theme={theme} themeId={themeId} onTheme={setThemeId}
          onLogout={handleLogout} welcomeMsg={welcomeMsg} byIp={byIp}
        />
      )}
    </div>
  );
}

function LoginScreen({ theme, themeId, onTheme, clientIp, onSuccess }) {
  const pinLen = MASTER_PASSWORD.length;
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [shake, setShake] = useState(0);

  const checkPin = useCallback((code) => {
    if (code === MASTER_PASSWORD) { setErr(''); onSuccess(); }
    else { setErr('비밀번호가 올바르지 않습니다. 다시 입력해 주세요.'); setShake((k) => k + 1); setPin(''); }
  }, [onSuccess]);

  const onDigit = useCallback((d) => {
    if (pin.length >= pinLen) return;
    setErr('');
    const next = pin + d;
    setPin(next);
    if (next.length === pinLen) checkPin(next);
  }, [pin, pinLen, checkPin]);

  const onBack = useCallback(() => setPin((p) => p.slice(0, -1)), []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key >= '0' && e.key <= '9') onDigit(e.key);
      else if (e.key === 'Backspace') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDigit, onBack]);

  return (
    <div className={`min-h-[100dvh] w-full relative overflow-x-hidden transition-colors duration-300 ${theme.page}`}>
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 w-[420px] h-[420px] rounded-full blur-[120px]" style={{ background: theme.g1 }} />
        <div className="absolute -bottom-36 -right-24 w-[460px] h-[460px] rounded-full blur-[130px]" style={{ background: theme.g2 }} />
      </div>
      <div className="fixed top-4 right-4 sm:top-6 sm:right-6 z-30">
        <ThemePicker themeId={themeId} onChange={onTheme} theme={theme} />
      </div>

      <div className="relative z-10 min-h-[100dvh] max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 items-center px-5 py-10">
        <div className="hidden lg:flex flex-col justify-between h-[540px] rounded-[34px] p-10 bg-gradient-to-br from-[#131722] via-[#0D1018] to-[#0A0C12] border border-white/[0.09] text-white shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-72 h-72 bg-amber-500/18 rounded-full blur-[85px]" />
          <div className="absolute bottom-0 left-0 w-72 h-72 bg-blue-500/15 rounded-full blur-[95px]" />
          <div className="relative z-10 flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-400 via-orange-500 to-rose-500 flex items-center justify-center shadow-lg">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-lg font-black tracking-tight">DEARSPOON</p>
              <p className="text-[11px] text-white/50 font-semibold tracking-[0.2em]">EXECUTIVE CONSOLE</p>
            </div>
          </div>
          <div className="relative z-10">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full bg-white/[0.08] border border-white/[0.1] text-amber-300 mb-5">
              <Sparkles className="w-3.5 h-3.5" /> PRIVATE OWNER DASHBOARD
            </span>
            <h1 className="text-4xl font-black leading-[1.2] tracking-tight">
              세 매장의 실매출을<br />
              <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 bg-clip-text text-transparent">가장 선명한 화면</span>으로.
            </h1>
            <p className="text-sm text-white/60 mt-4 leading-relaxed max-w-sm">
              허용된 IP에서는 비밀번호 없이 바로 입장하며, 외부 네트워크에서는 비밀번호 입력으로 안전하게 보호됩니다.
            </p>
          </div>
          <div className="relative z-10 flex flex-wrap gap-2">
            {STORE_IDS.map((id) => (
              <span key={id} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/[0.06] border border-white/[0.09] text-xs font-semibold">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: STORE_META[id].color }} />
                {STORE_META[id].name}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center w-full">
          <div className={`w-full max-w-[390px] rounded-[30px] p-7 sm:p-9 ${theme.card}`}>
            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-400 via-orange-500 to-rose-500 text-white flex items-center justify-center shadow-lg mb-4">
                <Building2 className="w-6 h-6" />
              </div>
              <h2 className="text-[22px] font-black tracking-tight">디어스푼 통합 관제</h2>
              <p className={`text-[13px] mt-1 ${theme.muted}`}>관리자 비밀번호 {pinLen}자리를 입력해 주세요</p>

              <div key={shake} className={`flex items-center gap-3.5 mt-7 mb-2 ${shake ? 'ds-shake' : ''}`}>
                {Array.from({ length: pinLen }).map((_, i) => (
                  <div
                    key={i}
                    className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                      i < pin.length
                        ? 'bg-gradient-to-tr from-amber-400 to-orange-500 scale-125 shadow-[0_0_12px_rgba(245,158,11,0.6)]'
                        : theme.isDark ? 'bg-white/[0.14]' : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>
              <div className="h-6 flex items-center justify-center mt-1">
                {err && <p className="text-xs font-bold text-rose-400">{err}</p>}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 mt-3 select-none">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
                <button key={n} type="button" onClick={() => onDigit(n)} className={`h-14 rounded-2xl text-[22px] font-bold tabular-nums transition active:scale-95 ${theme.sub} ${theme.subHov}`}>{n}</button>
              ))}
              <button type="button" onClick={() => setPin('')} className={`h-14 rounded-2xl text-[13px] font-semibold transition active:scale-95 ${theme.muted} ${theme.subHov}`}>초기화</button>
              <button type="button" onClick={() => onDigit('0')} className={`h-14 rounded-2xl text-[22px] font-bold tabular-nums transition active:scale-95 ${theme.sub} ${theme.subHov}`}>0</button>
              <button type="button" onClick={onBack} aria-label="지우기" className={`h-14 rounded-2xl flex items-center justify-center transition active:scale-95 ${theme.muted} ${theme.subHov}`}>
                <Delete className="w-5 h-5" />
              </button>
            </div>

            <div className={`mt-6 pt-4 border-t text-center text-[11px] font-semibold space-y-1 ${theme.div} ${theme.muted}`}>
              <p className="flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> 허용 IP 외 비밀번호 입력 필수
              </p>
              {clientIp && <p className="tabular-nums opacity-75">현재 접속 IP: {clientIp}</p>}
            </div>
          </div>
          <PoweredByBadge theme={theme} compact />
        </div>
      </div>
    </div>
  );
}

/* 상단 웰컴 마스트헤드 + 작은 POS 정상 연결 배지 통합 */
function WelcomeBanner({ storeList, theme, welcomeMsg, byIp, lastUpdated, loading, onRefresh }) {
  const [kst, setKst] = useState(() => getKstNow());
  useEffect(() => {
    const t = setInterval(() => setKst(getKstNow()), 1000);
    return () => clearInterval(t);
  }, []);
  const greet = getGreeting(kst.getHours());
  const connectedCount = storeList.filter((s) => s.connected).length;
  const allOk = connectedCount === storeList.length;

  return (
    <section className={`ds-up relative overflow-hidden rounded-[28px] border p-5 sm:p-7 ${theme.welcome}`}>
      <div className="pointer-events-none absolute -top-20 -right-12 w-64 h-64 rounded-full blur-[75px]" style={{ background: theme.g1 }} />
      <div className="pointer-events-none absolute -bottom-20 left-1/3 w-64 h-64 rounded-full blur-[80px]" style={{ background: theme.g2 }} />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold tracking-[0.12em] px-2.5 py-1 rounded-full border ${theme.pill}`}>
              <Sparkles className="w-3 h-3" /> {greet.pill}
            </span>

            {/* ★ 작은 정상 연결 상태 배지 */}
            <span
              className={`inline-flex items-center gap-1.5 text-[10.5px] font-bold px-2.5 py-1 rounded-full border ${
                loading
                  ? `${theme.sub} ${theme.div} ${theme.muted}`
                  : allOk
                  ? theme.isDark
                    ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : theme.isDark
                  ? 'bg-rose-500/15 border-rose-400/30 text-rose-300'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  loading ? 'bg-amber-400 animate-pulse' : allOk ? 'bg-emerald-400' : 'bg-rose-400'
                }`}
              />
              {loading ? 'POS 조회 중' : allOk ? 'POS 정상 연결 3/3' : `연결 점검 ${connectedCount}/3`}
            </span>

            {byIp && (
              <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full border ${theme.sub} ${theme.div} ${theme.muted}`}>
                <ShieldCheck className="w-3 h-3 text-emerald-400" /> 자동 인증
              </span>
            )}
          </div>

          <h2 className="text-[25px] sm:text-[32px] font-black tracking-tight leading-tight">
            <span className={`ds-shimmer bg-gradient-to-r bg-clip-text text-transparent ${theme.titleGrad}`}>사장님, 환영합니다</span>
            <span className="ml-2 inline-block align-middle text-[21px]">✨</span>
          </h2>
          <p className={`text-[12.5px] sm:text-[13px] font-medium leading-relaxed ${theme.muted}`}>
            {fmtDate(kst)} · {welcomeMsg && welcomeMsg !== '사장님 환영합니다.' ? `${welcomeMsg} · ` : ''}{greet.sub}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {storeList.map((s) => (
              <span key={s.id} className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-bold border ${theme.sub} ${theme.div}`}>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.connected ? STORE_META[s.id].color : '#F43F5E' }} />
                {STORE_META[s.id].short}
                {s.isClosedToday && <span className={`text-[9.5px] ${theme.muted}`}>휴무</span>}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className={`inline-flex items-center gap-2 px-3 py-2 rounded-2xl border tabular-nums ${theme.btn}`}>
              <Clock className="w-3.5 h-3.5" style={{ color: theme.acHex }} />
              <span className="text-[13px] font-extrabold tracking-wider">{fmtClock(kst)}</span>
              {lastUpdated && <span className={`text-[11px] font-semibold pl-2 border-l ${theme.div} ${theme.muted}`}>기준 {lastUpdated}</span>}
            </div>
            <button
              type="button" onClick={onRefresh} disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-[12.5px] font-extrabold text-white shadow-lg transition active:scale-95 disabled:opacity-60"
              style={{ background: `linear-gradient(135deg, ${theme.acHex}, #F97316)` }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {loading ? '조회 중' : '새로고침'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* 매장별 월간 일매출 카드 (갓잇 포함 모든 매장 막대 둥글게 통일) */
function DailySalesCard({ store, monthLabel, loading, theme, defaultExpanded = false }) {
  const [mode, setMode] = useState('chart');
  const [expanded, setExpanded] = useState(defaultExpanded);
  const meta = STORE_META[store.id] || STORE_META.all;
  const isGoteat = store.id === 'goteat_seolleung';
  const closed = store.closedWeekdays || [];
  const list = Array.isArray(store.dailySales) ? store.dailySales : [];

  const weekdayAvgs = WEEKDAY_ORDER.map(({ idx, label }) => {
    const isClosed = closed.includes(idx);
    const m = list.filter((it) => it.weekdayIndex === idx && Number(it.sales) > 0);
    return { idx, label, avg: m.length ? Math.round(m.reduce((a, c) => a + Number(c.sales), 0) / m.length) : 0, isClosed };
  });

  const bestDay = useMemo(() => list.reduce((b, c) => (Number(c.sales || 0) > Number(b?.sales || 0) ? c : b), null), [list]);
  const openDays = list.filter((it) => Number(it.sales || 0) > 0).length;
  const chartData = list.map((it) => ({ ...it, unpaidBar: isGoteat && it.isToday ? Number(it.unpaidSales || 0) : 0 }));
  const rowsDesc = [...list].reverse();
  const visible = expanded ? rowsDesc : rowsDesc.slice(0, 7);

  return (
    <section className={`rounded-[26px] p-5 sm:p-6 min-w-0 ${theme.card}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: meta.color }} />
            <h3 className="text-[16px] font-extrabold tracking-tight">{store.name}</h3>
            {closed.includes(0) && <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${theme.sub} ${theme.muted}`}>일요일 휴무</span>}
            {bestDay && Number(bestDay.sales) > 0 && (
              <span className={`hidden sm:inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${theme.sub}`} style={{ color: theme.acHex }}>
                <Crown className="w-3 h-3" /> 최고 {bestDay.day}일({bestDay.weekday}) {fmtMan(bestDay.sales)}
              </span>
            )}
          </div>
          <p className={`text-[12px] mt-1 ${theme.muted}`}>{monthLabel} 일별 실매출 · {openDays}일 영업</p>
        </div>

        <div className={`inline-flex p-1 rounded-xl shrink-0 ${theme.sub}`}>
          {[{ id: 'chart', label: '그래프', Icon: BarChart3 }, { id: 'table', label: '표', Icon: List }].map(({ id, label, Icon }) => (
            <button key={id} type="button" onClick={() => setMode(id)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-bold transition ${mode === id ? theme.navOn : theme.muted}`}>
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 mt-4">
        {weekdayAvgs.map((w) => (
          <div key={w.idx} className={`rounded-xl py-2 px-0.5 text-center ${theme.sub}`}>
            <p className={`text-[11px] font-extrabold ${w.idx === 0 ? 'text-rose-400' : w.idx === 6 ? 'text-sky-400' : theme.muted}`}>{w.label}</p>
            <p className={`text-[10.5px] sm:text-[11px] font-bold tabular-nums mt-0.5 truncate ${w.isClosed ? theme.muted : ''}`}>{w.isClosed ? '휴무' : fmtMan(w.avg)}</p>
          </div>
        ))}
      </div>

      {loading && list.length === 0 ? (
        <div className={`mt-4 h-[230px] rounded-2xl animate-pulse ${theme.sub}`} />
      ) : list.length === 0 ? (
        <div className={`mt-4 py-10 text-center rounded-2xl text-[12.5px] ${theme.sub} ${theme.muted}`}>일별 매출 데이터가 없습니다.</div>
      ) : mode === 'chart' ? (
        <div className="mt-5 h-[245px] sm:h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 8, left: -12, bottom: 18 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme.grid} />
              <XAxis dataKey="day" axisLine={false} tickLine={false} interval={0} tick={(p) => <DayTick {...p} data={chartData} theme={theme} accent={meta.color} />} />
              <YAxis axisLine={false} tickLine={false} tickFormatter={fmtAxis} tick={{ fontSize: 10.5, fill: theme.axSub }} />
              <Tooltip cursor={{ fill: theme.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }} content={<ChartTip theme={theme} monthLabel={monthLabel} />} />
              <Bar
                dataKey="sales"
                name="실매출액"
                stackId="a"
                maxBarSize={28}
                shape={(props) => (
                  <RoundedBarPath
                    {...props}
                    topRadius={Number(props?.payload?.unpaidBar || 0) > 0 ? 0 : 8}
                    bottomRadius={4}
                  />
                )}
              >
                {chartData.map((e) => (
                  <Cell key={e.date} fill={e.sales === 0 ? (theme.isDark ? 'rgba(255,255,255,0.06)' : '#E2E8F0') : e.isToday ? meta.color : `${meta.color}C6`} />
                ))}
              </Bar>
              {isGoteat && (
                <Bar
                  dataKey="unpaidBar"
                  name="미결제 금액"
                  stackId="a"
                  fill="#F59E0B"
                  maxBarSize={28}
                  shape={(props) => <RoundedBarPath {...props} topRadius={8} bottomRadius={0} />}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-4">
          <div className={`flex justify-between text-[11.5px] font-bold pb-2.5 border-b ${theme.div} ${theme.muted}`}>
            <span>날짜 (요일)</span><span>실매출액</span>
          </div>
          <div className={`divide-y ${theme.div}`}>
            {visible.map((it) => {
              const s = Number(it.sales || 0);
              const u = Number(it.unpaidSales || 0);
              const isClosed = closed.includes(it.weekdayIndex) && s === 0;
              return (
                <div key={it.date} className={`flex items-center justify-between py-3 ${it.isToday ? `${theme.sub} -mx-3 px-3 rounded-xl` : ''}`}>
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-bold tabular-nums w-9">{it.day}일</span>
                    <span className={`text-[11px] font-extrabold w-6 h-6 rounded-lg flex items-center justify-center ${
                      it.weekdayIndex === 0 ? (theme.isDark ? 'bg-rose-500/15 text-rose-400' : 'bg-rose-50 text-rose-600')
                        : it.weekdayIndex === 6 ? (theme.isDark ? 'bg-sky-500/15 text-sky-400' : 'bg-sky-50 text-sky-600')
                        : `${theme.sub} ${theme.muted}`
                    }`}>{it.weekday}</span>
                    {it.isToday && <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md text-white" style={{ backgroundColor: meta.color }}>오늘</span>}
                  </div>
                  <div className="text-right tabular-nums">
                    <p className={`text-[14.5px] font-extrabold ${s === 0 ? theme.muted : ''}`}>{isClosed ? '정기휴무' : s > 0 ? fmtWon(s) : '0원'}</p>
                    {isGoteat && it.isToday && u > 0 && <p className="text-[11px] font-bold text-sky-400 mt-0.5">예상 {fmtWon(it.expectedSales || s + u)}</p>}
                  </div>
                </div>
              );
            })}
          </div>
          {rowsDesc.length > 7 && (
            <button type="button" onClick={() => setExpanded((v) => !v)} className={`w-full mt-3 py-2.5 rounded-xl text-[12px] font-bold transition ${theme.sub} ${theme.subHov} ${theme.muted}`}>
              {expanded ? '최근 7일만 보기' : `${monthLabel} 전체 ${rowsDesc.length}일 펼쳐보기`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function DashboardShell({ theme, themeId, onTheme, onLogout, welcomeMsg, byIp }) {
  const [tab, setTab] = useState('overview');
  const [selected, setSelected] = useState('all');
  const [shareMode, setShareMode] = useState('today');
  const [expMode, setExpMode] = useState('chart');
  const [expSort, setExpSort] = useState('desc');
  const [posData, setPosData] = useState(INITIAL_STORES);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState('');
  const inFlight = useRef(false);

  const fetchPos = useCallback(async (forceRefresh = false) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    try {
      const url = forceRefresh ? '/api/pos-sync?daily=1&refresh=1' : '/api/pos-sync?daily=1';
      const res = await fetch(url, { cache: 'no-store', headers: { 'X-App-Key': MASTER_PASSWORD } });
      if (res.status === 401) { onLogout(); return; }
      if (res.ok) {
        const data = await res.json();
        if (data.stores) {
          setPosData((p) => ({
            solsot_yeoksam: mergeStore(p.solsot_yeoksam, data.stores.solsot_yeoksam),
            solsot_gfc: mergeStore(p.solsot_gfc, data.stores.solsot_gfc),
            goteat_seolleung: mergeStore(p.goteat_seolleung, data.stores.goteat_seolleung),
          }));
        }
      }
    } catch (e) { console.error(e); } finally {
      inFlight.current = false;
      setLoading(false);
      setLastUpdated(fmtClock(getKstNow()));
    }
  }, [onLogout]);

  useEffect(() => { fetchPos(false); }, [fetchPos]);

  const storeList = useMemo(() => STORE_IDS.map((id) => ({ id, ...posData[id] })), [posData]);
  const combinedDaily = useMemo(() => buildCombinedDaily(posData), [posData]);

  const kst = getKstNow();
  const monthLabel = `${kst.getMonth() + 1}월`;
  const dayOfMonth = Math.max(1, kst.getDate());

  const totalToday = storeList.reduce((a, s) => a + Number(s.todaySales || 0), 0);
  const totalUnpaid = storeList.reduce((a, s) => a + Number(s.unpaidSales || 0), 0);
  const totalExpected = totalToday + totalUnpaid;
  const totalMonth = storeList.reduce((a, s) => a + Number(s.monthSales || 0), 0);

  const view = useMemo(() => {
    if (selected !== 'all') {
      const t = posData[selected] || INITIAL_STORES.solsot_yeoksam;
      const todaySales = Number(t.todaySales || 0);
      const unpaidSales = Number(t.unpaidSales || 0);
      const monthSales = Number(t.monthSales || 0);
      return {
        id: selected, name: t.name, connected: Boolean(t.connected), todaySales, unpaidSales,
        expectedSales: Number(t.expectedSales || todaySales + unpaidSales),
        monthSales, monthExpectedSales: Number(t.monthExpectedSales || monthSales + unpaidSales),
        monthDailyAvgSales: Number(t.monthDailyAvgSales || 0) || Math.round(monthSales / dayOfMonth),
        activeDays: Number(t.activeDays || 0), prevWeekSales: Number(t.prevWeekSales || 0),
        isClosedToday: Boolean(t.isClosedToday), closedWeekdays: t.closedWeekdays || [],
        dailySales: t.dailySales || [], debugReason: t.debugReason || '',
      };
    }
    const errStore = storeList.find((s) => !s.connected && s.debugReason);
    const avgSum = Math.round(storeList.reduce((a, s) => a + Number(s.monthDailyAvgSales || 0), 0));
    return {
      id: 'all', name: '전체 매장 합산', connected: storeList.some((s) => s.connected),
      todaySales: totalToday, unpaidSales: totalUnpaid, expectedSales: totalExpected,
      monthSales: totalMonth, monthExpectedSales: totalMonth + totalUnpaid,
      monthDailyAvgSales: avgSum || Math.round(totalMonth / dayOfMonth), activeDays: 0,
      prevWeekSales: storeList.reduce((a, s) => a + Number(s.prevWeekSales || 0), 0),
      isClosedToday: false, closedWeekdays: [], dailySales: combinedDaily,
      debugReason: errStore ? `${errStore.shortName}: ${errStore.debugReason}` : '',
    };
  }, [selected, posData, storeList, totalToday, totalUnpaid, totalExpected, totalMonth, combinedDaily, dayOfMonth]);

  const meta = STORE_META[view.id] || STORE_META.all;
  const isGoteat = selected === 'goteat_seolleung';
  const showExp = isGoteat || (selected === 'all' && view.unpaidSales > 0);
  const growth = calcGrowth(view.todaySales, view.prevWeekSales);
  const pacePct = view.monthDailyAvgSales > 0 ? Math.min(180, Math.round((view.todaySales / view.monthDailyAvgSales) * 100)) : 0;
  const confirmedPct = view.expectedSales > 0 ? Math.round((view.todaySales / view.expectedSales) * 100) : 100;

  const donutData = useMemo(() => storeList.map((s) => ({
    id: s.id, name: STORE_META[s.id].short, color: STORE_META[s.id].color,
    value: shareMode === 'today' ? Number(s.todaySales || 0) : Number(s.monthSales || 0),
  })), [storeList, shareMode]);
  const donutTotal = donutData.reduce((a, d) => a + d.value, 0);

  const explorerRows = useMemo(() => {
    const src = [...(selected === 'all' ? combinedDaily : view.dailySales || [])];
    if (expSort === 'desc') return src.sort((a, b) => b.date.localeCompare(a.date));
    if (expSort === 'asc') return src.sort((a, b) => a.date.localeCompare(b.date));
    return src.sort((a, b) => Number(b.sales || 0) - Number(a.sales || 0));
  }, [selected, combinedDaily, view.dailySales, expSort]);

  const navTabs = [
    { id: 'overview', label: '종합 현황', short: '종합', Icon: Home },
    { id: 'compare', label: '지점 비교', short: '비교', Icon: BarChart3 },
    { id: 'daily', label: '일별 리포트', short: '일별', Icon: Calendar },
  ];

  const selectStore = (id) => {
    setSelected(id);
    if (window.innerWidth < 1024) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className={`min-h-[100dvh] w-full relative overflow-x-hidden transition-colors duration-300 ${theme.page}`}>
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-44 left-1/4 w-[540px] h-[340px] rounded-full blur-[135px]" style={{ background: theme.g1 }} />
        <div className="absolute bottom-0 right-0 w-[440px] h-[340px] rounded-full blur-[140px]" style={{ background: theme.g2 }} />
      </div>

      {/* 상단 고정 글래스 헤더 */}
      <header className={`sticky top-0 z-40 w-full border-b backdrop-blur-2xl transition-colors duration-300 ${theme.header}`}>
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-400 via-orange-500 to-rose-500 flex items-center justify-center shadow-lg shadow-orange-500/20">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div className="leading-none">
              <span className="text-[16px] sm:text-[17px] font-black tracking-tight">DEARSPOON</span>
              <p className={`hidden sm:block text-[10.5px] font-semibold mt-1 tracking-wider ${theme.muted}`}>3개 매장 통합 매출 콘솔</p>
            </div>
          </div>

          <nav className={`hidden md:flex items-center gap-1 p-1 rounded-2xl border ${theme.navBox}`}>
            {navTabs.map(({ id, label, Icon }) => (
              <button key={id} onClick={() => setTab(id)} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-bold transition ${tab === id ? theme.navOn : `${theme.muted} hover:opacity-85`}`}>
                <Icon className="w-4 h-4" /> {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button onClick={() => fetchPos(true)} disabled={loading} aria-label="새로고침" className={`h-9 px-2.5 sm:px-3 rounded-xl flex items-center gap-1.5 text-[12px] font-bold border transition active:scale-95 disabled:opacity-60 ${theme.btn}`}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} style={{ color: theme.acHex }} />
              <span className="hidden sm:inline">새로고침</span>
            </button>
            <ThemePicker themeId={themeId} onChange={onTheme} theme={theme} />
            <button onClick={onLogout} aria-label="잠금" title="화면 잠금" className={`w-9 h-9 rounded-xl flex items-center justify-center border transition active:scale-95 ${theme.btn}`}>
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 md:pb-14 space-y-5">
        <WelcomeBanner
          storeList={storeList} theme={theme} welcomeMsg={welcomeMsg} byIp={byIp}
          lastUpdated={lastUpdated} loading={loading} onRefresh={() => fetchPos(true)}
        />

        {!loading && view.debugReason && !view.connected && (
          <div className={`rounded-2xl px-4 py-3.5 flex items-start justify-between gap-3 border ${theme.isDark ? 'bg-rose-500/12 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
            <div className="flex items-start gap-2.5 text-[12.5px] break-all">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div><p className="font-extrabold">POS 연결 확인 필요</p><p className="opacity-85 mt-0.5">{view.debugReason}</p></div>
            </div>
            <button onClick={() => fetchPos(true)} className="shrink-0 text-[12px] font-bold underline">재시도</button>
          </div>
        )}

        {tab !== 'compare' && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {[{ id: 'all', label: '전체 매장 합산' }, ...STORE_IDS.map((id) => ({ id, label: STORE_META[id].name }))].map((p) => (
              <button
                key={p.id} onClick={() => selectStore(p.id)}
                className={`px-3.5 sm:px-4 py-2.5 rounded-2xl text-[12.5px] sm:text-[13px] font-extrabold whitespace-nowrap flex items-center gap-2 border transition active:scale-95 ${selected === p.id ? `${theme.navOn} border-transparent` : theme.btn}`}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: STORE_META[p.id].color }} />
                {p.label}
              </button>
            ))}
          </div>
        )}

        {tab === 'overview' && (
          <div className="space-y-5 ds-up">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
              <section className={`lg:col-span-7 relative overflow-hidden rounded-[28px] p-6 sm:p-8 flex flex-col justify-between min-w-0 ${theme.card}`}>
                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`text-[11px] font-black tracking-[0.14em] px-2.5 py-1 rounded-full text-white bg-gradient-to-r ${meta.grad}`}>{meta.tag}</span>
                      <span className={`text-[13.5px] font-bold ${theme.muted}`}>오늘 실매출액</span>
                    </div>
                    {selected !== 'all' && <button onClick={() => setSelected('all')} className="text-[12px] font-bold hover:underline" style={{ color: theme.acHex }}>전체 보기</button>}
                  </div>
                  {loading && view.todaySales === 0 ? (
                    <div className={`h-14 w-56 rounded-2xl mt-4 animate-pulse ${theme.sub}`} />
                  ) : (
                    <div className="mt-4 flex flex-wrap items-baseline gap-3">
                      <h3 className="text-[36px] sm:text-[50px] font-black tracking-tight tabular-nums leading-none">{fmtWon(view.todaySales)}</h3>
                      {view.isClosedToday && <span className={`text-[12px] font-extrabold px-3 py-1 rounded-full ${theme.sub} ${theme.muted}`}>일요일 정기휴무</span>}
                    </div>
                  )}
                  <div className="mt-4">
                    {growth ? (
                      <span className={`inline-flex items-center gap-1 text-[12.5px] font-extrabold px-3 py-1.5 rounded-xl border ${
                        growth.isUp ? (theme.isDark ? 'bg-emerald-500/15 border-emerald-400/25 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                          : growth.isZero ? `${theme.sub} border-transparent ${theme.muted}`
                          : (theme.isDark ? 'bg-rose-500/15 border-rose-400/25 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700')
                      }`}>
                        {growth.isUp ? <ArrowUpRight className="w-4 h-4" /> : growth.isZero ? <Minus className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                        전주 동요일 대비 {growth.abs}% {growth.isUp ? '상승' : growth.isZero ? '동일' : '하락'}
                      </span>
                    ) : (
                      <span className={`text-[12.5px] font-medium ${theme.muted}`}>전주 동요일 매출 {fmtWon(view.prevWeekSales)}</span>
                    )}
                  </div>
                </div>

                {showExp ? (
                  <div className={`relative z-10 mt-6 pt-5 border-t ${theme.div}`}>
                    <div className="grid grid-cols-2 gap-3 sm:gap-4">
                      <div className={`rounded-2xl p-3.5 sm:p-4 border ${theme.isDark ? 'bg-amber-500/[0.08] border-amber-400/20' : 'bg-amber-50 border-amber-200'}`}>
                        <p className={`text-[11px] sm:text-[11.5px] font-bold flex items-center gap-1.5 ${theme.isDark ? 'text-amber-300' : 'text-amber-700'}`}>
                          <Flame className="w-3.5 h-3.5 shrink-0" /> {selected === 'all' ? '갓잇 미결제' : '미결제 금액'}
                        </p>
                        <p className={`text-[18px] sm:text-[23px] font-black tabular-nums mt-1 ${theme.isDark ? 'text-amber-300' : 'text-amber-600'}`}>+{fmtWon(view.unpaidSales)}</p>
                      </div>
                      <div className={`rounded-2xl p-3.5 sm:p-4 border ${theme.isDark ? 'bg-sky-500/[0.1] border-sky-400/25' : 'bg-sky-50 border-sky-200'}`}>
                        <p className={`text-[11px] sm:text-[11.5px] font-bold flex items-center gap-1.5 ${theme.isDark ? 'text-sky-300' : 'text-sky-700'}`}>
                          <TrendingUp className="w-3.5 h-3.5 shrink-0" /> 예상 실매출액
                        </p>
                        <p className={`text-[18px] sm:text-[23px] font-black tabular-nums mt-1 ${theme.isDark ? 'text-sky-300' : 'text-sky-600'}`}>{fmtWon(view.expectedSales)}</p>
                      </div>
                    </div>
                    <div className="mt-3.5">
                      <div className={`flex justify-between text-[11px] font-bold mb-1.5 ${theme.muted}`}>
                        <span>확정 실매출 {confirmedPct}%</span><span>미결제 대기 {100 - confirmedPct}%</span>
                      </div>
                      <div className={`h-2 w-full rounded-full overflow-hidden flex ${theme.sub}`}>
                        <div style={{ width: `${confirmedPct}%`, backgroundColor: meta.color }} className="h-full transition-all duration-500" />
                        <div style={{ width: `${100 - confirmedPct}%` }} className="h-full bg-amber-400 transition-all duration-500" />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className={`relative z-10 mt-6 pt-4 border-t ${theme.div} flex justify-between text-[12px] ${theme.muted}`}>
                    <span>오늘 확정 실매출액</span><span className="font-bold">{meta.holi}</span>
                  </div>
                )}
              </section>

              <section className={`lg:col-span-5 rounded-[28px] p-6 sm:p-7 flex flex-col justify-between min-w-0 ${theme.card}`}>
                <div>
                  <div className="flex items-center justify-between">
                    <span className={`text-[13px] font-bold flex items-center gap-1.5 ${theme.muted}`}>
                      <Layers className="w-4 h-4" style={{ color: theme.acHex }} /> {monthLabel} 누적 실매출액
                    </span>
                    <span className={`text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full ${theme.sub} ${theme.muted}`}>1일 ~ {dayOfMonth}일</span>
                  </div>
                  <p className="text-[30px] sm:text-[38px] font-black tracking-tight tabular-nums mt-3 leading-none">{fmtWon(view.monthSales)}</p>
                  {showExp && (
                    <div className={`mt-4 px-4 py-3 rounded-2xl border flex items-center justify-between gap-2 tabular-nums ${theme.isDark ? 'bg-sky-500/[0.08] border-sky-400/20 text-sky-300' : 'bg-sky-50 border-sky-200 text-sky-700'}`}>
                      <span className="text-[12px] font-bold">{monthLabel} 누적 예상 실매출액</span>
                      <span className="text-[16px] sm:text-[17px] font-black">{fmtWon(view.monthExpectedSales)}</span>
                    </div>
                  )}
                </div>

                <div className={`mt-6 pt-5 border-t ${theme.div} space-y-3`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-[12.5px] font-semibold ${theme.muted}`}>일 평균 실매출{view.activeDays > 0 ? ` (${view.activeDays}일 영업)` : ''}</span>
                    <span className="text-[17px] sm:text-[18px] font-extrabold tabular-nums">{fmtWon(view.monthDailyAvgSales)}</span>
                  </div>
                  <div>
                    <div className={`flex justify-between text-[11px] font-bold mb-1.5 ${theme.muted}`}>
                      <span>일 평균 대비 오늘 페이스</span>
                      <span className="tabular-nums" style={{ color: meta.color }}>{pacePct}%</span>
                    </div>
                    <div className={`h-2.5 w-full rounded-full overflow-hidden ${theme.sub}`}>
                      <div style={{ width: `${Math.min(100, pacePct)}%`, background: `linear-gradient(90deg, ${meta.color}, ${meta.sec})` }} className="h-full rounded-full transition-all duration-500" />
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {selected === 'all' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {storeList.map((s) => {
                  const m = STORE_META[s.id];
                  const share = totalToday > 0 ? Math.round((s.todaySales / totalToday) * 100) : 0;
                  const g = calcGrowth(s.todaySales, s.prevWeekSales);
                  const exp = Number(s.expectedSales || Number(s.todaySales || 0) + Number(s.unpaidSales || 0));
                  return (
                    <button key={s.id} onClick={() => selectStore(s.id)} className={`group text-left rounded-[24px] p-5 relative overflow-hidden transition-all hover:-translate-y-0.5 active:scale-[0.99] min-w-0 ${theme.card}`}>
                      <div className={`absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r ${m.grad}`} />
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.connected ? m.color : '#F43F5E' }} />
                          <span className="text-[15px] font-extrabold truncate">{s.name}</span>
                          {s.isClosedToday && <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${theme.sub} ${theme.muted}`}>휴무</span>}
                        </div>
                        <ChevronRight className={`w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${theme.muted}`} />
                      </div>
                      <div className="mt-3.5 flex items-baseline justify-between gap-2">
                        <span className="text-[24px] font-black tabular-nums tracking-tight">{fmtWon(s.todaySales)}</span>
                        <span className="text-[12px] font-extrabold tabular-nums" style={{ color: m.color }}>{share}%</span>
                      </div>
                      {s.id === 'goteat_seolleung' ? (
                        <div className={`mt-3 pt-3 border-t ${theme.div} grid grid-cols-2 gap-2 text-[11.5px] tabular-nums`}>
                          <div><span className={`block text-[10.5px] ${theme.muted}`}>미결제</span><span className="font-extrabold text-amber-400">+{fmtWon(s.unpaidSales)}</span></div>
                          <div className="text-right"><span className={`block text-[10.5px] ${theme.muted}`}>예상 실매출</span><span className="font-extrabold text-sky-400">{fmtWon(exp)}</span></div>
                        </div>
                      ) : (
                        <div className={`mt-3 pt-3 border-t ${theme.div} flex justify-between text-[11.5px] tabular-nums`}>
                          <span className={theme.muted}>{monthLabel} 누적</span><span className="font-extrabold">{fmtWon(s.monthSales)}</span>
                        </div>
                      )}
                      <div className="mt-2.5 flex justify-between text-[11px] tabular-nums">
                        <span className={theme.muted}>일 평균 {fmtMan(s.monthDailyAvgSales)}</span>
                        {g ? <span className={`font-bold ${g.isUp ? 'text-emerald-400' : g.isZero ? theme.muted : 'text-rose-400'}`}>전주 {g.isUp ? '▲' : g.isZero ? '−' : '▼'} {g.abs}%</span> : <span className={theme.muted}>{m.holi}</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {selected === 'all' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
                <section className={`lg:col-span-8 rounded-[26px] p-5 sm:p-6 min-w-0 ${theme.card}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="text-[16px] font-extrabold flex items-center gap-2"><Activity className="w-4 h-4" style={{ color: theme.acHex }} /> {monthLabel} 3매장 통합 일별 실매출</h3>
                      <p className={`text-[12px] mt-0.5 ${theme.muted}`}>막대를 누르거나 마우스를 올리면 매장별 금액이 표시됩니다</p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-bold">
                      {STORE_IDS.map((id) => (
                        <span key={id} className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: STORE_META[id].color }} />
                          {STORE_META[id].short.replace('솔솥 ', '').replace('갓잇 ', '')}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="h-[260px] sm:h-[280px] w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={combinedDaily} margin={{ top: 8, right: 6, left: -10, bottom: 16 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme.grid} />
                        <XAxis dataKey="day" axisLine={false} tickLine={false} interval={0} tick={(p) => <DayTick {...p} data={combinedDaily} theme={theme} accent={theme.acHex} />} />
                        <YAxis axisLine={false} tickLine={false} tickFormatter={fmtAxis} tick={{ fontSize: 10.5, fill: theme.axSub }} />
                        <Tooltip cursor={{ fill: theme.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }} content={<ChartTip theme={theme} monthLabel={monthLabel} />} />
                        <Bar dataKey="solsot_yeoksam" name="솔솥 역삼" stackId="all" fill={STORE_META.solsot_yeoksam.color} maxBarSize={26} />
                        <Bar dataKey="solsot_gfc" name="솔솥 GFC" stackId="all" fill={STORE_META.solsot_gfc.color} maxBarSize={26} />
                        <Bar
                          dataKey="goteat_seolleung" name="갓잇 선릉" stackId="all" fill={STORE_META.goteat_seolleung.color} maxBarSize={26}
                          shape={(props) => <RoundedBarPath {...props} topRadius={8} bottomRadius={0} />}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>

                <section className={`lg:col-span-4 rounded-[26px] p-5 sm:p-6 flex flex-col justify-between min-w-0 ${theme.card}`}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-[16px] font-extrabold">지점별 비중</h3>
                    <div className={`inline-flex p-1 rounded-xl ${theme.sub}`}>
                      {[{ id: 'today', label: '오늘' }, { id: 'month', label: monthLabel }].map((m) => (
                        <button key={m.id} onClick={() => setShareMode(m.id)} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${shareMode === m.id ? theme.navOn : theme.muted}`}>{m.label}</button>
                      ))}
                    </div>
                  </div>
                  <div className="relative h-[185px] w-full my-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={donutData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={56} outerRadius={80} paddingAngle={3} stroke="none">
                          {donutData.map((d) => <Cell key={d.id} fill={d.color} />)}
                        </Pie>
                        <Tooltip formatter={(v) => fmtWon(v)} contentStyle={{ borderRadius: 14, border: 'none', backgroundColor: theme.tipHex, color: theme.tipTxt, fontSize: 12, fontWeight: 700 }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className={`text-[10.5px] font-bold ${theme.muted}`}>{shareMode === 'today' ? '오늘 합계' : `${monthLabel} 합계`}</span>
                      <span className="text-[15px] font-black tabular-nums mt-0.5">{fmtMan(donutTotal)}</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {donutData.map((d) => (
                      <div key={d.id} className="flex justify-between text-[12.5px] tabular-nums">
                        <span className="flex items-center gap-2 font-bold"><span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />{d.name}</span>
                        <span className="font-extrabold">{donutTotal > 0 ? ((d.value / donutTotal) * 100).toFixed(1) : '0.0'}% <span className={`text-[11px] font-medium ${theme.muted}`}>({fmtMan(d.value)})</span></span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            <div className="space-y-4">
              {selected === 'all'
                ? storeList.map((s) => <DailySalesCard key={s.id} store={s} monthLabel={monthLabel} loading={loading} theme={theme} />)
                : <DailySalesCard store={view} monthLabel={monthLabel} loading={loading} theme={theme} defaultExpanded />}
            </div>
          </div>
        )}

        {tab === 'compare' && (
          <div className="space-y-5 ds-up">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className={`rounded-[24px] p-5 ${theme.card}`}><p className={`text-[12px] font-bold ${theme.muted}`}>오늘 3매장 실매출 합계</p><p className="text-[26px] sm:text-[28px] font-black tabular-nums mt-1.5">{fmtWon(totalToday)}</p></div>
              <div className={`rounded-[24px] p-5 ${theme.card}`}><p className="text-[12px] font-bold text-sky-400">오늘 예상 실매출 합계 (미결제 포함)</p><p className="text-[26px] sm:text-[28px] font-black tabular-nums mt-1.5 text-sky-400">{fmtWon(totalExpected)}</p></div>
              <div className={`rounded-[24px] p-5 ${theme.card}`}><p className={`text-[12px] font-bold ${theme.muted}`}>{monthLabel} 누적 실매출 합계</p><p className="text-[26px] sm:text-[28px] font-black tabular-nums mt-1.5">{fmtWon(totalMonth)}</p></div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {[
                { title: '오늘 실매출 랭킹', total: totalToday, key: 'todaySales', Icon: Crown, iconCls: 'text-amber-400' },
                { title: `${monthLabel} 누적 실매출 랭킹`, total: totalMonth, key: 'monthSales', Icon: TrendingUp, iconCls: 'text-emerald-400' },
              ].map(({ title, total, key, Icon, iconCls }) => (
                <section key={key} className={`rounded-[26px] p-6 min-w-0 ${theme.card}`}>
                  <div className="flex items-center justify-between mb-5">
                    <h3 className="text-[16px] sm:text-[17px] font-black flex items-center gap-2"><Icon className={`w-5 h-5 ${iconCls}`} /> {title}</h3>
                    <span className={`text-[12px] font-bold tabular-nums ${theme.muted}`}>합계 {fmtWon(total)}</span>
                  </div>
                  <div className="space-y-3.5">
                    {[...storeList].sort((a, b) => Number(b[key] || 0) - Number(a[key] || 0)).map((s, idx) => {
                      const m = STORE_META[s.id];
                      const val = Number(s[key] || 0);
                      const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
                      return (
                        <div key={s.id} className={`rounded-2xl p-4 ${theme.sub}`}>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-6 h-6 rounded-lg text-[12px] font-black flex items-center justify-center text-white shrink-0" style={{ backgroundColor: m.color }}>{idx + 1}</span>
                              <span className="text-[15px] font-extrabold truncate">{s.name}</span>
                              {key === 'todaySales' && s.isClosedToday && <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${theme.sub} ${theme.muted}`}>휴무</span>}
                            </div>
                            <span className="text-[15.5px] font-black tabular-nums shrink-0">{fmtWon(val)}</span>
                          </div>
                          <div className={`h-2 w-full rounded-full overflow-hidden ${theme.isDark ? 'bg-white/[0.08]' : 'bg-slate-200'}`}>
                            <div style={{ width: `${pct}%`, backgroundColor: m.color }} className="h-full rounded-full transition-all duration-500" />
                          </div>
                          <div className={`flex justify-between text-[11.5px] mt-2 tabular-nums ${theme.muted}`}>
                            <span>{key === 'todaySales' ? `비중 ${pct}%` : `일 평균 ${fmtWon(s.monthDailyAvgSales)}${s.activeDays ? ` (${s.activeDays}일)` : ''}`}</span>
                            {s.id === 'goteat_seolleung' && Number(s.unpaidSales) > 0
                              ? <span className="font-bold text-sky-400">예상 {fmtWon(key === 'todaySales' ? s.expectedSales : s.monthExpectedSales)}</span>
                              : <span className="font-bold" style={{ color: m.color }}>비중 {pct}%</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            <section className={`rounded-[26px] p-5 sm:p-6 min-w-0 ${theme.card}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 className="text-[16px] font-black">3매장 일별 실매출 흐름 비교</h3>
                <div className="flex items-center gap-3 text-[11.5px] font-bold">
                  {STORE_IDS.map((id) => (
                    <span key={id} className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: STORE_META[id].color }} />
                      {STORE_META[id].short}
                    </span>
                  ))}
                </div>
              </div>
              <div className="h-[280px] sm:h-[300px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={combinedDaily} margin={{ top: 10, right: 12, left: -10, bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme.grid} />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} interval={0} tick={(p) => <DayTick {...p} data={combinedDaily} theme={theme} accent={theme.acHex} />} />
                    <YAxis axisLine={false} tickLine={false} tickFormatter={fmtAxis} tick={{ fontSize: 10.5, fill: theme.axSub }} />
                    <Tooltip content={<ChartTip theme={theme} monthLabel={monthLabel} />} />
                    {STORE_IDS.map((id) => (
                      <Line key={id} type="monotone" dataKey={id} name={STORE_META[id].short} stroke={STORE_META[id].color} strokeWidth={2.5} dot={{ r: 2.5, strokeWidth: 0 }} activeDot={{ r: 5 }} />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className={`rounded-[26px] p-5 sm:p-6 min-w-0 ${theme.card}`}>
              <h3 className="text-[16px] font-black mb-4">요일별 평균 실매출 매트릭스</h3>
              <div className="overflow-x-auto no-scrollbar">
                <table className="w-full min-w-[460px] text-left border-collapse">
                  <thead>
                    <tr className={`border-b text-[12px] font-bold ${theme.div} ${theme.muted}`}>
                      <th className="pb-3 pr-3">매장</th>
                      {WEEKDAY_ORDER.map((w) => <th key={w.idx} className={`pb-3 text-center ${w.idx === 0 ? 'text-rose-400' : w.idx === 6 ? 'text-sky-400' : ''}`}>{w.label}</th>)}
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${theme.div}`}>
                    {storeList.map((s) => {
                      const m = STORE_META[s.id];
                      const avgs = WEEKDAY_ORDER.map((w) => {
                        if ((s.closedWeekdays || []).includes(w.idx)) return { ...w, val: -1 };
                        const list = (s.dailySales || []).filter((it) => it.weekdayIndex === w.idx && Number(it.sales) > 0);
                        return { ...w, val: list.length ? Math.round(list.reduce((a, c) => a + Number(c.sales), 0) / list.length) : 0 };
                      });
                      const best = Math.max(...avgs.map((r) => r.val));
                      return (
                        <tr key={s.id} className="text-[13px] tabular-nums">
                          <td className="py-3.5 pr-3 font-extrabold whitespace-nowrap">
                            <span className="inline-flex items-center gap-2"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.color }} />{m.short}</span>
                          </td>
                          {avgs.map((c) => (
                            <td key={c.idx} className="py-3.5 text-center">
                              <span className={`inline-block px-2 py-1 rounded-lg font-bold ${c.val === -1 ? `text-[11px] ${theme.muted}` : c.val > 0 && c.val === best ? 'text-white' : ''}`} style={c.val > 0 && c.val === best ? { backgroundColor: m.color } : undefined}>
                                {c.val === -1 ? '휴무' : fmtMan(c.val)}
                              </span>
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === 'daily' && (
          <section className={`rounded-[26px] p-5 sm:p-6 ds-up min-w-0 ${theme.card}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-[18px] font-black">{meta.name} · {monthLabel} 일별 리포트</h3>
                <p className={`text-[12px] mt-0.5 ${theme.muted}`}>1일 ~ {dayOfMonth}일 전체 실매출액 기록</p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {expMode === 'table' && (
                  <div className={`inline-flex p-1 rounded-xl ${theme.sub}`}>
                    {[{ id: 'desc', l: '최신순' }, { id: 'asc', l: '날짜순' }, { id: 'high', l: '높은순' }].map((o) => (
                      <button key={o.id} onClick={() => setExpSort(o.id)} className={`px-2.5 py-1.5 rounded-lg text-[11.5px] font-bold transition ${expSort === o.id ? theme.navOn : theme.muted}`}>{o.l}</button>
                    ))}
                  </div>
                )}
                <div className={`inline-flex p-1 rounded-xl ${theme.sub}`}>
                  {[{ id: 'chart', l: '그래프', Icon: BarChart3 }, { id: 'table', l: '표', Icon: List }].map(({ id, l, Icon }) => (
                    <button key={id} onClick={() => setExpMode(id)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-bold transition ${expMode === id ? theme.navOn : theme.muted}`}>
                      <Icon className="w-3.5 h-3.5" /> {l}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {expMode === 'chart' ? (
              <div className="h-[320px] sm:h-[360px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={selected === 'all' ? combinedDaily : view.dailySales || []} margin={{ top: 12, right: 12, left: -6, bottom: 18 }}>
                    <defs>
                      <linearGradient id="dsExpGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={meta.color} stopOpacity={0.38} />
                        <stop offset="95%" stopColor={meta.color} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme.grid} />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} interval={0} tick={(p) => <DayTick {...p} data={selected === 'all' ? combinedDaily : view.dailySales || []} theme={theme} accent={meta.color} />} />
                    <YAxis axisLine={false} tickLine={false} tickFormatter={fmtAxis} tick={{ fontSize: 11, fill: theme.axSub }} />
                    <Tooltip content={<ChartTip theme={theme} monthLabel={monthLabel} />} />
                    <Area type="monotone" dataKey="sales" name={meta.short} stroke={meta.color} strokeWidth={3} fill="url(#dsExpGrad)" dot={{ r: 3, strokeWidth: 0 }} activeDot={{ r: 6 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : selected === 'all' ? (
              <div>
                <div className={`hidden sm:grid grid-cols-12 text-[11.5px] font-bold pb-2.5 border-b ${theme.div} ${theme.muted}`}>
                  <div className="col-span-3">날짜 (요일)</div><div className="col-span-2 text-right">솔솥 역삼</div>
                  <div className="col-span-2 text-right">솔솥 GFC</div><div className="col-span-2 text-right">갓잇 선릉</div><div className="col-span-3 text-right">합계</div>
                </div>
                <div className={`divide-y ${theme.div}`}>
                  {explorerRows.map((r) => (
                    <div key={r.date} className={`py-3 ${r.isToday ? `${theme.sub} -mx-3 px-3 rounded-xl` : ''}`}>
                      <div className="grid grid-cols-2 sm:grid-cols-12 items-center tabular-nums">
                        <div className="sm:col-span-3 flex items-center gap-2">
                          <span className="text-[13.5px] font-bold w-9">{r.day}일</span>
                          <span className={`text-[11px] font-extrabold w-6 h-6 rounded-lg flex items-center justify-center ${r.weekdayIndex === 0 ? 'bg-rose-500/15 text-rose-400' : r.weekdayIndex === 6 ? 'bg-sky-500/15 text-sky-400' : `${theme.sub} ${theme.muted}`}`}>{r.weekday}</span>
                          {r.isToday && <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-blue-500 text-white">오늘</span>}
                        </div>
                        <div className="hidden sm:block sm:col-span-2 text-right text-[13px] font-semibold">{r.solsot_yeoksam > 0 ? fmtWon(r.solsot_yeoksam) : '-'}</div>
                        <div className="hidden sm:block sm:col-span-2 text-right text-[13px] font-semibold">{r.weekdayIndex === 0 && r.solsot_gfc === 0 ? '휴무' : r.solsot_gfc > 0 ? fmtWon(r.solsot_gfc) : '-'}</div>
                        <div className="hidden sm:block sm:col-span-2 text-right text-[13px] font-semibold">{r.goteat_seolleung > 0 ? fmtWon(r.goteat_seolleung) : '-'}</div>
                        <div className="sm:col-span-3 text-right text-[14.5px] font-black">{fmtWon(r.sales)}</div>
                      </div>
                      <div className={`sm:hidden flex justify-between text-[11px] mt-1.5 tabular-nums ${theme.muted}`}>
                        <span>역삼 {fmtMan(r.solsot_yeoksam)}</span>
                        <span>GFC {r.weekdayIndex === 0 && r.solsot_gfc === 0 ? '휴무' : fmtMan(r.solsot_gfc)}</span>
                        <span>갓잇 {fmtMan(r.goteat_seolleung)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <div className={`flex justify-between text-[11.5px] font-bold pb-2.5 border-b ${theme.div} ${theme.muted}`}><span>날짜 (요일)</span><span>실매출액</span></div>
                <div className={`divide-y ${theme.div}`}>
                  {explorerRows.map((it) => {
                    const s = Number(it.sales || 0);
                    const isClosed = view.closedWeekdays.includes(it.weekdayIndex) && s === 0;
                    return (
                      <div key={it.date} className={`flex items-center justify-between py-3 ${it.isToday ? `${theme.sub} -mx-3 px-3 rounded-xl` : ''}`}>
                        <div className="flex items-center gap-2">
                          <span className="text-[13.5px] font-bold tabular-nums w-9">{it.day}일</span>
                          <span className={`text-[11px] font-extrabold w-6 h-6 rounded-lg flex items-center justify-center ${it.weekdayIndex === 0 ? 'bg-rose-500/15 text-rose-400' : it.weekdayIndex === 6 ? 'bg-sky-500/15 text-sky-400' : `${theme.sub} ${theme.muted}`}`}>{it.weekday}</span>
                          {it.isToday && <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded text-white" style={{ backgroundColor: meta.color }}>오늘</span>}
                        </div>
                        <div className="text-right tabular-nums">
                          <p className={`text-[14.5px] font-extrabold ${s === 0 ? theme.muted : ''}`}>{isClosed ? '정기휴무' : s > 0 ? fmtWon(s) : '0원'}</p>
                          {isGoteat && it.isToday && Number(it.unpaidSales) > 0 && <p className="text-[11px] font-bold text-sky-400 mt-0.5">예상 {fmtWon(it.expectedSales)}</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* ★ 골드 시그니처 푸터 */}
        <PoweredByBadge theme={theme} />
      </main>

      {/* 모바일 플로팅 독 (솔리드 불투명 배경) */}
      <nav className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-32px)] max-w-[360px] pb-safe">
        <div
          style={{ backgroundColor: theme.popHex }}
          className={`grid grid-cols-3 p-1.5 rounded-[22px] border shadow-2xl ${theme.popBorder}`}
        >
          {navTabs.map(({ id, short, Icon }) => (
            <button key={id} onClick={() => setTab(id)} className={`flex items-center justify-center gap-1.5 py-2.5 rounded-2xl text-[12.5px] font-extrabold transition ${tab === id ? theme.navOn : theme.muted}`}>
              <Icon className="w-4 h-4" /> {short}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
