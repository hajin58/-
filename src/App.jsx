import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Building2,
  RefreshCw,
  Lock,
  ChevronRight,
  ChevronDown,
  ChevronUp,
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
  Table,
  Calendar,
} from 'lucide-react';

const POLL_INTERVAL_MS = 3000;
const WEEKDAY_ORDER = [
  { idx: 1, label: '월' },
  { idx: 2, label: '화' },
  { idx: 3, label: '수' },
  { idx: 4, label: '목' },
  { idx: 5, label: '금' },
  { idx: 6, label: '토' },
  { idx: 0, label: '일' },
];

const INITIAL_STORES = {
  solsot_yeoksam: {
    name: '솔솥 역삼점',
    shortName: '솔솥 역삼',
    brand: '솔솥',
    connected: false,
    todaySales: 0,
    unpaidSales: 0,
    expectedSales: 0,
    monthSales: 0,
    monthExpectedSales: 0,
    monthDailyAvgSales: 0,
    activeDays: 0,
    prevWeekSales: 0,
    dailySales: [],
    debugReason: '',
  },
  solsot_gfc: {
    name: '솔솥 GFC점',
    shortName: '솔솥 GFC',
    brand: '솔솥',
    connected: false,
    todaySales: 0,
    unpaidSales: 0,
    expectedSales: 0,
    monthSales: 0,
    monthExpectedSales: 0,
    monthDailyAvgSales: 0,
    activeDays: 0,
    prevWeekSales: 0,
    dailySales: [],
    debugReason: '',
  },
  goteat_seolleung: {
    name: '갓잇 선릉점',
    shortName: '갓잇 선릉',
    brand: '갓잇',
    connected: false,
    todaySales: 0,
    unpaidSales: 0,
    unpaidLinked: false,
    expectedSales: 0,
    monthSales: 0,
    monthExpectedSales: 0,
    monthDailyAvgSales: 0,
    activeDays: 0,
    prevWeekSales: 0,
    dailySales: [],
    debugReason: '',
  },
};

function formatWon(value) {
  return `${Math.round(Number(value || 0)).toLocaleString('ko-KR')}원`;
}

function formatManWon(value) {
  const n = Number(value || 0);
  if (n <= 0) return '-';
  if (n >= 1000000) return `${(n / 10000).toFixed(0)}만`;
  if (n >= 10000) return `${(n / 10000).toFixed(1)}만`;
  return `${Math.round(n / 1000)}천`;
}

