import React, { useState, useEffect, useCallback } from 'react';
import {
  Building2,
  RefreshCw,
  Lock,
  ChevronRight,
  Camera,
  ExternalLink,
  Video,
  AlertTriangle,
  CheckCircle2,
  BarChart3,
  Home,
  Sun,
  Moon,
  Delete,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
} from 'lucide-react';

const INITIAL_STORES = {
  solsot_yeoksam: {
    name: '솔솥 역삼점',
    shortName: '솔솥 역삼',
    brand: '솔솥',
    connected: false,
    todaySales: 0,
    totalCount: 0,
    avgPrice: 0,
    monthSales: 0,
    monthCount: 0,
    prevWeekSales: 0,
    debugReason: '',
  },
  solsot_gfc: {
    name: '솔솥 GFC점',
    shortName: '솔솥 GFC',
    brand: '솔솥',
    connected: false,
    todaySales: 0,
    totalCount: 0,
    avgPrice: 0,
    monthSales: 0,
    monthCount: 0,
    prevWeekSales: 0,
    debugReason: '',
  },
  goteat_seolleung: {
    name: '갓잇 선릉점',
    shortName: '갓잇 선릉',
    brand: '갓잇',
    connected: false,
    todaySales: 0,
    totalCount: 0,
    avgPrice: 0,
    monthSales: 0,
    monthCount: 0,
    prevWeekSales: 0,
    debugReason: '',
  },
};

function formatWon(value) {
  return `${Math.round(Number(value || 0)).toLocaleString('ko-KR')}원`;
}

function getKoreanTodayLabel() {
  const now = new Date();
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${now.getMonth() + 1}월 ${now.getDate()}일 (${days[now.getDay()]})`;
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem('dearspoon_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('dearspoon_theme', darkMode ? 'dark' : 'light');
    } catch (_) {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', darkMode ? '#0F1013' : '#F2F4F6');
  }, [darkMode]);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch('/api/auth', { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated) setIsAuthenticated(true);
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
  };

  if (isCheckingAuth) {
    return (
      <div
        className={`min-h-[100dvh] flex flex-col items-center justify-center ${
          darkMode ? 'bg-[#0F1013] text-white' : 'bg-[#F2F4F6] text-[#191F28]'
        }`}
      >
        <div className="w-9 h-9 rounded-full border-[3px] border-[#3182F6]/20 border-t-[#3182F6] animate-spin" />
        <p className="mt-4 text-[13px] font-medium opacity-60">보안 연결 확인 중</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <PinLoginScreen darkMode={darkMode} onSuccess={() => setIsAuthenticated(true)} />;
  }

  return (
    <DashboardShell
      darkMode={darkMode}
      onToggleTheme={() => setDarkMode((prev) => !prev)}
      onLogout={handleLogout}
    />
  );
}

/* =========================
   토스 스타일 6자리 PIN 로그인
========================= */
function PinLoginScreen({ darkMode, onSuccess }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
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
          setError(data.error || '비밀번호가 일치하지 않아요');
          setPin('');
        }
      } catch {
        setError('서버에 연결할 수 없어요');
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
      if (next.length === 6) {
        submitPin(next);
      }
    },
    [pin, submitting, submitPin]
  );

  const handleBackspace = useCallback(() => {
    if (submitting) return;
    setPin((prev) => prev.slice(0, -1));
  }, [submitting]);

  // 데스크톱 키보드 입력도 함께 지원
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit, handleBackspace]);

  const bg = darkMode ? 'bg-[#0F1013] text-white' : 'bg-white text-[#191F28]';
  const subText = darkMode ? 'text-[#8B95A1]' : 'text-[#6B7684]';
  const keyHover = darkMode ? 'active:bg-white/10' : 'active:bg-[#F2F4F6]';

  return (
    <div className={`min-h-[100dvh] flex flex-col items-center justify-between px-6 py-12 ${bg}`}>
      <div className="w-full max-w-[380px] flex-1 flex flex-col items-center justify-center">
        <div className="w-12 h-12 rounded-2xl bg-[#3182F6] text-white flex items-center justify-center shadow-sm mb-5">
          <Building2 className="w-6 h-6" />
        </div>
        <h1 className="text-[22px] font-bold tracking-tight">디어스푼</h1>
        <p className={`text-[14px] mt-1.5 ${subText}`}>관리자 비밀번호 6자리를 눌러주세요</p>

        {/* PIN 도트 6개 */}
        <div className="flex items-center gap-4 mt-8 mb-4">
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const filled = idx < pin.length;
            return (
              <div
                key={idx}
                className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                  filled
                    ? 'bg-[#3182F6] scale-110'
                    : darkMode
                    ? 'bg-[#2C2E33]'
                    : 'bg-[#E5E8EB]'
                }`}
              />
            );
          })}
        </div>

        <div className="h-6 flex items-center justify-center">
          {error && <p className="text-[13px] font-medium text-[#F04452]">{error}</p>}
          {submitting && <p className="text-[13px] font-medium text-[#3182F6]">확인하고 있어요...</p>}
        </div>
      </div>

      {/* 하단 숫자 키패드 */}
      <div className="w-full max-w-[340px] pb-safe">
        <div className="grid grid-cols-3 gap-y-2 gap-x-4 text-center select-none">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => handleDigit(num)}
              className={`h-16 rounded-2xl text-[26px] font-semibold tabular-nums transition-colors ${keyHover}`}
            >
              {num}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPin('')}
            className={`h-16 rounded-2xl text-[14px] font-medium ${subText} ${keyHover}`}
          >
            초기화
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className={`h-16 rounded-2xl text-[26px] font-semibold tabular-nums transition-colors ${keyHover}`}
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="지우기"
            className={`h-16 rounded-2xl flex items-center justify-center ${keyHover}`}
          >
            <Delete className="w-6 h-6 opacity-75" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================
   메인 모바일 대시보드
