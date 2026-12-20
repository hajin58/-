import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Building2,
  RefreshCw,
  Lock,
  ChevronRight,
  AlertTriangle,
  BarChart3,
  Home,
  Sun,
  Moon,
  Delete,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  List,
  Sparkles,
  TrendingUp,
  Activity,
  Calendar,
  Clock,
  Crown,
  Layers,
  ShieldCheck,
  Flame,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  AreaChart,
  Area,
  LineChart,
  Line,
  PieChart,
  Pie,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

const POLL_INTERVAL_MS = 3000;

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const WEEKDAY_ORDER = [
  { idx: 1, label: '월' },
  { idx: 2, label: '화' },
  { idx: 3, label: '수' },
  { idx: 4, label: '목' },
  { idx: 5, label: '금' },
  { idx: 6, label: '토' },
  { idx: 0, label: '일' },
];

const STORE_META = {
  all: {
    id: 'all',
    name: '전체 매장 합산',
    shortName: '전체 합산',
    color: '#3B82F6',
    secondary: '#06B6D4',
    gradient: 'from-blue-500 via-indigo-500 to-cyan-400',
    glowDark: 'rgba(59,130,246,0.22)',
    glowLight: 'rgba(59,130,246,0.12)',
    tag: 'TOTAL',
  },
  solsot_yeoksam: {
    id: 'solsot_yeoksam',
    name: '솔솥 역삼점',
    shortName: '솔솥 역삼',
    color: '#F59E0B',
    secondary: '#EA580C',
    gradient: 'from-amber-400 via-amber-500 to-orange-500',
    glowDark: 'rgba(245,158,11,0.22)',
    glowLight: 'rgba(245,158,11,0.12)',
    tag: 'YEOKSAM',
    holidayLabel: '연중무휴',
  },
  solsot_gfc: {
    id: 'solsot_gfc',
    name: '솔솥 GFC점',
    shortName: '솔솥 GFC',
    color: '#10B981',
    secondary: '#14B8A6',
    gradient: 'from-emerald-400 via-emerald-500 to-teal-500',
    glowDark: 'rgba(16,185,129,0.22)',
    glowLight: 'rgba(16,185,129,0.12)',
    tag: 'GFC',
    holidayLabel: '일요일 휴무',
  },
  goteat_seolleung: {
    id: 'goteat_seolleung',
    name: '갓잇 선릉점',
    shortName: '갓잇 선릉',
    color: '#FF5C38',
    secondary: '#F43F5E',
    gradient: 'from-orange-500 via-rose-500 to-pink-500',
    glowDark: 'rgba(255,92,56,0.22)',
    glowLight: 'rgba(255,92,56,0.12)',
    tag: 'SEOLLEUNG',
    holidayLabel: '연중무휴',
  },
};

const STORE_IDS = ['solsot_yeoksam', 'solsot_gfc', 'goteat_seolleung'];

const INITIAL_STORES = {
  solsot_yeoksam: {
    name: '솔솥 역삼점',
    shortName: '솔솥 역삼',
    connected: false,
    todaySales: 0,
    unpaidSales: 0,
    expectedSales: 0,
    monthSales: 0,
    monthExpectedSales: 0,
    monthDailyAvgSales: 0,
    activeDays: 0,
    prevWeekSales: 0,
    closedWeekdays: [],
    isClosedToday: false,
    dailySupported: true,
    dailySales: [],
    debugReason: '',
  },
  solsot_gfc: {
    name: '솔솥 GFC점',
    shortName: '솔솥 GFC',
    connected: false,
    todaySales: 0,
    unpaidSales: 0,
    expectedSales: 0,
    monthSales: 0,
    monthExpectedSales: 0,
    monthDailyAvgSales: 0,
    activeDays: 0,
    prevWeekSales: 0,
    closedWeekdays: [0],
    isClosedToday: false,
    dailySupported: true,
    dailySales: [],
    debugReason: '',
  },
  goteat_seolleung: {
    name: '갓잇 선릉점',
    shortName: '갓잇 선릉',
    connected: false,
    todaySales: 0,
    unpaidSales: 0,
    expectedSales: 0,
    monthSales: 0,
    monthExpectedSales: 0,
    monthDailyAvgSales: 0,
    activeDays: 0,
    prevWeekSales: 0,
    closedWeekdays: [],
    isClosedToday: false,
    dailySupported: true,
    dailySales: [],
    debugReason: '',
  },
};

function getKstNow() {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs + 9 * 3600000);
}

function getKoreanDateLabel(kstDate) {
  const d = kstDate || getKstNow();
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
}

function getDigitalClock(kstDate) {
  const d = kstDate || getKstNow();
  return [
    String(d.getHours()).padStart(2, '0'),
    String(d.getMinutes()).padStart(2, '0'),
    String(d.getSeconds()).padStart(2, '0'),
  ].join(':');
}

function getGreetingByHour(hour) {
  if (hour >= 5 && hour < 11) {
    return {
      pill: 'MORNING BRIEFING',
      sub: '활기찬 오전입니다. 세 매장의 오늘 실매출을 실시간으로 준비했습니다.',
    };
  }
  if (hour >= 11 && hour < 14) {
    return {
      pill: 'LUNCH PEAK',
      sub: '점심 피크 타임입니다. 3개 매장의 실시간 주문 흐름이 빠르게 집계 중입니다.',
    };
  }
  if (hour >= 14 && hour < 17) {
    return {
      pill: 'AFTERNOON PULSE',
      sub: '오후 구간입니다. 누적 실매출 페이스를 점검하고 저녁 피크를 대비해 보세요.',
    };
  }
  if (hour >= 17 && hour < 22) {
    return {
      pill: 'DINNER PRIME',
      sub: '저녁 메인 타임입니다. 갓잇 미결제 테이블까지 예상 실매출에 즉시 반영됩니다.',
    };
  }
  return {
    pill: 'NIGHT WRAP-UP',
    sub: '오늘 하루도 정말 수고 많으셨습니다. 마감 기준 실매출 현황을 정리했습니다.',
  };
}

function formatWon(value) {
  return `${Math.round(Number(value || 0)).toLocaleString('ko-KR')}원`;
}

function formatMan(value) {
  const n = Number(value || 0);
  if (n <= 0) return '-';
  if (n >= 1000000) return `${Math.round(n / 10000)}만`;
  if (n >= 10000) return `${(n / 10000).toFixed(1)}만`;
  return `${Math.round(n / 1000)}천`;
}

function formatAxisWon(value) {
  const n = Number(value || 0);
  if (n === 0) return '0';
  if (n >= 10000) return `${Math.round(n / 10000)}만`;
  return `${n.toLocaleString('ko-KR')}`;
}

function mergeStoreUpdate(prevStore, incomingStore) {
  if (!incomingStore) return prevStore;

  let nextDaily = prevStore.dailySales || [];
  if (Array.isArray(incomingStore.dailySales)) {
    nextDaily = incomingStore.dailySales;
  } else if (nextDaily.length > 0) {
    nextDaily = nextDaily.map((item) =>
      item.isToday
        ? {
            ...item,
            sales: Number(incomingStore.todaySales ?? item.sales),
            unpaidSales: Number(incomingStore.unpaidSales ?? item.unpaidSales),
            expectedSales: Number(incomingStore.expectedSales ?? item.expectedSales),
          }
        : item
    );
  }

  return {
    ...prevStore,
    ...incomingStore,
    dailySales: nextDaily,
  };
}

function buildCombinedDaily(storesObj) {
  const map = new Map();
  STORE_IDS.forEach((id) => {
    const list = storesObj[id]?.dailySales || [];
    list.forEach((item) => {
      if (!map.has(item.date)) {
        map.set(item.date, {
          date: item.date,
          day: item.day,
          label: `${item.day}(${item.weekday})`,
          weekday: item.weekday,
          weekdayIndex: item.weekdayIndex,
          isToday: Boolean(item.isToday),
          solsot_yeoksam: 0,
          solsot_gfc: 0,
          goteat_seolleung: 0,
          sales: 0,
          unpaidSales: 0,
          expectedSales: 0,
        });
      }
      const row = map.get(item.date);
      const s = Number(item.sales || 0);
      const u = Number(item.unpaidSales || 0);
      row[id] = s;
      row.sales += s;
      row.unpaidSales += u;
      row.expectedSales += s + u;
      if (item.isToday) row.isToday = true;
    });
  });
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function calcGrowth(current, prev) {
  if (!prev || prev <= 0) return null;
  const pct = ((current - prev) / prev) * 100;
  return {
    abs: Math.abs(pct).toFixed(1),
    isUp: pct > 0,
    isZero: Math.abs(pct) < 0.05,
  };
}

/* =========================
   전역 스타일 & 애니메이션 (별도 CSS 파일 없이 즉시 적용)
========================= */
function GlobalStyles() {
  return (
    <style>{`
      .ds-font {
        font-family: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, system-ui, Roboto, sans-serif;
      }
      .ds-bg-grid-dark {
        background-image:
          radial-gradient(circle at 1px 1px, rgba(255,255,255,0.05) 1px, transparent 0);
        background-size: 28px 28px;
      }
      .ds-bg-grid-light {
        background-image:
          radial-gradient(circle at 1px 1px, rgba(15,23,42,0.045) 1px, transparent 0);
        background-size: 28px 28px;
      }
      @keyframes dsFadeUp {
        from { opacity: 0; transform: translateY(12px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .ds-fade-up {
        animation: dsFadeUp 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
      }
      @keyframes dsSyncBar {
        from { transform: scaleX(0); }
        to { transform: scaleX(1); }
      }
      .ds-sync-bar {
        transform-origin: left center;
        animation: dsSyncBar ${POLL_INTERVAL_MS}ms linear forwards;
      }
      @keyframes dsShake {
        0%, 100% { transform: translateX(0); }
        20% { transform: translateX(-7px); }
        40% { transform: translateX(7px); }
        60% { transform: translateX(-4px); }
        80% { transform: translateX(4px); }
      }
      .ds-shake {
        animation: dsShake 0.35s ease;
      }
      @keyframes dsShimmer {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }
      .ds-text-shimmer {
        background-size: 220% 220%;
        animation: dsShimmer 6s ease infinite;
      }
      .no-scrollbar::-webkit-scrollbar { display: none; }
      .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      .tabular-nums { font-variant-numeric: tabular-nums; }
      .pb-safe { padding-bottom: max(12px, env(safe-area-inset-bottom)); }
    `}</style>
  );
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      const saved = localStorage.getItem('dearspoon_theme_v2');
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('dearspoon_theme_v2', darkMode ? 'dark' : 'light');
    } catch (_) {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', darkMode ? '#07080B' : '#F3F5F8');
  }, [darkMode]);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch('/api/auth', { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated) {
            setIsAuthenticated(true);
            if (data.welcomeMessage) setWelcomeMessage(data.welcomeMessage);
          }
        }
      } catch (err) {
        console.error('인증 확인 실패:', err);
      } finally {
        setIsCheckingAuth(false);
      }
    };
    checkAuth();
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth', { method: 'DELETE', credentials: 'include' });
    } catch (_) {}
    setIsAuthenticated(false);
    setWelcomeMessage('');
  };

  return (
    <div className="ds-font">
      <GlobalStyles />
      {isCheckingAuth ? (
        <div
          className={`min-h-[100dvh] flex flex-col items-center justify-center ${
            darkMode ? 'bg-[#07080B] text-white' : 'bg-[#F3F5F8] text-[#0F172A]'
          }`}
        >
          <div className="w-10 h-10 rounded-full border-[3px] border-amber-500/20 border-t-amber-500 animate-spin" />
          <p className="mt-4 text-xs font-semibold tracking-widest uppercase opacity-60">
            DEARSPOON CONSOLE
          </p>
        </div>
      ) : !isAuthenticated ? (
        <PinLoginScreen
          darkMode={darkMode}
          onSuccess={() => {
            setWelcomeMessage('사장님 환영합니다.');
            setIsAuthenticated(true);
          }}
        />
      ) : (
        <DashboardShell
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((prev) => !prev)}
          onLogout={handleLogout}
          welcomeMessage={welcomeMessage}
        />
      )}
    </div>
  );
}

