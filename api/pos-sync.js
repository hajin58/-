import crypto from "crypto";

const COOKIE_NAME = "dearspoon_session";
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

const unionSessionCache = new Map();
const pncSessionCache = new Map();
const pncDailyHistoryCache = new Map(); // uid:YYYY-MM:dayNum -> { pastMap: Map(day -> amt), expiresAt }

function verifySessionCookie(req) {
  const secret = process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || "dearspoon-fallback-secret";
  const cookieHeader = req.headers.cookie || "";
  const match = cookieHeader
    .split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(`${COOKIE_NAME}=`));

  if (!match) return false;
  const token = match.slice(COOKIE_NAME.length + 1);
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;

  const expected = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return sig === expected;
}

function getKstDateParts(daysOffset = 0) {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000 + daysOffset * 24 * 60 * 60 * 1000);
  const iso = kst.toISOString().split("T")[0];
  const [year, month, day] = iso.split("-");
  const yearNum = parseInt(year, 10);
  const monthNum = parseInt(month, 10);
  const dayNum = parseInt(day, 10);
  const weekdayIndex = new Date(Date.UTC(yearNum, monthNum - 1, dayNum)).getUTCDay();
  return {
    dateStr: iso,
    year,
    month,
    yearNum,
    monthNum,
    yearMonth: `${year}-${month}`,
    dayNum,
    weekdayIndex,
    weekday: WEEKDAYS[weekdayIndex],
  };
}

function getWeekdayInfo(yearNum, monthNum, dayNum) {
  const idx = new Date(Date.UTC(yearNum, monthNum - 1, dayNum)).getUTCDay();
  return { weekday: WEEKDAYS[idx], weekdayIndex: idx };
}

