import {randomUUID} from "node:crypto";
const siteKey = "0x4AAAAAAG7kGFDEiRrDzsDd";
const hostname = "roommatematch-hanoi.vercel.app";
const secret = () => process.env.TURNSTILE_SECRET_KEY?.trim().replace(/^TURNSTILE_SECRET_KEY\s*=\s*/,"").replace(/^["']|["']$/g,"").trim();

export function publicKey() {
  return secret() ? siteKey : null;
}

export async function verifyChallenge(action, token) {
  if (!secret() || !["join", "recover"].includes(action)) return;
  const reject = () => {
    throw Object.assign(new Error("Vui lòng xác minh chống spam lại rồi gửi."), {status: 403});
  };
  if (typeof token !== "string" || !token.trim() || token.length > 2048) reject();
  const payload={secret:secret(),response:token,idempotency_key:randomUUID()};
  let reason;
  for(let attempt=0;attempt<3;attempt++){
    if(attempt) await new Promise(resolve=>setTimeout(resolve,attempt*300));
    let result, response;
    try {
      response=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{
        method:"POST",
        headers:{"Content-Type":attempt===1?"application/x-www-form-urlencoded":"application/json"},
        body:attempt===1?new URLSearchParams(payload).toString():JSON.stringify(payload),
        signal:AbortSignal.timeout(attempt===0?4500:6500),
        redirect:"error",cache:"no-store"
      });
      result=await response.json();
    }catch(e){
      reason=response?"http-"+response.status:e.name==="TimeoutError"?"timeout":"network";
      continue;
    }
    const errors=Array.isArray(result?.["error-codes"])?result["error-codes"]:[];
    if(errors.some(x=>["invalid-input-secret","missing-input-secret"].includes(x))){
      console.error("Turnstile configuration error");
      throw Object.assign(Error("Xác minh đang tạm ngừng. Hãy giữ trang này và thử lại sau."),{status:503});
    }
    if(errors.includes("timeout-or-duplicate")||errors.includes("invalid-input-response"))reject();
    if(!response.ok||errors.includes("internal-error")){
      reason="http-"+response.status;
      continue;
    }
    if(result?.success!==true||result.hostname!==hostname||result.action!==action)reject();
    return;
  }
  console.warn("Turnstile unavailable",reason);
  throw Object.assign(Error("Máy chủ chưa xác minh được. Dữ liệu vẫn ở trên trang. Hãy chờ dấu tích mới rồi gửi lại."),{status:503});
}
