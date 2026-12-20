import crypto from "crypto";

const COOKIE_NAME = "dearspoon_session";

const unionSessionCache = new Map();
const unionPrevWeekCache = new Map();
const pncSessionCache = new Map();
const pncMonthCache = new Map();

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
  return {
    dateStr: iso,
    year,
    month,
    yearMonth: `${year}-${month}`,
    dayNum: parseInt(day, 10),
  };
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

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  if (process.env.ADMIN_PASSWORD && !verifySessionCookie(req)) {
    return res.status(401).json({ error: "인증이 필요합니다." });
  }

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
     1) 유니온포스 연동 (솔솥 역삼점 / 솔솥 GFC점)
  ========================================================= */
  async function fetchUnionPosStore(storeName, userId, password) {
    const emptyResult = {
      connected: false,
      todaySales: 0,
      unpaidSales: 0,
      expectedSales: 0,
      monthSales: 0,
      monthDailyAvgSales: 0,
      prevWeekSales: 0,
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
      const initRes = await fetch(`${BASE_URL}/`, {
        method: "GET",
        headers: unionHeaders,
      });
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

      const todayStr = getKstDateParts(0).dateStr;
      const prevWeekStr = getKstDateParts(-7).dateStr;

      let todayRes = await fetchOneday(cookieMap, todayStr);

      if (!todayRes.ok) {
        unionSessionCache.delete(uid);
        const relogin = await loginUnion();
        if (!relogin.ok) return { ...emptyResult, debugReason: relogin.reason };
        cookieMap = relogin.cookies;
        todayRes = await fetchOneday(cookieMap, todayStr);

        if (!todayRes.ok) {
          const mainRes = await fetch(`${BASE_URL}/v2/main`, {
            method: "GET",
            headers: { ...unionHeaders, Cookie: serializeCookies(cookieMap) },
          });
          mergeCookies(cookieMap, extractSetCookies(mainRes));
          todayRes = await fetchOneday(cookieMap, todayStr);
        }
      }

      if (!todayRes.ok || !todayRes.json) {
        return { ...emptyResult, debugReason: `매출 조회 오류 (HTTP ${todayRes.status})` };
      }

      const todayParsed = parseUnionOnedaySales(todayRes.json);

      const prevKey = `${uid}:${prevWeekStr}`;
      const prevCached = unionPrevWeekCache.get(prevKey);
      let prevWeekSales = 0;

      if (prevCached && prevCached.expiresAt > Date.now()) {
        prevWeekSales = prevCached.prevWeekSales;
      } else {
        const prevRes = await fetchOneday(cookieMap, prevWeekStr);
        prevWeekSales = prevRes.ok && prevRes.json ? parseUnionOnedaySales(prevRes.json).sales : 0;
        unionPrevWeekCache.set(prevKey, {
          prevWeekSales,
          expiresAt: Date.now() + 15 * 60 * 1000,
        });
      }

      const dayOfMonth = Math.max(1, getKstDateParts(0).dayNum);

      return {
        connected: true,
        todaySales: todayParsed.sales,
        unpaidSales: 0,
        expectedSales: todayParsed.sales,
        monthSales: todayParsed.monthSales,
        monthDailyAvgSales: Math.round(todayParsed.monthSales / dayOfMonth),
        prevWeekSales,
        debugReason: "",
      };
    } catch (err) {
      return { ...emptyResult, debugReason: `네트워크 오류: ${err.message}` };
    }
  }

  /* =========================================================
     2) PnC Office 신규 API 연동 (갓잇 선릉점 - pncapi.kr)
        - getRealTimeReport: 현재 실매출(lngActAmt), 미결제(lngOrderAmt), 예상(lngExpAmt)
        - 월별 매출 현황 API(환경변수 PNC_MONTHLY_API_PATH): 실매출액·영업일수 일평균 직접 조회
        - MainDashBoard3: 월별 매출 API 미설정 시 폴백 및 전주 동요일 비교
  ========================================================= */
  async function fetchPncMonthlyReport(authHeaders, session, dateParts) {
    const customPath = (process.env.PNC_MONTHLY_API_PATH || "").trim();
    const candidatePaths = customPath
      ? [customPath]
      : [
          "/MISALES/SLS06_003RPT.asmx/getMonthlySales",
          "/MISALES/SLS06_003RPT.asmx/getMonthReport",
          "/MISALES/SLS06_003RPT.asmx/getSalesMonth",
        ];

    const ymCompact = `${dateParts.year}${dateParts.month}`;
    const payloads = [
      {
        GROUP_CD: session.groupCd,
        STORE_CD: session.storeCd,
        START_YM: ymCompact,
        END_YM: ymCompact,
        START_DATE: `${dateParts.yearMonth}-01`,
        END_DATE: dateParts.dateStr,
      },
      {
        GROUP_CD: session.groupCd,
        STORE_CD: session.storeCd,
        STR_YM: ymCompact,
        END_YM: ymCompact,
      },
    ];

    for (const path of candidatePaths) {
      const normalizedPath = path.startsWith("/") ? path : `/${path}`;
      for (const body of payloads) {
        try {
          const res = await fetch(`${BASE_URL}/pncapi${normalizedPath}`, {
            method: "POST",
            headers: authHeaders,
            body: JSON.stringify(body),
          });
          if (!res.ok) continue;
          const json = unwrapJson(await res.text());
          if (String(json?.RESULT_CD) !== "00") continue;

          const rows = Array.isArray(json?.List)
            ? json.List
            : Array.isArray(json?.List2)
            ? json.List2
            : Array.isArray(json?.RECEIPT)
            ? json.RECEIPT
            : [];

          const targetRow =
            rows.find((r) => String(r?.strYM || r?.dtmYM || r?.YM || "").includes(ymCompact)) ||
            rows[rows.length - 1];

          if (!targetRow) continue;

          const actualSales = Math.round(
            parseNumber(
              targetRow?.lngActAmt ??
                targetRow?.lngSalAmt ??
                targetRow?.ACT_AMT ??
                targetRow?.SAL_AMT ??
                0
            )
          );
          const openDays = Math.round(
            parseNumber(
              targetRow?.intDays ??
                targetRow?.lngDays ??
                targetRow?.DAY_CNT ??
                targetRow?.lngDayCnt ??
                0
            )
          );
          const dailyAvg = Math.round(
            parseNumber(
              targetRow?.lngDayAvgAmt ??
                targetRow?.AVG_AMT ??
                targetRow?.lngAvgAmt ??
                0
            )
          );

          if (actualSales > 0) {
            return {
              monthSales: actualSales,
              monthDailyAvgSales:
                dailyAvg > 0
                  ? dailyAvg
                  : openDays > 0
                  ? Math.round(actualSales / openDays)
                  : Math.round(actualSales / Math.max(1, dateParts.dayNum)),
              source: "monthly_api",
            };
          }
        } catch (_) {}
      }
    }

    return null;
  }

  async function fetchPncApiStore(storeName, userId, password) {
    const emptyResult = {
      connected: false,
      todaySales: 0,
      unpaidSales: 0,
      unpaidLinked: false,
      expectedSales: 0,
      monthSales: 0,
      monthDailyAvgSales: 0,
      prevWeekSales: 0,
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

    async function fetchRealtimeReport(session, todayStr) {
      const authHeaders = { ...pncHeaders, Authorization: `Bearer ${session.token}` };
      const response = await fetch(`${BASE_URL}/pncapi/MISALES/SLS02_030RPT.asmx/getRealTimeReport`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          GROUP_CD: session.groupCd,
          STORE_CD: session.storeCd,
          START_DATE: todayStr,
          END_DATE: todayStr,
          DAY_ON: 0,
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

    try {
      let session = pncSessionCache.get(uid);
      if (!session || session.expiresAt <= Date.now()) {
        const login = await loginPnc();
        if (!login.ok) return { ...emptyResult, debugReason: login.reason };
        session = login.session;
      }

      const dateParts = getKstDateParts(0);
      const { dateStr: todayStr, dayNum } = dateParts;
      let rtRes = await fetchRealtimeReport(session, todayStr);

      if (!rtRes.ok) {
        pncSessionCache.delete(uid);
        const relogin = await loginPnc();
        if (!relogin.ok) return { ...emptyResult, debugReason: relogin.reason };
        session = relogin.session;
        rtRes = await fetchRealtimeReport(session, todayStr);
      }

      if (!rtRes.ok || !rtRes.json) {
        return { ...emptyResult, debugReason: `PnC 실시간 매출 조회 오류 (HTTP ${rtRes.status})` };
      }

      const receiptList = Array.isArray(rtRes.json.RECEIPT) ? rtRes.json.RECEIPT : [];
      const todaySales = Math.round(
        receiptList.reduce((sum, row) => sum + parseNumber(row?.lngActAmt ?? row?.lngSalAmt), 0)
      );
      const unpaidSales = Math.round(
        receiptList.reduce((sum, row) => sum + parseNumber(row?.lngOrderAmt), 0)
      );
      const rawExpected = Math.round(
        receiptList.reduce((sum, row) => sum + parseNumber(row?.lngExpAmt), 0)
      );
      const expectedSales = rawExpected > 0 ? rawExpected : todaySales + unpaidSales;

      const authHeaders = { ...pncHeaders, Authorization: `Bearer ${session.token}` };
      const monthKey = `${uid}:${todayStr}`;
      const monthCached = pncMonthCache.get(monthKey);
      let monthSnapshot =
        monthCached && monthCached.expiresAt > Date.now() ? monthCached.data : null;

      if (!monthSnapshot) {
        const directMonthly = await fetchPncMonthlyReport(authHeaders, session, dateParts);
        let prevWeekSales = 0;
        let cumByDay = null;

        try {
          const monthRes = await fetch(`${BASE_URL}/pncapi/SYSTEM/sysCom.asmx/MainDashBoard3`, {
            method: "POST",
            headers: authHeaders,
            body: JSON.stringify({
              GROUP_CD: session.groupCd,
              STORE_CD: session.storeCd,
            }),
          });
          const monthJson = unwrapJson(await monthRes.text());
          if (String(monthJson?.RESULT_CD) === "00" && Array.isArray(monthJson.List)) {
            cumByDay = new Map();
            let activeDays = 0;
            let prevActive = 0;
            for (const row of monthJson.List) {
              const d = parseInt(row?.dtmDay, 10);
              if (Number.isFinite(d)) {
                const cum = Math.round(parseNumber(row?.nowTotAmt));
                cumByDay.set(d, cum);
                if (d <= dayNum && cum > prevActive) {
                  activeDays += 1;
                  prevActive = cum;
                }
              }
            }

            if (dayNum > 7) {
              const prevDay = dayNum - 7;
              const cumPrev = cumByDay.get(prevDay) ?? 0;
              const cumBeforePrev = prevDay > 1 ? cumByDay.get(prevDay - 1) ?? 0 : 0;
              prevWeekSales = Math.max(0, cumPrev - cumBeforePrev);
            }

            const cumYesterday = dayNum > 1 ? cumByDay.get(dayNum - 1) ?? 0 : 0;
            const cumToday = cumByDay.get(dayNum) ?? cumYesterday;
            const fallbackMonthSales =
              dayNum === 1
                ? Math.max(cumToday, todaySales)
                : cumToday > cumYesterday
                ? cumToday
                : cumYesterday + todaySales;

            monthSnapshot = directMonthly
              ? {
                  monthSales: directMonthly.monthSales,
                  monthDailyAvgSales: directMonthly.monthDailyAvgSales,
                  prevWeekSales,
                }
              : {
                  monthSales: fallbackMonthSales,
                  monthDailyAvgSales:
                    activeDays > 0 ? Math.round(fallbackMonthSales / activeDays) : fallbackMonthSales,
                  prevWeekSales,
                };
          }
        } catch (_) {}

        if (!monthSnapshot && directMonthly) {
          monthSnapshot = {
            monthSales: directMonthly.monthSales,
            monthDailyAvgSales: directMonthly.monthDailyAvgSales,
            prevWeekSales: 0,
          };
        }

        if (monthSnapshot) {
          pncMonthCache.set(monthKey, {
            data: monthSnapshot,
            expiresAt: Date.now() + 10 * 60 * 1000,
          });
        }
      }

      const monthSales = monthSnapshot?.monthSales ?? todaySales;
      const monthDailyAvgSales =
        monthSnapshot?.monthDailyAvgSales ?? Math.round(monthSales / Math.max(1, dayNum));
      const prevWeekSales = monthSnapshot?.prevWeekSales ?? 0;

      return {
        connected: true,
        todaySales,
        unpaidSales,
        unpaidLinked: true,
        expectedSales,
        monthSales,
        monthDailyAvgSales,
        prevWeekSales,
        debugReason: "",
      };
    } catch (err) {
      return { ...emptyResult, debugReason: `PnC 네트워크 오류: ${err.message}` };
    }
  }

  try {
    const [yeoksamData, gfcData, goteatData] = await Promise.all([
      fetchUnionPosStore("솔솥 역삼점", process.env.YEOKSAM_ID, process.env.YEOKSAM_PW),
      fetchUnionPosStore("솔솥 GFC점", process.env.GFC_ID, process.env.GFC_PW),
      fetchPncApiStore("갓잇 선릉점", process.env.GOTEAT_ID, process.env.GOTEAT_PW),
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
