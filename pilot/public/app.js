import { fields, compare } from "./model.js";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  modal = $("dialog"),
  header = $("header");
let me,
  people = [],
  page = "discover",
  focusId,
  choice = { area: 0, budget: 4, sleep: 1 },
  tested = false,
  filter = {},
  timer;
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const icon = (path) =>
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  path +
  '"/></svg>';
const pin = icon(
  "M20 10Q20 15 12 22Q4 15 4 10A8 8 0 1 1 20 10 M15 10a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
);
const moon = icon("M20 15A9 9 0 0 1 9 3A9.3 9.3 0 1 0 20 15Z");
const wallet = icon(
  "M20 8V5H5A2 2 0 0 0 5 9H21V20H5Q3 20 3 18V7M21 13H16V16H21",
);
const btn = (a, t, c = "", id = "") =>
  `<button type="button" class="${c}" data-a="${a}" data-id="${id}">${t}</button>`;
const go = btn("join", "Tạo hồ sơ", "primary");
const genders = ["Nữ", "Nam", "Khác"];
const opts = (arr, v) =>
  arr
    .map(
      (x, i) =>
        `<option value="${i}" ${String(v) === String(i) ? "selected" : ""}>${x}</option>`,
    )
    .join("");
function select(k, p, all = false, symbol = "") {
  let [name, arr] = fields[k] || ["Giới tính", genders];
  return `<label>${symbol}<span>${name}<select name="${k}">${all ? '<option value="">Tất cả</option>' : ""}${opts(arr, p[k])}</select></span></label>`;
}
const examples = [
  [
    "Linh Chi",
    23,
    0,
    0,
    4,
    1,
    0,
    0,
    0,
    0,
    "Mình làm thiết kế, thích trồng cây và nấu bữa tối cùng bạn ở chung.",
  ],
  [
    "Minh Quân",
    25,
    1,
    2,
    5,
    2,
    1,
    1,
    1,
    0,
    "Mình thường làm việc muộn, sau 22h luôn đeo tai nghe.",
  ],
  [
    "Hà My",
    24,
    0,
    1,
    3,
    0,
    1,
    1,
    2,
    0,
    "Mình dậy sớm đi chạy, cuối tuần hay mời bạn đến nấu ăn.",
  ],
  [
    "Đức Anh",
    26,
    1,
    0,
    6,
    1,
    2,
    0,
    1,
    1,
    "Mình đi làm cả tuần, muốn thống nhất lịch dọn nhà vào Chủ nhật.",
  ],
].map(
  (
    [name, age, gender, area, budget, sleep, clean, guest, noise, smoke, bio],
    i,
  ) => ({
    name,
    age,
    gender,
    area,
    budget,
    sleep,
    clean,
    guest,
    noise,
    smoke,
    bio,
    i,
    id: String(i),
  }),
);
const match = (p) =>
  compare(me || choice, p, me ? undefined : Object.keys(choice));
