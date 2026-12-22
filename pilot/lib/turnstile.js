const siteKey = "0x4AAAAAAG7kGFDEiRrDzsDd";
const hostname = "roommatematch-hanoi.vercel.app";
const secret = () => process.env.TURNSTILE_SECRET_KEY?.trim();

export function publicKey() {
  return secret() ? siteKey : null;
}

export async function verifyChallenge(action, token) {
  if (!secret() || !["join", "recover"].includes(action)) return;
  const reject = () => {
    throw Object.assign(new Error("Vui lòng xác minh chống spam lại rồi gửi."), {status: 403});
  };
  if (typeof token !== "string" || !token.trim() || token.length > 2048) reject();
  let result;
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({secret: secret(), response: token}),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw Error();
    result = await response.json();
  } catch {
    throw Object.assign(new Error("Chưa kết nối được với Cloudflare. Hãy thử lại."), {status: 503});
  }
  if (result?.success !== true || result.hostname !== hostname || result.action !== action) reject();
}
