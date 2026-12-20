import crypto from "crypto";

const COOKIE_NAME = "dearspoon_session";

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
  const [, , day] = iso.split("-");
  return {
    dateStr: iso,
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

  return { sales, totalCount, monthSales, monthCount };
}

function unwrapJson(text) {
  const raw = JSON.parse(text);
  if (raw && typeof raw.d === "string") {
    return JSON.parse(raw.d);
  }
  return raw?.d ?? raw;
}

export default async function handler(req, res) {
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
      totalCount: 0,
      avgPrice: 0,
      monthSales: 0,
      monthCount: 0,
      prevWeekSales: 0,
      debugReason: "",
    };

    if (!userId || !password) {
      return { ...emptyResult, debugReason: "환경변수(ID/PW) 미설정" };
    }

    const cookieMap = new Map();
    const unionHeaders = {
      ...baseHeaders,
      Referer: "https://asp.unionpos.co.kr/",
      Origin: "https://asp.unionpos.co.kr",
    };

    try {
      const initRes = await fetch(`${BASE_URL}/`, {
        method: "GET",
        headers: unionHeaders,
      });
      mergeCookies(cookieMap, extractSetCookies(initRes));

      const loginBody = new URLSearchParams({
        userId: String(userId).trim(),
        password: String(password).trim(),
      }).toString();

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
        return { ...emptyResult, debugReason: `로그인 응답 파싱 실패 (HTTP ${loginRes.status})` };
      }

      if (String(loginData?.CODE) !== "0") {
        return {
          ...emptyResult,
          debugReason: `로그인 거부: ${loginData?.MSG || "아이디/비밀번호 확인 필요"}`,
        };
      }

      if (cookieMap.size === 0) {
        return { ...emptyResult, debugReason: "세션 쿠키 수신 실패" };
      }

      async function fetchOneday(dateStr) {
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
          return { ok: true, json: JSON.parse(text), status: response.status };
        } catch (_) {
          return { ok: false, json: null, status: response.status };
        }
      }

      const todayStr = getKstDateParts(0).dateStr;
      const prevWeekStr = getKstDateParts(-7).dateStr;

      let todayRes = await fetchOneday(todayStr);

      if (!todayRes.ok || !todayRes.json || Object.keys(todayRes.json).length === 0) {
        const mainRes = await fetch(`${BASE_URL}/v2/main`, {
          method: "GET",
          headers: { ...unionHeaders, Cookie: serializeCookies(cookieMap) },
        });
        mergeCookies(cookieMap, extractSetCookies(mainRes));
        todayRes = await fetchOneday(todayStr);
      }

      if (!todayRes.ok || !todayRes.json) {
        return { ...emptyResult, debugReason: `매출 조회 오류 (HTTP ${todayRes.status})` };
      }

      const prevRes = await fetchOneday(prevWeekStr);

      const todayParsed = parseUnionOnedaySales(todayRes.json);
      const prevParsed =
        prevRes.ok && prevRes.json ? parseUnionOnedaySales(prevRes.json) : { sales: 0 };

      const avgPrice =
        todayParsed.totalCount > 0 ? Math.round(todayParsed.sales / todayParsed.totalCount) : 0;

      return {
        connected: true,
        todaySales: todayParsed.sales,
        totalCount: todayParsed.totalCount,
        avgPrice,
        monthSales: todayParsed.monthSales,
        monthCount: todayParsed.monthCount,
        prevWeekSales: prevParsed.sales,
        debugReason: "",
      };
    } catch (err) {
      return { ...emptyResult, debugReason: `네트워크 오류: ${err.message}` };
    }
  }

  /* =========================================================
     2) PnC Office 신규 API 연동 (갓잇 선릉점 - pncapi.kr)
  ========================================================= */
  async function fetchPncApiStore(storeName, userId, password) {
    const emptyResult = {
      connected: false,
      todaySales: 0,
      totalCount: 0,
      avgPrice: 0,
      monthSales: 0,
      monthCount: 0,
      prevWeekSales: 0,
      debugReason: "",
    };

    if (!userId || !password) {
      return { ...emptyResult, debugReason: "Vercel 환경변수(GOTEAT_ID/PW) 미설정" };
    }

    const pncHeaders = {
      ...baseHeaders,
      "Content-Type": "application/json",
      Accept: "application/json, text/plain, */*",
    };

    try {
      // 1단계: getLoginSession으로 Bearer 토큰 및 매장 식별값 자동 발급
      const loginRes = await fetch(`${BASE_URL}/pncapi/SYSTEM/system.asmx/getLoginSession`, {
        method: "POST",
        headers: pncHeaders,
        body: JSON.stringify({
          USER_ID: String(userId).trim(),
          PASSWORD: String(password).trim(),
        }),
      });

      const loginText = await loginRes.text();
      let loginData = null;
      try {
        loginData = unwrapJson(loginText);
      } catch (_) {
        return { ...emptyResult, debugReason: `PnC 로그인 응답 오류 (HTTP ${loginRes.status})` };
      }

      const session = Array.isArray(loginData?.loginSession) ? loginData.loginSession[0] : null;
      const token = session?.SessionToken;

      if (String(loginData?.RESULT_CD) !== "00" || !token) {
        return {
          ...emptyResult,
          debugReason: `PnC 로그인 실패: ${loginData?.RESULT_NM || "아이디/비밀번호 확인 필요"}`,
        };
      }

      const groupCd = String(session.lngStoreGroup || "");
      const storeCd = String(session.lngPosition || "");
      const subLease = String(session.lngSubLease ?? "2");
      const sequence = String(session.lngSequence || session.strUserID || "");
      const language = String(session.lngLanguage ?? "0");

      const authHeaders = {
        ...pncHeaders,
        Authorization: `Bearer ${token}`,
      };

      // 2단계: 오늘 실시간 매출(getYesterdayClose) + 월 누적(MainDashBoard3) 동시 조회
      const [todayRes, monthRes] = await Promise.all([
        fetch(`${BASE_URL}/pncapi/SYSTEM/sysCom.asmx/getYesterdayClose`, {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            GROUP_CD: groupCd,
            STORE_CD: storeCd,
            SUBLEASE: subLease,
            SEQUENCE: sequence,
            LANGUAGE: language,
          }),
        }),
        fetch(`${BASE_URL}/pncapi/SYSTEM/sysCom.asmx/MainDashBoard3`, {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            GROUP_CD: groupCd,
            STORE_CD: storeCd,
          }),
        }),
      ]);

      const todayText = await todayRes.text();
      let todayJson = null;
      try {
        todayJson = unwrapJson(todayText);
      } catch (_) {
        return { ...emptyResult, debugReason: `PnC 매출 응답 오류 (HTTP ${todayRes.status})` };
      }

      if (String(todayJson?.RESULT_CD) !== "00") {
        return {
          ...emptyResult,
          debugReason: `PnC 매출 조회 거부: ${todayJson?.RESULT_NM || "응답 코드 오류"}`,
        };
      }

      // 오늘 매출 / 영수증수 / 객단가 추출
      const list2 = Array.isArray(todayJson.List2) ? todayJson.List2 : [];
      const findMetric = (keyword) => {
        const item = list2.find((row) => String(row?.strTitle || "").trim() === keyword);
        return item ? parseNumber(item.currenMonth) : 0;
      };

      const todaySales = Math.round(findMetric("매출"));
      const totalCount = Math.round(findMetric("영수증수"));
      const rawAvg = Math.round(findMetric("영수증 AVG."));
      const avgPrice = totalCount > 0 ? Math.round(todaySales / totalCount) : rawAvg;
      const lastClosedDate = String(todayJson?.List?.[0]?.dtmDate || "").trim();

      // 월 누적 매출 및 전주 동요일 매출 계산
      let monthSales = todaySales;
      let prevWeekSales = 0;

      try {
        const monthText = await monthRes.text();
        const monthJson = unwrapJson(monthText);
        if (String(monthJson?.RESULT_CD) === "00" && Array.isArray(monthJson.List)) {
          const cumByDay = new Map();
          for (const row of monthJson.List) {
            const d = parseInt(row?.dtmDay, 10);
            if (Number.isFinite(d)) {
              cumByDay.set(d, Math.round(parseNumber(row?.nowTotAmt)));
            }
          }

          const { dateStr: todayStr, dayNum } = getKstDateParts(0);
          const cumYesterday = dayNum > 1 ? cumByDay.get(dayNum - 1) ?? 0 : 0;
          const cumToday = cumByDay.get(dayNum) ?? cumYesterday;

          // 오늘 이미 마감 반영된 경우 중복 합산 방지, 미마감이면 어제 누계 + 오늘 실시간 매출 합산
          if (lastClosedDate === todayStr || cumToday > cumYesterday) {
            monthSales = cumToday;
          } else {
            monthSales = cumYesterday + todaySales;
          }

          // 같은 달 내 7일 전 매출 = (7일 전 누계 - 8일 전 누계)
          if (dayNum > 7) {
            const prevDay = dayNum - 7;
            const cumPrev = cumByDay.get(prevDay) ?? 0;
            const cumBeforePrev = prevDay > 1 ? cumByDay.get(prevDay - 1) ?? 0 : 0;
            prevWeekSales = Math.max(0, cumPrev - cumBeforePrev);
          }
        }
      } catch (_) {
        // 월 차트 조회 실패 시에도 오늘 실시간 매출은 정상 표시
      }

      return {
        connected: true,
        todaySales,
        totalCount,
        avgPrice,
        monthSales,
        monthCount: 0, // PnC 메인 API는 월 누적 결제 건수를 별도로 내려주지 않음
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