function portrait(p) {
  return p.i != null
    ? `<div class="pic ex e${p.i}"></div>`
    : p.photo
      ? `<img class="pic" src="${esc(p.photo)}" alt="">`
      : `<div class="pic initials">${esc(p.name[0].toUpperCase())}</div>`;
}
function card(p) {
  return `<button class="card" data-a="detail" data-id="${p.id}"><div class="image">${portrait(p)}${me || tested ? '<b class="score">' + match(p).score + "% phù hợp</b>" : ""}</div>
 <section><h3>${esc(p.name)}, ${p.age}</h3>${fields.area[1][p.area]} · ${fields.budget[1][p.budget]}<p>${fields.sleep[1][p.sleep]} · ${fields.noise[1][p.noise]}</p>
 <strong>${p.sent && p.received ? "Nhắn tin" : p.received ? "Đã gửi lời mời cho bạn" : p.sent ? "Đã gửi lời mời" : "Xem độ tương thích"} →</strong></section></button>`;
}
function showExamples() {
  $("#examples").innerHTML =
    `<h2>${tested ? "Mức độ phù hợp với bạn" : "Bạn thích ở cùng ai?"}</h2>
 <p>4 hồ sơ minh họa với ảnh tạo bằng AI. ${tested ? "Điểm tạm tính theo 3 lựa chọn ở trên." : "Chọn một người để xem cách so sánh."}</p>
 <div class="grid">${[...examples]
   .sort((a, b) => (tested ? match(b).score - match(a).score : 0))
   .map(card)
   .join("")}</div>`;
}
function render() {
  header.innerHTML = `<nav><button data-a="home" class="brand"><img src="/logo.svg" alt="">Roommate<span>Match</span></button>
 ${
   me
     ? `<div class="tabs">${btn("discover", "Khám phá", page === "discover" ? "active" : "")}${btn("connections", "Kết nối" + (people.some((p) => p.received && !p.sent) ? " •" : ""), page === "connections" ? "active" : "")}${btn("edit", "Hồ sơ", page === "edit" ? "active" : "")}</div>${btn("logout", "Đăng xuất", "logout")}`
     : btn("how", "Cách ghép đôi", "wide") + btn("login", "Đăng nhập") + go
 }</nav>`;
  if (me) return dashboard();
  main.innerHTML = `<div class="hero"><div class="photo"></div><div class="wrap">
 <div class="location">${pin} Hà Nội</div><h1>Tìm bạn ở ghép<br><em>hợp nhịp sống.</em></h1>
 <p>Từ giờ đi ngủ đến cách chia tiền nhà, tìm người có cùng thói quen và ngân sách với bạn.</p>
 </div></div>
 <div class="wrap"><form id="try">${select("area", choice, false, pin) + select("budget", choice, false, wallet) + select("sleep", choice, false, moon)}
 <button class="primary">Thử ghép đôi <span>→</span></button></form>
 <section id="examples"></section>
 <section id="how"><h2>Gặp bạn cùng nhà</h2>
 <div class="steps"><div><h3>01 &nbsp; Tạo hồ sơ</h3>Chia sẻ thói quen ở nhà và mức chi mỗi tháng. Bạn có thể dùng biệt danh.</div>
 <div><h3>02 &nbsp; So sánh 7 tiêu chí</h3>Xem điểm chung và những điều nên hỏi nhau trước khi quyết định.</div>
 <div><h3>03 &nbsp; Kết nối hai chiều</h3>Chỉ trò chuyện khi cả hai đồng ý. Hãy gặp ở nơi công cộng và đừng vội chuyển tiền.</div></div>${go}</section></div>`;
  showExamples();
}
function dashboard() {
  if (page === "edit") {
    main.innerHTML =
      '<div class="wrap narrow">' +
      form("edit") +
      btn("delete", "Xóa tài khoản", "danger") +
      "</div>";
    return;
  }
  let list = people.slice().sort((a, b) => match(b).score - match(a).score);
  if (page === "connections") {
    main.innerHTML =
      '<div class="wrap panel"><h1>Kết nối</h1>' +
      [
        ["Lời mời đến", (p) => p.received && !p.sent],
        ["Bạn đã kết nối", (p) => p.received && p.sent],
        ["Lời mời đã gửi", (p) => p.sent && !p.received],
      ]
        .map(
          ([title, test]) =>
            "<h2>" +
            title +
            '</h2><div class="grid">' +
            (list.filter(test).map(card).join("") || "Chưa có người nào.") +
            "</div>",
        )
        .join("") +
      "</div>";
    return;
  }
  list = list.filter((p) =>
    Object.entries(filter).every(
      ([k, v]) => v === "" || (k === "budget" ? p[k] <= +v : p[k] === +v),
    ),
  );
  main.innerHTML = `<div class="wrap panel"><h1>Tìm bạn ở ghép</h1><div class="layout"><form id="filters"><h3>Bộ lọc</h3>
 ${["area", "budget", "gender", "sleep", "smoke"]
   .map((k) => select(k, filter, true))
   .join("")
   .replace(
     "Ngân sách mỗi người",
     "Ngân sách tối đa",
   )}${btn("reset", "Xóa bộ lọc")}</form>
 <div><p>${list.length} hồ sơ · Tương thích cao nhất trước</p><div class="grid">${list.map(card).join("")}</div>
 ${list.length ? "" : people.length ? "Hãy thử mở rộng bộ lọc." : "Chưa có thành viên khác để ghép. Bạn có thể chia sẻ đường dẫn trang chủ cho bạn bè cùng tham gia."}</div></div></div>`;
}
function form(type) {
  const join = type === "join",
    login = type === "login",
    p = me || choice;
  return `<form id="${type}"><h2>${login ? "Đăng nhập" : join ? "Tạo hồ sơ ở ghép" : "Hồ sơ của bạn"}</h2>
 ${
   me
     ? ""
     : `<label>Tên đăng nhập riêng<input name="login" autocomplete="username" placeholder="Ví dụ minh_anh24" minlength="4" maxlength="30" required></label>
 <label>Mật khẩu<input name="pass" type="password" autocomplete="${login ? "current" : "new"}-password" placeholder="Ít nhất 10 ký tự" minlength="10" maxlength="120" required></label>`
 }
 ${
   login
     ? ""
     : `<p>Chỉ thành viên đã đăng nhập xem được hồ sơ. Tránh ghi địa chỉ cụ thể hoặc số điện thoại.</p>
 <label>Tên hiển thị<input name="name" value="${esc(p.name)}" required minlength="2" maxlength="35"></label>
 <div class="pairs"><label>Tuổi<input name="age" type="number" value="${p.age || ""}" min="18" max="99" required></label>${select("gender", p)}</div>
 <label>Ảnh đại diện (tùy chọn)<input name="file" type="file" accept="image/jpeg,image/png,image/webp"></label>
 ${p.photo ? '<label><input type="checkbox" name="remove"> Bỏ ảnh hiện tại</label>' : ""}
 <label>Giới thiệu ngắn<textarea name="bio" maxlength="250" placeholder="Một ngày điển hình của bạn ra sao?">${esc(p.bio)}</textarea></label>
 <h3>Thói quen sống</h3><div class="pairs">${Object.keys(fields)
   .map((k) => select(k, p))
   .join("")}</div>
 <p>Thử nghiệm tối đa 100 thành viên. Chỉ giữ 40 tin nhắn bạn gửi gần nhất trên toàn bộ cuộc trò chuyện. Bạn có thể xóa tài khoản trong Hồ sơ.</p>
 ${join ? '<p>Hãy lưu tên đăng nhập và mật khẩu. Hiện chưa hỗ trợ khôi phục.</p><label><input type="checkbox" name="consent" required> Tôi đủ 18 tuổi và đồng ý lưu hồ sơ, chia sẻ với thành viên khác để tìm bạn ở ghép.</label>' : ""}`
 }
 <button class="primary">${login ? "Đăng nhập" : join ? "Tạo hồ sơ và tìm bạn" : "Lưu thay đổi"}</button>
 ${login ? go : join ? btn("login", "Đã có tài khoản? Đăng nhập") : ""}</form>`;
}
function open(html) {
  if (modal.querySelector("[role=alert]"))
    document.body.append(modal.querySelector("[role=alert]"));
  modal.innerHTML = btn("close", "Đóng ×", "close") + html;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function detail(id) {
  const p = (me ? people : examples).find((x) => x.id === id);
  if (!p) return modal.close();
  focusId = id;
  const { score, rows } = match(p);
  const connected = p.sent && p.received;
  open(`<div class="person">${portrait(p)}<div><h3>${esc(p.name)}, ${p.age}</h3>${genders[p.gender]} · ${fields.area[1][p.area]}</div></div>
 <p>${esc(p.bio)}</p>
 ${connected ? `<div id="msgs"></div><form id="chat"><input name="text" aria-label="Tin nhắn" placeholder="Viết tin nhắn…" maxlength="350" required><button class="primary">Gửi</button></form>${btn("refresh", "Tải tin mới")}` : ""}
 <h2>${score}% tương thích</h2>
 <p>${me ? "Điểm tham khảo từ hồ sơ của hai bạn." : "Hồ sơ minh họa. So sánh theo 3 lựa chọn trên trang chủ."}</p>
 <table><thead><tr><th>Tiêu chí</th><th>Bạn</th><th>${esc(p.name)}</th></tr></thead><tbody>
 ${rows.map((r) => `<tr class="${r.same ? "yes" : ""}"><td>${r.label}</td><td>${r.you}</td><td>${r.them}</td></tr>`).join("")}</tbody></table>
 <p>${
   rows.some((r) => !r.same)
     ? "Nên trao đổi thêm về " +
       rows
         .filter((r) => !r.same)
         .map((r) => r.label.toLowerCase())
         .join(", ") +
       "."
     : "Hãy trao đổi thêm về chi phí chung và ngày chuyển đến."
 }</p>
 <details><summary>Cách tính điểm</summary>Trọng số ${rows.map((r) => r.label.toLowerCase() + " " + r.w).join(", ")}. Khu vực cần trùng, ngân sách tính theo mức thấp chia mức cao. Thói quen lệch một mức được nửa điểm, hai mức được 0. Tổng quy về 100%. Điểm này không xác minh danh tính.</details>
 ${me ? (p.sent ? btn("withdraw", connected ? "Ngắt kết nối" : "Rút lời mời") : btn("invite", p.received ? "Chấp nhận lời mời" : "Gửi lời mời", "primary") + (p.received ? btn("decline", "Từ chối") : "")) + btn("block", "Chặn", "danger") : go}`);
  if (connected) messages(p);
}
function messages(p) {
  const el = $("#msgs");
  if (!el) return;
  el.innerHTML =
    p.messages
      .map(
        (m) =>
          '<p class="' +
          (m.to === p.id ? "mine" : "") +
          '">' +
          esc(m.text) +
          "</p>",
      )
      .join("") || "Hai bạn đã kết nối. Hãy chào nhau nhé!";
  el.scrollTop = el.scrollHeight;
}
function note(s) {
  const a = $("[role=alert]");
  (modal.open ? modal : document.body).append(a);
  a.textContent = s;
  a.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (a.hidden = true), 5000);
}
async function request(action, data = {}) {
  const r = await fetch("/api/pilot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...data, action }),
  });
  const d = await r.json();
  if (r.status === 401) {
    modal.close();
    me = null;
    people = [];
    render();
  }
  if (!r.ok) throw Error(d.error || "Vui lòng thử lại.");
  me = d.me;
  people = d.people || [];
}
async function photo(file) {
  if (file.size > 10000000) throw Error("Chọn ảnh nhỏ hơn 10 MB.");
  const img = await createImageBitmap(file),
    size = Math.min(img.width, img.height),
    c = document.createElement("canvas");
  c.width = c.height = 220;
  c.getContext("2d").drawImage(
    img,
    (img.width - size) / 2,
    (img.height - size) / 2,
    size,
    size,
    0,
    0,
    220,
    220,
  );
  img.close();
  for (let q of [0.82, 0.64, 0.45, 0.28]) {
    const v = c.toDataURL("image/webp", q);
    if (v.startsWith("data:image/webp") && v.length < 20000) return v;
  }
  throw Error("Không thể nén ảnh. Hãy thử ảnh khác hoặc bỏ ảnh.");
}
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target,
    b = Object.fromEntries(new FormData(f)),
    s = e.submitter;
  if (f.id === "filters") return;
  if (f.id === "try") {
    choice = Object.fromEntries(Object.entries(b).map(([k, v]) => [k, +v]));
    tested = true;
    showExamples();
    $("#examples").scrollIntoView();
    return;
  }
  if (s) s.disabled = true;
  try {
    if (f.id === "erase") {
      await request("delete", b);
      location.reload();
      return;
    }
    if (f.id === "chat") {
      await request("message", { to: focusId, text: b.text });
      f.reset();
      messages(people.find((p) => p.id === focusId));
      return;
    }
    if (f.id !== "login") {
      b.photo = b.file.size
        ? await photo(b.file)
        : b.remove
          ? ""
          : me?.photo || "";
      delete b.file;
      for (const k of [...Object.keys(fields), "age", "gender"]) b[k] = +b[k];
      b.consent = !!b.consent;
    }
    await request(f.id === "edit" ? "update" : f.id, b);
    modal.close();
    page = "discover";
    filter = {};
    render();
    scrollTo(0, 0);
  } catch (err) {
    note(err.message);
  } finally {
    if (s) s.disabled = false;
  }
});
document.onchange = (e) => {
  if (e.target.closest("#filters")) {
    filter = Object.fromEntries(new FormData($("#filters")));
    dashboard();
  }
  if (e.target.closest("#try")) {
    choice[e.target.name] = +e.target.value;
    showExamples();
  }
};
document.onclick = async (e) => {
  const b = e.target.closest("[data-a]");
  if (!b) return;
  const a = b.dataset.a;
  if (a === "close") return modal.close();
  if (a === "login" || a === "join") return open(form(a));
  if (a === "how") return $("#how").scrollIntoView();
  if (a === "detail") return detail(b.dataset.id);
  if (a === "reset") {
    filter = {};
    return dashboard();
  }
  if (a === "home" && !me) return scrollTo(0, 0);
  b.disabled = true;
  try {
    if (["home", "discover", "connections", "edit"].includes(a)) {
      await request("read");
      page = a === "home" ? "discover" : a;
    } else if (a === "refresh") {
      await request("read");
      const p = people.find((p) => p.id === focusId);
      if (p?.sent && p.received) return messages(p);
      modal.close();
    } else {
      if (
        a === "block" &&
        !confirm("Chặn vĩnh viễn hồ sơ này? Hai bạn sẽ không còn thấy nhau.")
      )
        return;
      if (a === "delete")
        return open(
          '<form id="erase"><h2>Xóa tài khoản?</h2><p>Hồ sơ và tin nhắn sẽ bị xóa vĩnh viễn.</p><label>Nhập mật khẩu để xác nhận<input name="pass" type="password" required autocomplete="current-password"></label><button class="danger">Xóa vĩnh viễn</button></form>',
        );
      await request(a, { to: focusId });
      modal.close();
      if (a === "logout" || a === "delete") {
        page = "discover";
        filter = {};
        choice = { area: 0, budget: 4, sleep: 1 };
        tested = false;
      }
    }
    render();
    if (a === "invite" && people.find((p) => p.id === focusId)?.received)
      detail(focusId);
    if (!modal.open) scrollTo(0, 0);
  } catch (err) {
    note(err.message);
  } finally {
    b.disabled = false;
  }
};
async function start() {
  try {
    await request("read");
  } catch (e) {
    if (e.message !== "Vui lòng đăng nhập lại.") note(e.message);
  }
  render();
}
start();
