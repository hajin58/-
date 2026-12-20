import crypto from "crypto";

const COOKIE_NAME = "dearspoon_session";

function getSigningSecret() {
  return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || "dearspoon-fallback-secret";
}

function normalizeIp(raw) {
  let ip = String(raw || "").trim().replace(/^["']|["']$/g, "");
  if (!ip) return "";
  if (ip.startsWith("::ffff:")) ip = ip.slice(7);
  if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(ip)) ip = ip.split(":")[0];
  return ip.toLowerCase();
}

function getAllowedIpSet() {
  return new Set(
    (process.env.ALLOWED_IPS || "")
      .split(/[\s,;]+/)
      .map(normalizeIp)
      .filter(Boolean)
  );
}

function getClientIpCandidates(req) {
  const list = [
    typeof req.headers["x-vercel-forwarded-for"] === "string"
      ? req.headers["x-vercel-forwarded-for"].split(",")[0]
      : "",
    typeof req.headers["x-real-ip"] === "string" ? req.headers["x-real-ip"] : "",
    typeof req.headers["x-forwarded-for"] === "string"
      ? req.headers["x-forwarded-for"].split(",")[0]
      : "",
    typeof req.socket?.remoteAddress === "string" ? req.socket.remoteAddress : "",
  ];
  return Array.from(new Set(list.map(normalizeIp).filter(Boolean)));
}

export function isAllowedRequestIp(req) {
  const allowedSet = getAllowedIpSet();
  if (allowedSet.size === 0) return false;
  return getClientIpCandidates(req).some((ip) => allowedSet.has(ip));
}

function createSessionToken() {
  const payload = `${Date.now()}`;
  const sig = crypto.createHmac("sha256", getSigningSecret()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== "string") return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;

  const issuedAt = Number(payload);
  if (!Number.isFinite(issuedAt) || Date.now() - issuedAt > 12 * 60 * 60 * 1000) return false;

  const expected = crypto.createHmac("sha256", getSigningSecret()).update(payload).digest("hex");
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

export function verifySessionCookie(req) {
  const headerToken = req.headers["x-session-token"];
  if (typeof headerToken === "string" && verifyToken(headerToken.trim())) {
    return true;
  }

  const cookieHeader = req.headers.cookie || "";
  const match = cookieHeader
    .split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(`${COOKIE_NAME}=`));

  if (!match) return false;
  return verifyToken(match.slice(COOKIE_NAME.length + 1));
}

function setAuthCookie(res, req, token) {
  const isHttps = req.headers["x-forwarded-proto"] === "https" || process.env.VERCEL === "1";
  // Max-Age 제거 -> 브라우저 종료 시 세션 만료
  const parts = [`${COOKIE_NAME}=${token}`, "Path=/", "HttpOnly", "SameSite=Lax"];
  if (isHttps) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

function clearAuthCookie(res, req) {
  const isHttps = req.headers["x-forwarded-proto"] === "https" || process.env.VERCEL === "1";
  const parts = [`${COOKIE_NAME}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (isHttps) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a), "utf8");
  const bufB = Buffer.from(String(b), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");

  const adminPassword = String(process.env.ADMIN_PASSWORD || "").trim();
  const isNumericPin = /^\d{4,8}$/.test(adminPassword);

  if (req.method === "GET") {
    // 1. 허용 IP: 비번 없이 즉시 통과하되, 다른 IP로 옮겨도 유지되는 쿠키는 심지 않음
    if (isAllowedRequestIp(req)) {
      clearAuthCookie(res, req);
      return res.status(200).json({
        authenticated: true,
        byIp: true,
        welcomeMessage: "사장님 환영합니다.",
      });
    }

    // 2. 타 IP: 현재 세션에서 비번 인증을 마친 경우만 통과
    if (verifySessionCookie(req)) {
      return res.status(200).json({
        authenticated: true,
        byIp: false,
        welcomeMessage: "사장님 환영합니다.",
      });
    }

    // 3. 미인증 타 IP: 비밀번호 입력 필수
    return res.status(200).json({
      authenticated: false,
      byIp: false,
      authMode: isNumericPin ? "pin" : "password",
      pinLength: isNumericPin ? adminPassword.length : 6,
    });
  }

  if (req.method === "POST") {
    if (!adminPassword) {
      return res.status(500).json({
        authenticated: false,
        error: "서버에 ADMIN_PASSWORD 환경변수가 설정되지 않았습니다.",
      });
    }

    const { password } = parseBody(req);
    const input = String(password ?? "").trim();

    if (input && safeEqual(input, adminPassword)) {
      const token = createSessionToken();
      setAuthCookie(res, req, token);
      return res.status(200).json({
        authenticated: true,
        byIp: false,
        token,
        welcomeMessage: "사장님 환영합니다.",
      });
    }

    return res.status(401).json({
      authenticated: false,
      error: "비밀번호가 올바르지 않습니다. 다시 확인해 주세요.",
    });
  }

  if (req.method === "DELETE") {
    clearAuthCookie(res, req);
    return res.status(200).json({
      authenticated: false,
      authMode: isNumericPin ? "pin" : "password",
      pinLength: isNumericPin ? adminPassword.length : 6,
    });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
