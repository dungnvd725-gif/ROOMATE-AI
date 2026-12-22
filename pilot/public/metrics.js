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
  const url = new URL(event.url, location.origin);
  if (!["/", "/index.html", "/chinh-sach.html"].includes(url.pathname)) return null;
  return { ...event, url: url.origin + url.pathname };
});
