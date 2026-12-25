// Count public page loads only. Strip query strings and hash fragments.
window.va = window.va || function () {
  (window.vaq = window.vaq || []).push(arguments);
};
window.va("beforeSend", (event) => {
  if (event.type !== "pageview") return null;
  const url = new URL(event.url, location.origin);
  if (!["/", "/index.html", "/chinh-sach.html"].includes(url.pathname)) return null;
  return { ...event, url: url.origin + url.pathname };
});

window.si = window.si || function () {
  (window.siq = window.siq || []).push(arguments);
};
window.si("beforeSend", (event) => {
  if (window.rmSpeedCheck) window.rmSpeedCheck.count++;
  const url = new URL(event.url, location.origin);
  if (!["/", "/index.html", "/chinh-sach.html"].includes(url.pathname)) return null;
  return { ...event, url: url.origin + url.pathname };
});

// Local diagnostics only. No synthetic measurements or extra network requests.
if (location.search === "?speedcheck=1") {
  const state = window.rmSpeedCheck = {count:0};
  const panel = document.createElement("aside");
  panel.style.cssText = "position:fixed;z-index:99999;bottom:12px;left:3%;width:min(94%,390px);box-sizing:border-box;padding:16px;background:white;color:#123c37;border:2px solid #00685b;border-radius:14px;box-shadow:0 4px 24px #0002;font:16px/1.6 system-ui";
  const title = document.createElement("strong");
  title.textContent = "Kiểm tra Speed Insights";
  const info = document.createElement("div");
  info.style.whiteSpace = "pre-line";
  const close = document.createElement("a");
  close.href = "/";
  close.textContent = "Về trang chủ";
  panel.append(title,info,close);
  document.body.append(panel);
  function update() {
    const resources = performance.getEntriesByType("resource");
    const last = resources.filter(r=>r.name.startsWith(location.origin+"/_vercel/speed-insights/vitals")).pop();
    const status = last ? (last.responseStatus ? "HTTP "+last.responseStatus : "Có yêu cầu, chưa rõ kết quả") : "Chưa thấy yêu cầu";
    const supported = window.PerformanceObserver?.supportedEntryTypes || [];
    const metrics = ["paint","largest-contentful-paint","event","layout-shift"].map((k,i)=>supported.includes(k)?["FCP","LCP","Event Timing","CLS"][i]:"").filter(Boolean);
    info.textContent = [
      "Mã đo " + (window.sil ? "đã khởi chạy" : "chưa xác nhận"),
      "API hỗ trợ " + (metrics.join(", ") || "chưa rõ"),
      "Số chỉ số qua bộ lọc " + state.count,
      "Gửi số liệu (" + status + ")",
      "Chuyển sang tab khác rồi quay lại để xem kết quả."
    ].join("\n");
  }
  update();
  const timer = setInterval(update,1000);
  setTimeout(()=>clearInterval(timer),90000);
  document.addEventListener("visibilitychange",update);
  window.addEventListener("pageshow",update);
}
