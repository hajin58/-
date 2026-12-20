import React, { useState, useEffect, useCallback } from 'react';
import {
  Building2, TrendingUp, Users, Camera,
  CreditCard, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, Lock, KeyRound, ExternalLink, Video,
  X, ChevronRight, BarChart3, Sparkles, ArrowUpRight, ArrowDownRight, Minus, Activity, ShieldCheck
} from 'lucide-react';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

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
        console.error('인증 상태 확인 실패:', err);
      } finally {
        setIsCheckingAuth(false);
      }
    };

    checkAuth();
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!passwordInput.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ password: passwordInput }),
      });

      const data = await res.json();
      if (res.ok && data.authenticated) {
        setIsAuthenticated(true);
        setPasswordInput('');
      } else {
        setErrorMessage(data.error || '비밀번호가 올바르지 않습니다. 다시 확인해 주세요.');
        setPasswordInput('');
      }
    } catch (err) {
      setErrorMessage('서버 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth', { method: 'DELETE', credentials: 'include' });
    } catch (_) {}
    setIsAuthenticated(false);
    setWelcomeMessage('');
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-amber-500"></div>
          <p className="text-xs text-slate-400 tracking-wider font-medium">보안 네트워크 확인 중...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="bg-slate-900/90 backdrop-blur-2xl border border-slate-800/80 rounded-3xl p-8 max-w-md w-full shadow-2xl relative z-10">
          <div className="flex flex-col items-center mb-8 text-center">
            <div className="w-16 h-16 bg-gradient-to-tr from-amber-500/20 to-amber-400/10 rounded-2xl flex items-center justify-center mb-4 border border-amber-500/30 shadow-lg shadow-amber-500/10">
              <Lock className="w-8 h-8 text-amber-400" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white">디어스푼 관제 시스템</h1>
            <p className="text-xs text-slate-400 mt-1">통합 매장 실시간 경영 관리 포털</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5 font-semibold">관리자 비밀번호 (6자리)</label>
              <div className="relative">
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="비밀번호 입력"
                  className="w-full bg-slate-950/90 border border-slate-800 rounded-2xl px-4 py-3.5 pl-11 text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all tracking-widest text-lg font-mono shadow-inner"
                  autoFocus
                  maxLength={12}
                />
                <KeyRound className="w-5 h-5 text-slate-500 absolute left-3.5 top-4" />
              </div>
            </div>

            {errorMessage && (
              <div className="flex items-center gap-2 text-rose-400 text-xs bg-rose-500/10 p-3.5 rounded-2xl border border-rose-500/20">
                <span className="shrink-0">⚠️</span>
                <span>{errorMessage}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 text-slate-950 font-extrabold py-3.5 rounded-2xl transition-all duration-200 shadow-xl shadow-amber-500/20 active:scale-[0.99]"
            >
              {isSubmitting ? '확인 중...' : '안전 접속 승인'}
            </button>
          </form>

          <div className="mt-8 text-center border-t border-slate-800/80 pt-5">
            <p className="text-[11px] text-slate-500 font-medium">
              솔솥 GFC · 역삼 · 갓잇 선릉 통합 관제
            </p>
          </div>
        </div>
      </div>
    );
  }

  return <MainDashboardContent onLogout={handleLogout} welcomeMessage={welcomeMessage} />;
}

const INITIAL_STORE_STATE = {
  solsot_gfc: { name: '솔솥 GFC점', connected: false, todaySales: 0, totalCount: 0, avgPrice: 0, monthSales: 0, monthCount: 0, prevWeekSales: 0, debugReason: '' },
  solsot_yeoksam: { name: '솔솥 역삼점', connected: false, todaySales: 0, totalCount: 0, avgPrice: 0, monthSales: 0, monthCount: 0, prevWeekSales: 0, debugReason: '' },
  goteat_seolleung: { name: '갓잇 선릉점', connected: false, todaySales: 0, totalCount: 0, avgPrice: 0, monthSales: 0, monthCount: 0, prevWeekSales: 0, debugReason: '' },
};

