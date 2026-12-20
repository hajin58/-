import crypto from "crypto";

const COOKIE_NAME = "dearspoon_session";

function getSigningSecret() {
  return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || "dearspoon-fallback-secret";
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
  return sig === expected;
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

function clearAuthCookie(res) {
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0].trim();
  }
  return req.headers["x-real-ip"] || req.socket?.remoteAddress || "";
}

export default async function handler(req, res) {
  const adminPassword = process.env.ADMIN_PASSWORD || "";
  const allowedIps = (process.env.ALLOWED_IPS || "")
    .split(",")
    .map((ip) => ip.trim())
    .filter(Boolean);

  if (req.method === "GET") {
    // 1. 이미 유효한 세션 쿠키가 있는 경우
    if (verifySessionCookie(req)) {
      return res.status(200).json({ authenticated: true, welcomeMessage: "" });
    }

    // 2. 등록된 사장님 IP에서 접속한 경우 자동 승인
    const clientIp = getClientIp(req);
    if (clientIp && allowedIps.includes(clientIp)) {
      setAuthCookie(res, req);
      return res.status(200).json({
        authenticated: true,
        welcomeMessage: "사장님 환영합니다.",
      });
    }

    return res.status(200).json({ authenticated: false });
  }

  if (req.method === "POST") {
    if (!adminPassword) {
      return res.status(500).json({
        authenticated: false,
        error: "서버에 ADMIN_PASSWORD 환경변수가 설정되지 않았습니다.",
      });
    }

    const { password } = req.body || {};
    if (String(password || "") === String(adminPassword)) {
      setAuthCookie(res, req);
      return res.status(200).json({ authenticated: true });
    }

    return res.status(401).json({
      authenticated: false,
      error: "비밀번호가 올바르지 않습니다. 다시 확인해 주세요.",
    });
  }

  if (req.method === "DELETE") {
    clearAuthCookie(res);
    return res.status(200).json({ authenticated: false });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
