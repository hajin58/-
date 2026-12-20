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
  const [year, month, day] = iso.split("-");
  return {
    dateStr: iso,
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

function extractHiddenInput(html, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re1 = new RegExp(`<input[^>]*name=["']${escaped}["'][^>]*value=["']([^"']*)["']`, "i");
  const re2 = new RegExp(`<input[^>]*value=["']([^"']*)["'][^>]*name=["']${escaped}["']`, "i");
  const m = html.match(re1) || html.match(re2);
  return m ? m[1] : "";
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
     2) PnC Office 연동 (갓잇 선릉점)
  ========================================================= */
  async function fetchPncOfficeStore(storeName, userId, password) {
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

    const cookieMap = new Map();
    const uid = String(userId).trim();
    const pwd = String(password).trim();

    try {
      // 1단계: Login.aspx에서 __VIEWSTATE 등 ASP.NET 토큰 + 초기 세션 쿠키 확보
      const initRes = await fetch(`${BASE_URL}/pnc/Login.aspx`, {
        method: "GET",
        headers: {
          ...baseHeaders,
          "X-Target-Referer": "http://www.pncoffice.com/",
        },
      });
      mergeCookies(cookieMap, extractSetCookies(initRes));
      let loginPageHtml = await initRes.text();

      // Infragistics WebTextEdit _p 필드 포맷 2가지 순차 시도
      async function attemptLogin(htmlSource, pSuffixMode) {
        const viewState = extractHiddenInput(htmlSource, "__VIEWSTATE");
        const viewStateGen = extractHiddenInput(htmlSource, "__VIEWSTATEGENERATOR") || "C2EE9ABB";
        const eventValidation = extractHiddenInput(htmlSource, "__EVENTVALIDATION");

        if (!viewState) {
          return { ok: false, reason: "로그인 토큰(__VIEWSTATE) 추출 실패", html: htmlSource };
        }

        const params = new URLSearchParams();
        params.set("__EVENTTARGET", "");
        params.set("__EVENTARGUMENT", "");
        params.set("__VIEWSTATE", viewState);
        params.set("__VIEWSTATEGENERATOR", viewStateGen);
        if (eventValidation) params.set("__EVENTVALIDATION", eventValidation);

        params.set("txtLoinID", uid);
        params.set("txtLoinID_p", pSuffixMode === "withValue" ? `${uid}\u001e` : "\u001e");
        params.set("txtPassword", pwd);
        params.set("txtPassword_p", pSuffixMode === "withValue" ? `${pwd}\u001e` : "\u001e");
        params.set("Region", "rdoKorea");
        params.set("cscreen", "1920");
        params.set("btnLoin.x", "25");
        params.set("btnLoin.y", "15");

        const postRes = await fetch(`${BASE_URL}/pnc/Login.aspx`, {
          method: "POST",
          headers: {
            ...baseHeaders,
            "Content-Type": "application/x-www-form-urlencoded",
            "X-Target-Referer": "http://www.pncoffice.com/Login.aspx",
            ...(cookieMap.size > 0 ? { Cookie: serializeCookies(cookieMap) } : {}),
          },
          body: params.toString(),
          redirect: "manual",
        });

        mergeCookies(cookieMap, extractSetCookies(postRes));

        const location =
          postRes.headers.get("x-upstream-location") || postRes.headers.get("location") || "";
        const bodyText = await postRes.text();

        // 302 리다이렉트로 DefaultMain.aspx 이동 시 로그인 성공
        if (
          (postRes.status === 301 || postRes.status === 302) &&
          location &&
          !/login\.aspx/i.test(location)
        ) {
          return { ok: true, redirectLocation: location, html: "" };
        }

        // JS 리다이렉트 또는 바로 DefaultMain 렌더된 경우
        if (
          /DefaultMain\.aspx/i.test(bodyText) ||
          /RealTimeGet\.aspx/i.test(bodyText)
        ) {
          return {
            ok: true,
            redirectLocation: "/DefaultMain.aspx",
            html: /RealTimeGet\.aspx/i.test(bodyText) ? bodyText : "",
          };
        }

        const alertMatch = bodyText.match(/alert\(\s*['"]([^'"]+)['"]\s*\)/i);
        return {
          ok: false,
          reason: alertMatch ? `PnC 로그인 알림: ${alertMatch[1]}` : `PnC 로그인 실패 (HTTP ${postRes.status})`,
          html: bodyText,
        };
      }

      let loginResult = await attemptLogin(loginPageHtml, "withValue");
      if (!loginResult.ok && loginResult.html && /__VIEWSTATE/i.test(loginResult.html)) {
        loginResult = await attemptLogin(loginResult.html, "separatorOnly");
      }

      if (!loginResult.ok) {
        return { ...emptyResult, debugReason: loginResult.reason };
      }

      // 2단계: DefaultMain.aspx 조회 (월 누적 차트 데이터 + 세션 활성화)
      let mainHtml = loginResult.html;
      if (!mainHtml) {
        const mainRes = await fetch(`${BASE_URL}/pnc/DefaultMain.aspx`, {
          method: "GET",
          headers: {
            ...baseHeaders,
            "X-Target-Referer": "http://www.pncoffice.com/Login.aspx",
            Cookie: serializeCookies(cookieMap),
          },
          redirect: "manual",
        });
        mergeCookies(cookieMap, extractSetCookies(mainRes));

        const mainLoc =
          mainRes.headers.get("x-upstream-location") || mainRes.headers.get("location") || "";
        if ((mainRes.status === 301 || mainRes.status === 302) && /login\.aspx/i.test(mainLoc)) {
          return { ...emptyResult, debugReason: "PnC 세션 유지 실패 (Login으로 되돌아감)" };
        }

        mainHtml = await mainRes.text();
        if (/id=["']LogIn["']/i.test(mainHtml) && !/RealTimeGet\.aspx/i.test(mainHtml)) {
          return { ...emptyResult, debugReason: "PnC 로그인 세션 확인 실패" };
        }
      }

      // 3단계: RealTimeGet.aspx 호출 (오늘 실시간 매출 / 영수증수 / 객단가)
      const rtRes = await fetch(`${BASE_URL}/pnc/RealTimeGet.aspx`, {
        method: "GET",
        headers: {
          ...baseHeaders,
          "X-Target-Referer": "http://www.pncoffice.com/DefaultMain.aspx",
          "X-Requested-With": "XMLHttpRequest",
          Cookie: serializeCookies(cookieMap),
        },
        redirect: "manual",
      });

      const rtText = (await rtRes.text()).trim();
      const parts = rtText.split("###");

      if (parts.length < 4 || /<html/i.test(rtText)) {
        return {
          ...emptyResult,
          debugReason: `실시간 매출 응답 오류 (HTTP ${rtRes.status})`,
        };
      }

      const todaySales = Math.round(parseNumber(parts[0]));
      const totalCount = Math.round(parseNumber(parts[3]));
      const rawAvg = Math.round(parseNumber(parts[4]));
      const avgPrice = totalCount > 0 ? Math.round(todaySales / totalCount) : rawAvg;

      // 4단계: DefaultMain.aspx 내 월 누계 차트(ED["03_0_..."]) 파싱
      const { yearMonth, dayNum } = getKstDateParts(0);
      const cumByDay = new Map();
      const edRegex = /ED\["03_0_\d+"\]\s*=\s*"0&\d+&([^&]+)&(\d{4}-\d{2})&(\d+)&03"/g;
      let match;
      while ((match = edRegex.exec(mainHtml)) !== null) {
        const cumSales = Math.round(parseNumber(match[1]));
        const ym = match[2];
        const d = parseInt(match[3], 10);
        if (ym === yearMonth && Number.isFinite(d)) {
          cumByDay.set(d, cumSales);
        }
      }

      // 전일까지 누적 매출 + 오늘 실시간 매출 (이미 오늘 마감 반영된 경우 중복 합산 방지)
      const cumYesterday = dayNum > 1 ? cumByDay.get(dayNum - 1) ?? 0 : 0;
      const cumToday = cumByDay.get(dayNum) ?? cumYesterday;
      const monthSales = cumToday > cumYesterday ? cumToday : cumYesterday + todaySales;

      // 전주 동요일 매출 계산 (같은 달 내 7일 전 일매출 = 해당일 누계 - 전날 누계)
      let prevWeekSales = 0;
      if (dayNum > 7) {
        const prevDay = dayNum - 7;
        const cumPrev = cumByDay.get(prevDay) ?? 0;
        const cumBeforePrev = prevDay > 1 ? cumByDay.get(prevDay - 1) ?? 0 : 0;
        prevWeekSales = Math.max(0, cumPrev - cumBeforePrev);
      }

      return {
        connected: true,
        todaySales,
        totalCount,
        avgPrice,
        monthSales,
        monthCount: totalCount, // PnC 메인은 월 누적 건수 미제공으로 당일 건수 표기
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
      fetchPncOfficeStore("갓잇 선릉점", process.env.GOTEAT_ID, process.env.GOTEAT_PW),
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