function MainDashboardContent({ onLogout, welcomeMessage }) {
  const [selectedStore, setSelectedStore] = useState('all');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [posData, setPosData] = useState(INITIAL_STORE_STATE);

  const yeoksamCctvUrl = import.meta.env.VITE_YEOKSAM_CCTV_URL || '';
  const gfcCctvUrl = import.meta.env.VITE_GFC_CCTV_URL || '';
  const goteatCctvUrl = import.meta.env.VITE_GOTEAT_CCTV_URL || '';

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
          setPosData(data.stores);
        }
      }
    } catch (err) {
      console.error('POS 데이터 수집 실패:', err);
    } finally {
      setLoading(false);
      const now = new Date();
      setLastUpdated(
        `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
      );
    }
  }, [onLogout]);

  useEffect(() => {
    fetchPosData();
    const interval = setInterval(fetchPosData, 300000); // 5분마다 자동 갱신
    return () => clearInterval(interval);
  }, [fetchPosData]);

  const normalizeStore = (store) => {
    const s = store || {};
    return {
      name: s.name || '',
      connected: Boolean(s.connected),
      todaySales: Number(s.todaySales || 0),
      totalCount: Number(s.totalCount || 0),
      avgPrice: Number(s.avgPrice || 0),
      monthSales: Number(s.monthSales || 0),
      monthCount: Number(s.monthCount || 0),
      prevWeekSales: Number(s.prevWeekSales || 0),
      debugReason: s.debugReason || '',
    };
  };

  const getCalculatedData = () => {
    if (selectedStore === 'solsot_gfc') return normalizeStore(posData.solsot_gfc);
    if (selectedStore === 'solsot_yeoksam') return normalizeStore(posData.solsot_yeoksam);
    if (selectedStore === 'goteat_seolleung') return normalizeStore(posData.goteat_seolleung);

    const list = [
      normalizeStore(posData.solsot_gfc),
      normalizeStore(posData.solsot_yeoksam),
      normalizeStore(posData.goteat_seolleung),
    ];

    const totalSales = list.reduce((sum, s) => sum + s.todaySales, 0);
    const totalCount = list.reduce((sum, s) => sum + s.totalCount, 0);
    const totalMonthSales = list.reduce((sum, s) => sum + s.monthSales, 0);
    const totalMonthCount = list.reduce((sum, s) => sum + s.monthCount, 0);
    const totalPrevWeek = list.reduce((sum, s) => sum + s.prevWeekSales, 0);
    const connectedCount = list.filter((s) => s.connected).length;

    const firstError = list.find((s) => !s.connected && s.debugReason)?.debugReason || '';

    return {
      name: '전체 매장 합산',
      connected: connectedCount > 0,
      connectedCount,
      todaySales: totalSales,
      totalCount,
      avgPrice: totalCount > 0 ? Math.round(totalSales / totalCount) : 0,
      prevWeekSales: totalPrevWeek,
      monthSales: totalMonthSales,
      monthCount: totalMonthCount,
      debugReason: connectedCount > 0 ? `${connectedCount}/3개 매장 정상 연동` : firstError,
    };
  };

  const currentDisplay = getCalculatedData();
  const accumulatedAvgPrice =
    currentDisplay?.monthCount > 0
      ? Math.round(currentDisplay.monthSales / currentDisplay.monthCount)
      : 0;

  const getGrowthRate = (current, prev) => {
    if (!prev || prev === 0) return null;
    const diff = ((current - prev) / prev) * 100;
    return { percent: Math.abs(diff).toFixed(1), isUp: diff > 0, isZero: diff === 0 };
  };

  const growth = getGrowthRate(currentDisplay?.todaySales, currentDisplay?.prevWeekSales);
  const currentMonthName = `${new Date().getMonth() + 1}월`;

  const stores = [
    { id: 'solsot_gfc', name: '솔솥 GFC점', posConnected: posData.solsot_gfc?.connected },
    { id: 'solsot_yeoksam', name: '솔솥 역삼점', posConnected: posData.solsot_yeoksam?.connected },
    { id: 'goteat_seolleung', name: '갓잇 선릉점', posConnected: posData.goteat_seolleung?.connected },
  ];

  // 지점별 기여도 순위 계산 (3개 매장 자동 대응)
  const rankedStores = [
    { id: 'solsot_yeoksam', name: '솔솥 역삼점', sales: Number(posData.solsot_yeoksam?.todaySales || 0), connected: posData.solsot_yeoksam?.connected },
    { id: 'solsot_gfc', name: '솔솥 GFC점', sales: Number(posData.solsot_gfc?.todaySales || 0), connected: posData.solsot_gfc?.connected },
    { id: 'goteat_seolleung', name: '갓잇 선릉점', sales: Number(posData.goteat_seolleung?.todaySales || 0), connected: posData.goteat_seolleung?.connected },
  ]
    .filter((s) => s.connected || s.sales > 0)
    .sort((a, b) => b.sales - a.sales);

  const totalRankedSales = rankedStores.reduce((sum, s) => sum + s.sales, 0);
  const barColors = [
    'bg-gradient-to-r from-amber-500 to-amber-400',
    'bg-gradient-to-r from-sky-500 to-sky-400',
    'bg-gradient-to-r from-emerald-500 to-emerald-400',
  ];
  const medals = ['🥇 1위', '🥈 2위', '🥉 3위'];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans pb-20 selection:bg-amber-500 selection:text-slate-950">
      <header className="bg-slate-900/60 backdrop-blur-xl border-b border-slate-800/80 sticky top-0 z-40 px-4 sm:px-8 py-4 shadow-2xl shadow-black/40">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 bg-gradient-to-tr from-amber-500 via-amber-400 to-amber-300 rounded-2xl flex items-center justify-center font-black text-slate-950 text-xl shadow-lg shadow-amber-500/25 ring-2 ring-amber-400/20">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-white tracking-tight">디어스푼</h1>
                <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 tracking-wider shadow-inner">LIVE</span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium tracking-tight mt-0.5">Made by 안하진</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={onLogout}
              className="px-4 py-2.5 text-xs font-bold bg-slate-800/80 hover:bg-slate-700 text-slate-300 rounded-2xl border border-slate-700/60 transition-all shadow-sm active:scale-95"
            >
              잠금
            </button>
            <button
              onClick={fetchPosData}
              disabled={loading}
              className="flex items-center gap-2 text-xs font-bold bg-gradient-to-r from-slate-800 to-slate-800/80 hover:from-slate-700 hover:to-slate-700 text-slate-200 px-4 py-2.5 rounded-2xl border border-slate-700/60 transition-all disabled:opacity-50 shadow-sm active:scale-95"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{loading ? '동기화 중...' : '새로고침'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-8 mt-6 relative space-y-6">
        {welcomeMessage && (
          <div className="bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-transparent border border-amber-500/30 p-5 rounded-3xl flex items-center justify-between shadow-xl shadow-amber-500/5 backdrop-blur-md">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-amber-500/20 rounded-2xl flex items-center justify-center border border-amber-500/40 shadow-inner">
                <Sparkles className="w-6 h-6 text-amber-400 animate-pulse" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-amber-400 tracking-tight">{welcomeMessage}</h2>
                <p className="text-xs text-slate-300 mt-0.5 font-medium">안전하게 보안 인증되었습니다. 오늘도 성공적인 하루되세요!</p>
              </div>
            </div>
          </div>
        )}

        {/* 매장 탭 선택 버튼 */}
        <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-none">
          <button
            onClick={() => setSelectedStore('all')}
            className={`px-6 py-3.5 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap transition-all flex items-center gap-2 ${
              selectedStore === 'all'
                ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-xl shadow-amber-500/25 scale-[1.02]'
                : 'bg-slate-900/80 border border-slate-800 text-slate-400 hover:bg-slate-800/80 hover:text-white'
            }`}
          >
            <span>전체 매장 합산</span>
          </button>
          {stores.map((store) => (
            <button
              key={store.id}
              onClick={() => setSelectedStore(store.id)}
              className={`px-6 py-3.5 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap flex items-center gap-3 transition-all ${
                selectedStore === store.id
                  ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-xl shadow-amber-500/25 scale-[1.02]'
                  : 'bg-slate-900/80 border border-slate-800 text-slate-400 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <span>{store.name}</span>
              <span
                className={`w-2.5 h-2.5 rounded-full ring-4 ring-slate-950/40 ${
                  store.posConnected
                    ? 'bg-emerald-400 shadow-md shadow-emerald-400/60 animate-pulse'
                    : 'bg-rose-500'
                }`}
              />
            </button>
          ))}
        </div>

        {/* 대시보드 / CCTV 네비게이션 탭 */}
        <div className="flex gap-8 border-b border-slate-800/80 pt-2">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`pb-3.5 text-sm sm:text-base font-black transition-all relative flex items-center gap-2.5 ${
              activeTab === 'dashboard' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-4 h-4" />
            매출 & 통합 현황
            {activeTab === 'dashboard' && (
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 to-amber-400 rounded-full shadow-lg shadow-amber-500/50" />
            )}
          </button>
          <button
            onClick={() => setActiveTab('cctv')}
            className={`pb-3.5 text-sm sm:text-base font-black transition-all relative flex items-center gap-2.5 ${
              activeTab === 'cctv' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Camera className="w-4 h-4" />
            실시간 CCTV 통합 관제
            {activeTab === 'cctv' && (
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 to-amber-400 rounded-full shadow-lg shadow-amber-500/50" />
            )}
          </button>
        </div>

        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* 상단 4개 핵심 지표 카드 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {/* 오늘 총 매출 */}
              <div className="bg-gradient-to-b from-slate-900/90 to-slate-900/60 border border-slate-800/80 rounded-3xl p-6 relative group flex flex-col justify-between shadow-2xl hover:border-slate-700/80 transition-all backdrop-blur-xl">
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <span className="text-xs sm:text-sm font-bold text-slate-400">오늘 총 매출</span>
                    <div className="w-10 h-10 bg-emerald-500/10 rounded-2xl flex items-center justify-center border border-emerald-500/20 shadow-inner">
                      <TrendingUp className="w-5 h-5 text-emerald-400" />
                    </div>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    {(currentDisplay?.todaySales || 0).toLocaleString()}원
                  </div>

                  <div className="mt-3.5 flex items-center gap-1.5 text-xs">
                    {growth ? (
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-extrabold ${
                          growth.isUp
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25'
                            : growth.isZero
                            ? 'bg-slate-800 text-slate-300'
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/25'
                        }`}
                      >
                        {growth.isUp ? (
                          <ArrowUpRight className="w-4 h-4" />
                        ) : growth.isZero ? (
                          <Minus className="w-4 h-4" />
                        ) : (
                          <ArrowDownRight className="w-4 h-4" />
                        )}
                        전주 동요일 대비 {growth.percent}% {growth.isUp ? '증가' : growth.isZero ? '동일' : '감소'}
                      </span>
                    ) : (
                      <span className="text-slate-500 font-medium">전주 동요일 매출 비교 데이터 없음</span>
                    )}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between">
                  <span className="text-[11px] text-emerald-400 font-bold">
                    {lastUpdated ? `동기화: ${lastUpdated}` : '연동 대기 중...'}
                  </span>
                  <button
                    onClick={() => setIsModalOpen(true)}
                    className="flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 font-extrabold transition-all bg-amber-500/10 px-4 py-2 rounded-xl border border-amber-500/25 shadow-sm active:scale-95"
                  >
                    월 누적 현황 <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* 오늘 결제 건수 */}
              <div className="bg-gradient-to-b from-slate-900/90 to-slate-900/60 border border-slate-800/80 rounded-3xl p-6 flex flex-col justify-between shadow-2xl backdrop-blur-xl">
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <span className="text-xs sm:text-sm font-bold text-slate-400">오늘 결제 건수</span>
                    <div className="w-10 h-10 bg-blue-500/10 rounded-2xl flex items-center justify-center border border-blue-500/20 shadow-inner">
                      <CreditCard className="w-5 h-5 text-blue-400" />
                    </div>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    {(currentDisplay?.totalCount || 0).toLocaleString()}건
                  </div>
                  <div className="text-xs text-slate-300 mt-3.5 font-bold bg-slate-950/80 px-3.5 py-2 rounded-2xl border border-slate-800 inline-block shadow-inner">
                    객단가 약 <span className="text-amber-400 font-black">{(currentDisplay?.avgPrice || 0).toLocaleString()}원</span>
                  </div>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-800/80 text-[11px] text-slate-400 flex items-center gap-2 font-medium">
                  <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse"></span>
                  실시간 POS 트랜잭션 집계 중
                </div>
              </div>

              {/* 이번 달 누적 매출 요약 카드 */}
              <div className="bg-gradient-to-b from-slate-900/90 to-slate-900/60 border border-slate-800/80 rounded-3xl p-6 flex flex-col justify-between shadow-2xl backdrop-blur-xl">
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <span className="text-xs sm:text-sm font-bold text-slate-400">{currentMonthName} 누적 매출</span>
                    <div className="w-10 h-10 bg-amber-500/10 rounded-2xl flex items-center justify-center border border-amber-500/20 shadow-inner">
                      <BarChart3 className="w-5 h-5 text-amber-400" />
                    </div>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    {(currentDisplay?.monthSales || 0).toLocaleString()}원
                  </div>
                  <div className="text-xs text-slate-300 mt-3.5 font-bold bg-slate-950/80 px-3.5 py-2 rounded-2xl border border-slate-800 inline-block shadow-inner">
                    누적 <span className="text-emerald-400 font-black">{(currentDisplay?.monthCount || 0).toLocaleString()}건</span>
                  </div>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-800/80 text-[11px] text-slate-400 font-medium">
                  월 평균 객단가 약 {accumulatedAvgPrice.toLocaleString()}원
                </div>
              </div>

              {/* POS 연동 상태 */}
              <div className="bg-gradient-to-b from-slate-900/90 to-slate-900/60 border border-slate-800/80 rounded-3xl p-6 flex flex-col justify-between shadow-2xl backdrop-blur-xl">
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <span className="text-xs sm:text-sm font-bold text-slate-400">POS 연동 상태</span>
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center border shadow-inner ${
                        currentDisplay?.connected
                          ? 'bg-emerald-500/10 border-emerald-500/25'
                          : 'bg-rose-500/10 border-rose-500/25'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-5 h-5 ${currentDisplay?.connected ? 'text-emerald-400' : 'text-rose-500'}`}
                      />
                    </div>
                  </div>
                  <div
                    className={`text-lg sm:text-xl font-black ${
                      currentDisplay?.connected ? 'text-emerald-400' : 'text-rose-500'
                    }`}
                  >
                    {currentDisplay?.connected ? 'POS 자동 연동 정상' : '연결 안 됨'}
                  </div>
                  <div className="text-xs text-slate-400 mt-3.5 font-semibold bg-slate-950/80 px-3.5 py-2 rounded-2xl border border-slate-800 inline-block shadow-inner break-keep">
                    {currentDisplay?.debugReason ||
                      (currentDisplay?.connected ? '유니온소프트 자동 로그인 유지 중' : '연결 상태 확인 필요')}
                  </div>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-800/80 text-[11px] text-slate-400 flex items-center gap-2 font-medium">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  자동 세션 갱신 모드
                </div>
              </div>
            </div>

            {/* 지점별 매출 기여도 카드 (3개 매장 자동 대응) */}
            {selectedStore === 'all' && totalRankedSales > 0 && (
              <div className="bg-gradient-to-br from-slate-900/90 via-slate-900/80 to-slate-950 border border-slate-800/80 rounded-3xl p-7 shadow-2xl relative overflow-hidden backdrop-blur-xl">
                <div className="absolute top-0 right-0 w-48 h-48 bg-amber-500/5 rounded-bl-full blur-3xl pointer-events-none"></div>

                <h3 className="text-sm font-black text-slate-200 mb-6 flex items-center gap-2.5">
                  <Activity className="w-4 h-4 text-amber-400" />
                  실시간 지점별 매출 기여도
                </h3>

                <div className="space-y-5 relative z-10">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {rankedStores.map((store, idx) => {
                      const percent = ((store.sales / totalRankedSales) * 100).toFixed(1);
                      return (
                        <div key={store.id} className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4">
                          <span className={`text-xs font-extrabold ${idx === 0 ? 'text-amber-400' : 'text-slate-400'}`}>
                            {medals[idx] || `${idx + 1}위`} {store.name}
                          </span>
                          <div className="text-xl font-black text-white mt-1">
                            {store.sales.toLocaleString()}원
                            <span className="text-xs text-slate-400 font-bold ml-1.5">({percent}%)</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="h-4 w-full bg-slate-950/80 rounded-2xl overflow-hidden flex gap-1 p-1 border border-slate-800/80 shadow-inner">
                    {rankedStores.map((store, idx) => {
                      const percent = (store.sales / totalRankedSales) * 100;
                      return (
                        <div
                          key={store.id}
                          style={{ width: `${percent}%` }}
                          className={`h-full rounded-xl transition-all duration-700 ${barColors[idx] || 'bg-slate-600'}`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'cctv' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { title: '솔솥 GFC점 - 실시간 CCTV', url: gfcCctvUrl, tag: 'GFC' },
              { title: '솔솥 역삼점 - 실시간 CCTV', url: yeoksamCctvUrl, tag: 'YEOKSAM' },
              { title: '갓잇 선릉점 - 실시간 CCTV', url: goteatCctvUrl, tag: 'SEOLLEUNG' },
            ].map((cam) => (
              <div
                key={cam.tag}
                className={`bg-gradient-to-b from-slate-900/90 to-slate-900/60 border rounded-3xl overflow-hidden shadow-2xl backdrop-blur-xl ${
                  cam.url ? 'border-emerald-500/30' : 'border-slate-800/80'
                }`}
              >
                <div className="bg-slate-800/80 px-6 py-4 flex justify-between items-center border-b border-slate-700/60">
                  <span className="text-xs font-bold text-white flex items-center gap-2.5">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        cam.url ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                      }`}
                    />
                    {cam.title}
                  </span>
                  <span className="text-[10px] bg-slate-900 text-slate-300 px-2.5 py-1 rounded-lg font-mono font-bold">
                    {cam.tag}
                  </span>
                </div>
                <div className="h-64 bg-slate-950 p-6 flex flex-col items-center justify-center relative">
                  {cam.url ? (
                    <div className="text-center space-y-4">
                      <div className="w-14 h-14 bg-emerald-500/10 rounded-2xl flex items-center justify-center mx-auto border border-emerald-500/25 shadow-inner">
                        <Video className="w-7 h-7 text-emerald-400" />
                      </div>
                      <p className="text-xs text-slate-400">보안 설정된 CCTV 뷰어로 연결합니다</p>
                      <a
                        href={cam.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs px-5 py-3 rounded-2xl transition-all shadow-lg shadow-emerald-500/25 active:scale-95"
                      >
                        <span>실시간 CCTV 뷰어 열기</span>
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center text-slate-500">
                      <Camera className="w-11 h-11 mb-3 opacity-30 text-amber-500" />
                      <span className="text-xs font-semibold text-slate-400">CCTV 링크 미등록</span>
                      <span className="text-[11px] text-slate-500 mt-1">Vercel 환경변수에 URL 등록 시 활성화</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* 월 누적 매출 상세 모달 */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-slate-900 border border-slate-700/80 w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden">
            <div className="flex justify-between items-center p-6 border-b border-slate-800 bg-slate-800/50">
              <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2.5">
                <BarChart3 className="w-6 h-6 text-amber-400" />
                {currentDisplay?.name} {currentMonthName} 경영 종합 성과
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-10 h-10 rounded-2xl bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-700 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-7 space-y-6">
              <div className="bg-gradient-to-br from-amber-500/15 via-slate-950 to-slate-950 p-6 rounded-3xl border border-amber-500/30 shadow-xl">
                <p className="text-xs sm:text-sm font-bold text-amber-400 mb-1">{currentMonthName} 총 누적 매출액</p>
                <p className="text-3xl sm:text-4xl font-black text-white tracking-tight mt-2">
                  {(currentDisplay?.monthSales || 0).toLocaleString()}{' '}
                  <span className="text-lg font-bold text-slate-400">원</span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-950 p-6 rounded-3xl border border-slate-800 shadow-inner">
                  <p className="text-xs font-bold text-slate-400 mb-2">총 누적 결제 건수</p>
                  <p className="text-2xl sm:text-3xl font-black text-white">
                    {(currentDisplay?.monthCount || 0).toLocaleString()}{' '}
                    <span className="text-sm font-bold text-slate-400">건</span>
                  </p>
                </div>

                <div className="bg-slate-950 p-6 rounded-3xl border border-slate-800 shadow-inner">
                  <p className="text-xs font-bold text-slate-400 mb-2">월 평균 객단가</p>
                  <p className="text-2xl sm:text-3xl font-black text-emerald-400">
                    {(accumulatedAvgPrice || 0).toLocaleString()}{' '}
                    <span className="text-sm font-bold text-slate-400">원</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