function getKoreanTodayLabel() {
  const now = new Date();
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${now.getMonth() + 1}월 ${now.getDate()}일 (${days[now.getDay()]})`;
}

function mergeStoreUpdate(prevStore, incomingStore) {
  if (!incomingStore) return prevStore;

  let nextDaily = prevStore.dailySales || [];
  if (Array.isArray(incomingStore.dailySales)) {
    nextDaily = incomingStore.dailySales;
  } else if (nextDaily.length > 0) {
    // 3초 폴링 시 기존 일별 배열은 유지하면서 오늘 항목만 실시간 반영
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
   매장별 월간 일매출 카드 (그래프 / 표 스위치 + 요일 표시)
========================= */
function DailySalesCard({
  storeName,
  monthLabel,
  dailySales,
  isGoteat = false,
  loadingDaily = false,
  darkMode,
  cardBg,
  subtleBg,
  mutedText,
  divider,
}) {
  const [viewMode, setViewMode] = useState('chart'); // chart | table
  const [selectedDay, setSelectedDay] = useState(null);
  const [expandedTable, setExpandedTable] = useState(false);
  const chartScrollRef = useRef(null);

  const list = Array.isArray(dailySales) ? dailySales : [];
  const maxSales = list.reduce(
    (max, item) => Math.max(max, Number(item.expectedSales || item.sales || 0)),
    0
  );

  // 기본 선택 날짜를 오늘(가장 마지막 날)로 유지
  useEffect(() => {
    if (list.length > 0 && selectedDay === null) {
      setSelectedDay(list[list.length - 1].day);
    }
  }, [list, selectedDay]);

  // 그래프 전환/로딩 시 오늘 날짜가 보이도록 우측 끝으로 부드럽게 스크롤
  useEffect(() => {
    if (viewMode === 'chart' && chartScrollRef.current && list.length > 0) {
      chartScrollRef.current.scrollLeft = chartScrollRef.current.scrollWidth;
    }
  }, [viewMode, list.length]);

  const activeItem =
    list.find((item) => item.day === selectedDay) || (list.length > 0 ? list[list.length - 1] : null);

  // 요일별 평균 매출 (매출 > 0인 영업일 기준)
  const weekdayAverages = WEEKDAY_ORDER.map(({ idx, label }) => {
    const matched = list.filter((item) => item.weekdayIndex === idx && Number(item.sales) > 0);
    const avg =
      matched.length > 0
        ? Math.round(matched.reduce((acc, cur) => acc + Number(cur.sales), 0) / matched.length)
        : 0;
    return { idx, label, avg, count: matched.length };
  });

  const getWeekdayColor = (weekdayIndex) => {
    if (weekdayIndex === 0) return 'text-[#F04452]'; // 일요일
    if (weekdayIndex === 6) return 'text-[#3182F6]'; // 토요일
    return mutedText;
  };

  // 표 모드: 최신 날짜부터 위쪽에 표시 (7일 기본 + 전체 펼치기)
  const tableRowsDesc = [...list].reverse();
  const visibleTableRows = expandedTable ? tableRowsDesc : tableRowsDesc.slice(0, 7);

  const totalSalesSum = list.reduce((sum, item) => sum + Number(item.sales || 0), 0);
  const openDaysCount = list.filter((item) => Number(item.sales || 0) > 0).length;

  return (
    <section className={`rounded-[24px] p-5 ${cardBg}`}>
      {/* 상단 제목 + 그래프/표 스위치 */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[15px] font-bold truncate">{storeName}</h3>
          <p className={`text-[11.5px] mt-0.5 ${mutedText}`}>
            {monthLabel} 일별 실매출 · {openDaysCount}일 영업
          </p>
        </div>

        {/* 스위치 버튼 */}
        <div className={`inline-flex p-1 rounded-xl shrink-0 ${subtleBg}`}>
          <button
            type="button"
            onClick={() => setViewMode('chart')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[12px] font-bold transition ${
              viewMode === 'chart'
                ? darkMode
                  ? 'bg-[#3182F6] text-white shadow-sm'
                  : 'bg-white text-[#191F28] shadow-sm'
                : mutedText
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            그래프
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[12px] font-bold transition ${
              viewMode === 'table'
                ? darkMode
                  ? 'bg-[#3182F6] text-white shadow-sm'
                  : 'bg-white text-[#191F28] shadow-sm'
                : mutedText
            }`}
          >
            <Table className="w-3.5 h-3.5" />
            표
          </button>
        </div>
      </div>

      {/* 로딩 상태 */}
      {loadingDaily && list.length === 0 ? (
        <div className="mt-4 space-y-2.5">
          <div className={`h-14 rounded-2xl animate-pulse ${subtleBg}`} />
          <div className={`h-36 rounded-2xl animate-pulse ${subtleBg}`} />
        </div>
      ) : list.length === 0 ? (
        <div className={`mt-4 py-8 text-center rounded-2xl text-[12.5px] ${subtleBg} ${mutedText}`}>
          일별 매출 데이터를 불러오는 중이거나 데이터가 없습니다.
        </div>
      ) : (
        <>
          {/* 요일별 평균 매출 요약 스트립 (월~일) */}
          <div className="grid grid-cols-7 gap-1 mt-4">
            {weekdayAverages.map((w) => (
              <div key={w.idx} className={`rounded-xl py-2 px-1 text-center ${subtleBg}`}>
                <p className={`text-[11px] font-bold ${getWeekdayColor(w.idx)}`}>{w.label}</p>
                <p className="text-[10.5px] font-bold tabular-nums mt-1 truncate">
                  {formatManWon(w.avg)}
                </p>
              </div>
            ))}
          </div>

          {/* ================= 그래프 뷰 ================= */}
          {viewMode === 'chart' && (
            <div className="mt-4">
              {/* 선택된 날짜 상세 배너 */}
              {activeItem && (
                <div
                  className={`rounded-2xl px-3.5 py-2.5 mb-3 flex items-center justify-between gap-2 ${
                    darkMode ? 'bg-[#22242A]' : 'bg-[#F7F9FC]'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#3182F6]" />
                    <span className="text-[12.5px] font-bold">
                      {monthLabel} {activeItem.day}일 (
                      <span className={getWeekdayColor(activeItem.weekdayIndex)}>
                        {activeItem.weekday}
                      </span>
                      )
                    </span>
                    {activeItem.isToday && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#3182F6]/15 text-[#3182F6]">
                        오늘
                      </span>
                    )}
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-[13.5px] font-extrabold">{formatWon(activeItem.sales)}</p>
                    {isGoteat && activeItem.isToday && Number(activeItem.unpaidSales) > 0 && (
                      <p className="text-[10.5px] font-semibold text-[#3182F6]">
                        예상 {formatWon(activeItem.expectedSales)}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* 가로 스크롤 바 차트 (1일 ~ 오늘) */}
              <div
                ref={chartScrollRef}
                className="overflow-x-auto no-scrollbar pb-1"
              >
                <div
                  className="flex items-end gap-2 pt-5 px-1"
                  style={{ minWidth: `${Math.max(list.length * 36, 300)}px` }}
                >
                  {list.map((item) => {
                    const isSelected = activeItem?.day === item.day;
                    const salesVal = Number(item.sales || 0);
                    const unpaidVal = isGoteat && item.isToday ? Number(item.unpaidSales || 0) : 0;
                    const totalHeightPct =
                      maxSales > 0 ? Math.max(salesVal > 0 ? 8 : 2, (salesVal / maxSales) * 100) : 2;
                    const unpaidHeightPct =
                      maxSales > 0 && unpaidVal > 0 ? Math.max(5, (unpaidVal / maxSales) * 100) : 0;

                    return (
                      <button
                        key={item.date}
                        type="button"
                        onClick={() => setSelectedDay(item.day)}
                        className="flex flex-col items-center flex-1 min-w-[28px] group focus:outline-none"
                      >
                        {/* 막대 상단 만원 단위 라벨 */}
                        <span
                          className={`text-[9.5px] tabular-nums mb-1 font-semibold ${
                            isSelected ? 'text-[#3182F6] font-bold' : mutedText
                          }`}
                        >
                          {salesVal > 0 ? formatManWon(salesVal) : ''}
                        </span>

                        {/* 막대 영역 */}
                        <div className="h-[116px] w-full flex flex-col justify-end items-center">
                          {unpaidHeightPct > 0 && (
                            <div
                              style={{ height: `${Math.min(unpaidHeightPct, 35)}%` }}
                              className="w-[16px] rounded-t-md bg-[#F59E0B]/80 mb-0.5"
                              title="미결제 금액"
                            />
                          )}
                          <div
                            style={{ height: `${Math.min(totalHeightPct, 100 - unpaidHeightPct)}%` }}
                            className={`w-[16px] transition-all duration-300 ${
                              unpaidHeightPct > 0 ? 'rounded-b-md' : 'rounded-md'
                            } ${
                              salesVal === 0
                                ? darkMode
                                  ? 'bg-white/10'
                                  : 'bg-[#E5E8EB]'
                                : isSelected
                                ? 'bg-[#3182F6] shadow-[0_2px_8px_rgba(49,130,246,0.35)]'
                                : item.isToday
                                ? 'bg-[#3182F6]/80'
                                : item.weekdayIndex === 0 || item.weekdayIndex === 6
                                ? darkMode
                                  ? 'bg-[#64A8FF]/70'
                                  : 'bg-[#90C2FF]'
                                : darkMode
                                ? 'bg-[#3B3F4A]'
                                : 'bg-[#D1D6DB]'
                            }`}
                          />
                        </div>

                        {/* 날짜 + 요일 */}
                        <div className="mt-2 text-center leading-tight">
                          <p
                            className={`text-[11px] tabular-nums ${
                              isSelected || item.isToday ? 'font-extrabold text-[#3182F6]' : 'font-semibold'
                            }`}
                          >
                            {item.day}
                          </p>
                          <p className={`text-[10px] font-bold mt-0.5 ${getWeekdayColor(item.weekdayIndex)}`}>
                            {item.weekday}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className={`text-[10.5px] text-right mt-1.5 ${mutedText}`}>
                막대를 눌러 날짜별 금액 확인 · 좌우 스크롤
              </p>
            </div>
          )}

          {/* ================= 표 뷰 ================= */}
          {viewMode === 'table' && (
            <div className="mt-4">
              <div
                className={`grid grid-cols-12 text-[11px] font-semibold pb-2 border-b ${divider} ${mutedText}`}
              >
                <div className="col-span-4">날짜 (요일)</div>
                <div className="col-span-5 text-right">실매출액</div>
                <div className="col-span-3 text-right">비고</div>
              </div>

              <div className={`divide-y ${divider}`}>
                {visibleTableRows.map((item) => {
                  const salesVal = Number(item.sales || 0);
                  const unpaidVal = Number(item.unpaidSales || 0);
                  const expectedVal = Number(item.expectedSales || salesVal);
                  const barPct = maxSales > 0 ? Math.round((salesVal / maxSales) * 100) : 0;

                  return (
                    <div
                      key={item.date}
                      className={`grid grid-cols-12 items-center py-2.5 text-[13px] ${
                        item.isToday
                          ? darkMode
                            ? 'bg-[#3182F6]/10 -mx-2 px-2 rounded-xl'
                            : 'bg-[#F2F7FF] -mx-2 px-2 rounded-xl'
                          : ''
                      }`}
                    >
                      <div className="col-span-4 flex items-center gap-1.5">
                        <span className="font-bold tabular-nums">
                          {item.day}일
                        </span>
                        <span
                          className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${
                            item.weekdayIndex === 0
                              ? darkMode
                                ? 'bg-[#F04452]/15 text-[#FF6B76]'
                                : 'bg-[#FFECEE] text-[#E11D48]'
                              : item.weekdayIndex === 6
                              ? darkMode
                                ? 'bg-[#3182F6]/15 text-[#64A8FF]'
                                : 'bg-[#EBF3FF] text-[#3182F6]'
                              : `${subtleBg} ${mutedText}`
                          }`}
                        >
                          {item.weekday}
                        </span>
                        {item.isToday && (
                          <span className="text-[10px] font-bold text-[#3182F6]">오늘</span>
                        )}
                      </div>

                      <div className="col-span-5 text-right tabular-nums">
                        <p className={`font-bold ${salesVal === 0 ? mutedText : ''}`}>
                          {salesVal > 0 ? formatWon(salesVal) : '휴무 / 0원'}
                        </p>
                        {isGoteat && item.isToday && unpaidVal > 0 && (
                          <p className="text-[10.5px] font-semibold text-[#3182F6]">
                            예상 {formatWon(expectedVal)}
                          </p>
                        )}
                      </div>

                      <div className="col-span-3 pl-2 flex justify-end items-center">
                        {isGoteat && item.isToday && unpaidVal > 0 ? (
                          <span className="text-[10.5px] font-bold text-[#F59E0B] tabular-nums">
                            +{formatManWon(unpaidVal)}
                          </span>
                        ) : (
                          <div className={`w-12 h-1.5 rounded-full overflow-hidden ${subtleBg}`}>
                            <div
                              style={{ width: `${barPct}%` }}
                              className="h-full rounded-full bg-[#3182F6]"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 전체 날짜 펼치기 / 접기 */}
              {tableRowsDesc.length > 7 && (
                <button
                  type="button"
                  onClick={() => setExpandedTable((prev) => !prev)}
                  className={`w-full mt-3 py-2.5 rounded-xl text-[12px] font-bold flex items-center justify-center gap-1 transition ${subtleBg} ${mutedText}`}
                >
                  {expandedTable ? (
                    <>
                      접기 <ChevronUp className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      {monthLabel} 전체 {tableRowsDesc.length}일 펼쳐보기{' '}
                      <ChevronDown className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              )}

              {/* 표 합계 요약 */}
              <div
                className={`mt-3 pt-3 border-t ${divider} flex items-center justify-between text-[12.5px] tabular-nums`}
              >
                <span className={mutedText}>표시 기간 실매출 합계</span>
                <span className="font-extrabold">{formatWon(totalSalesSum)}</span>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/* =========================
   메인 모바일 대시보드
========================= */
function DashboardShell({ darkMode, onToggleTheme, onLogout }) {
  const [activeTab, setActiveTab] = useState('home'); // home | compare | cctv
  const [selectedStore, setSelectedStore] = useState('all'); // all | solsot_yeoksam | solsot_gfc | goteat_seolleung
  const [posData, setPosData] = useState(INITIAL_STORES);
  const [initialLoading, setInitialLoading] = useState(true);
  const [dailyLoading, setDailyLoading] = useState(true);
  const [manualSpinning, setManualSpinning] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('');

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
        const res = await fetch(url, {
          credentials: 'include',
          cache: 'no-store',
        });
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
        const now = new Date();
        setLastUpdated(
          `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
            now.getSeconds()
          ).padStart(2, '0')}`
        );
      }
    },
    [onLogout]
  );

  // 첫 진입 시 daily=1로 전체 일매출 로드 → 이후 3초마다 가볍게 실시간 갱신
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

  const storeList = [
    { id: 'solsot_yeoksam', ...posData.solsot_yeoksam },
    { id: 'solsot_gfc', ...posData.solsot_gfc },
    { id: 'goteat_seolleung', ...posData.goteat_seolleung },
  ];

  const getCurrentView = () => {
    if (selectedStore !== 'all') {
      const target = posData[selectedStore] || INITIAL_STORES.solsot_yeoksam;
      const todaySales = Number(target.todaySales || 0);
      const unpaidSales = Number(target.unpaidSales || 0);
      const expectedSales = Number(target.expectedSales || todaySales + unpaidSales);
      const monthSales = Number(target.monthSales || 0);
      const monthExpectedSales = Number(target.monthExpectedSales || monthSales + unpaidSales);

      return {
        id: selectedStore,
        name: target.name,
        connected: Boolean(target.connected),
        todaySales,
        unpaidSales,
        unpaidLinked: Boolean(target.unpaidLinked),
        expectedSales,
        monthSales,
        monthExpectedSales,
        monthDailyAvgSales: Number(target.monthDailyAvgSales || 0),
        activeDays: Number(target.activeDays || 0),
        prevWeekSales: Number(target.prevWeekSales || 0),
        dailySales: target.dailySales || [],
        debugReason: target.debugReason || '',
        connectedCount: target.connected ? 1 : 0,
      };
    }

    const todaySales = storeList.reduce((acc, s) => acc + Number(s.todaySales || 0), 0);
    const unpaidSales = storeList.reduce((acc, s) => acc + Number(s.unpaidSales || 0), 0);
    const expectedSales = todaySales + unpaidSales;
    const monthSales = storeList.reduce((acc, s) => acc + Number(s.monthSales || 0), 0);
    const monthExpectedSales = monthSales + unpaidSales;
    const prevWeekSales = storeList.reduce((acc, s) => acc + Number(s.prevWeekSales || 0), 0);
    const connectedCount = storeList.filter((s) => s.connected).length;
    const errorItem = storeList.find((s) => !s.connected && s.debugReason);

    return {
      id: 'all',
      name: '전체 매장',
      connected: connectedCount > 0,
      connectedCount,
      todaySales,
      unpaidSales,
      unpaidLinked: Boolean(posData.goteat_seolleung?.unpaidLinked),
      expectedSales,
      monthSales,
      monthExpectedSales,
      monthDailyAvgSales: 0,
      activeDays: 0,
      prevWeekSales,
      dailySales: [],
      debugReason: errorItem ? `${errorItem.shortName}: ${errorItem.debugReason}` : '',
    };
  };

  const view = getCurrentView();
  const isGoteat = selectedStore === 'goteat_seolleung';
  const showExpectedBox = isGoteat || (selectedStore === 'all' && view.unpaidSales > 0);

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentMonthLabel = `${currentMonth}월`;
  const dayOfMonth = Math.max(1, now.getDate());
  const dailyAvgMonthSales =
    view.monthDailyAvgSales > 0
      ? view.monthDailyAvgSales
      : Math.round(view.monthSales / dayOfMonth);

  const growth = (() => {
    if (!view.prevWeekSales || view.prevWeekSales <= 0) return null;
    const pct = ((view.todaySales - view.prevWeekSales) / view.prevWeekSales) * 100;
    return {
      abs: Math.abs(pct).toFixed(1),
      isUp: pct > 0,
      isZero: Math.abs(pct) < 0.05,
    };
  })();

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
                  {view.connected ? 'LIVE 3초' : '점검필요'}
                </span>
              </div>
              <p className={`text-[12px] mt-0.5 tabular-nums ${mutedText}`}>
                {getKoreanTodayLabel()} {lastUpdated ? `· ${lastUpdated}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => fetchPosData({ manual: true, withDaily: true })}
                disabled={manualSpinning}
                aria-label="새로고침"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition active:scale-95 ${
                  darkMode ? 'bg-[#1E2026] text-slate-200' : 'bg-white text-[#333D4B] shadow-sm'
                }`}
              >
                <RefreshCw className={`w-4 h-4 ${manualSpinning ? 'animate-spin text-[#3182F6]' : ''}`} />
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

          {/* 매장 필터 칩 */}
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
              {/* 에러 알림 배너 */}
              {!initialLoading && view.debugReason && !view.connected && (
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
                    onClick={() => fetchPosData({ manual: true, withDaily: true })}
                    className="shrink-0 text-[12px] font-bold underline underline-offset-2 pt-0.5"
                  >
                    재시도
                  </button>
                </div>
              )}

              {/* 1. 오늘 실매출 + 예상매출 히어로 카드 */}
              <section className={`rounded-[24px] p-5 ${cardBg}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[13px] font-semibold ${mutedText}`}>
                    {view.name} 오늘 실매출액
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

                {initialLoading ? (
                  <div className={`h-10 w-48 rounded-xl mt-2 animate-pulse ${subtleBg}`} />
                ) : (
                  <div className="mt-1.5 text-[34px] font-extrabold tracking-tight tabular-nums leading-tight">
                    {formatWon(view.todaySales)}
                  </div>
                )}

                {/* 전주 동요일 대비 */}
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

                {/* 미결제 금액 & 예상 실매출액 분리 표기 */}
                {showExpectedBox && (
                  <div className={`grid grid-cols-2 gap-3 mt-5 pt-4 border-t ${divider}`}>
                    <div className={`rounded-2xl p-3.5 ${subtleBg}`}>
                      <p className={`text-[12px] font-semibold ${mutedText}`}>
                        {selectedStore === 'all' ? '갓잇 미결제 금액' : '미결제 금액'}
                      </p>
                      <p className="text-[18px] font-extrabold tabular-nums mt-1 text-[#F59E0B]">
                        +{formatWon(view.unpaidSales)}
                      </p>
                    </div>
                    <div
                      className={`rounded-2xl p-3.5 ${
                        darkMode ? 'bg-[#3182F6]/15 border border-[#3182F6]/25' : 'bg-[#EBF3FF]'
                      }`}
                    >
                      <p className="text-[12px] font-semibold text-[#3182F6]">예상 실매출액</p>
                      <p className="text-[18px] font-extrabold tabular-nums mt-1 text-[#3182F6]">
                        {formatWon(view.expectedSales)}
                      </p>
                    </div>
                  </div>
                )}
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
                      const isStoreGoteat = store.id === 'goteat_seolleung';
                      const expected = Number(
                        store.expectedSales || Number(store.todaySales || 0) + Number(store.unpaidSales || 0)
                      );

                      return (
                        <button
                          key={store.id}
                          onClick={() => setSelectedStore(store.id)}
                          className="w-full py-3.5 first:pt-1 last:pb-1 text-left active:opacity-70 transition"
                        >
                          <div className="flex items-center justify-between gap-3">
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
                                    미연결
                                  </span>
                                )}
                              </div>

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
                                {isStoreGoteat && (
                                  <p className="text-[11px] font-semibold text-[#3182F6] tabular-nums mt-0.5">
                                    예상 {formatWon(expected)}
                                  </p>
                                )}
                              </div>
                              <ChevronRight className={`w-4 h-4 ${mutedText}`} />
                            </div>
                          </div>

                          {isStoreGoteat && (
                            <div
                              className={`mt-2.5 px-3 py-2 rounded-xl flex items-center justify-between text-[11.5px] tabular-nums ${subtleBg}`}
                            >
                              <span className={mutedText}>
                                미결제 <strong className="text-[#F59E0B]">{formatWon(store.unpaidSales)}</strong>
                              </span>
                              <span className={mutedText}>
                                예상 매출 <strong className="text-[#3182F6]">{formatWon(expected)}</strong>
                              </span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 3. 이번 달 누적 실매출액 + 월 누적 예상매출 카드 */}
              <section className={`rounded-[24px] p-5 ${cardBg}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[13px] font-semibold ${mutedText}`}>
                    {currentMonthLabel} 누적 실매출액 ({view.name})
                  </span>
                  <span className={`text-[11.5px] font-medium ${mutedText}`}>1일 ~ {dayOfMonth}일</span>
                </div>

                <div className="mt-1.5 text-[26px] font-extrabold tracking-tight tabular-nums">
                  {formatWon(view.monthSales)}
                </div>

                {/* 실매출액 카드 내 월 누적 예상매출 분리 표기 */}
                {showExpectedBox && (
                  <div
                    className={`mt-3.5 px-3.5 py-3 rounded-2xl flex items-center justify-between gap-2 ${
                      darkMode ? 'bg-[#3182F6]/15 border border-[#3182F6]/25' : 'bg-[#EBF3FF]'
                    }`}
                  >
                    <div>
                      <p className="text-[12px] font-bold text-[#3182F6]">
                        {currentMonthLabel} 누적 예상 실매출액
                      </p>
                      <p className={`text-[11px] mt-0.5 tabular-nums ${mutedText}`}>
                        현재 실매출 + 미결제 {formatWon(view.unpaidSales)}
                      </p>
                    </div>
                    <span className="text-[17px] font-extrabold text-[#3182F6] tabular-nums shrink-0">
                      {formatWon(view.monthExpectedSales)}
                    </span>
                  </div>
                )}

                <div className={`flex items-center justify-between mt-4 pt-3.5 border-t ${divider}`}>
                  <span className={`text-[12.5px] ${mutedText}`}>
                    이번 달 일 평균 매출
                    {view.activeDays > 0 ? ` (${view.activeDays}일 영업)` : ''}
                  </span>
                  <span className="text-[15px] font-bold tabular-nums">
                    {formatWon(dailyAvgMonthSales)}
                  </span>
                </div>
              </section>

              {/* 4. 매장별 이번 달 일자별 매출 (그래프 / 표 스위치 + 요일 표시) */}
              {selectedStore === 'all' ? (
                <div className="space-y-3.5 pt-1">
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-[15px] font-bold">매장별 {currentMonthLabel} 일매출</h2>
                    <span className={`text-[11.5px] ${mutedText}`}>그래프 · 표 전환</span>
                  </div>
                  {storeList.map((store) => (
                    <DailySalesCard
                      key={store.id}
                      storeName={store.name}
                      monthLabel={currentMonthLabel}
                      dailySales={store.dailySales}
                      isGoteat={store.id === 'goteat_seolleung'}
                      loadingDaily={dailyLoading}
                      darkMode={darkMode}
                      cardBg={cardBg}
                      subtleBg={subtleBg}
                      mutedText={mutedText}
                      divider={divider}
                    />
                  ))}
                </div>
              ) : (
                <DailySalesCard
                  storeName={view.name}
                  monthLabel={currentMonthLabel}
                  dailySales={view.dailySales}
                  isGoteat={isGoteat}
                  loadingDaily={dailyLoading}
                  darkMode={darkMode}
                  cardBg={cardBg}
                  subtleBg={subtleBg}
                  mutedText={mutedText}
                  divider={divider}
                />
              )}

              {/* 5. 연동 상태 요약 바 */}
              <section className={`rounded-2xl px-4 py-3 flex items-center justify-between ${cardBg}`}>
                <div className="flex items-center gap-2 text-[12.5px]">
                  <CheckCircle2
                    className={`w-4 h-4 ${view.connected ? 'text-[#00C471]' : 'text-[#F04452]'}`}
                  />
                  <span className={mutedText}>
                    {selectedStore === 'all'
                      ? `POS ${view.connectedCount}/3개 매장 정상 연동`
                      : view.connected
                      ? 'POS 실시간 연동 정상'
                      : view.debugReason || 'POS 연동 대기 중'}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-[#3182F6]">3초 자동갱신</span>
              </section>
            </>
          )}

          {/* ================= TAB 2: 지점 비교 ================= */}
          {activeTab === 'compare' && (
            <>
              <section className={`rounded-[24px] p-5 ${cardBg}`}>
                <h2 className="text-[16px] font-bold">오늘 지점별 실매출 비교</h2>
                <p className={`text-[12.5px] mt-0.5 tabular-nums ${mutedText}`}>
                  합계 {formatWon(totalTodayAll)}
                </p>

                <div className="space-y-4 mt-5">
                  {[...storeList]
                    .sort((a, b) => b.todaySales - a.todaySales)
                    .map((store, idx) => {
                      const pct =
                        totalTodayAll > 0 ? ((store.todaySales / totalTodayAll) * 100).toFixed(1) : '0.0';
                      const isStoreGoteat = store.id === 'goteat_seolleung';
                      const expected = Number(
                        store.expectedSales || Number(store.todaySales || 0) + Number(store.unpaidSales || 0)
                      );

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
                          {isStoreGoteat && (
                            <div
                              className={`flex items-center justify-between text-[11.5px] mt-1.5 tabular-nums ${mutedText}`}
                            >
                              <span>미결제 {formatWon(store.unpaidSales)}</span>
                              <span className="text-[#3182F6] font-semibold">예상 {formatWon(expected)}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </section>

              <section className={`rounded-[24px] p-5 ${cardBg}`}>
                <h2 className="text-[16px] font-bold">{currentMonthLabel} 누적 지점 비교</h2>
                <p className={`text-[12.5px] mt-0.5 tabular-nums ${mutedText}`}>
                  실매출 합계 {formatWon(totalMonthAll)}
                </p>

                <div className={`mt-4 divide-y ${divider}`}>
                  {[...storeList]
                    .sort((a, b) => b.monthSales - a.monthSales)
                    .map((store) => {
                      const pct =
                        totalMonthAll > 0 ? ((store.monthSales / totalMonthAll) * 100).toFixed(1) : '0.0';
                      const dailyAvg =
                        Number(store.monthDailyAvgSales || 0) > 0
                          ? Number(store.monthDailyAvgSales)
                          : Math.round(Number(store.monthSales || 0) / dayOfMonth);
                      const isStoreGoteat = store.id === 'goteat_seolleung';
                      const monthExpected = Number(
                        store.monthExpectedSales || Number(store.monthSales || 0) + Number(store.unpaidSales || 0)
                      );

                      return (
                        <div key={store.id} className="py-3.5 first:pt-1 last:pb-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[14.5px] font-bold">{store.name}</span>
                            <div className="text-right tabular-nums">
                              <span className="text-[15.5px] font-extrabold">
                                {formatWon(store.monthSales)}
                              </span>
                              {isStoreGoteat && Number(store.unpaidSales) > 0 && (
                                <p className="text-[11px] font-semibold text-[#3182F6]">
                                  예상 {formatWon(monthExpected)}
                                </p>
                              )}
                            </div>
                          </div>
                          <div
                            className={`flex items-center justify-between text-[12px] mt-1 tabular-nums ${mutedText}`}
                          >
                            <span>
                              일 평균 {formatWon(dailyAvg)}
                              {store.activeDays > 0 ? ` (${store.activeDays}일)` : ''}
                            </span>
                            <span className="font-semibold text-[#3182F6]">비중 {pct}%</span>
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
                          cam.url ? 'bg-[#3182F6]/10 text-[#3182F6]' : `${subtleBg} ${mutedText}`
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
            darkMode ? 'bg-[#141519]/90 border-white/[0.07]' : 'bg-white/92 border-black/[0.06]'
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
                    active ? (darkMode ? 'text-white' : 'text-[#191F28]') : mutedText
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
