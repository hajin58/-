import crypto from "crypto";

const COOKIE_NAME = "dearspoon_session";
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

const unionSessionCache = new Map();
const unionPeriodCache = new Map();
const pncSessionCache = new Map();
const pncDailyHistoryCache = new Map();

function normalizeIp(raw) {
  let ip = String(raw || "").trim().replace(/^["']|["']$/g, "");
  if (!ip) return "";
  if (ip.startsWith("::ffff:")) ip = ip.slice(7);
  if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(ip)) {
    ip = ip.split(":")[0];
  }
  return ip.toLowerCase();
}

function isAllowedRequestIp(req) {
  const allowedSet = new Set(
    (process.env.ALLOWED_IPS || "")
      .split(/[\s,;]+/)
      .map(normalizeIp)
      .filter(Boolean)
  );
  if (allowedSet.size === 0) return false;

  const rawCandidates = [
    typeof req.headers["x-vercel-forwarded-for"] === "string"
      ? req.headers["x-vercel-forwarded-for"].split(",")[0]
      : "",
    typeof req.headers["x-real-ip"] === "string" ? req.headers["x-real-ip"] : "",
    typeof req.headers["x-forwarded-for"] === "string"
      ? req.headers["x-forwarded-for"].split(",")[0]
      : "",
    typeof req.socket?.remoteAddress === "string" ? req.socket.remoteAddress : "",
  ];

  return rawCandidates.map(normalizeIp).filter(Boolean).some((ip) => allowedSet.has(ip));
}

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
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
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

function parseUnionPeriodDayHtml(html) {
  const salesByDate = new Map();
  const blockRegex = /myData\.push\(\{([\s\S]*?)\}\);/g;
  let m;
  while ((m = blockRegex.exec(html)) !== null) {
    const block = m[1];
    const dateMatch = block.match(/changeDateFormat\(\s*["'](\d{8})["']/);
    const amtMatch = block.match(/ReceiveAmt\s*:\s*parseFloat\(\s*["']([^"']*)["']\s*\)/);
    if (!dateMatch || !amtMatch) continue;

    const rawDate = dateMatch[1];
    const dateKey = `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`;
    const amt = Math.round(parseNumber(amtMatch[1]));
    salesByDate.set(dateKey, (salesByDate.get(dateKey) || 0) + amt);
  }
  return salesByDate;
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
  res.setHeader("Pragma", "no-cache");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  // ALLOWED_IPS이거나 ADMIN_PASSWORD 로그인 쿠키가 있는 경우에만 허용
  const isAuthed = isAllowedRequestIp(req) || verifySessionCookie(req);
  if ((process.env.ADMIN_PASSWORD || process.env.ALLOWED_IPS) && !isAuthed) {
    return res.status(401).json({ error: "인증이 필요합니다." });
  }

  const reqUrl = new URL(req.url || "/", "http://localhost");
  const includeDaily = req.query?.daily === "1" || reqUrl.searchParams.get("daily") === "1";
  const forceRefresh = req.query?.refresh === "1" || reqUrl.searchParams.get("refresh") === "1";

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
  ========================================================= */
  async function fetchUnionPosStore(storeName, userId, password, closedWeekdays = []) {
    const todayParts = getKstDateParts(0);
    const prevWeekParts = getKstDateParts(-7);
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
      dailySupported: true,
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

    async function fetchPeriodDayMap(cookieMap) {
      const monthStartStr = `${todayParts.yearMonth}-01`;
      const queryStartStr =
        prevWeekParts.dateStr < monthStartStr ? prevWeekParts.dateStr : monthStartStr;

      const qs = new URLSearchParams({
        pageNo: "1",
        rangeDate: `${queryStartStr} ~ ${todayParts.dateStr}`,
        startDate: queryStartStr,
        endDate: todayParts.dateStr,
        includeReturnCancel: "",
        salesFastSummaryApply: "Y",
        pageSize: "40",
      }).toString();

      const response = await fetch(`${BASE_URL}/v2/sales/period/day?${qs}`, {
        method: "GET",
        headers: {
          ...unionHeaders,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          Cookie: serializeCookies(cookieMap),
        },
      });

      const html = await response.text();
      const isValidPage =
        response.status === 200 &&
        (/var\s+myData\s*=\s*\[\s*\];/i.test(html) || /id=["']tableList["']/i.test(html));

      if (!isValidPage) {
        return { ok: false, salesByDate: null };
      }

      return { ok: true, salesByDate: parseUnionPeriodDayHtml(html) };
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

      const periodCacheKey = `${uid}:${todayParts.yearMonth}:${todayParts.dayNum}`;
      const cachedPeriod = forceRefresh ? null : unionPeriodCache.get(periodCacheKey);
      let salesByDate =
        cachedPeriod && cachedPeriod.expiresAt > Date.now() ? cachedPeriod.salesByDate : null;

      if (!salesByDate) {
        let periodRes = await fetchPeriodDayMap(cookieMap);
        if (!periodRes.ok) {
          unionSessionCache.delete(uid);
          const relogin = await loginUnion();
          if (relogin.ok) {
            cookieMap = relogin.cookies;
            periodRes = await fetchPeriodDayMap(cookieMap);
          }
        }
        if (periodRes.ok && periodRes.salesByDate) {
          salesByDate = periodRes.salesByDate;
          unionPeriodCache.set(periodCacheKey, {
            salesByDate,
            expiresAt: Date.now() + 60 * 60 * 1000,
          });
        }
      }

      const dailySalesList = [];
      let pastSum = 0;

      if (salesByDate) {
        for (let d = 1; d <= todayParts.dayNum; d++) {
          const { weekday, weekdayIndex } = getWeekdayInfo(
            todayParts.yearNum,
            todayParts.monthNum,
            d
          );
          const dateKey = `${todayParts.yearMonth}-${pad2(d)}`;
          const isToday = d === todayParts.dayNum;
          const daySales = isToday ? todayParsed.sales : Math.round(salesByDate.get(dateKey) || 0);
          if (!isToday) pastSum += daySales;

          dailySalesList.push({
            date: dateKey,
            day: d,
            weekday,
            weekdayIndex,
            sales: daySales,
            unpaidSales: 0,
            expectedSales: daySales,
            isToday,
            isRegularClosed: closedWeekdays.includes(weekdayIndex) && daySales === 0,
          });
        }
      }

      const monthSales =
        todayParsed.monthSales > 0 ? todayParsed.monthSales : pastSum + todayParsed.sales;

      const activeDaysFromData = dailySalesList.filter((item) => item.sales > 0).length;
      const activeDays =
        activeDaysFromData > 0
          ? activeDaysFromData
          : countScheduledOpenDays(
              todayParts.yearNum,
              todayParts.monthNum,
              todayParts.dayNum,
              closedWeekdays
            );

      const monthDailyAvgSales = Math.round(monthSales / Math.max(1, activeDays));
      const prevWeekSales = salesByDate ? Math.round(salesByDate.get(prevWeekParts.dateStr) || 0) : 0;

      return {
        connected: true,
        todaySales: todayParsed.sales,
        unpaidSales: 0,
        expectedSales: todayParsed.sales,
        monthSales,
        monthExpectedSales: monthSales,
        monthDailyAvgSales,
        activeDays,
        prevWeekSales,
        closedWeekdays,
        isClosedToday: isScheduledClosedToday && todayParsed.sales === 0,
        dailySupported: true,
        dailySales: includeDaily ? dailySalesList : null,
        debugReason: "",
      };
    } catch (err) {
      return { ...emptyResult, debugReason: `네트워크 오류: ${err.message}` };
    }
  }

  /* =========================================================
     2) PnC Office 신규 API 연동 (갓잇 선릉점: 무휴, 실매출액 lngActAmt 기준)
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

    async function loadPastDaysMap(session, todayParts, liveTodaySales, liveUnpaidSales) {
      const cacheKey = `${uid}:${todayParts.yearMonth}:${todayParts.dayNum}`;
      const cached = forceRefresh ? null : pncDailyHistoryCache.get(cacheKey);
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

      if (pastMap.size === 0) {
        const yRes = await callRealTimeReport(session, yesterdayStr, yesterdayStr, 0);
        const yRows = yRes.ok && Array.isArray(yRes.json?.RECEIPT) ? yRes.json.RECEIPT : [];
        const yAct = Math.round(yRows.reduce((s, r) => s + parseNumber(r?.lngActAmt), 0));
        const yUnpaid = Math.round(yRows.reduce((s, r) => s + parseNumber(r?.lngOrderAmt), 0));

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
        activeDays > 0
          ? Math.round(monthSales / activeDays)
          : Math.round(monthSales / Math.max(1, todayParts.dayNum));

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
      fetchUnionPosStore("솔솥 역삼점", process.env.YEOKSAM_ID, process.env.YEOKSAM_PW, []),
      fetchUnionPosStore("솔솥 GFC점", process.env.GFC_ID, process.env.GFC_PW, [0]),
      fetchPncApiStore("갓잇 선릉점", process.env.GOTEAT_ID, process.env.GOTEAT_PW, []),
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