function countScheduledOpenDays(yearNum, monthNum, upToDay, closedWeekdays = []) {
  let count = 0;
  for (let d = 1; d <= upToDay; d++) {
    const { weekdayIndex } = getWeekdayInfo(yearNum, monthNum, d);
    if (!closedWeekdays.includes(weekdayIndex)) count += 1;
  }
  return Math.max(1, count);
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function parseNumber(val) {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (val === null || val === undefined || val === "") return 0;
  const cleaned = String(val).replace(/,/g, "").trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function normalizeProxyUrl(raw) {
  let url = String(raw || "").trim();
  if (!url) return "";
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }
  return url.replace(/\/+$/, "");
}

function extractSetCookies(res) {
  const cookies = [];
  const customHeader = res.headers.get("x-upstream-cookies");
  if (customHeader) {
    try {
      const parsed = JSON.parse(customHeader);
      if (Array.isArray(parsed)) cookies.push(...parsed);
    } catch (_) {}
  }

  if (typeof res.headers.getSetCookie === "function") {
    cookies.push(...res.headers.getSetCookie());
  } else {
    const raw = res.headers.get("set-cookie");
    if (raw) cookies.push(raw);
  }
  return cookies;
}

function mergeCookies(cookieMap, setCookieList) {
  for (const raw of setCookieList) {
    const firstPart = String(raw).split(";")[0];
    const eqIdx = firstPart.indexOf("=");
    if (eqIdx > 0) {
      const name = firstPart.slice(0, eqIdx).trim();
      const val = firstPart.slice(eqIdx + 1).trim();
      if (name && val) cookieMap.set(name, val);
    }
  }
}

function serializeCookies(cookieMap) {
  return Array.from(cookieMap.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

function parseUnionOnedaySales(data) {
  const oneday = data?.ONEDAY || {};
  const totalCount = Math.round(parseNumber(oneday.SellCnt ?? oneday.sell_cnt));
  const unitAmt = parseNumber(oneday.UnitAmt ?? oneday.unit_amt);
  let sales = Math.round(
    parseNumber(oneday.TotAmt ?? oneday.TotSaleAmt ?? oneday.ReceiveAmt ?? oneday.tot_amt)
  );

  if (sales === 0 && unitAmt > 0 && totalCount > 0) {
    sales = Math.round(unitAmt * totalCount);
  }

  const month = data?.MONTH || {};
  const monthCount = Math.round(parseNumber(month.SellCnt ?? month.sell_cnt));
  const monthUnitAmt = parseNumber(month.UnitAmt ?? month.unit_amt);
  let monthSales = Math.round(
    parseNumber(month.TotAmt ?? month.TotSaleAmt ?? month.ReceiveAmt ?? month.tot_amt)
  );

  if (monthSales === 0 && monthUnitAmt > 0 && monthCount > 0) {
    monthSales = Math.round(monthUnitAmt * monthCount);
  }

  return { sales, monthSales };
}

function unwrapJson(text) {
  const raw = JSON.parse(text);
  if (raw && typeof raw.d === "string") {
    return JSON.parse(raw.d);
  }
  return raw?.d ?? raw;
}

function parseDayFromDateStr(raw, targetYearMonth) {
  const str = String(raw || "").trim();
  if (!str) return null;
  const isoMatch = str.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    if (`${isoMatch[1]}-${isoMatch[2]}` === targetYearMonth) {
      return parseInt(isoMatch[3], 10);
    }
    return null;
  }
  const compactMatch = str.match(/(\d{4})(\d{2})(\d{2})/);
  if (compactMatch) {
    if (`${compactMatch[1]}-${compactMatch[2]}` === targetYearMonth) {
      return parseInt(compactMatch[3], 10);
    }
  }
  return null;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  if (process.env.ADMIN_PASSWORD && !verifySessionCookie(req)) {
    return res.status(401).json({ error: "인증이 필요합니다." });
  }

  const reqUrl = new URL(req.url || "/", "http://localhost");
  const includeDaily = req.query?.daily === "1" || reqUrl.searchParams.get("daily") === "1";

  const BASE_URL = normalizeProxyUrl(
    process.env.UNION_PROXY_URL || "https://dearspoon-pos-proxy.pastel7074.workers.dev"
  );
  const PROXY_SECRET = process.env.PROXY_SECRET || "";

  const baseHeaders = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    ...(PROXY_SECRET ? { "X-Proxy-Secret": PROXY_SECRET } : {}),
  };

  /* =========================================================
     1) 유니온포스 연동 (솔솥 역삼점: 무휴 / 솔솥 GFC점: 일요일 휴무)
        ※ /v2/onday는 오늘/월 누적만 반환하므로 과거 날짜를 억지 중복 조회하지 않음
  ========================================================= */
  async function fetchUnionPosStore(storeName, userId, password, closedWeekdays = []) {
    const todayParts = getKstDateParts(0);
    const isScheduledClosedToday = closedWeekdays.includes(todayParts.weekdayIndex);

    const emptyResult = {
      connected: false,
      todaySales: 0,
      unpaidSales: 0,
      expectedSales: 0,
      monthSales: 0,
      monthExpectedSales: 0,
      monthDailyAvgSales: 0,
      activeDays: 0,
      prevWeekSales: 0,
      closedWeekdays,
      isClosedToday: isScheduledClosedToday,
      dailySupported: false,
      dailySales: includeDaily ? [] : null,
      debugReason: "",
    };

    if (!userId || !password) {
      return { ...emptyResult, debugReason: "환경변수(ID/PW) 미설정" };
    }

    const uid = String(userId).trim();
    const pwd = String(password).trim();
    const unionHeaders = {
      ...baseHeaders,
      Referer: "https://asp.unionpos.co.kr/",
      Origin: "https://asp.unionpos.co.kr",
    };

    async function loginUnion() {
      const cookieMap = new Map();
      const initRes = await fetch(`${BASE_URL}/`, { method: "GET", headers: unionHeaders });
      mergeCookies(cookieMap, extractSetCookies(initRes));

      const loginBody = new URLSearchParams({ userId: uid, password: pwd }).toString();
      const loginRes = await fetch(`${BASE_URL}/v2/loginCheck`, {
        method: "POST",
        headers: {
          ...unionHeaders,
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          "X-Requested-With": "XMLHttpRequest",
          Accept: "application/json, text/javascript, */*; q=0.01",
          ...(cookieMap.size > 0 ? { Cookie: serializeCookies(cookieMap) } : {}),
        },
        body: loginBody,
      });

      mergeCookies(cookieMap, extractSetCookies(loginRes));

      const loginText = await loginRes.text();
      let loginData = null;
      try {
        loginData = JSON.parse(loginText);
      } catch (_) {
        return { ok: false, reason: `로그인 응답 파싱 실패 (HTTP ${loginRes.status})` };
      }

      if (String(loginData?.CODE) !== "0") {
        return { ok: false, reason: `로그인 거부: ${loginData?.MSG || "아이디/비밀번호 확인 필요"}` };
      }

      if (cookieMap.size === 0) {
        return { ok: false, reason: "세션 쿠키 수신 실패" };
      }

      unionSessionCache.set(uid, {
        cookies: cookieMap,
        expiresAt: Date.now() + 20 * 60 * 1000,
      });
      return { ok: true, cookies: cookieMap };
    }

    async function fetchOneday(cookieMap, dateStr) {
      const response = await fetch(`${BASE_URL}/v2/onday`, {
        method: "POST",
        headers: {
          ...unionHeaders,
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          "X-Requested-With": "XMLHttpRequest",
          Accept: "application/json, text/javascript, */*; q=0.01",
          Cookie: serializeCookies(cookieMap),
        },
        body: `sch_date=${encodeURIComponent(dateStr)}`,
      });
      const text = await response.text();
      try {
        const json = JSON.parse(text);
        if (!json || Object.keys(json).length === 0) {
          return { ok: false, json: null, status: response.status };
        }
        return { ok: true, json, status: response.status };
      } catch (_) {
        return { ok: false, json: null, status: response.status };
      }
    }

    try {
      let cached = unionSessionCache.get(uid);
      let cookieMap = cached && cached.expiresAt > Date.now() ? cached.cookies : null;

      if (!cookieMap) {
        const login = await loginUnion();
        if (!login.ok) return { ...emptyResult, debugReason: login.reason };
        cookieMap = login.cookies;
      }

      let todayRes = await fetchOneday(cookieMap, todayParts.dateStr);

      if (!todayRes.ok) {
        unionSessionCache.delete(uid);
        const relogin = await loginUnion();
        if (!relogin.ok) return { ...emptyResult, debugReason: relogin.reason };
        cookieMap = relogin.cookies;
        todayRes = await fetchOneday(cookieMap, todayParts.dateStr);

        if (!todayRes.ok) {
          const mainRes = await fetch(`${BASE_URL}/v2/main`, {
            method: "GET",
            headers: { ...unionHeaders, Cookie: serializeCookies(cookieMap) },
          });
          mergeCookies(cookieMap, extractSetCookies(mainRes));
          todayRes = await fetchOneday(cookieMap, todayParts.dateStr);
        }
      }

      if (!todayRes.ok || !todayRes.json) {
        return { ...emptyResult, debugReason: `매출 조회 오류 (HTTP ${todayRes.status})` };
      }

      const todayParsed = parseUnionOnedaySales(todayRes.json);
      const scheduledOpenDays = countScheduledOpenDays(
        todayParts.yearNum,
        todayParts.monthNum,
        todayParts.dayNum,
        closedWeekdays
      );
      const monthDailyAvgSales = Math.round(todayParsed.monthSales / scheduledOpenDays);

      return {
        connected: true,
        todaySales: todayParsed.sales,
        unpaidSales: 0,
        expectedSales: todayParsed.sales,
        monthSales: todayParsed.monthSales,
        monthExpectedSales: todayParsed.monthSales,
        monthDailyAvgSales,
        activeDays: scheduledOpenDays,
        prevWeekSales: 0,
        closedWeekdays,
        isClosedToday: isScheduledClosedToday && todayParsed.sales === 0,
        dailySupported: false,
        dailySales: includeDaily ? [] : null,
        debugReason: "",
      };
    } catch (err) {
      return { ...emptyResult, debugReason: `네트워크 오류: ${err.message}` };
    }
  }

  /* =========================================================
     2) PnC Office 신규 API 연동 (갓잇 선릉점: 무휴, 실매출액 lngActAmt 기준)
        - 오늘 실시간: getRealTimeReport(today, today, DAY_ON: 0)
        - 과거 일자별(1일~어제): getRealTimeReport(DAY_ON: 1) 우선 -> 날짜별 getRealTimeReport -> MainDashBoard3 폴백
        - 월 누적 실매출 = 1일~어제 실매출 합 + 오늘 실시간 실매출 (누락 0원)
  ========================================================= */
  async function fetchPncApiStore(storeName, userId, password, closedWeekdays = []) {
    const emptyResult = {
      connected: false,
      todaySales: 0,
      unpaidSales: 0,
      expectedSales: 0,
      monthSales: 0,
      monthExpectedSales: 0,
      monthDailyAvgSales: 0,
      activeDays: 0,
      prevWeekSales: 0,
      closedWeekdays,
      isClosedToday: false,
      dailySupported: true,
      dailySales: includeDaily ? [] : null,
      debugReason: "",
    };

    if (!userId || !password) {
      return { ...emptyResult, debugReason: "Vercel 환경변수(GOTEAT_ID/PW) 미설정" };
    }

    const uid = String(userId).trim();
    const pwd = String(password).trim();
    const pncHeaders = {
      ...baseHeaders,
      "Content-Type": "application/json",
      Accept: "application/json, text/plain, */*",
    };

    async function loginPnc() {
      const loginRes = await fetch(`${BASE_URL}/pncapi/SYSTEM/system.asmx/getLoginSession`, {
        method: "POST",
        headers: pncHeaders,
        body: JSON.stringify({ USER_ID: uid, PASSWORD: pwd }),
      });

      const loginText = await loginRes.text();
      let loginData = null;
      try {
        loginData = unwrapJson(loginText);
      } catch (_) {
        return { ok: false, reason: `PnC 로그인 응답 오류 (HTTP ${loginRes.status})` };
      }

      const sessionObj = Array.isArray(loginData?.loginSession) ? loginData.loginSession[0] : null;
      const token = sessionObj?.SessionToken;

      if (String(loginData?.RESULT_CD) !== "00" || !token) {
        return {
          ok: false,
          reason: `PnC 로그인 실패: ${loginData?.RESULT_NM || "아이디/비밀번호 확인 필요"}`,
        };
      }

      const session = {
        token,
        groupCd: String(sessionObj.lngStoreGroup || ""),
        storeCd: String(sessionObj.lngPosition || ""),
        subLease: String(sessionObj.lngSubLease ?? "2"),
        sequence: String(sessionObj.lngSequence || sessionObj.strUserID || ""),
        language: String(sessionObj.lngLanguage ?? "0"),
        expiresAt: Date.now() + 30 * 60 * 1000,
      };

      pncSessionCache.set(uid, session);
      return { ok: true, session };
    }

    async function callRealTimeReport(session, startDate, endDate, dayOn = 0) {
      const authHeaders = { ...pncHeaders, Authorization: `Bearer ${session.token}` };
      const response = await fetch(`${BASE_URL}/pncapi/MISALES/SLS02_030RPT.asmx/getRealTimeReport`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          GROUP_CD: session.groupCd,
          STORE_CD: session.storeCd,
          START_DATE: startDate,
          END_DATE: endDate,
          DAY_ON: dayOn,
        }),
      });
      const text = await response.text();
      try {
        const json = unwrapJson(text);
        if (String(json?.RESULT_CD) !== "00") {
          return { ok: false, json, status: response.status };
        }
        return { ok: true, json, status: response.status };
      } catch (_) {
        return { ok: false, json: null, status: response.status };
      }
    }

    // 1일 ~ 어제까지의 정확한 일별 실매출액(lngActAmt) Map 확보 (60분 캐시)
    async function loadPastDaysMap(session, todayParts, liveTodaySales, liveUnpaidSales) {
      const cacheKey = `${uid}:${todayParts.yearMonth}:${todayParts.dayNum}`;
      const cached = pncDailyHistoryCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.pastMap;
      }

      const pastMap = new Map();
      if (todayParts.dayNum <= 1) {
        pncDailyHistoryCache.set(cacheKey, { pastMap, expiresAt: Date.now() + 60 * 60 * 1000 });
        return pastMap;
      }

      const monthStartStr = `${todayParts.yearMonth}-01`;
      const yesterdayStr = `${todayParts.yearMonth}-${pad2(todayParts.dayNum - 1)}`;

      // 방법 A: getRealTimeReport(1일 ~ 어제, DAY_ON: 1) 일괄 조회
      const byDayRes = await callRealTimeReport(session, monthStartStr, yesterdayStr, 1);
      if (byDayRes.ok && Array.isArray(byDayRes.json?.RECEIPT)) {
        for (const row of byDayRes.json.RECEIPT) {
          const d = parseDayFromDateStr(row?.dtmDate, todayParts.yearMonth);
          if (d !== null && d >= 1 && d < todayParts.dayNum) {
            const amt = Math.round(parseNumber(row?.lngActAmt));
            pastMap.set(d, (pastMap.get(d) || 0) + amt);
          }
        }
      }

      // 방법 B: DAY_ON: 1에서 날짜 필드가 안 내려온 경우, 어제 1일 단건 조회로 날짜 필터 지원 여부 검증 후 1일~어제 조회
      if (pastMap.size === 0) {
        const yRes = await callRealTimeReport(session, yesterdayStr, yesterdayStr, 0);
        const yRows = yRes.ok && Array.isArray(yRes.json?.RECEIPT) ? yRes.json.RECEIPT : [];
        const yAct = Math.round(yRows.reduce((s, r) => s + parseNumber(r?.lngActAmt), 0));
        const yUnpaid = Math.round(yRows.reduce((s, r) => s + parseNumber(r?.lngOrderAmt), 0));

        // 어제 데이터가 오늘과 그대로 복제된 게 아닌 경우에만 날짜별 실매출액 수집
        const filtersByDate = yRes.ok && (yAct !== liveTodaySales || yUnpaid !== liveUnpaidSales);

        if (filtersByDate) {
          pastMap.set(todayParts.dayNum - 1, yAct);
          const remainingDays = [];
          for (let d = 1; d < todayParts.dayNum - 1; d++) remainingDays.push(d);

          for (let i = 0; i < remainingDays.length; i += 5) {
            const chunk = remainingDays.slice(i, i + 5);
            const results = await Promise.all(
              chunk.map(async (d) => {
                const dStr = `${todayParts.yearMonth}-${pad2(d)}`;
                const r = await callRealTimeReport(session, dStr, dStr, 0);
                const rows = r.ok && Array.isArray(r.json?.RECEIPT) ? r.json.RECEIPT : [];
                const amt = Math.round(rows.reduce((s, row) => s + parseNumber(row?.lngActAmt), 0));
                return { d, amt };
              })
            );
            for (const { d, amt } of results) {
              pastMap.set(d, amt);
            }
          }
        }
      }

      // 방법 C: 폴백 (MainDashBoard3 누적 역산)
      if (pastMap.size === 0) {
        try {
          const authHeaders = { ...pncHeaders, Authorization: `Bearer ${session.token}` };
          const monthRes = await fetch(`${BASE_URL}/pncapi/SYSTEM/sysCom.asmx/MainDashBoard3`, {
            method: "POST",
            headers: authHeaders,
            body: JSON.stringify({ GROUP_CD: session.groupCd, STORE_CD: session.storeCd }),
          });
          const monthJson = unwrapJson(await monthRes.text());
          if (String(monthJson?.RESULT_CD) === "00" && Array.isArray(monthJson.List)) {
            const cumByDay = new Map();
            for (const row of monthJson.List) {
              const d = parseInt(row?.dtmDay, 10);
              if (Number.isFinite(d)) {
                cumByDay.set(d, Math.round(parseNumber(row?.nowTotAmt)));
              }
            }
            for (let d = 1; d < todayParts.dayNum; d++) {
              const cur = cumByDay.get(d) ?? 0;
              const prev = d > 1 ? cumByDay.get(d - 1) ?? 0 : 0;
              pastMap.set(d, Math.max(0, cur - prev));
            }
          }
        } catch (_) {}
      }

      pncDailyHistoryCache.set(cacheKey, {
        pastMap,
        expiresAt: Date.now() + 60 * 60 * 1000,
      });
      return pastMap;
    }

    try {
      let session = pncSessionCache.get(uid);
      if (!session || session.expiresAt <= Date.now()) {
        const login = await loginPnc();
        if (!login.ok) return { ...emptyResult, debugReason: login.reason };
        session = login.session;
      }

      const todayParts = getKstDateParts(0);
      let rtRes = await callRealTimeReport(session, todayParts.dateStr, todayParts.dateStr, 0);

      if (!rtRes.ok) {
        pncSessionCache.delete(uid);
        const relogin = await loginPnc();
        if (!relogin.ok) return { ...emptyResult, debugReason: relogin.reason };
        session = relogin.session;
        rtRes = await callRealTimeReport(session, todayParts.dateStr, todayParts.dateStr, 0);
      }

      if (!rtRes.ok || !rtRes.json) {
        return { ...emptyResult, debugReason: `PnC 실시간 매출 조회 오류 (HTTP ${rtRes.status})` };
      }

      // 오늘 실매출액(lngActAmt), 미결제(lngOrderAmt), 예상 실매출액(lngExpAmt)
      const receiptList = Array.isArray(rtRes.json.RECEIPT) ? rtRes.json.RECEIPT : [];
      const todaySales = Math.round(
        receiptList.reduce((sum, row) => sum + parseNumber(row?.lngActAmt), 0)
      );
      const unpaidSales = Math.round(
        receiptList.reduce((sum, row) => sum + parseNumber(row?.lngOrderAmt), 0)
      );
      const rawExpected = Math.round(
        receiptList.reduce((sum, row) => sum + parseNumber(row?.lngExpAmt), 0)
      );
      const expectedSales = rawExpected > 0 ? rawExpected : todaySales + unpaidSales;

      const pastMap = await loadPastDaysMap(session, todayParts, todaySales, unpaidSales);

      // 1일 ~ 오늘 전체 일별 리스트 구성 (모두 실매출액 기준)
      const dailySalesList = [];
      let pastSum = 0;

      for (let d = 1; d <= todayParts.dayNum; d++) {
        const { weekday, weekdayIndex } = getWeekdayInfo(
          todayParts.yearNum,
          todayParts.monthNum,
          d
        );
        const isToday = d === todayParts.dayNum;
        const daySales = isToday ? todaySales : Math.round(pastMap.get(d) || 0);
        if (!isToday) pastSum += daySales;

        dailySalesList.push({
          date: `${todayParts.yearMonth}-${pad2(d)}`,
          day: d,
          weekday,
          weekdayIndex,
          sales: daySales,
          unpaidSales: isToday ? unpaidSales : 0,
          expectedSales: isToday ? expectedSales : daySales,
          isToday,
          isRegularClosed: false,
        });
      }

      const monthSales = pastSum + todaySales;
      const monthExpectedSales = monthSales + unpaidSales;
      const activeDays = dailySalesList.filter((item) => item.sales > 0).length;
      const monthDailyAvgSales =
        activeDays > 0 ? Math.round(monthSales / activeDays) : Math.round(monthSales / Math.max(1, todayParts.dayNum));

      const prevWeekDay = todayParts.dayNum - 7;
      const prevWeekSales = prevWeekDay >= 1 ? Math.round(pastMap.get(prevWeekDay) || 0) : 0;

      return {
        connected: true,
        todaySales,
        unpaidSales,
        expectedSales,
        monthSales,
        monthExpectedSales,
        monthDailyAvgSales,
        activeDays,
        prevWeekSales,
        closedWeekdays,
        isClosedToday: false,
        dailySupported: true,
        dailySales: includeDaily ? dailySalesList : null,
        debugReason: "",
      };
    } catch (err) {
      return { ...emptyResult, debugReason: `PnC 네트워크 오류: ${err.message}` };
    }
  }

  try {
    const [yeoksamData, gfcData, goteatData] = await Promise.all([
      fetchUnionPosStore("솔솥 역삼점", process.env.YEOKSAM_ID, process.env.YEOKSAM_PW, []), // 무휴
      fetchUnionPosStore("솔솥 GFC점", process.env.GFC_ID, process.env.GFC_PW, [0]), // 일요일 휴무
      fetchPncApiStore("갓잇 선릉점", process.env.GOTEAT_ID, process.env.GOTEAT_PW, []), // 무휴
    ]);

    return res.status(200).json({
      timestamp: new Date().toISOString(),
      status: "success",
      stores: {
        solsot_gfc: { name: "솔솥 GFC점", ...gfcData },
        solsot_yeoksam: { name: "솔솥 역삼점", ...yeoksamData },
        goteat_seolleung: { name: "갓잇 선릉점", ...goteatData },
      },
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
