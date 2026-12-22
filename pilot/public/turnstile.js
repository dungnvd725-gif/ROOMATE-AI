let loading, active;
function loadWidget() {
  if (window.turnstile?.render) return Promise.resolve(window.turnstile);
  return loading ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      loading = null;
      reject(Error("Không tải được bước xác minh. Hãy kiểm tra mạng hoặc trình chặn nội dung."));
    };
    const timer = setTimeout(fail, 15000);
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.onerror = fail;
    script.onload = () => {
      if (!window.turnstile?.render) return fail();
      clearTimeout(timer);
      resolve(window.turnstile);
    };
    document.head.append(script);
  });
}

export function clearChallenge() {
  const old = active;
  active = null;
  if(old){clearTimeout(old.timer);old.submit.disabled=false;}
  if (old?.id != null) window.turnstile.remove(old.id);
  old?.box.remove();
}

export async function mountChallenge(form) {
  clearChallenge();
  if (!form) return;
  const box = document.createElement("div");
  box.className = "spamCheck";
  box.innerHTML = '<div></div><small role="status">Đang chuẩn bị xác minh chống spam…</small><button type="button" hidden>Thử xác minh lại</button>';
  if (form.id === "join") form.querySelector(".stage:last-of-type").append(box);
  else form.querySelector(".primary").before(box);
  const submit=form.querySelector('[type=submit]')||form.querySelector('.primary');
  submit.disabled=true;
  const current = active = {form, box, submit};
  current.timer=setTimeout(()=>failed("Xác minh mất nhiều thời gian. Kiểm tra mạng rồi thử lại."),25000);
  const [target, status, retry] = box.children;
  retry.onclick = () => mountChallenge(form);
  function failed(message) {
    if(active!==current)return;
    clearTimeout(current.timer);
    submit.disabled=true;
    current.token = "";
    status.textContent = message;
    retry.hidden = false;
  }
  try {
    const r = await fetch("/api/pilot", {cache:"no-store", signal:AbortSignal.timeout(8000)});
    if (!r.ok) throw Error();
    const {turnstile} = await r.json();
    if (active !== current) return;
    if (!turnstile) return clearChallenge();
    const widget = await loadWidget();
    if (active !== current || !box.isConnected) return;
    status.textContent="Đang xác minh. Nếu thấy ô kiểm, hãy chọn để tiếp tục.";
    current.id = widget.render(target, {
      sitekey:turnstile, action:form.id, theme:"light", size:box.clientWidth < 310 ? "compact" : "flexible",
      "response-field":false, retry:"never", "refresh-expired":"manual", "refresh-timeout":"manual",
      callback(token) {
        if(active!==current)return;
        clearTimeout(current.timer);
        current.token = token;
        submit.disabled=false;
        status.textContent = "Đã xác minh. Bạn có thể tiếp tục.";
        retry.hidden = true;
      },
      "expired-callback":() => failed("Phiên xác minh đã hết hạn."),
      "timeout-callback":() => failed("Đã hết thời gian xác minh."),
      "error-callback":() => { failed("Chưa xác minh được. Vui lòng thử lại."); return true; }
    });
  } catch (err) {
    failed(err.message.startsWith("Không tải") ? err.message : "Chưa tải được bước xác minh.");
  }
}

export function challengeToken(form) {
  if (active?.form !== form) return;
  if (!active.token) {
    active.box.scrollIntoView({block:"center"});
    throw Error("Vui lòng hoàn tất xác minh chống spam.");
  }
  return active.token;
}

export function waiting(form){return active?.form===form && !active.token}