/* =========================
   플래그십 스플릿 PIN 로그인 화면
========================= */
function PinLoginScreen({ darkMode, onSuccess }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const submitPin = useCallback(
    async (code) => {
      if (submitting) return;
      setSubmitting(true);
      setError('');

      try {
        const res = await fetch('/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ password: code }),
        });
        const data = await res.json();
        if (res.ok && data.authenticated) {
          onSuccess();
        } else {
          setError(data.error || '비밀번호가 올바르지 않습니다');
          setShakeKey((k) => k + 1);
          setPin('');
        }
      } catch {
        setError('서버에 연결할 수 없습니다');
        setShakeKey((k) => k + 1);
        setPin('');
      } finally {
        setSubmitting(false);
      }
    },
    [onSuccess, submitting]
  );

  const handleDigit = useCallback(
    (digit) => {
      if (submitting || pin.length >= 6) return;
      setError('');
      const next = pin + digit;
      setPin(next);
      if (next.length === 6) submitPin(next);
    },
    [pin, submitting, submitPin]
  );

  const handleBackspace = useCallback(() => {
    if (submitting) return;
    setPin((prev) => prev.slice(0, -1));
  }, [submitting]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key >= '0' && e.key <= '9') handleDigit(e.key);
      else if (e.key === 'Backspace') handleBackspace();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit, handleBackspace]);

  const bg = darkMode ? 'bg-[#07080B] text-white' : 'bg-[#F3F5F8] text-[#0F172A]';
  const gridClass = darkMode ? 'ds-bg-grid-dark' : 'ds-bg-grid-light';

  return (
    <div className={`min-h-[100dvh] relative overflow-hidden ${bg} ${gridClass}`}>
      {/* 배경 Ambient 광원 */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -top-32 -left-32 w-[480px] h-[480px] rounded-full blur-[120px]"
          style={{ background: darkMode ? 'rgba(245,158,11,0.14)' : 'rgba(245,158,11,0.18)' }}
        />
        <div
          className="absolute -bottom-40 -right-24 w-[520px] h-[520px] rounded-full blur-[130px]"
          style={{ background: darkMode ? 'rgba(59,130,246,0.16)' : 'rgba(59,130,246,0.14)' }}
        />
      </div>

      <div className="relative z-10 min-h-[100dvh] max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 items-center px-6 py-10">
        {/* 데스크톱 좌측 에디토리얼 히어로 패널 */}
        <div className="hidden lg:flex flex-col justify-between h-[560px] rounded-[36px] p-10 bg-gradient-to-br from-[#12151E] via-[#0D1018] to-[#0A0C12] border border-white/[0.08] text-white shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-72 h-72 bg-amber-500/15 rounded-full blur-[80px]" />
          <div className="absolute bottom-0 left-0 w-72 h-72 bg-blue-500/15 rounded-full blur-[90px]" />

          <div className="relative z-10 flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-400 via-orange-500 to-rose-500 flex items-center justify-center shadow-lg shadow-amber-500/25">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-lg font-black tracking-tight">DEARSPOON</p>
              <p className="text-[11px] text-white/50 font-semibold tracking-[0.2em]">
                EXECUTIVE CONSOLE
              </p>
            </div>
          </div>

          <div className="relative z-10">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider px-3 py-1 rounded-full bg-white/[0.08] border border-white/[0.1] text-amber-300 mb-5">
              <Sparkles className="w-3.5 h-3.5" />
              REALTIME STORE TELEMETRY
            </span>
            <h1 className="text-4xl font-black leading-[1.18] tracking-tight">
              세 매장의 흐름을
              <br />
              <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 bg-clip-text text-transparent">
                단 하나의 화면
              </span>
              에서.
            </h1>
            <p className="text-sm text-white/60 mt-4 leading-relaxed max-w-sm">
              실시간 실매출액부터 갓잇 미결제 테이블 예상 매출, 월간 요일별 추이까지 3초 주기로
              선명하게 집계합니다.
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap gap-2">
            {STORE_IDS.map((id) => (
              <div
                key={id}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/[0.06] border border-white/[0.09] text-xs font-semibold text-white/85"
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: STORE_META[id].color }}
                />
                {STORE_META[id].name}
              </div>
            ))}
          </div>
        </div>

        {/* 우측 PIN 인증 카드 (모바일 메인) */}
        <div className="flex flex-col items-center justify-center w-full">
          <div
            className={`w-full max-w-[400px] rounded-[32px] p-7 sm:p-9 backdrop-blur-2xl border shadow-2xl ${
              darkMode
                ? 'bg-[#101218]/85 border-white/[0.08] shadow-black/50'
                : 'bg-white/90 border-black/[0.06] shadow-slate-300/40'
            }`}
          >
            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-400 via-orange-500 to-rose-500 text-white flex items-center justify-center shadow-lg shadow-orange-500/25 mb-4">
                <Building2 className="w-6 h-6" />
              </div>
              <h2 className="text-[22px] font-black tracking-tight">디어스푼 통합 관제</h2>
              <p className={`text-[13px] mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                관리자 비밀번호 6자리를 입력해 주세요
              </p>

              {/* 6자리 도트 */}
              <div
                key={shakeKey}
                className={`flex items-center gap-3.5 mt-7 mb-2 ${shakeKey > 0 ? 'ds-shake' : ''}`}
              >
                {[0, 1, 2, 3, 4, 5].map((idx) => {
                  const filled = idx < pin.length;
                  return (
                    <div
                      key={idx}
                      className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                        filled
                          ? 'bg-gradient-to-tr from-amber-400 to-orange-500 scale-125 shadow-[0_0_12px_rgba(245,158,11,0.6)]'
                          : darkMode
                          ? 'bg-white/[0.12]'
                          : 'bg-slate-200'
                      }`}
                    />
                  );
                })}
              </div>

              <div className="h-6 flex items-center justify-center mt-1">
                {error && <p className="text-xs font-semibold text-rose-400">{error}</p>}
                {submitting && (
                  <p className="text-xs font-semibold text-amber-400">보안 인증 확인 중...</p>
                )}
              </div>
            </div>

            {/* 숫자 키패드 */}
            <div className="grid grid-cols-3 gap-2.5 mt-4 select-none">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleDigit(num)}
                  className={`h-14 sm:h-[60px] rounded-2xl text-[22px] font-bold tabular-nums transition-all active:scale-95 ${
                    darkMode
                      ? 'bg-white/[0.04] hover:bg-white/[0.09] text-white border border-white/[0.04]'
                      : 'bg-slate-100/80 hover:bg-slate-200/80 text-slate-900'
                  }`}
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPin('')}
                className={`h-14 sm:h-[60px] rounded-2xl text-[13px] font-semibold transition active:scale-95 ${
                  darkMode
                    ? 'text-slate-400 hover:bg-white/[0.06]'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                초기화
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className={`h-14 sm:h-[60px] rounded-2xl text-[22px] font-bold tabular-nums transition-all active:scale-95 ${
                  darkMode
                    ? 'bg-white/[0.04] hover:bg-white/[0.09] text-white border border-white/[0.04]'
                    : 'bg-slate-100/80 hover:bg-slate-200/80 text-slate-900'
                }`}
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                aria-label="지우기"
                className={`h-14 sm:h-[60px] rounded-2xl flex items-center justify-center transition active:scale-95 ${
                  darkMode
                    ? 'text-slate-300 hover:bg-white/[0.06]'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            <div
              className={`mt-6 pt-4 border-t flex items-center justify-center gap-1.5 text-[11px] font-medium ${
                darkMode
                  ? 'border-white/[0.06] text-slate-500'
                  : 'border-slate-100 text-slate-400'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              솔솥 역삼 · 솔솥 GFC · 갓잇 선릉 통합 보안 접속
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================
   상단 웰컴 마스트헤드 배너 (독립 1초 시계로 차트 리렌더 방지)
========================= */
function WelcomeMasthead({ storeList, syncTick, darkMode, customMessage }) {
  const [kstNow, setKstNow] = useState(() => getKstNow());

  useEffect(() => {
    const timer = setInterval(() => setKstNow(getKstNow()), 1000);
    return () => clearInterval(timer);
  }, []);

  const greeting = getGreetingByHour(kstNow.getHours());
  const dateText = getKoreanDateLabel(kstNow);
  const clockText = getDigitalClock(kstNow);

  return (
    <section
      className={`ds-fade-up relative overflow-hidden rounded-[26px] border p-5 sm:p-6 ${
        darkMode
          ? 'bg-gradient-to-r from-[#141722] via-[#101219] to-[#16131C] border-white/[0.08] shadow-[0_12px_40px_-12px_rgba(0,0,0,0.7)]'
          : 'bg-gradient-to-r from-[#FFFDF7] via-white to-[#F4F8FF] border-black/[0.06] shadow-[0_8px_30px_-14px_rgba(15,23,42,0.12)]'
      }`}
    >
      {/* 내부 장식 광원 */}
      <div
        className="pointer-events-none absolute -top-16 -right-12 w-56 h-56 rounded-full blur-[70px]"
        style={{ background: darkMode ? 'rgba(245,158,11,0.16)' : 'rgba(245,158,11,0.22)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-16 left-1/3 w-56 h-56 rounded-full blur-[75px]"
        style={{ background: darkMode ? 'rgba(59,130,246,0.12)' : 'rgba(59,130,246,0.14)' }}
      />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 text-[10.5px] font-extrabold tracking-[0.14em] px-2.5 py-1 rounded-full border ${
                darkMode
                  ? 'bg-amber-500/12 border-amber-400/30 text-amber-300'
                  : 'bg-amber-50 border-amber-200 text-amber-700'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              {greeting.pill}
            </span>
            <span className={`text-[12px] font-medium ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {dateText}
            </span>
          </div>

          <h2 className="text-[24px] sm:text-[28px] font-black tracking-tight leading-tight">
            <span
              className={`ds-text-shimmer bg-clip-text text-transparent ${
                darkMode
                  ? 'bg-gradient-to-r from-amber-200 via-amber-400 to-orange-400'
                  : 'bg-gradient-to-r from-slate-900 via-amber-600 to-orange-600'
              }`}
            >
              사장님, 환영합니다
            </span>
            <span className="ml-2 inline-block align-middle text-[20px]">✨</span>
          </h2>

          <p className={`text-[13px] font-medium ${darkMode ? 'text-slate-300/85' : 'text-slate-600'}`}>
            {customMessage && customMessage !== '사장님 환영합니다.' ? `${customMessage} · ` : ''}
            {greeting.sub}
          </p>
        </div>

        {/* 우측: 실시간 시계 + 3개 매장 연결 상태 LED */}
        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {storeList.map((store) => {
              const meta = STORE_META[store.id];
              return (
                <span
                  key={store.id}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-bold border ${
                    darkMode
                      ? 'bg-white/[0.04] border-white/[0.08] text-slate-200'
                      : 'bg-slate-900/[0.04] border-slate-900/[0.06] text-slate-700'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      store.connected ? 'animate-pulse' : 'bg-rose-500'
                    }`}
                    style={store.connected ? { backgroundColor: meta.color } : undefined}
                  />
                  {meta.shortName}
                  {store.isClosedToday && (
                    <span className={`text-[9.5px] opacity-60`}>휴무</span>
                  )}
                </span>
              );
            })}
          </div>

          <div
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl border tabular-nums ${
              darkMode
                ? 'bg-black/40 border-white/[0.08] text-white'
                : 'bg-white border-slate-200/80 text-slate-900 shadow-sm'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[14px] font-extrabold tracking-wider">{clockText}</span>
          </div>
        </div>
      </div>

      {/* 하단 3초 실시간 동기화 진행 게이지 */}
      <div
        className={`absolute bottom-0 left-0 right-0 h-[2px] ${
          darkMode ? 'bg-white/[0.05]' : 'bg-slate-200/70'
        }`}
      >
        <div
          key={syncTick}
          className="ds-sync-bar h-full bg-gradient-to-r from-amber-400 via-orange-500 to-blue-500"
        />
      </div>
    </section>
  );
}

/* =========================
   Recharts 공통 커스텀 툴팁
========================= */
function CustomChartTooltip({ active, payload, label, darkMode, monthLabel }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload || {};

  return (
    <div
      className={`rounded-2xl px-3.5 py-2.5 border backdrop-blur-xl shadow-xl text-xs ${
        darkMode
          ? 'bg-[#12151E]/95 border-white/[0.12] text-white'
          : 'bg-white/95 border-slate-200 text-slate-900'
      }`}
    >
      <p className="font-extrabold mb-1.5 flex items-center gap-1.5">
        <span>
          {row.day ? `${monthLabel} ${row.day}일` : label}
          {row.weekday ? ` (${row.weekday})` : ''}
        </span>
        {row.isToday && (
          <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400">
            오늘
          </span>
        )}
      </p>
      <div className="space-y-1 tabular-nums">
        {payload.map((entry, idx) => (
          <div key={`${entry.dataKey}-${idx}`} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 opacity-80">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: entry.color || entry.fill || '#3B82F6' }}
              />
              {entry.name}
            </span>
            <span className="font-extrabold">{formatWon(entry.value)}</span>
          </div>
        ))}
        {payload.length > 1 && row.sales !== undefined && (
          <div
            className={`pt-1 mt-1 border-t flex items-center justify-between gap-4 font-black ${
              darkMode ? 'border-white/[0.1]' : 'border-slate-200'
            }`}
          >
            <span>합계</span>
            <span>{formatWon(row.sales)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/* =========================
   개별 매장 12월 일매출 카드 (Recharts 그래프 ↔ 미니멀 표, 비고 없음)
========================= */
function DailySalesCard({
  store,
  monthLabel,
  loadingDaily,
  darkMode,
  cardClass,
  subtleBg,
  mutedText,
  divider,
  defaultExpanded = false,
}) {
  const [viewMode, setViewMode] = useState('chart'); // chart | table
  const [expandedTable, setExpandedTable] = useState(defaultExpanded);

  const meta = STORE_META[store.id] || STORE_META.all;
  const isGoteat = store.id === 'goteat_seolleung';
  const closedWeekdays = store.closedWeekdays || [];
  const list = Array.isArray(store.dailySales) ? store.dailySales : [];

  const weekdayAverages = WEEKDAY_ORDER.map(({ idx, label }) => {
    const isRegularClosed = closedWeekdays.includes(idx);
    const matched = list.filter((item) => item.weekdayIndex === idx && Number(item.sales) > 0);
    const avg =
      matched.length > 0
        ? Math.round(matched.reduce((acc, cur) => acc + Number(cur.sales), 0) / matched.length)
        : 0;
    return { idx, label, avg, isRegularClosed };
  });

  const bestDay = useMemo(() => {
    return list.reduce(
      (best, cur) => (Number(cur.sales || 0) > Number(best?.sales || 0) ? cur : best),
      null
    );
  }, [list]);

  const openDaysCount = list.filter((item) => Number(item.sales || 0) > 0).length;
  const chartData = list.map((item) => ({
    ...item,
    shortLabel: `${item.day}`,
    weekdayLabel: item.weekday,
    unpaidBar: isGoteat && item.isToday ? Number(item.unpaidSales || 0) : 0,
  }));

  const tableRowsDesc = [...list].reverse();
  const visibleRows = expandedTable ? tableRowsDesc : tableRowsDesc.slice(0, 7);

  const getWeekdayColor = (idx) => {
    if (idx === 0) return 'text-rose-400';
    if (idx === 6) return 'text-sky-400';
    return mutedText;
  };

  return (
    <section className={`rounded-[26px] p-5 sm:p-6 ${cardClass} min-w-0`}>
      {/* 헤더 + 스위치 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: meta.color }} />
            <h3 className="text-[16px] font-extrabold tracking-tight">{store.name}</h3>
            {closedWeekdays.includes(0) && (
              <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${subtleBg} ${mutedText}`}>
                일요일 휴무
              </span>
            )}
            {bestDay && Number(bestDay.sales) > 0 && (
              <span
                className={`hidden sm:inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                  darkMode ? 'bg-white/[0.06] text-amber-300' : 'bg-amber-50 text-amber-700'
                }`}
              >
                <Crown className="w-3 h-3" />
                최고 {bestDay.day}일({bestDay.weekday}) {formatMan(bestDay.sales)}
              </span>
            )}
          </div>
          <p className={`text-[12px] mt-1 ${mutedText}`}>
            {monthLabel} 일별 실매출 · {openDaysCount}일 영업
          </p>
        </div>

        {/* 그래프 ↔ 표 세그먼트 스위치 */}
        <div className={`inline-flex p-1 rounded-xl shrink-0 ${subtleBg}`}>
          <button
            type="button"
            onClick={() => setViewMode('chart')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-bold transition ${
              viewMode === 'chart'
                ? darkMode
                  ? 'bg-[#2A2E3A] text-white shadow-sm'
                  : 'bg-white text-slate-900 shadow-sm'
                : mutedText
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            그래프
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-bold transition ${
              viewMode === 'table'
                ? darkMode
                  ? 'bg-[#2A2E3A] text-white shadow-sm'
                  : 'bg-white text-slate-900 shadow-sm'
                : mutedText
            }`}
          >
            <List className="w-3.5 h-3.5" />
            표
          </button>
        </div>
      </div>

      {/* 요일별 평균 요약 */}
      <div className="grid grid-cols-7 gap-1.5 mt-4">
        {weekdayAverages.map((w) => (
          <div key={w.idx} className={`rounded-xl py-2 px-1 text-center ${subtleBg}`}>
            <p className={`text-[11px] font-extrabold ${getWeekdayColor(w.idx)}`}>{w.label}</p>
            <p
              className={`text-[11px] font-bold tabular-nums mt-0.5 truncate ${
                w.isRegularClosed ? mutedText : ''
              }`}
            >
              {w.isRegularClosed ? '휴무' : formatMan(w.avg)}
            </p>
          </div>
        ))}
      </div>

      {loadingDaily && list.length === 0 ? (
        <div className={`mt-4 h-[230px] rounded-2xl animate-pulse ${subtleBg}`} />
      ) : list.length === 0 ? (
        <div className={`mt-4 py-10 text-center rounded-2xl text-[12.5px] ${subtleBg} ${mutedText}`}>
          일별 매출 데이터가 아직 없습니다. 상단 새로고침을 눌러주세요.
        </div>
      ) : viewMode === 'chart' ? (
        <div className="mt-5 h-[240px] sm:h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 8, left: -12, bottom: 18 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)'}
              />
              <XAxis
                dataKey="shortLabel"
                axisLine={false}
                tickLine={false}
                interval={0}
                tick={(props) => {
                  const { x, y, payload } = props;
                  const item = chartData.find((d) => String(d.shortLabel) === String(payload.value));
                  const wIdx = item?.weekdayIndex ?? 1;
                  const wColor = wIdx === 0 ? '#FB7185' : wIdx === 6 ? '#38BDF8' : darkMode ? '#94A3B8' : '#64748B';
                  return (
                    <g transform={`translate(${x},${y})`}>
                      <text
                        x={0}
                        y={12}
                        textAnchor="middle"
                        fill={item?.isToday ? meta.color : darkMode ? '#CBD5E1' : '#334155'}
                        fontSize={10.5}
                        fontWeight={item?.isToday ? 800 : 600}
                      >
                        {payload.value}
                      </text>
                      <text
                        x={0}
                        y={25}
                        textAnchor="middle"
                        fill={wColor}
                        fontSize={9.5}
                        fontWeight={700}
                      >
                        {item?.weekday || ''}
                      </text>
                    </g>
                  );
                }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tickFormatter={formatAxisWon}
                tick={{ fontSize: 10.5, fill: darkMode ? '#64748B' : '#94A3B8' }}
              />
              <Tooltip
                cursor={{ fill: darkMode ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)', radius: 8 }}
                content={<CustomChartTooltip darkMode={darkMode} monthLabel={monthLabel} />}
              />
              <Bar
                dataKey="sales"
                name="실매출액"
                stackId="a"
                radius={isGoteat ? [0, 0, 4, 4] : [6, 6, 4, 4]}
                maxBarSize={28}
                isAnimationActive={false}
              >
                {chartData.map((entry) => (
                  <Cell
                    key={entry.date}
                    fill={
                      entry.sales === 0
                        ? darkMode
                          ? 'rgba(255,255,255,0.06)'
                          : '#E2E8F0'
                        : entry.isToday
                        ? meta.color
                        : darkMode
                        ? `${meta.color}B8`
                        : `${meta.color}CC`
                    }
                  />
                ))}
              </Bar>
              {isGoteat && (
                <Bar
                  dataKey="unpaidBar"
                  name="미결제 금액"
                  stackId="a"
                  fill="#F59E0B"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={false}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        /* 표 뷰: 날짜(요일) | 실매출액 2컬럼만 (비고 없음) */
        <div className="mt-4">
          <div
            className={`flex items-center justify-between text-[11.5px] font-bold pb-2.5 border-b ${divider} ${mutedText}`}
          >
            <span>날짜 (요일)</span>
            <span>실매출액</span>
          </div>

          <div className={`divide-y ${divider}`}>
            {visibleRows.map((item) => {
              const salesVal = Number(item.sales || 0);
              const unpaidVal = Number(item.unpaidSales || 0);
              const expectedVal = Number(item.expectedSales || salesVal);
              const isClosed = closedWeekdays.includes(item.weekdayIndex) && salesVal === 0;

              return (
                <div
                  key={item.date}
                  className={`flex items-center justify-between py-3 ${
                    item.isToday
                      ? darkMode
                        ? 'bg-white/[0.05] -mx-3 px-3 rounded-xl'
                        : 'bg-slate-50 -mx-3 px-3 rounded-xl'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-bold tabular-nums w-9">{item.day}일</span>
                    <span
                      className={`text-[11px] font-extrabold w-6 h-6 rounded-lg flex items-center justify-center ${
                        item.weekdayIndex === 0
                          ? darkMode
                            ? 'bg-rose-500/15 text-rose-400'
                            : 'bg-rose-50 text-rose-600'
                          : item.weekdayIndex === 6
                          ? darkMode
                            ? 'bg-sky-500/15 text-sky-400'
                            : 'bg-sky-50 text-sky-600'
                          : `${subtleBg} ${mutedText}`
                      }`}
                    >
                      {item.weekday}
                    </span>
                    {item.isToday && (
                      <span
                        className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md text-white"
                        style={{ backgroundColor: meta.color }}
                      >
                        오늘
                      </span>
                    )}
                  </div>

                  <div className="text-right tabular-nums">
                    <p className={`text-[14.5px] font-extrabold ${salesVal === 0 ? mutedText : ''}`}>
                      {isClosed ? '정기휴무' : salesVal > 0 ? formatWon(salesVal) : '0원'}
                    </p>
                    {isGoteat && item.isToday && unpaidVal > 0 && (
                      <p className="text-[11px] font-bold text-sky-400 mt-0.5">
                        예상 {formatWon(expectedVal)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {tableRowsDesc.length > 7 && (
            <button
              type="button"
              onClick={() => setExpandedTable((prev) => !prev)}
              className={`w-full mt-3 py-2.5 rounded-xl text-[12px] font-bold transition ${subtleBg} ${mutedText} hover:opacity-80`}
            >
              {expandedTable ? '최근 7일만 보기' : `${monthLabel} 전체 ${tableRowsDesc.length}일 펼쳐보기`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/* =========================
   메인 반응형 웹 콘솔 쉘
========================= */
function DashboardShell({ darkMode, onToggleTheme, onLogout, welcomeMessage }) {
  const [activeTab, setActiveTab] = useState('overview'); // overview | compare | daily
  const [selectedStore, setSelectedStore] = useState('all'); // all | solsot_yeoksam | solsot_gfc | goteat_seolleung
  const [shareMode, setShareMode] = useState('today'); // today | month (도넛 차트 토글)
  const [dailyExplorerMode, setDailyExplorerMode] = useState('chart'); // chart | table
  const [dailySort, setDailySort] = useState('desc'); // desc | asc | high

  const [posData, setPosData] = useState(INITIAL_STORES);
  const [initialLoading, setInitialLoading] = useState(true);
  const [dailyLoading, setDailyLoading] = useState(true);
  const [manualSpinning, setManualSpinning] = useState(false);
  const [syncTick, setSyncTick] = useState(0);

  const inFlightRef = useRef(false);
  const dailyLoadedRef = useRef(false);

  const fetchPosData = useCallback(
    async ({ manual = false, withDaily = false } = {}) => {
      if (inFlightRef.current && !manual) return;
      inFlightRef.current = true;
      if (manual) setManualSpinning(true);
      if (withDaily) setDailyLoading(true);

      try {
        const url = withDaily ? '/api/pos-sync?daily=1' : '/api/pos-sync';
        const res = await fetch(url, { credentials: 'include', cache: 'no-store' });
        if (res.status === 401) {
          onLogout();
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (data.stores) {
            setPosData((prev) => ({
              solsot_yeoksam: mergeStoreUpdate(prev.solsot_yeoksam, data.stores.solsot_yeoksam),
              solsot_gfc: mergeStoreUpdate(prev.solsot_gfc, data.stores.solsot_gfc),
              goteat_seolleung: mergeStoreUpdate(prev.goteat_seolleung, data.stores.goteat_seolleung),
            }));
            if (withDaily) dailyLoadedRef.current = true;
          }
        }
      } catch (err) {
        console.error('POS 동기화 실패:', err);
      } finally {
        inFlightRef.current = false;
        setInitialLoading(false);
        if (withDaily) setDailyLoading(false);
        if (manual) setManualSpinning(false);
        setSyncTick((t) => t + 1);
      }
    },
    [onLogout]
  );

  useEffect(() => {
    let cancelled = false;
    let timerId = null;

    const scheduleNext = () => {
      if (cancelled) return;
      clearTimeout(timerId);
      timerId = setTimeout(runPoll, POLL_INTERVAL_MS);
    };

    const runPoll = async () => {
      if (cancelled) return;
      if (document.visibilityState === 'visible') {
        await fetchPosData({ withDaily: !dailyLoadedRef.current });
      }
      scheduleNext();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !cancelled) {
        clearTimeout(timerId);
        runPoll();
      }
    };

    runPoll();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchPosData]);

  const storeList = useMemo(
    () => STORE_IDS.map((id) => ({ id, ...posData[id] })),
    [posData]
  );

  const combinedDaily = useMemo(() => buildCombinedDaily(posData), [posData]);

  const kstNow = getKstNow();
  const currentMonthLabel = `${kstNow.getMonth() + 1}월`;
  const dayOfMonth = Math.max(1, kstNow.getDate());

  const totalTodayAll = storeList.reduce((acc, s) => acc + Number(s.todaySales || 0), 0);
  const totalUnpaidAll = storeList.reduce((acc, s) => acc + Number(s.unpaidSales || 0), 0);
  const totalExpectedAll = totalTodayAll + totalUnpaidAll;
  const totalMonthAll = storeList.reduce((acc, s) => acc + Number(s.monthSales || 0), 0);
  const totalMonthExpectedAll = totalMonthAll + totalUnpaidAll;

  const view = useMemo(() => {
    if (selectedStore !== 'all') {
      const target = posData[selectedStore] || INITIAL_STORES.solsot_yeoksam;
      const todaySales = Number(target.todaySales || 0);
      const unpaidSales = Number(target.unpaidSales || 0);
      const expectedSales = Number(target.expectedSales || todaySales + unpaidSales);
      const monthSales = Number(target.monthSales || 0);
      const monthExpectedSales = Number(target.monthExpectedSales || monthSales + unpaidSales);
      const monthDailyAvgSales =
        Number(target.monthDailyAvgSales || 0) > 0
          ? Number(target.monthDailyAvgSales)
          : Math.round(monthSales / dayOfMonth);

      return {
        id: selectedStore,
        name: target.name,
        connected: Boolean(target.connected),
        todaySales,
        unpaidSales,
        expectedSales,
        monthSales,
        monthExpectedSales,
        monthDailyAvgSales,
        activeDays: Number(target.activeDays || 0),
        prevWeekSales: Number(target.prevWeekSales || 0),
        isClosedToday: Boolean(target.isClosedToday),
        closedWeekdays: target.closedWeekdays || [],
        dailySales: target.dailySales || [],
        debugReason: target.debugReason || '',
        connectedCount: target.connected ? 1 : 0,
      };
    }

    const totalPrevWeek = storeList.reduce((acc, s) => acc + Number(s.prevWeekSales || 0), 0);
    const connectedCount = storeList.filter((s) => s.connected).length;
    const errorItem = storeList.find((s) => !s.connected && s.debugReason);

    const openDayAvgSum = Math.round(
      storeList.reduce((acc, s) => acc + Number(s.monthDailyAvgSales || 0), 0)
    );

    return {
      id: 'all',
      name: '전체 매장 합산',
      connected: connectedCount > 0,
      connectedCount,
      todaySales: totalTodayAll,
      unpaidSales: totalUnpaidAll,
      expectedSales: totalExpectedAll,
      monthSales: totalMonthAll,
      monthExpectedSales: totalMonthExpectedAll,
      monthDailyAvgSales:
        openDayAvgSum > 0 ? openDayAvgSum : Math.round(totalMonthAll / dayOfMonth),
      activeDays: 0,
      prevWeekSales: totalPrevWeek,
      isClosedToday: false,
      closedWeekdays: [],
      dailySales: combinedDaily,
      debugReason: errorItem ? `${errorItem.shortName}: ${errorItem.debugReason}` : '',
    };
  }, [
    selectedStore,
    posData,
    storeList,
    totalTodayAll,
    totalUnpaidAll,
    totalExpectedAll,
    totalMonthAll,
    totalMonthExpectedAll,
    combinedDaily,
    dayOfMonth,
  ]);

  const activeMeta = STORE_META[view.id] || STORE_META.all;
  const isGoteat = selectedStore === 'goteat_seolleung';
  const showExpectedBlock = isGoteat || (selectedStore === 'all' && view.unpaidSales > 0);
  const growth = calcGrowth(view.todaySales, view.prevWeekSales);
  const todayVsAvgPct =
    view.monthDailyAvgSales > 0
      ? Math.min(180, Math.round((view.todaySales / view.monthDailyAvgSales) * 100))
      : 0;
  const confirmedRatioPct =
    view.expectedSales > 0 ? Math.round((view.todaySales / view.expectedSales) * 100) : 100;

  // 도넛 차트 데이터
  const donutData = useMemo(() => {
    return storeList.map((s) => ({
      id: s.id,
      name: STORE_META[s.id].shortName,
      value: shareMode === 'today' ? Number(s.todaySales || 0) : Number(s.monthSales || 0),
      color: STORE_META[s.id].color,
    }));
  }, [storeList, shareMode]);
  const donutTotal = donutData.reduce((sum, d) => sum + d.value, 0);

  // 일별 리포트 탭용 정렬 데이터
  const explorerRows = useMemo(() => {
    const base = selectedStore === 'all' ? combinedDaily : view.dailySales || [];
    const copy = [...base];
    if (dailySort === 'desc') copy.sort((a, b) => b.date.localeCompare(a.date));
    else if (dailySort === 'asc') copy.sort((a, b) => a.date.localeCompare(b.date));
    else copy.sort((a, b) => Number(b.sales || 0) - Number(a.sales || 0));
    return copy;
  }, [selectedStore, combinedDaily, view.dailySales, dailySort]);

  const handleSelectStore = (id) => {
    setSelectedStore(id);
    if (window.innerWidth < 1024) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // 공통 테마 토큰
  const pageBg = darkMode
    ? 'bg-[#07080B] text-[#F8FAFC] ds-bg-grid-dark'
    : 'bg-[#F3F5F8] text-[#0F172A] ds-bg-grid-light';
  const cardClass = darkMode
    ? 'bg-[#101218]/90 backdrop-blur-xl border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_16px_40px_-20px_rgba(0,0,0,0.8)]'
    : 'bg-white border border-black/[0.045] shadow-[0_6px_24px_-12px_rgba(15,23,42,0.08)]';
  const subtleBg = darkMode ? 'bg-white/[0.05]' : 'bg-slate-100/90';
  const mutedText = darkMode ? 'text-slate-400' : 'text-slate-500';
  const divider = darkMode ? 'border-white/[0.07]' : 'border-slate-100';

  const navTabs = [
    { id: 'overview', label: '종합 현황', shortLabel: '종합', icon: Home },
    { id: 'compare', label: '지점 비교', shortLabel: '비교', icon: BarChart3 },
    { id: 'daily', label: '일별 리포트', shortLabel: '일별', icon: Calendar },
  ];

  return (
    <div className={`min-h-[100dvh] relative ${pageBg} transition-colors duration-200`}>
      {/* 배경 Ambient 광원 */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="absolute -top-40 left-1/4 w-[600px] h-[380px] rounded-full blur-[130px] transition-colors duration-700"
          style={{ background: darkMode ? activeMeta.glowDark : activeMeta.glowLight }}
        />
        <div
          className="absolute bottom-0 right-0 w-[480px] h-[360px] rounded-full blur-[140px]"
          style={{ background: darkMode ? 'rgba(16,185,129,0.08)' : 'rgba(16,185,129,0.06)' }}
        />
      </div>

      {/* 상단 고정 글래스 웹 헤더 */}
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-2xl ${
          darkMode
            ? 'bg-[#07080B]/78 border-white/[0.06]'
            : 'bg-[#F3F5F8]/80 border-black/[0.05]'
        }`}
      >
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* 로고 */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-400 via-orange-500 to-rose-500 flex items-center justify-center shadow-lg shadow-orange-500/20">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div className="leading-none">
              <div className="flex items-center gap-2">
                <span className="text-[17px] font-black tracking-tight">DEARSPOON</span>
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                    view.connected
                      ? darkMode
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-emerald-50 text-emerald-700'
                      : darkMode
                      ? 'bg-rose-500/15 text-rose-400'
                      : 'bg-rose-50 text-rose-600'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full bg-current ${
                      view.connected ? 'animate-pulse' : ''
                    }`}
                  />
                  LIVE 3s
                </span>
              </div>
              <p className={`hidden sm:block text-[10.5px] font-semibold mt-1 tracking-wider ${mutedText}`}>
                3개 매장 통합 매출 콘솔
              </p>
            </div>
          </div>

          {/* 데스크톱 중앙 탭 네비게이션 */}
          <nav
            className={`hidden md:flex items-center gap-1 p-1 rounded-2xl border ${
              darkMode
                ? 'bg-white/[0.04] border-white/[0.06]'
                : 'bg-white border-black/[0.05] shadow-sm'
            }`}
          >
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-bold transition-all ${
                    active
                      ? darkMode
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'bg-slate-900 text-white shadow-sm'
                      : `${mutedText} hover:opacity-80`
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* 우측 컨트롤 */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => fetchPosData({ manual: true, withDaily: true })}
              disabled={manualSpinning}
              title="전체 새로고침"
              className={`h-9 px-3 rounded-xl flex items-center gap-1.5 text-[12px] font-bold border transition active:scale-95 ${
                darkMode
                  ? 'bg-white/[0.05] border-white/[0.08] text-slate-200 hover:bg-white/[0.09]'
                  : 'bg-white border-slate-200/80 text-slate-700 hover:bg-slate-50 shadow-sm'
              }`}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-amber-400 ${manualSpinning ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">새로고침</span>
            </button>
            <button
              onClick={onToggleTheme}
              aria-label="테마 전환"
              className={`w-9 h-9 rounded-xl flex items-center justify-center border transition active:scale-95 ${
                darkMode
                  ? 'bg-white/[0.05] border-white/[0.08] text-amber-300 hover:bg-white/[0.09]'
                  : 'bg-white border-slate-200/80 text-slate-700 hover:bg-slate-50 shadow-sm'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={onLogout}
              aria-label="잠금"
              className={`w-9 h-9 rounded-xl flex items-center justify-center border transition active:scale-95 ${
                darkMode
                  ? 'bg-white/[0.05] border-white/[0.08] text-slate-300 hover:bg-white/[0.09]'
                  : 'bg-white border-slate-200/80 text-slate-700 hover:bg-slate-50 shadow-sm'
              }`}
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* 메인 콘텐츠 컨테이너 */}
      <main className="relative z-10 max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 md:pb-12 space-y-5">
        {/* 1. 상단 웰컴 마스트헤드 배너 */}
        <WelcomeMasthead
          storeList={storeList}
          syncTick={syncTick}
          darkMode={darkMode}
          customMessage={welcomeMessage}
        />

        {/* 에러 경고 배너 (연결 실패 시에만 노출) */}
        {!initialLoading && view.debugReason && !view.connected && (
          <div
            className={`rounded-2xl px-4 py-3.5 flex items-start justify-between gap-3 border ${
              darkMode
                ? 'bg-rose-500/12 border-rose-500/30 text-rose-300'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="text-[12.5px] leading-snug break-all">
                <p className="font-extrabold">POS 연결 확인이 필요합니다</p>
                <p className="opacity-85 mt-0.5">{view.debugReason}</p>
              </div>
            </div>
            <button
              onClick={() => fetchPosData({ manual: true, withDaily: true })}
              className="shrink-0 text-[12px] font-bold underline underline-offset-2 pt-0.5"
            >
              재시도
            </button>
          </div>
        )}

        {/* 매장 선택 세그먼트 바 (종합 현황 / 일별 리포트) */}
        {activeTab !== 'compare' && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {[
              { id: 'all', label: '전체 매장 합산' },
              ...STORE_IDS.map((id) => ({ id, label: STORE_META[id].name })),
            ].map((pill) => {
              const active = selectedStore === pill.id;
              const meta = STORE_META[pill.id];
              return (
                <button
                  key={pill.id}
                  onClick={() => handleSelectStore(pill.id)}
                  className={`px-4 py-2.5 rounded-2xl text-[13px] font-extrabold whitespace-nowrap flex items-center gap-2 border transition-all active:scale-95 ${
                    active
                      ? darkMode
                        ? 'bg-[#171B26] text-white border-white/25 shadow-lg'
                        : 'bg-slate-900 text-white border-slate-900 shadow-md'
                      : darkMode
                      ? 'bg-white/[0.03] text-slate-400 border-white/[0.06] hover:bg-white/[0.07] hover:text-slate-200'
                      : 'bg-white text-slate-600 border-black/[0.05] hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{
                      backgroundColor: active ? meta.color : darkMode ? `${meta.color}88` : meta.color,
                    }}
                  />
                  {pill.label}
                </button>
              );
            })}
          </div>
        )}

        {/* =====================================================
            TAB 1: 종합 현황 (Executive Bento Grid)
        ===================================================== */}
        {activeTab === 'overview' && (
          <div className="space-y-5 ds-fade-up">
            {/* ROW 1: 12컬럼 히어로 벤토 (오늘 실매출 + 월 누적) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
              {/* 좌측 7컬럼: 오늘 실매출액 히어로 */}
              <section
                className={`lg:col-span-7 relative overflow-hidden rounded-[28px] p-6 sm:p-8 flex flex-col justify-between ${cardClass}`}
              >
                <div
                  className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full blur-[90px]"
                  style={{ background: activeMeta.glowDark }}
                />

                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[11px] font-black tracking-[0.14em] px-2.5 py-1 rounded-full text-white bg-gradient-to-r ${activeMeta.gradient}`}
                      >
                        {activeMeta.tag}
                      </span>
                      <span className={`text-[13.5px] font-bold ${mutedText}`}>
                        오늘 실매출액
                      </span>
                    </div>
                    {selectedStore !== 'all' && (
                      <button
                        onClick={() => setSelectedStore('all')}
                        className="text-[12px] font-bold text-amber-400 hover:underline"
                      >
                        전체 보기
                      </button>
                    )}
                  </div>

                  {initialLoading ? (
                    <div className={`h-14 w-64 rounded-2xl mt-4 animate-pulse ${subtleBg}`} />
                  ) : (
                    <div className="mt-4 flex flex-wrap items-baseline gap-3">
                      <h3 className="text-[40px] sm:text-[52px] font-black tracking-tight tabular-nums leading-none">
                        {formatWon(view.todaySales)}
                      </h3>
                      {view.isClosedToday && (
                        <span
                          className={`text-[12px] font-extrabold px-3 py-1 rounded-full ${subtleBg} ${mutedText}`}
                        >
                          일요일 정기휴무
                        </span>
                      )}
                    </div>
                  )}

                  {/* 전주 동요일 대비 배지 */}
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {growth ? (
                      <span
                        className={`inline-flex items-center gap-1 text-[12.5px] font-extrabold px-3 py-1.5 rounded-xl border ${
                          growth.isUp
                            ? darkMode
                              ? 'bg-emerald-500/15 border-emerald-400/25 text-emerald-300'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : growth.isZero
                            ? `${subtleBg} border-transparent ${mutedText}`
                            : darkMode
                            ? 'bg-rose-500/15 border-rose-400/25 text-rose-300'
                            : 'bg-rose-50 border-rose-200 text-rose-700'
                        }`}
                      >
                        {growth.isUp ? (
                          <ArrowUpRight className="w-4 h-4" />
                        ) : growth.isZero ? (
                          <Minus className="w-4 h-4" />
                        ) : (
                          <ArrowDownRight className="w-4 h-4" />
                        )}
                        전주 동요일 대비 {growth.abs}%{' '}
                        {growth.isUp ? '상승' : growth.isZero ? '동일' : '하락'}
                      </span>
                    ) : (
                      <span className={`text-[12.5px] font-medium ${mutedText}`}>
                        전주 동요일 비교 데이터를 불러오는 중입니다
                      </span>
                    )}
                  </div>
                </div>

                {/* 미결제 & 예상 실매출액 분리 영역 (갓잇 및 미결제가 있는 전체 합산) */}
                {showExpectedBlock ? (
                  <div className={`relative z-10 mt-6 pt-5 border-t ${divider}`}>
                    <div className="grid grid-cols-2 gap-3 sm:gap-4">
                      <div
                        className={`rounded-2xl p-4 border ${
                          darkMode
                            ? 'bg-amber-500/[0.08] border-amber-400/20'
                            : 'bg-amber-50/90 border-amber-200/80'
                        }`}
                      >
                        <p className={`text-[11.5px] font-bold flex items-center gap-1.5 ${darkMode ? 'text-amber-300' : 'text-amber-700'}`}>
                          <Flame className="w-3.5 h-3.5" />
                          {selectedStore === 'all' ? '갓잇 미결제 금액' : '미결제 금액'}
                        </p>
                        <p className={`text-[21px] sm:text-[24px] font-black tabular-nums mt-1 ${darkMode ? 'text-amber-300' : 'text-amber-600'}`}>
                          +{formatWon(view.unpaidSales)}
                        </p>
                      </div>

                      <div
                        className={`rounded-2xl p-4 border ${
                          darkMode
                            ? 'bg-sky-500/[0.1] border-sky-400/25'
                            : 'bg-sky-50 border-sky-200/90'
                        }`}
                      >
                        <p className={`text-[11.5px] font-bold flex items-center gap-1.5 ${darkMode ? 'text-sky-300' : 'text-sky-700'}`}>
                          <TrendingUp className="w-3.5 h-3.5" />
                          예상 실매출액
                        </p>
                        <p className={`text-[21px] sm:text-[24px] font-black tabular-nums mt-1 ${darkMode ? 'text-sky-300' : 'text-sky-600'}`}>
                          {formatWon(view.expectedSales)}
                        </p>
                      </div>
                    </div>

                    {/* 확정 vs 미결제 구성 바 */}
                    <div className="mt-3.5">
                      <div className={`flex justify-between text-[11px] font-bold mb-1.5 ${mutedText}`}>
                        <span>확정 실매출 비중 {confirmedRatioPct}%</span>
                        <span>미결제 대기 {100 - confirmedRatioPct}%</span>
                      </div>
                      <div className={`h-2 w-full rounded-full overflow-hidden flex ${subtleBg}`}>
                        <div
                          style={{ width: `${confirmedRatioPct}%`, backgroundColor: activeMeta.color }}
                          className="h-full transition-all duration-500"
                        />
                        <div
                          style={{ width: `${100 - confirmedRatioPct}%` }}
                          className="h-full bg-amber-400 transition-all duration-500"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className={`relative z-10 mt-6 pt-4 border-t ${divider} flex items-center justify-between text-[12px] ${mutedText}`}>
                    <span>오늘 기준 확정 실매출액</span>
                    <span className="font-bold">{STORE_META[view.id]?.holidayLabel || '실시간 집계'}</span>
                  </div>
                )}
              </section>

              {/* 우측 5컬럼: 월 누적 실매출 + 월 누적 예상 + 일 평균 페이스 */}
              <section className={`lg:col-span-5 rounded-[28px] p-6 sm:p-7 flex flex-col justify-between ${cardClass}`}>
                <div>
                  <div className="flex items-center justify-between">
                    <span className={`text-[13px] font-bold flex items-center gap-1.5 ${mutedText}`}>
                      <Layers className="w-4 h-4 text-amber-400" />
                      {currentMonthLabel} 누적 실매출액
                    </span>
                    <span className={`text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full ${subtleBg} ${mutedText}`}>
                      1일 ~ {dayOfMonth}일
                    </span>
                  </div>

                  {initialLoading ? (
                    <div className={`h-11 w-52 rounded-xl mt-3 animate-pulse ${subtleBg}`} />
                  ) : (
                    <p className="text-[32px] sm:text-[38px] font-black tracking-tight tabular-nums mt-3 leading-none">
                      {formatWon(view.monthSales)}
                    </p>
                  )}

                  {/* 월 누적 예상 실매출액 분리 표기 */}
                  {showExpectedBlock && (
                    <div
                      className={`mt-4 px-4 py-3 rounded-2xl border flex items-center justify-between gap-2 tabular-nums ${
                        darkMode
                          ? 'bg-sky-500/[0.08] border-sky-400/20'
                          : 'bg-sky-50/90 border-sky-200/80'
                      }`}
                    >
                      <span className={`text-[12px] font-bold ${darkMode ? 'text-sky-300' : 'text-sky-700'}`}>
                        {currentMonthLabel} 누적 예상 실매출액
                      </span>
                      <span className={`text-[17px] font-black ${darkMode ? 'text-sky-300' : 'text-sky-700'}`}>
                        {formatWon(view.monthExpectedSales)}
                      </span>
                    </div>
                  )}
                </div>

                {/* 일 평균 및 오늘 페이스 게이지 */}
                <div className={`mt-6 pt-5 border-t ${divider} space-y-3`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-[12.5px] font-semibold ${mutedText}`}>
                      일 평균 실매출
                      {view.activeDays > 0 ? ` (${view.activeDays}일 영업)` : ''}
                    </span>
                    <span className="text-[18px] font-extrabold tabular-nums">
                      {formatWon(view.monthDailyAvgSales)}
                    </span>
                  </div>

                  <div>
                    <div className={`flex items-center justify-between text-[11px] font-bold mb-1.5 ${mutedText}`}>
                      <span>일 평균 대비 오늘 페이스</span>
                      <span className="tabular-nums" style={{ color: activeMeta.color }}>
                        {todayVsAvgPct}%
                      </span>
                    </div>
                    <div className={`h-2.5 w-full rounded-full overflow-hidden ${subtleBg}`}>
                      <div
                        style={{
                          width: `${Math.min(100, todayVsAvgPct)}%`,
                          background: `linear-gradient(90deg, ${activeMeta.color}, ${activeMeta.secondary})`,
                        }}
                        className="h-full rounded-full transition-all duration-500"
                      />
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {/* ROW 2: 전체 보기일 때 3개 매장 시그니처 카드 스트립 */}
            {selectedStore === 'all' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {storeList.map((store) => {
                  const meta = STORE_META[store.id];
                  const isStoreGoteat = store.id === 'goteat_seolleung';
                  const share =
                    totalTodayAll > 0 ? Math.round((store.todaySales / totalTodayAll) * 100) : 0;
                  const storeGrowth = calcGrowth(store.todaySales, store.prevWeekSales);
                  const expected = Number(
                    store.expectedSales || Number(store.todaySales || 0) + Number(store.unpaidSales || 0)
                  );

                  return (
                    <button
                      key={store.id}
                      onClick={() => handleSelectStore(store.id)}
                      className={`group text-left rounded-[24px] p-5 relative overflow-hidden transition-all hover:-translate-y-0.5 active:scale-[0.99] ${cardClass}`}
                    >
                      {/* 상단 시그니처 그라데이션 라인 */}
                      <div
                        className={`absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r ${meta.gradient}`}
                      />

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full ${store.connected ? 'animate-pulse' : 'bg-rose-500'}`}
                            style={store.connected ? { backgroundColor: meta.color } : undefined}
                          />
                          <span className="text-[15px] font-extrabold">{store.name}</span>
                          {store.isClosedToday && (
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${subtleBg} ${mutedText}`}>
                              휴무
                            </span>
                          )}
                        </div>
                        <ChevronRight className={`w-4 h-4 transition-transform group-hover:translate-x-0.5 ${mutedText}`} />
                      </div>

                      <div className="mt-3.5 flex items-baseline justify-between gap-2">
                        <span className="text-[24px] sm:text-[26px] font-black tabular-nums tracking-tight">
                          {formatWon(store.todaySales)}
                        </span>
                        <span className="text-[12px] font-extrabold tabular-nums" style={{ color: meta.color }}>
                          {share}%
                        </span>
                      </div>

                      {/* 갓잇 선릉점 전용: 미결제 / 예상 실매출 미니 스트립 */}
                      {isStoreGoteat ? (
                        <div className={`mt-3 pt-3 border-t ${divider} grid grid-cols-2 gap-2 text-[11.5px] tabular-nums`}>
                          <div>
                            <span className={`block text-[10.5px] ${mutedText}`}>미결제</span>
                            <span className="font-extrabold text-amber-400">
                              +{formatWon(store.unpaidSales)}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className={`block text-[10.5px] ${mutedText}`}>예상 실매출</span>
                            <span className="font-extrabold text-sky-400">
                              {formatWon(expected)}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className={`mt-3 pt-3 border-t ${divider} flex items-center justify-between text-[11.5px] tabular-nums`}>
                          <span className={mutedText}>{currentMonthLabel} 누적</span>
                          <span className="font-extrabold">{formatWon(store.monthSales)}</span>
                        </div>
                      )}

                      <div className="mt-2.5 flex items-center justify-between text-[11px] tabular-nums">
                        <span className={mutedText}>
                          일 평균 {formatMan(store.monthDailyAvgSales)}
                        </span>
                        {storeGrowth ? (
                          <span
                            className={`font-bold ${
                              storeGrowth.isUp
                                ? 'text-emerald-400'
                                : storeGrowth.isZero
                                ? mutedText
                                : 'text-rose-400'
                            }`}
                          >
                            전주 {storeGrowth.isUp ? '▲' : storeGrowth.isZero ? '−' : '▼'} {storeGrowth.abs}%
                          </span>
                        ) : (
                          <span className={mutedText}>{meta.holidayLabel}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* ROW 3: 통합 차트 + 도넛 비중 (전체 보기일 때) */}
            {selectedStore === 'all' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
                {/* 좌측 8컬럼: 3매장 합산 일별 스택 바 차트 */}
                <section className={`lg:col-span-8 rounded-[26px] p-5 sm:p-6 min-w-0 ${cardClass}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="text-[16px] font-extrabold tracking-tight flex items-center gap-2">
                        <Activity className="w-4 h-4 text-blue-400" />
                        {currentMonthLabel} 3매장 통합 일별 실매출
                      </h3>
                      <p className={`text-[12px] mt-0.5 ${mutedText}`}>
                        막대를 누르거나 마우스를 올리면 매장별 금액을 바로 확인합니다
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-bold">
                      {STORE_IDS.map((id) => (
                        <span key={id} className="inline-flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: STORE_META[id].color }}
                          />
                          {STORE_META[id].shortName.replace('솔솥 ', '').replace('갓잇 ', '')}
                        </span>
                      ))}
                    </div>
                  </div>

                  {dailyLoading && combinedDaily.length === 0 ? (
                    <div className={`h-[260px] rounded-2xl animate-pulse ${subtleBg}`} />
                  ) : (
                    <div className="h-[260px] sm:h-[280px] w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={combinedDaily} margin={{ top: 8, right: 6, left: -10, bottom: 16 }}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke={darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)'}
                          />
                          <XAxis
                            dataKey="day"
                            axisLine={false}
                            tickLine={false}
                            interval={0}
                            tick={(props) => {
                              const { x, y, payload } = props;
                              const item = combinedDaily.find((d) => String(d.day) === String(payload.value));
                              const wIdx = item?.weekdayIndex ?? 1;
                              const wColor = wIdx === 0 ? '#FB7185' : wIdx === 6 ? '#38BDF8' : darkMode ? '#94A3B8' : '#64748B';
                              return (
                                <g transform={`translate(${x},${y})`}>
                                  <text
                                    x={0}
                                    y={12}
                                    textAnchor="middle"
                                    fill={item?.isToday ? '#3B82F6' : darkMode ? '#CBD5E1' : '#334155'}
                                    fontSize={10.5}
                                    fontWeight={item?.isToday ? 800 : 600}
                                  >
                                    {payload.value}
                                  </text>
                                  <text x={0} y={24} textAnchor="middle" fill={wColor} fontSize={9} fontWeight={700}>
                                    {item?.weekday || ''}
                                  </text>
                                </g>
                              );
                            }}
                          />
                          <YAxis
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={formatAxisWon}
                            tick={{ fontSize: 10.5, fill: darkMode ? '#64748B' : '#94A3B8' }}
                          />
                          <Tooltip
                            cursor={{ fill: darkMode ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)', radius: 8 }}
                            content={<CustomChartTooltip darkMode={darkMode} monthLabel={currentMonthLabel} />}
                          />
                          <Bar
                            dataKey="solsot_yeoksam"
                            name="솔솥 역삼"
                            stackId="all"
                            fill={STORE_META.solsot_yeoksam.color}
                            maxBarSize={26}
                            isAnimationActive={false}
                          />
                          <Bar
                            dataKey="solsot_gfc"
                            name="솔솥 GFC"
                            stackId="all"
                            fill={STORE_META.solsot_gfc.color}
                            maxBarSize={26}
                            isAnimationActive={false}
                          />
                          <Bar
                            dataKey="goteat_seolleung"
                            name="갓잇 선릉"
                            stackId="all"
                            fill={STORE_META.goteat_seolleung.color}
                            radius={[6, 6, 0, 0]}
                            maxBarSize={26}
                            isAnimationActive={false}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </section>

                {/* 우측 4컬럼: 매출 기여도 도넛 차트 */}
                <section className={`lg:col-span-4 rounded-[26px] p-5 sm:p-6 flex flex-col justify-between ${cardClass}`}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-[16px] font-extrabold tracking-tight">지점별 비중</h3>
                    <div className={`inline-flex p-1 rounded-xl ${subtleBg}`}>
                      {[
                        { id: 'today', label: '오늘' },
                        { id: 'month', label: currentMonthLabel },
                      ].map((m) => (
                        <button
                          key={m.id}
                          onClick={() => setShareMode(m.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                            shareMode === m.id
                              ? darkMode
                                ? 'bg-[#2A2E3A] text-white'
                                : 'bg-white text-slate-900 shadow-sm'
                              : mutedText
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="relative h-[185px] w-full my-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={80}
                          paddingAngle={3}
                          stroke="none"
                          isAnimationActive={false}
                        >
                          {donutData.map((entry) => (
                            <Cell key={entry.id} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val) => formatWon(val)}
                          contentStyle={{
                            borderRadius: 14,
                            border: darkMode ? '1px solid rgba(255,255,255,0.12)' : '1px solid #E2E8F0',
                            backgroundColor: darkMode ? '#12151E' : '#FFFFFF',
                            color: darkMode ? '#FFFFFF' : '#0F172A',
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className={`text-[10.5px] font-bold ${mutedText}`}>
                        {shareMode === 'today' ? '오늘 합계' : `${currentMonthLabel} 합계`}
                      </span>
                      <span className="text-[15px] font-black tabular-nums mt-0.5">
                        {formatMan(donutTotal)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {donutData.map((d) => {
                      const pct = donutTotal > 0 ? ((d.value / donutTotal) * 100).toFixed(1) : '0.0';
                      return (
                        <div key={d.id} className="flex items-center justify-between text-[12.5px] tabular-nums">
                          <span className="flex items-center gap-2 font-bold">
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                            {d.name}
                          </span>
                          <span className="font-extrabold">
                            {pct}%{' '}
                            <span className={`text-[11px] font-medium ${mutedText}`}>
                              ({formatMan(d.value)})
                            </span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {/* ROW 4: 매장별 12월 일매출 카드 (그래프 ↔ 표 스위치 + 요일) */}
            <div className="space-y-4">
              {selectedStore === 'all' ? (
                storeList.map((store) => (
                  <DailySalesCard
                    key={store.id}
                    store={store}
                    monthLabel={currentMonthLabel}
                    loadingDaily={dailyLoading}
                    darkMode={darkMode}
                    cardClass={cardClass}
                    subtleBg={subtleBg}
                    mutedText={mutedText}
                    divider={divider}
                  />
                ))
              ) : (
                <DailySalesCard
                  store={view}
                  monthLabel={currentMonthLabel}
                  loadingDaily={dailyLoading}
                  darkMode={darkMode}
                  cardClass={cardClass}
                  subtleBg={subtleBg}
                  mutedText={mutedText}
                  divider={divider}
                  defaultExpanded
                />
              )}
            </div>
          </div>
        )}

        {/* =====================================================
            TAB 2: 지점 비교 (Head-to-Head Arena)
        ===================================================== */}
        {activeTab === 'compare' && (
          <div className="space-y-5 ds-fade-up">
            {/* 상단 3대 요약 스트립 */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className={`rounded-[24px] p-5 ${cardClass}`}>
                <p className={`text-[12px] font-bold ${mutedText}`}>오늘 3매장 실매출 합계</p>
                <p className="text-[28px] font-black tabular-nums mt-1.5">{formatWon(totalTodayAll)}</p>
              </div>
              <div className={`rounded-[24px] p-5 ${cardClass}`}>
                <p className="text-[12px] font-bold text-sky-400">오늘 예상 실매출 합계 (미결제 포함)</p>
                <p className="text-[28px] font-black tabular-nums mt-1.5 text-sky-400">
                  {formatWon(totalExpectedAll)}
                </p>
              </div>
              <div className={`rounded-[24px] p-5 ${cardClass}`}>
                <p className={`text-[12px] font-bold ${mutedText}`}>{currentMonthLabel} 누적 실매출 합계</p>
                <p className="text-[28px] font-black tabular-nums mt-1.5">{formatWon(totalMonthAll)}</p>
              </div>
            </div>

            {/* 랭킹 카드 2컬럼 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* 오늘 실매출 랭킹 */}
              <section className={`rounded-[26px] p-6 ${cardClass}`}>
                <div className="flex items-center justify-between mb-5">
                  <h3 className="text-[17px] font-black flex items-center gap-2">
                    <Crown className="w-5 h-5 text-amber-400" />
                    오늘 실매출 랭킹
                  </h3>
                  <span className={`text-[12px] font-bold tabular-nums ${mutedText}`}>
                    합계 {formatWon(totalTodayAll)}
                  </span>
                </div>

                <div className="space-y-4">
                  {[...storeList]
                    .sort((a, b) => Number(b.todaySales || 0) - Number(a.todaySales || 0))
                    .map((store, idx) => {
                      const meta = STORE_META[store.id];
                      const pct =
                        totalTodayAll > 0 ? ((store.todaySales / totalTodayAll) * 100).toFixed(1) : '0.0';
                      const expected = Number(
                        store.expectedSales || Number(store.todaySales || 0) + Number(store.unpaidSales || 0)
                      );
                      return (
                        <div key={store.id} className={`rounded-2xl p-4 ${subtleBg}`}>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-6 h-6 rounded-lg text-[12px] font-black flex items-center justify-center text-white"
                                style={{ backgroundColor: meta.color }}
                              >
                                {idx + 1}
                              </span>
                              <span className="text-[15px] font-extrabold">{store.name}</span>
                              {store.isClosedToday && (
                                <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${darkMode ? 'bg-white/10' : 'bg-white'} ${mutedText}`}>
                                  휴무
                                </span>
                              )}
                            </div>
                            <span className="text-[16px] font-black tabular-nums">
                              {formatWon(store.todaySales)}
                            </span>
                          </div>
                          <div className={`h-2 w-full rounded-full overflow-hidden ${darkMode ? 'bg-white/[0.08]' : 'bg-slate-200'}`}>
                            <div
                              style={{ width: `${pct}%`, backgroundColor: meta.color }}
                              className="h-full rounded-full transition-all duration-500"
                            />
                          </div>
                          <div className={`flex items-center justify-between text-[11.5px] mt-2 tabular-nums ${mutedText}`}>
                            <span>비중 {pct}%</span>
                            {store.id === 'goteat_seolleung' && (
                              <span className="font-bold text-sky-400">
                                미결제 +{formatMan(store.unpaidSales)} · 예상 {formatWon(expected)}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>

              {/* 월 누적 실매출 랭킹 */}
              <section className={`rounded-[26px] p-6 ${cardClass}`}>
                <div className="flex items-center justify-between mb-5">
                  <h3 className="text-[17px] font-black flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-emerald-400" />
                    {currentMonthLabel} 누적 실매출 랭킹
                  </h3>
                  <span className={`text-[12px] font-bold tabular-nums ${mutedText}`}>
                    합계 {formatWon(totalMonthAll)}
                  </span>
                </div>

                <div className="space-y-4">
                  {[...storeList]
                    .sort((a, b) => Number(b.monthSales || 0) - Number(a.monthSales || 0))
                    .map((store, idx) => {
                      const meta = STORE_META[store.id];
                      const pct =
                        totalMonthAll > 0 ? ((store.monthSales / totalMonthAll) * 100).toFixed(1) : '0.0';
                      const monthExpected = Number(
                        store.monthExpectedSales || Number(store.monthSales || 0) + Number(store.unpaidSales || 0)
                      );
                      return (
                        <div key={store.id} className={`rounded-2xl p-4 ${subtleBg}`}>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-6 h-6 rounded-lg text-[12px] font-black flex items-center justify-center text-white"
                                style={{ backgroundColor: meta.color }}
                              >
                                {idx + 1}
                              </span>
                              <span className="text-[15px] font-extrabold">{store.name}</span>
                            </div>
                            <span className="text-[16px] font-black tabular-nums">
                              {formatWon(store.monthSales)}
                            </span>
                          </div>
                          <div className={`h-2 w-full rounded-full overflow-hidden ${darkMode ? 'bg-white/[0.08]' : 'bg-slate-200'}`}>
                            <div
                              style={{ width: `${pct}%`, backgroundColor: meta.color }}
                              className="h-full rounded-full transition-all duration-500"
                            />
                          </div>
                          <div className={`flex items-center justify-between text-[11.5px] mt-2 tabular-nums ${mutedText}`}>
                            <span>
                              일 평균 {formatWon(store.monthDailyAvgSales)}
                              {store.activeDays > 0 ? ` (${store.activeDays}일)` : ''}
                            </span>
                            <span className="font-bold" style={{ color: meta.color }}>
                              {store.id === 'goteat_seolleung' && Number(store.unpaidSales) > 0
                                ? `예상 ${formatWon(monthExpected)}`
                                : `비중 ${pct}%`}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>
            </div>

            {/* 3매장 일별 추이 비교 라인 차트 */}
            <section className={`rounded-[26px] p-5 sm:p-6 min-w-0 ${cardClass}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-[16px] font-black">3매장 일별 실매출 흐름 비교</h3>
                  <p className={`text-[12px] mt-0.5 ${mutedText}`}>
                    {currentMonthLabel} 날짜별 매장 성적을 같은 축에서 비교합니다
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11.5px] font-bold">
                  {STORE_IDS.map((id) => (
                    <span key={id} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: STORE_META[id].color }}
                      />
                      {STORE_META[id].shortName}
                    </span>
                  ))}
                </div>
              </div>

              <div className="h-[280px] sm:h-[310px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={combinedDaily} margin={{ top: 10, right: 12, left: -10, bottom: 16 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)'}
                    />
                    <XAxis
                      dataKey="day"
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                      tick={(props) => {
                        const { x, y, payload } = props;
                        const item = combinedDaily.find((d) => String(d.day) === String(payload.value));
                        const wIdx = item?.weekdayIndex ?? 1;
                        const wColor = wIdx === 0 ? '#FB7185' : wIdx === 6 ? '#38BDF8' : darkMode ? '#94A3B8' : '#64748B';
                        return (
                          <g transform={`translate(${x},${y})`}>
                            <text x={0} y={12} textAnchor="middle" fill={darkMode ? '#CBD5E1' : '#334155'} fontSize={10.5} fontWeight={600}>
                              {payload.value}
                            </text>
                            <text x={0} y={24} textAnchor="middle" fill={wColor} fontSize={9} fontWeight={700}>
                              {item?.weekday || ''}
                            </text>
                          </g>
                        );
                      }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={formatAxisWon}
                      tick={{ fontSize: 10.5, fill: darkMode ? '#64748B' : '#94A3B8' }}
                    />
                    <Tooltip content={<CustomChartTooltip darkMode={darkMode} monthLabel={currentMonthLabel} />} />
                    {STORE_IDS.map((id) => (
                      <Line
                        key={id}
                        type="monotone"
                        dataKey={id}
                        name={STORE_META[id].shortName}
                        stroke={STORE_META[id].color}
                        strokeWidth={2.5}
                        dot={{ r: 2.5, fill: STORE_META[id].color, strokeWidth: 0 }}
                        activeDot={{ r: 5 }}
                        isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* 요일별 평균 매출 매트릭스 */}
            <section className={`rounded-[26px] p-5 sm:p-6 overflow-x-auto ${cardClass}`}>
              <h3 className="text-[16px] font-black mb-4">요일별 평균 실매출 매트릭스</h3>
              <table className="w-full min-w-[520px] text-left border-collapse">
                <thead>
                  <tr className={`border-b text-[12px] font-bold ${divider} ${mutedText}`}>
                    <th className="pb-3 pr-3">매장</th>
                    {WEEKDAY_ORDER.map((w) => (
                      <th
                        key={w.idx}
                        className={`pb-3 text-center ${
                          w.idx === 0 ? 'text-rose-400' : w.idx === 6 ? 'text-sky-400' : ''
                        }`}
                      >
                        {w.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className={`divide-y ${divider}`}>
                  {storeList.map((store) => {
                    const meta = STORE_META[store.id];
                    const list = store.dailySales || [];
                    const closed = store.closedWeekdays || [];
                    const rowAvgs = WEEKDAY_ORDER.map((w) => {
                      if (closed.includes(w.idx)) return { ...w, val: -1 };
                      const matched = list.filter((it) => it.weekdayIndex === w.idx && Number(it.sales) > 0);
                      const avg =
                        matched.length > 0
                          ? Math.round(matched.reduce((s, c) => s + Number(c.sales), 0) / matched.length)
                          : 0;
                      return { ...w, val: avg };
                    });
                    const bestVal = Math.max(...rowAvgs.map((r) => r.val));

                    return (
                      <tr key={store.id} className="text-[13px] tabular-nums">
                        <td className="py-3.5 pr-3 font-extrabold whitespace-nowrap">
                          <span className="inline-flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: meta.color }} />
                            {meta.shortName}
                          </span>
                        </td>
                        {rowAvgs.map((cell) => {
                          const isBest = cell.val > 0 && cell.val === bestVal;
                          return (
                            <td key={cell.idx} className="py-3.5 text-center">
                              <span
                                className={`inline-block px-2 py-1 rounded-lg font-bold ${
                                  cell.val === -1
                                    ? `text-[11px] ${mutedText}`
                                    : isBest
                                    ? 'text-white'
                                    : ''
                                }`}
                                style={isBest ? { backgroundColor: meta.color } : undefined}
                              >
                                {cell.val === -1 ? '휴무' : formatMan(cell.val)}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          </div>
        )}

        {/* =====================================================
            TAB 3: 일별 리포트 (풀페이지 그래프 ↔ 표 탐색기)
        ===================================================== */}
        {activeTab === 'daily' && (
          <div className="space-y-4 ds-fade-up">
            <section className={`rounded-[26px] p-5 sm:p-6 ${cardClass}`}>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h3 className="text-[18px] font-black">
                    {activeMeta.name} · {currentMonthLabel} 일별 리포트
                  </h3>
                  <p className={`text-[12px] mt-0.5 ${mutedText}`}>
                    1일 ~ {dayOfMonth}일 전체 실매출액 기록
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {dailyExplorerMode === 'table' && (
                    <div className={`inline-flex p-1 rounded-xl ${subtleBg}`}>
                      {[
                        { id: 'desc', label: '최신순' },
                        { id: 'asc', label: '날짜순' },
                        { id: 'high', label: '높은순' },
                      ].map((s) => (
                        <button
                          key={s.id}
                          onClick={() => setDailySort(s.id)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11.5px] font-bold transition ${
                            dailySort === s.id
                              ? darkMode
                                ? 'bg-[#2A2E3A] text-white'
                                : 'bg-white text-slate-900 shadow-sm'
                              : mutedText
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className={`inline-flex p-1 rounded-xl ${subtleBg}`}>
                    <button
                      onClick={() => setDailyExplorerMode('chart')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-bold transition ${
                        dailyExplorerMode === 'chart'
                          ? darkMode
                            ? 'bg-[#2A2E3A] text-white'
                            : 'bg-white text-slate-900 shadow-sm'
                          : mutedText
                      }`}
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      그래프
                    </button>
                    <button
                      onClick={() => setDailyExplorerMode('table')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-bold transition ${
                        dailyExplorerMode === 'table'
                          ? darkMode
                            ? 'bg-[#2A2E3A] text-white'
                            : 'bg-white text-slate-900 shadow-sm'
                          : mutedText
                      }`}
                    >
                      <List className="w-3.5 h-3.5" />
                      표
                    </button>
                  </div>
                </div>
              </div>

              {dailyExplorerMode === 'chart' ? (
                <div className="h-[320px] sm:h-[360px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={selectedStore === 'all' ? combinedDaily : view.dailySales || []}
                      margin={{ top: 12, right: 12, left: -6, bottom: 18 }}
                    >
                      <defs>
                        <linearGradient id="dsExplorerGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={activeMeta.color} stopOpacity={0.38} />
                          <stop offset="95%" stopColor={activeMeta.color} stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke={darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)'}
                      />
                      <XAxis
                        dataKey="day"
                        axisLine={false}
                        tickLine={false}
                        interval={0}
                        tick={(props) => {
                          const { x, y, payload } = props;
                          const src = selectedStore === 'all' ? combinedDaily : view.dailySales || [];
                          const item = src.find((d) => String(d.day) === String(payload.value));
                          const wIdx = item?.weekdayIndex ?? 1;
                          const wColor = wIdx === 0 ? '#FB7185' : wIdx === 6 ? '#38BDF8' : darkMode ? '#94A3B8' : '#64748B';
                          return (
                            <g transform={`translate(${x},${y})`}>
                              <text x={0} y={12} textAnchor="middle" fill={darkMode ? '#CBD5E1' : '#334155'} fontSize={10.5} fontWeight={700}>
                                {payload.value}
                              </text>
                              <text x={0} y={24} textAnchor="middle" fill={wColor} fontSize={9.5} fontWeight={700}>
                                {item?.weekday || ''}
                              </text>
                            </g>
                          );
                        }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={formatAxisWon}
                        tick={{ fontSize: 11, fill: darkMode ? '#64748B' : '#94A3B8' }}
                      />
                      <Tooltip content={<CustomChartTooltip darkMode={darkMode} monthLabel={currentMonthLabel} />} />
                      <Area
                        type="monotone"
                        dataKey="sales"
                        name={activeMeta.shortName}
                        stroke={activeMeta.color}
                        strokeWidth={3}
                        fill="url(#dsExplorerGrad)"
                        dot={{ r: 3, fill: activeMeta.color, strokeWidth: 0 }}
                        activeDot={{ r: 6 }}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : selectedStore === 'all' ? (
                /* 전체 3매장 일별 표 (모바일 대응, 비고 없음) */
                <div className="overflow-x-auto">
                  <div className={`hidden sm:grid grid-cols-12 text-[11.5px] font-bold pb-2.5 border-b ${divider} ${mutedText}`}>
                    <div className="col-span-3">날짜 (요일)</div>
                    <div className="col-span-2 text-right">솔솥 역삼</div>
                    <div className="col-span-2 text-right">솔솥 GFC</div>
                    <div className="col-span-2 text-right">갓잇 선릉</div>
                    <div className="col-span-3 text-right">합계</div>
                  </div>
                  <div className={`divide-y ${divider}`}>
                    {explorerRows.map((row) => (
                      <div
                        key={row.date}
                        className={`py-3 ${
                          row.isToday ? (darkMode ? 'bg-white/[0.05] -mx-3 px-3 rounded-xl' : 'bg-slate-50 -mx-3 px-3 rounded-xl') : ''
                        }`}
                      >
                        <div className="grid grid-cols-2 sm:grid-cols-12 items-center tabular-nums">
                          <div className="sm:col-span-3 flex items-center gap-2">
                            <span className="text-[13.5px] font-bold w-9">{row.day}일</span>
                            <span
                              className={`text-[11px] font-extrabold w-6 h-6 rounded-lg flex items-center justify-center ${
                                row.weekdayIndex === 0
                                  ? darkMode
                                    ? 'bg-rose-500/15 text-rose-400'
                                    : 'bg-rose-50 text-rose-600'
                                  : row.weekdayIndex === 6
                                  ? darkMode
                                    ? 'bg-sky-500/15 text-sky-400'
                                    : 'bg-sky-50 text-sky-600'
                                  : `${subtleBg} ${mutedText}`
                              }`}
                            >
                              {row.weekday}
                            </span>
                            {row.isToday && (
                              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-blue-500 text-white">
                                오늘
                              </span>
                            )}
                          </div>
                          <div className="hidden sm:block sm:col-span-2 text-right text-[13px] font-semibold">
                            {row.solsot_yeoksam > 0 ? formatWon(row.solsot_yeoksam) : '-'}
                          </div>
                          <div className="hidden sm:block sm:col-span-2 text-right text-[13px] font-semibold">
                            {row.weekdayIndex === 0 && row.solsot_gfc === 0
                              ? '휴무'
                              : row.solsot_gfc > 0
                              ? formatWon(row.solsot_gfc)
                              : '-'}
                          </div>
                          <div className="hidden sm:block sm:col-span-2 text-right text-[13px] font-semibold">
                            {row.goteat_seolleung > 0 ? formatWon(row.goteat_seolleung) : '-'}
                          </div>
                          <div className="sm:col-span-3 text-right text-[14.5px] font-black">
                            {formatWon(row.sales)}
                          </div>
                        </div>

                        {/* 모바일 보조 요약 */}
                        <div className={`sm:hidden flex items-center justify-between text-[11px] mt-1.5 tabular-nums ${mutedText}`}>
                          <span>역삼 {formatMan(row.solsot_yeoksam)}</span>
                          <span>
                            GFC {row.weekdayIndex === 0 && row.solsot_gfc === 0 ? '휴무' : formatMan(row.solsot_gfc)}
                          </span>
                          <span>갓잇 {formatMan(row.goteat_seolleung)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                /* 단일 매장 일별 표 (날짜·요일 | 실매출액 2컬럼만, 비고 없음) */
                <div>
                  <div className={`flex items-center justify-between text-[11.5px] font-bold pb-2.5 border-b ${divider} ${mutedText}`}>
                    <span>날짜 (요일)</span>
                    <span>실매출액</span>
                  </div>
                  <div className={`divide-y ${divider}`}>
                    {explorerRows.map((item) => {
                      const salesVal = Number(item.sales || 0);
                      const isClosed = view.closedWeekdays.includes(item.weekdayIndex) && salesVal === 0;
                      return (
                        <div
                          key={item.date}
                          className={`flex items-center justify-between py-3 ${
                            item.isToday ? (darkMode ? 'bg-white/[0.05] -mx-3 px-3 rounded-xl' : 'bg-slate-50 -mx-3 px-3 rounded-xl') : ''
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-[13.5px] font-bold tabular-nums w-9">{item.day}일</span>
                            <span
                              className={`text-[11px] font-extrabold w-6 h-6 rounded-lg flex items-center justify-center ${
                                item.weekdayIndex === 0
                                  ? darkMode
                                    ? 'bg-rose-500/15 text-rose-400'
                                    : 'bg-rose-50 text-rose-600'
                                  : item.weekdayIndex === 6
                                  ? darkMode
                                    ? 'bg-sky-500/15 text-sky-400'
                                    : 'bg-sky-50 text-sky-600'
                                  : `${subtleBg} ${mutedText}`
                              }`}
                            >
                              {item.weekday}
                            </span>
                            {item.isToday && (
                              <span
                                className="text-[10px] font-extrabold px-1.5 py-0.5 rounded text-white"
                                style={{ backgroundColor: activeMeta.color }}
                              >
                                오늘
                              </span>
                            )}
                          </div>
                          <div className="text-right tabular-nums">
                            <p className={`text-[14.5px] font-extrabold ${salesVal === 0 ? mutedText : ''}`}>
                              {isClosed ? '정기휴무' : salesVal > 0 ? formatWon(salesVal) : '0원'}
                            </p>
                            {isGoteat && item.isToday && Number(item.unpaidSales) > 0 && (
                              <p className="text-[11px] font-bold text-sky-400 mt-0.5">
                                예상 {formatWon(item.expectedSales)}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* 모바일 플로팅 글래스 독 (CCTV 제거, 3탭) */}
      <nav className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-32px)] max-w-[380px] pb-safe">
        <div
          className={`grid grid-cols-3 p-1.5 rounded-[22px] border backdrop-blur-2xl shadow-2xl ${
            darkMode
              ? 'bg-[#12151E]/92 border-white/[0.1] shadow-black/70'
              : 'bg-white/95 border-black/[0.08] shadow-slate-400/30'
          }`}
        >
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-2xl text-[12.5px] font-extrabold transition-all ${
                  active
                    ? darkMode
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'bg-slate-900 text-white shadow-sm'
                    : mutedText
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.shortLabel}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