========================= */
function DashboardShell({ darkMode, onToggleTheme, onLogout }) {
  const [activeTab, setActiveTab] = useState('home'); // home | compare | cctv
  const [selectedStore, setSelectedStore] = useState('all'); // all | solsot_yeoksam | solsot_gfc | goteat_seolleung
  const [posData, setPosData] = useState(INITIAL_STORES);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState('');

  const fetchPosData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/pos-sync', { credentials: 'include' });
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        if (data.stores) {
          setPosData((prev) => ({
            solsot_yeoksam: { ...prev.solsot_yeoksam, ...data.stores.solsot_yeoksam },
            solsot_gfc: { ...prev.solsot_gfc, ...data.stores.solsot_gfc },
            goteat_seolleung: { ...prev.goteat_seolleung, ...data.stores.goteat_seolleung },
          }));
        }
      }
    } catch (err) {
      console.error('POS 동기화 실패:', err);
    } finally {
      setLoading(false);
      const now = new Date();
      setLastUpdated(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      );
    }
  }, [onLogout]);

  useEffect(() => {
    fetchPosData();
    const timer = setInterval(fetchPosData, 300000);
    return () => clearInterval(timer);
  }, [fetchPosData]);

  const storeList = [
    { id: 'solsot_yeoksam', ...posData.solsot_yeoksam },
    { id: 'solsot_gfc', ...posData.solsot_gfc },
    { id: 'goteat_seolleung', ...posData.goteat_seolleung },
  ];

  const getCurrentView = () => {
    if (selectedStore !== 'all') {
      const target = posData[selectedStore] || INITIAL_STORES.solsot_yeoksam;
      return {
        id: selectedStore,
        name: target.name,
        connected: Boolean(target.connected),
        todaySales: Number(target.todaySales || 0),
        totalCount: Number(target.totalCount || 0),
        avgPrice: Number(target.avgPrice || 0),
        monthSales: Number(target.monthSales || 0),
        monthCount: Number(target.monthCount || 0),
        prevWeekSales: Number(target.prevWeekSales || 0),
        debugReason: target.debugReason || '',
        connectedCount: target.connected ? 1 : 0,
      };
    }

    const todaySales = storeList.reduce((acc, s) => acc + Number(s.todaySales || 0), 0);
    const totalCount = storeList.reduce((acc, s) => acc + Number(s.totalCount || 0), 0);
    const monthSales = storeList.reduce((acc, s) => acc + Number(s.monthSales || 0), 0);
    const monthCount = storeList.reduce((acc, s) => acc + Number(s.monthCount || 0), 0);
    const prevWeekSales = storeList.reduce((acc, s) => acc + Number(s.prevWeekSales || 0), 0);
    const connectedCount = storeList.filter((s) => s.connected).length;
    const errorItem = storeList.find((s) => !s.connected && s.debugReason && s.id !== 'goteat_seolleung');

    return {
      id: 'all',
      name: '전체 매장',
      connected: connectedCount > 0,
      connectedCount,
      todaySales,
      totalCount,
      avgPrice: totalCount > 0 ? Math.round(todaySales / totalCount) : 0,
      monthSales,
      monthCount,
      prevWeekSales,
      debugReason: errorItem ? `${errorItem.shortName}: ${errorItem.debugReason}` : '',
    };
  };

  const view = getCurrentView();
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const dayOfMonth = Math.max(1, now.getDate());
  const dailyAvgMonthSales = Math.round(view.monthSales / dayOfMonth);
  const monthAvgPrice = view.monthCount > 0 ? Math.round(view.monthSales / view.monthCount) : 0;

  const growth = (() => {
    if (!view.prevWeekSales || view.prevWeekSales <= 0) return null;
    const pct = ((view.todaySales - view.prevWeekSales) / view.prevWeekSales) * 100;
    return {
      abs: Math.abs(pct).toFixed(1),
      isUp: pct > 0,
      isZero: Math.abs(pct) < 0.05,
    };
  })();

  // 테마 클래스
  const pageBg = darkMode ? 'bg-[#0F1013] text-[#F2F4F6]' : 'bg-[#F2F4F6] text-[#191F28]';
  const cardBg = darkMode
    ? 'bg-[#18191D] border border-white/[0.06]'
    : 'bg-white border border-black/[0.03] shadow-[0_1px_3px_rgba(0,0,0,0.03)]';
  const subtleBg = darkMode ? 'bg-[#22242A]' : 'bg-[#F2F4F6]';
  const mutedText = darkMode ? 'text-[#8B95A1]' : 'text-[#6B7684]';
  const divider = darkMode ? 'border-white/[0.07]' : 'border-[#F2F4F6]';

  const cctvList = [
    { name: '솔솥 역삼점', url: import.meta.env.VITE_YEOKSAM_CCTV_URL || '' },
    { name: '솔솥 GFC점', url: import.meta.env.VITE_GFC_CCTV_URL || '' },
    { name: '갓잇 선릉점', url: import.meta.env.VITE_GOTEAT_CCTV_URL || '' },
  ];

  const totalTodayAll = storeList.reduce((sum, s) => sum + Number(s.todaySales || 0), 0);
  const totalMonthAll = storeList.reduce((sum, s) => sum + Number(s.monthSales || 0), 0);

  return (
    <div className={`min-h-[100dvh] ${pageBg} transition-colors duration-200`}>
      {/* 모바일 앱 컨테이너 (PC에서도 깔끔하게 중앙 480px로 표시) */}
      <div className="max-w-[480px] mx-auto min-h-[100dvh] flex flex-col relative pb-24">
        {/* 상단 슬림 헤더 */}
        <header
          className={`sticky top-0 z-30 px-5 pt-4 pb-3 backdrop-blur-xl ${
            darkMode ? 'bg-[#0F1013]/85' : 'bg-[#F2F4F6]/85'
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[19px] font-bold tracking-tight">디어스푼</span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    view.connected
                      ? darkMode
                        ? 'bg-[#00C471]/15 text-[#00D67B]'
                        : 'bg-[#E8FAF0] text-[#059669]'
                      : darkMode
                      ? 'bg-[#F04452]/15 text-[#FF6B76]'
                      : 'bg-[#FFECEE] text-[#E11D48]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      view.connected ? 'bg-current animate-pulse' : 'bg-current'
                    }`}
                  />
                  {view.connected ? '실시간' : '점검필요'}
                </span>
              </div>
              <p className={`text-[12px] mt-0.5 ${mutedText}`}>
                {getKoreanTodayLabel()} {lastUpdated ? `· ${lastUpdated} 기준` : ''}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={fetchPosData}
                disabled={loading}
                aria-label="새로고침"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition active:scale-95 ${
                  darkMode ? 'bg-[#1E2026] text-slate-200' : 'bg-white text-[#333D4B] shadow-sm'
                }`}
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#3182F6]' : ''}`} />
              </button>
              <button
                onClick={onToggleTheme}
                aria-label="테마 전환"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition active:scale-95 ${
                  darkMode ? 'bg-[#1E2026] text-amber-300' : 'bg-white text-[#333D4B] shadow-sm'
                }`}
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                onClick={onLogout}
                aria-label="잠금"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition active:scale-95 ${
                  darkMode ? 'bg-[#1E2026] text-slate-300' : 'bg-white text-[#333D4B] shadow-sm'
                }`}
              >
                <Lock className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 매장 필터 칩 (홈 탭에서만 표시) */}
          {activeTab === 'home' && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar mt-3.5 pb-0.5">
              {[
                { id: 'all', label: '전체', dot: null },
                ...storeList.map((s) => ({ id: s.id, label: s.shortName, dot: s.connected })),
              ].map((chip) => {
                const active = selectedStore === chip.id;
                return (
                  <button
                    key={chip.id}
                    onClick={() => setSelectedStore(chip.id)}
                    className={`px-3.5 py-2 rounded-full text-[13px] font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all active:scale-95 ${
                      active
                        ? darkMode
                          ? 'bg-white text-[#191F28]'
                          : 'bg-[#191F28] text-white'
                        : darkMode
                        ? 'bg-[#18191D] text-[#9BA1A6] border border-white/[0.06]'
                        : 'bg-white text-[#4E5968] border border-black/[0.04]'
                    }`}
                  >
                    <span>{chip.label}</span>
                    {chip.dot !== null && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          chip.dot ? 'bg-[#00C471]' : 'bg-[#F04452]'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </header>

        {/* 본문 영역 */}
        <main className="px-5 space-y-3.5 flex-1">
          {/* ================= TAB 1: 매출 홈 ================= */}
          {activeTab === 'home' && (
            <>
              {/* 에러 알림 배너 (오류 발생 시에만 노출) */}
              {!loading && view.debugReason && !view.connected && (
                <div
                  className={`rounded-2xl px-4 py-3.5 flex items-start justify-between gap-3 ${
                    darkMode
                      ? 'bg-[#F04452]/12 border border-[#F04452]/25 text-[#FF8A93]'
                      : 'bg-[#FFF0F1] border border-[#FFD6DA] text-[#D92D3A]'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="text-[12.5px] leading-snug break-all">
                      <p className="font-bold">POS 연결 확인이 필요해요</p>
                      <p className="opacity-85 mt-0.5">{view.debugReason}</p>
                    </div>
                  </div>
                  <button
                    onClick={fetchPosData}
                    className="shrink-0 text-[12px] font-bold underline underline-offset-2 pt-0.5"
                  >
                    재시도
                  </button>
                </div>
              )}

              {/* 1. 오늘 매출 히어로 카드 */}
              <section className={`rounded-[24px] p-5 ${cardBg}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[13px] font-semibold ${mutedText}`}>
                    {view.name} 오늘 매출
                  </span>
                  {selectedStore !== 'all' && (
                    <button
                      onClick={() => setSelectedStore('all')}
                      className="text-[12px] font-semibold text-[#3182F6]"
                    >
                      전체 보기
                    </button>
                  )}
                </div>

                {loading && view.todaySales === 0 ? (
                  <div className={`h-10 w-48 rounded-xl mt-2 animate-pulse ${subtleBg}`} />
                ) : (
                  <div className="mt-1.5 text-[34px] font-extrabold tracking-tight tabular-nums leading-tight">
                    {formatWon(view.todaySales)}
                  </div>
                )}

                {/* 전주 동요일 대비 증감 */}
                <div className="mt-2.5 flex items-center gap-2">
                  {growth ? (
                    <span
                      className={`inline-flex items-center gap-1 text-[12.5px] font-bold px-2.5 py-1 rounded-lg ${
                        growth.isUp
                          ? darkMode
                            ? 'bg-[#00C471]/15 text-[#00D67B]'
                            : 'bg-[#E8FAF0] text-[#059669]'
                          : growth.isZero
                          ? subtleBg
                          : darkMode
                          ? 'bg-[#F04452]/15 text-[#FF6B76]'
                          : 'bg-[#FFECEE] text-[#E11D48]'
                      }`}
                    >
                      {growth.isUp ? (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      ) : growth.isZero ? (
                        <Minus className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5" />
                      )}
                      전주 동요일 대비 {growth.abs}% {growth.isUp ? '상승' : growth.isZero ? '동일' : '하락'}
                    </span>
                  ) : (
                    <span className={`text-[12.5px] ${mutedText}`}>
                      전주 동요일 매출 {formatWon(view.prevWeekSales)}
                    </span>
                  )}
                </div>

                {/* 하단 2분할 요약 (결제 건수 / 객단가) */}
                <div className={`grid grid-cols-2 gap-3 mt-5 pt-4 border-t ${divider}`}>
                  <div>
                    <p className={`text-[12px] font-medium ${mutedText}`}>오늘 결제 건수</p>
                    <p className="text-[19px] font-bold tabular-nums mt-0.5">
                      {view.totalCount.toLocaleString('ko-KR')}건
                    </p>
                  </div>
                  <div className={`pl-3 border-l ${divider}`}>
                    <p className={`text-[12px] font-medium ${mutedText}`}>평균 객단가</p>
                    <p className="text-[19px] font-bold tabular-nums mt-0.5">
                      {formatWon(view.avgPrice)}
                    </p>
                  </div>
                </div>
              </section>

              {/* 2. 지점별 실시간 현황 리스트 (전체 보기일 때) */}
              {selectedStore === 'all' && (
                <section className={`rounded-[24px] p-5 ${cardBg}`}>
                  <div className="flex items-center justify-between mb-3.5">
                    <h2 className="text-[15px] font-bold">지점별 오늘 매출</h2>
                    <span className={`text-[12px] ${mutedText}`}>눌러서 상세 보기</span>
                  </div>

                  <div className={`divide-y ${divider}`}>
                    {storeList.map((store) => {
                      const share =
                        totalTodayAll > 0 ? Math.round((store.todaySales / totalTodayAll) * 100) : 0;
                      return (
                        <button
                          key={store.id}
                          onClick={() => setSelectedStore(store.id)}
                          className="w-full py-3.5 first:pt-1 last:pb-1 text-left flex items-center justify-between gap-3 active:opacity-70 transition"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  store.connected ? 'bg-[#00C471]' : 'bg-[#F04452]'
                                }`}
                              />
                              <span className="text-[14.5px] font-bold truncate">{store.name}</span>
                              {!store.connected && (
                                <span
                                  className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded ${subtleBg} ${mutedText}`}
                                >
                                  {store.id === 'goteat_seolleung' ? '준비중' : '미연결'}
                                </span>
                              )}
                            </div>

                            {/* 점유율 미니 바 */}
                            <div className="mt-2 flex items-center gap-2">
                              <div className={`h-1.5 flex-1 rounded-full overflow-hidden ${subtleBg}`}>
                                <div
                                  style={{ width: `${share}%` }}
                                  className="h-full rounded-full bg-[#3182F6] transition-all duration-500"
                                />
                              </div>
                              <span className={`text-[11px] font-medium tabular-nums w-8 ${mutedText}`}>
                                {share}%
                              </span>
                            </div>
                          </div>

                          <div className="text-right shrink-0 flex items-center gap-1.5">
                            <div>
                              <p className="text-[15.5px] font-bold tabular-nums">
                                {formatWon(store.todaySales)}
                              </p>
                              <p className={`text-[11.5px] tabular-nums ${mutedText}`}>
                                {store.totalCount.toLocaleString('ko-KR')}건
                              </p>
                            </div>
                            <ChevronRight className={`w-4 h-4 ${mutedText}`} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 3. 이번 달 누적 성과 카드 */}
              <section className={`rounded-[24px] p-5 ${cardBg}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[13px] font-semibold ${mutedText}`}>
                    {currentMonth}월 누적 매출 ({view.name})
                  </span>
                  <span className={`text-[11.5px] font-medium ${mutedText}`}>1일 ~ {dayOfMonth}일</span>
                </div>

                <div className="mt-1.5 text-[26px] font-extrabold tracking-tight tabular-nums">
                  {formatWon(view.monthSales)}
                </div>

                <div className={`grid grid-cols-3 gap-2 mt-4 pt-4 border-t ${divider}`}>
                  <div>
                    <p className={`text-[11.5px] ${mutedText}`}>일 평균</p>
                    <p className="text-[14px] font-bold tabular-nums mt-0.5">
                      {formatWon(dailyAvgMonthSales)}
                    </p>
                  </div>
                  <div>
                    <p className={`text-[11.5px] ${mutedText}`}>누적 건수</p>
                    <p className="text-[14px] font-bold tabular-nums mt-0.5">
                      {view.monthCount.toLocaleString('ko-KR')}건
                    </p>
                  </div>
                  <div>
                    <p className={`text-[11.5px] ${mutedText}`}>월 객단가</p>
                    <p className="text-[14px] font-bold tabular-nums mt-0.5">
                      {formatWon(monthAvgPrice)}
                    </p>
                  </div>
                </div>
              </section>

              {/* 4. 연동 상태 요약 바 */}
              <section className={`rounded-2xl px-4 py-3 flex items-center justify-between ${cardBg}`}>
                <div className="flex items-center gap-2 text-[12.5px]">
                  <CheckCircle2
                    className={`w-4 h-4 ${view.connected ? 'text-[#00C471]' : 'text-[#F04452]'}`}
                  />
                  <span className={mutedText}>
                    {selectedStore === 'all'
                      ? `유니온포스 ${view.connectedCount}/3개 매장 자동 연동`
                      : view.connected
                      ? '유니온포스 자동 세션 정상'
                      : view.debugReason || 'POS 연동 대기 중'}
                  </span>
                </div>
                <span className={`text-[11px] ${mutedText}`}>5분 자동갱신</span>
              </section>
            </>
          )}

          {/* ================= TAB 2: 지점 비교 ================= */}
          {activeTab === 'compare' && (
            <>
              <section className={`rounded-[24px] p-5 ${cardBg}`}>
                <h2 className="text-[16px] font-bold">오늘 지점별 매출 비교</h2>
                <p className={`text-[12.5px] mt-0.5 ${mutedText}`}>
                  합계 {formatWon(totalTodayAll)}
                </p>

                <div className="space-y-4 mt-5">
                  {[...storeList]
                    .sort((a, b) => b.todaySales - a.todaySales)
                    .map((store, idx) => {
                      const pct =
                        totalTodayAll > 0 ? ((store.todaySales / totalTodayAll) * 100).toFixed(1) : '0.0';
                      return (
                        <div key={store.id}>
                          <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                            <span className="font-bold flex items-center gap-1.5">
                              <span className="text-[#3182F6] tabular-nums">{idx + 1}</span>
                              {store.name}
                            </span>
                            <span className="font-bold tabular-nums">
                              {formatWon(store.todaySales)}{' '}
                              <span className={`text-[12px] font-medium ${mutedText}`}>({pct}%)</span>
                            </span>
                          </div>
                          <div className={`h-2.5 w-full rounded-full overflow-hidden ${subtleBg}`}>
                            <div
                              style={{ width: `${pct}%` }}
                              className={`h-full rounded-full transition-all duration-500 ${
                                idx === 0
                                  ? 'bg-[#3182F6]'
                                  : idx === 1
                                  ? 'bg-[#64A8FF]'
                                  : 'bg-[#A8CEFF]'
                              }`}
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>

              <section className={`rounded-[24px] p-5 ${cardBg}`}>
                <h2 className="text-[16px] font-bold">{currentMonth}월 누적 지점 비교</h2>
                <p className={`text-[12.5px] mt-0.5 ${mutedText}`}>
                  합계 {formatWon(totalMonthAll)}
                </p>

                <div className={`mt-4 divide-y ${divider}`}>
                  {[...storeList]
                    .sort((a, b) => b.monthSales - a.monthSales)
                    .map((store) => {
                      const avg = store.monthCount > 0 ? Math.round(store.monthSales / store.monthCount) : 0;
                      const pct =
                        totalMonthAll > 0 ? ((store.monthSales / totalMonthAll) * 100).toFixed(1) : '0.0';
                      return (
                        <div key={store.id} className="py-3.5 first:pt-1 last:pb-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[14.5px] font-bold">{store.name}</span>
                            <span className="text-[15.5px] font-extrabold tabular-nums">
                              {formatWon(store.monthSales)}
                            </span>
                          </div>
                          <div className={`flex items-center justify-between text-[12px] mt-1 ${mutedText}`}>
                            <span>
                              누적 {store.monthCount.toLocaleString('ko-KR')}건 · 객단가 {formatWon(avg)}
                            </span>
                            <span className="font-semibold text-[#3182F6] tabular-nums">비중 {pct}%</span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>
            </>
          )}

          {/* ================= TAB 3: CCTV ================= */}
          {activeTab === 'cctv' && (
            <section className="space-y-3">
              {cctvList.map((cam) => (
                <div key={cam.name} className={`rounded-[22px] p-5 ${cardBg}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                          cam.url
                            ? 'bg-[#3182F6]/10 text-[#3182F6]'
                            : `${subtleBg} ${mutedText}`
                        }`}
                      >
                        <Video className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-[15px] font-bold">{cam.name}</h3>
                        <p className={`text-[12px] ${mutedText}`}>
                          {cam.url ? '실시간 뷰어 연결 가능' : 'CCTV 주소 미등록'}
                        </p>
                      </div>
                    </div>

                    {cam.url ? (
                      <a
                        href={cam.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 bg-[#3182F6] hover:bg-[#1B64DA] text-white text-[13px] font-semibold px-3.5 py-2 rounded-xl active:scale-95 transition"
                      >
                        열기
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <span className={`text-[12px] font-medium px-3 py-1.5 rounded-xl ${subtleBg} ${mutedText}`}>
                        대기중
                      </span>
                    )}
                  </div>
                </div>
              ))}
              <p className={`text-[12px] text-center pt-2 ${mutedText}`}>
                보안을 위해 CCTV 주소는 Vercel 환경변수에서 관리됩니다.
              </p>
            </section>
          )}
        </main>

        {/* 하단 고정 앱 탭바 */}
        <nav
          className={`fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-40 border-t backdrop-blur-xl pb-safe ${
            darkMode
              ? 'bg-[#141519]/90 border-white/[0.07]'
              : 'bg-white/92 border-black/[0.06]'
          }`}
        >
          <div className="grid grid-cols-3 h-14">
            {[
              { id: 'home', label: '매출', icon: Home },
              { id: 'compare', label: '지점 비교', icon: BarChart3 },
              { id: 'cctv', label: 'CCTV', icon: Camera },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-col items-center justify-center gap-1 transition-colors ${
                    active
                      ? darkMode
                        ? 'text-white'
                        : 'text-[#191F28]'
                      : mutedText
                  }`}
                >
                  <Icon className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
                  <span className={`text-[11px] ${active ? 'font-bold' : 'font-medium'}`}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
