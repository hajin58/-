import crypto from "crypto";

const COOKIE_NAME = "dearspoon_session";

function getSigningSecret() {
  return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || "dearspoon-fallback-secret";
}

function normalizeIp(raw) {
  let ip = String(raw || "").trim().replace(/^["']|["']$/g, "");
  if (!ip) return "";
  if (ip.startsWith("::ffff:")) ip = ip.slice(7);
  if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(ip)) {
    ip = ip.split(":")[0];
  }
  return ip.toLowerCase();
}

function getAllowedIpSet() {
  const raw = process.env.ALLOWED_IPS || "";
  return new Set(
    raw
      .split(/[\s,;]+/)
      .map(normalizeIp)
      .filter(Boolean)
  );
}

function getClientIpCandidates(req) {
  const candidates = [];
  const vercelFwd = req.headers["x-vercel-forwarded-for"];
  const xFwd = req.headers["x-forwarded-for"];
  const xReal = req.headers["x-real-ip"];
  const remote = req.socket?.remoteAddress;

  if (typeof vercelFwd === "string" && vercelFwd.trim()) {
    candidates.push(vercelFwd.split(",")[0]);
  }
  if (typeof xReal === "string" && xReal.trim()) {
    candidates.push(xReal);
  }
  if (typeof xFwd === "string" && xFwd.trim()) {
    candidates.push(xFwd.split(",")[0]);
  }
  if (typeof remote === "string" && remote.trim()) {
    candidates.push(remote);
  }

  return Array.from(new Set(candidates.map(normalizeIp).filter(Boolean)));
}

export function isAllowedRequestIp(req) {
  const allowedSet = getAllowedIpSet();
  if (allowedSet.size === 0) return false;
  const candidates = getClientIpCandidates(req);
  return candidates.some((ip) => allowedSet.has(ip));
}

function createSessionToken() {
  const payload = `${Date.now()}`;
  const sig = crypto.createHmac("sha256", getSigningSecret()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifySessionCookie(req) {
  const cookieHeader = req.headers.cookie || "";
  const match = cookieHeader
    .split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(`${COOKIE_NAME}=`));

  if (!match) return false;
  const token = match.slice(COOKIE_NAME.length + 1);
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;

  const expected = crypto.createHmac("sha256", getSigningSecret()).update(payload).digest("hex");
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

function setAuthCookie(res, req) {
  const token = createSessionToken();
  const isHttps = req.headers["x-forwarded-proto"] === "https" || process.env.VERCEL === "1";
  const parts = [
    `${COOKIE_NAME}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=43200", // 12시간 유지
  ];
  if (isHttps) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

function clearAuthCookie(res, req) {
  const isHttps = req.headers["x-forwarded-proto"] === "https" || process.env.VERCEL === "1";
  const parts = [
    `${COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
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
    // 1. ALLOWED_IPS에 등록된 IP면 비밀번호 없이 즉시 자동 인증
    if (isAllowedRequestIp(req)) {
      setAuthCookie(res, req);
      return res.status(200).json({
        authenticated: true,
        byIp: true,
        welcomeMessage: "사장님 환영합니다.",
      });
    }

    // 2. 타 IP: 이미 비밀번호 인증 완료된 유효 세션 쿠키가 있는 경우
    if (verifySessionCookie(req)) {
      return res.status(200).json({
        authenticated: true,
        byIp: false,
        welcomeMessage: "사장님 환영합니다.",
      });
    }

    // 3. 미인증 타 IP: 비밀번호 입력 화면 요구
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
      setAuthCookie(res, req);
      return res.status(200).json({
        authenticated: true,
        byIp: false,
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
