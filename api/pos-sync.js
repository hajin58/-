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

// 한국 시간(KST) 기준 YYYY-MM-DD 계산
function getKstDateString(daysOffset = 0) {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000 + daysOffset * 24 * 60 * 60 * 1000);
  return kst.toISOString().split("T")[0];
}

// 콤마가 포함된 숫자 문자열도 안전하게 변환 ("1,250,000" -> 1250000)
function parseNumber(val) {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (val === null || val === undefined || val === "") return 0;
  const cleaned = String(val).replace(/,/g, "").trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

// 응답 헤더에서 Set-Cookie 안전 추출 (프록시 커스텀 헤더 + 표준 헤더 모두 지원)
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

function parseOnedaySales(data) {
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

  // ADMIN_PASSWORD가 설정되어 있다면 로그인된 세션만 매출 데이터 조회 허용
  if (process.env.ADMIN_PASSWORD && !verifySessionCookie(req)) {
    return res.status(401).json({ error: "인증이 필요합니다." });
  }

  const BASE_URL = (process.env.UNION_PROXY_URL || "https://tiny-sun-a01d.pastel7074.workers.dev").replace(/\/$/, "");
  const PROXY_SECRET = process.env.PROXY_SECRET || "";

  const commonHeaders = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    Referer: "https://asp.unionpos.co.kr/",
    Origin: "https://asp.unionpos.co.kr",
    ...(PROXY_SECRET ? { "X-Proxy-Secret": PROXY_SECRET } : {}),
  };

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
      return { ...emptyResult, debugReason: "Vercel 환경변수(ID/PW) 미설정" };
    }

    const cookieMap = new Map();

    try {
      // 1단계: 초기 접속으로 기본 세션 쿠키 확보
      const initRes = await fetch(`${BASE_URL}/`, {
        method: "GET",
        headers: commonHeaders,
      });
      mergeCookies(cookieMap, extractSetCookies(initRes));

      // 2단계: /v2/loginCheck 자동 로그인
      const loginBody = new URLSearchParams({
        userId: String(userId).trim(),
        password: String(password).trim(),
      }).toString();

      const loginRes = await fetch(`${BASE_URL}/v2/loginCheck`, {
        method: "POST",
        headers: {
          ...commonHeaders,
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
        return {
          ...emptyResult,
          debugReason: `로그인 응답 파싱 실패 (HTTP ${loginRes.status})`,
        };
      }

      if (String(loginData?.CODE) !== "0") {
        return {
          ...emptyResult,
          debugReason: `로그인 거부: ${loginData?.MSG || "아이디/비밀번호 확인 필요"}`,
        };
      }

      if (cookieMap.size === 0) {
        return {
          ...emptyResult,
          debugReason: "세션 쿠키(JSESSIONID) 수신 실패 - Worker 코드 확인 필요",
        };
      }

      // 3단계: /v2/onday 매출 조회 헬퍼
      async function fetchOneday(dateStr) {
        const response = await fetch(`${BASE_URL}/v2/onday`, {
          method: "POST",
          headers: {
            ...commonHeaders,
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

      const todayStr = getKstDateString(0);
      const prevWeekStr = getKstDateString(-7);

      let todayRes = await fetchOneday(todayStr);

      // 세션 초기화를 위해 /v2/main 진입이 필요한 경우 1회 재시도
      if (!todayRes.ok || !todayRes.json || Object.keys(todayRes.json).length === 0) {
        const mainRes = await fetch(`${BASE_URL}/v2/main`, {
          method: "GET",
          headers: {
            ...commonHeaders,
            Cookie: serializeCookies(cookieMap),
          },
        });
        mergeCookies(cookieMap, extractSetCookies(mainRes));
        todayRes = await fetchOneday(todayStr);
      }

      if (!todayRes.ok || !todayRes.json) {
        return {
          ...emptyResult,
          debugReason: `매출 조회 응답 오류 (HTTP ${todayRes.status})`,
        };
      }

      // 전주 동요일 매출 조회 (실패해도 오늘 매출은 정상 표시)
      const prevRes = await fetchOneday(prevWeekStr);

      const todayParsed = parseOnedaySales(todayRes.json);
      const prevParsed = prevRes.ok && prevRes.json ? parseOnedaySales(prevRes.json) : { sales: 0 };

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
      return {
        ...emptyResult,
        debugReason: `네트워크 오류: ${err.message}`,
      };
    }
  }

  try {
    const [yeoksamData, gfcData] = await Promise.all([
      fetchUnionPosStore("솔솥 역삼점", process.env.YEOKSAM_ID, process.env.YEOKSAM_PW),
      fetchUnionPosStore("솔솥 GFC점", process.env.GFC_ID, process.env.GFC_PW),
    ]);

    // 갓잇 선릉점: 추후 사용 중인 POS 종류에 맞춰 여기에 연동 함수 추가
    const goteatData =
      process.env.GOTEAT_ID && process.env.GOTEAT_PW && process.env.GOTEAT_POS_TYPE === "unionpos"
        ? await fetchUnionPosStore("갓잇 선릉점", process.env.GOTEAT_ID, process.env.GOTEAT_PW)
        : {
            connected: false,
            todaySales: 0,
            totalCount: 0,
            avgPrice: 0,
            monthSales: 0,
            monthCount: 0,
            prevWeekSales: 0,
            debugReason: "갓잇 선릉점 POS 연동 준비 중",
          };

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
