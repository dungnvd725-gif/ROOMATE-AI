import { SCHOOL_CAMPUSES, HOMETOWNS } from "./profile-catalog.js";
import { scenarioGroups, checkProfileConsistency } from "./cohabitation.js";
import {
  fields,
  compare,
  defaults,
  habits,
  prompts,
  fullScore,
} from "./model.js";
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
  me ? fullScore(me, p) : compare(choice, p, Object.keys(choice));
function portrait(p) {
  return p.i != null
    ? `<div class="pic ex e${p.i}"></div>`
    : p.photo
      ? `<img class="pic" src="${esc(p.photo)}" alt="">`
      : `<div class="pic initials">${esc(p.name[0].toUpperCase())}</div>`;
}
function card(p) {
  return `<button class="card" data-a="detail" data-id="${p.id}"><div class="image">${portrait(p)}${me || tested ? '<b class="score">' + match(p).score + (me && !match(p).eligible ? "% · Chưa đạt" : "% phù hợp") + "</b>" : ""}</div>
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
 <p>Từ giờ đi ngủ đến thói quen dọn dẹp, tìm người có cùng thói quen và ngân sách với bạn.</p>
 </div></div>
 <div class="wrap"><form id="try">${select("area", choice, false, pin) + select("budget", choice, false, wallet) + select("sleep", choice, false, moon)}
 <button class="primary">Thử ghép đôi <span>→</span></button></form>
 <section id="examples"></section>
 <section id="how"><h2>Gặp bạn cùng nhà</h2>
 <div class="steps"><div><h3>01 &nbsp; Tạo hồ sơ</h3>Chia sẻ thói quen ở nhà và mức chi mỗi tháng. Bạn có thể dùng biệt danh.</div>
 <div><h3>02 &nbsp; So sánh hai chiều</h3>Xem điểm chung và những điều nên hỏi nhau trước khi quyết định.</div>
 <div><h3>03 &nbsp; Kết nối hai chiều</h3>Chỉ trò chuyện khi cả hai đồng ý. Hãy gặp ở nơi công cộng và đừng vội chuyển tiền.</div></div>${go}</section></div>`;
  showExamples();
}
function dashboard() {
  if (page === "edit") {
    main.innerHTML =
      '<div class="wrap narrow">' + form("edit") + settings() + "</div>";
    return;
  }
  let list = people
    .slice()
    .sort(
      (a, b) =>
        Number(match(b).eligible) - Number(match(a).eligible) ||
        match(b).score - match(a).score,
    );
  if (page === "connections") {
    main.innerHTML =
      '<div class="wrap panel"><h1>Kết nối</h1>' +
      (people.filter((p) => p.saved).length >= 2
        ? btn("versus", "So sánh hồ sơ đã lưu", "primary")
        : "<p>Lưu ít nhất hai hồ sơ để so sánh cạnh nhau.</p>") +
      [
        ["Đã lưu", (p) => p.saved],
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
    Object.entries(filter).every(([k, v]) =>
      k === "eligible"
        ? match(p).eligible
        : v === "" || (k === "budget" ? p[k] <= +v : p[k] === +v),
    ),
  );
  main.innerHTML = `<div class="wrap panel"><h1>Tìm bạn ở ghép</h1>${me.extra?.hidden ? '<p class="warn">Bạn đang ẩn hồ sơ. Mở Hồ sơ để bật lại kết nối.</p>' : !me.extra ? '<p class="warn">Hãy bổ sung nếp sống để nhận điểm chính xác hơn. ' + btn("edit", "Cập nhật hồ sơ") + "</p>" : ""}<div class="layout"><form id="filters"><h3>Bộ lọc</h3>
 ${["area", "budget", "gender", "sleep", "smoke"]
   .map((k) => select(k, filter, true))
   .join("")
   .replace(
     "Ngân sách mỗi người",
     "Ngân sách tối đa",
   )}<label><input type="checkbox" name="eligible" ${filter.eligible ? "checked" : ""}> Chỉ hiện người đạt điều kiện</label>${btn("reset", "Xóa bộ lọc")}</form>
 <div><p>${list.length} hồ sơ · Ưu tiên người đạt điều kiện</p><div class="grid">${list.map(card).join("")}</div>
 ${list.length ? "" : people.length ? "Hãy thử mở rộng bộ lọc." : "Chưa có thành viên khác để ghép. Bạn có thể chia sẻ đường dẫn trang chủ cho bạn bè cùng tham gia."}</div></div></div>`;
}
let hasKey = false;
const supportKey = () => window.PublicKeyCredential && window.isSecureContext;
const account =
  '<label>Email hoặc tên đăng nhập<input name="login" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="ban@example.com hoặc minh_anh24" required minlength="4" maxlength="120"></label>';
function password(fresh = false) {
  return `<label>Mật khẩu${fresh ? " mới" : ""}<span class="secret"><input name="pass" type="password" autocomplete="${fresh ? "new" : "current"}-password" minlength="10" maxlength="120" required placeholder="Ít nhất 10 ký tự">${btn("eye", "Hiện")}</span></label>`;
}
function loginForm() {
  return `<form id="login"><h2>Chào bạn trở lại</h2><p>Đăng nhập để xem lời mời và tin nhắn.</p>${account}${password()}<button type="submit" class="primary">Đăng nhập</button>
${supportKey() ? btn("keyLogin", "Đăng nhập bằng khóa truy cập", "alt") + "<small>Nhập email hoặc tên đăng nhập trước. Bạn có thể thêm khóa truy cập trong Hồ sơ sau khi đăng nhập.</small>" : ""}
<div class="spread">${btn("recover", "Quên mật khẩu?")}${btn("join", "Tạo tài khoản")}</div></form>`;
}
function settings() {
  return `<section class="settings"><h3>Đăng nhập & bảo mật</h3><p>Khóa truy cập cho phép dùng mã PIN, vân tay hoặc nhận diện khuôn mặt của thiết bị. Mỗi tài khoản có một khóa.</p>
${hasKey ? btn("removeKey", "Gỡ khóa truy cập") : supportKey() ? btn("enroll", "Thêm khóa truy cập") : ""}${btn("rotate", "Tạo lại mã khôi phục")}${btn("delete", "Xóa tài khoản", "danger")}</section>`;
}
function backup(code) {
  open(
    `<h2>Lưu mã khôi phục</h2><p>Mã chỉ hiển thị lần này. Lưu vào trình quản lý mật khẩu và không chia sẻ với ai. Khi quên mật khẩu, bạn cần mã này cùng email hoặc tên đăng nhập.</p><code>${esc(code)}</code>${btn("copyCode", "Sao chép mã", "alt")}${btn("close", "Tiếp tục", "primary")}`,
  );
}
function pick(label, name, values, current, offset = 0) {
  return `<label>${label}<select name="${name}">${values.map((v, i) => `<option value="${i + offset}" ${current === i + offset ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;
}
function catalog(label, name, items, current) {
  return `<label>${label}<select name="${name}"><option value="">Bỏ qua</option>${items.map((v) => `<option ${v === current ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;
}
function habitForm(x) {
  return Object.entries(habits)
    .map(
      ([k, [label, values]]) => `<section class="habit"><h3>${label}</h3>
<div class="pairs">${pick("Thói quen của bạn", "h_" + k, values, x.habits[k], 1)}${pick("Mức quan trọng", "w_" + k, ["1 · Ít", "2 · Thấp", "3 · Vừa", "4 · Cao", "5 · Rất cao"], x.weights[k], 1)}</div>
<div class="pairs">${pick("Chấp nhận từ", "lo_" + k, values, x.tolerances[k][0], 1)}${pick("Đến mức", "hi_" + k, values, x.tolerances[k][1], 1)}</div></section>`,
    )
    .join("");
}
function questions(x) {
  const quick = [
    "quiet",
    "chores",
    "guest_notice",
    "expenses",
    "feedback",
    "privacy",
  ];
  const q = (s) =>
    pick(s.prompt, "q_" + s.id, ["Để sau", ...s.options], x.answers[s.id] || 0);
  return (
    quick.map((k) => q(prompts.find((s) => s.id === k))).join("") +
    scenarioGroups
      .map(
        (g) =>
          `<details class="more"><summary>${g.title}</summary>${prompts
            .filter((s) => s.group === g.id && !quick.includes(s.id))
            .map(q)
            .join("")}</details>`,
      )
      .join("")
  );
}
function readExtra(b) {
  const x = {
    min: +b.min,
    move: b.move,
    preferred: +b.preferred,
    school: b.school,
    hometown: b.hometown,
    hidden: !!b.hidden,
    noSmoking: !!b.noSmoking,
    noPets: !!b.noPets,
    habits: {},
    weights: {},
    tolerances: {},
    answers: {},
  };
  for (const k in habits) {
    x.habits[k] = +b["h_" + k];
    x.weights[k] = +b["w_" + k];
    x.tolerances[k] = [+b["lo_" + k], +b["hi_" + k]];
  }
  for (const q of prompts)
    if (+b["q_" + q.id]) x.answers[q.id] = +b["q_" + q.id];
  return x;
}
function form(type) {
  if (type === "login") return loginForm();
  const p = me || choice,
    x = defaults(p),
    join = type === "join";
  const checkBox = (name, text) =>
    `<label><input name="${name}" type="checkbox" ${x[name] ? "checked" : ""}> ${text}</label>`;
  const steps = [
    [
      "Thông tin cá nhân",
      `${join ? account + password(true) + "<small>Email dùng làm tên đăng nhập riêng, chưa xác minh qua thư. Bạn sẽ nhận mã khôi phục sau khi đăng ký.</small>" : ""}
 <div class="pairs"><label>Tên hiển thị<input name="name" required value="${esc(p.name)}" minlength="2" maxlength="35"></label><label>Tuổi<input name="age" type="number" required min="18" max="99" value="${p.age || ""}"></label></div>
 <div class="pairs">${select("gender", p)}${pick("Muốn ở cùng", "preferred", ["Không quan trọng", ...genders], x.preferred)}</div>
 <label>Ảnh đại diện (tùy chọn)<input name="file" type="file" accept="image/jpeg,image/png,image/webp"></label>${p.photo ? checkBox("remove", "Bỏ ảnh hiện tại") : ""}
 <label>Giới thiệu ngắn<textarea name="bio" maxlength="250" placeholder="Bạn thích làm gì khi ở nhà?">${esc(p.bio)}</textarea></label>
 <details><summary>Trường học và quê quán (tùy chọn)</summary>${catalog(
   "Trường học",
   "school",
   SCHOOL_CAMPUSES.map((v) => v.value),
   x.school,
 )}${catalog("Quê quán", "hometown", HOMETOWNS, x.hometown)}</details>`,
    ],
    [
      "Kế hoạch ở ghép",
      `<div class="pairs">${select("area", p)}<label>Ngày chuyển (nếu biết)<input type="date" name="move" value="${esc(x.move)}"></label></div>
 <div class="pairs">${pick("Mỗi người từ", "min", fields.budget[1], x.min)}${pick("Đến", "budget", fields.budget[1], p.budget)}</div>
 <div class="pairs">${select("smoke", p)}${select("noise", p)}</div>
 <h3>Điều kiện bắt buộc</h3>${checkBox("noSmoking", "Bạn ở cùng không hút thuốc")}${checkBox("noPets", "Bạn ở cùng không nuôi thú cưng")}`,
    ],
    [
      "Nếp sống của bạn",
      "<p>Chọn thói quen của bạn và khoảng bạn thấy thoải mái ở người kia. Mức quan trọng càng cao, tiêu chí càng ảnh hưởng đến điểm.</p>" +
        habitForm(x),
    ],
    [
      "Tình huống sống chung",
      "<p>Trả lời những câu bạn quan tâm. Bạn có thể bổ sung sau.</p>" +
        questions(x),
    ],
    [
      "Xem lại hồ sơ",
      `<div id="review"></div><p>Chỉ thành viên đã đăng nhập thấy hồ sơ và các lựa chọn sống chung. Tránh ghi địa chỉ cụ thể hoặc số điện thoại. Bản thử tối đa 100 người, giữ 40 tin nhắn bạn gửi gần nhất. Bạn có thể xóa tài khoản trong Hồ sơ.</p>
 ${checkBox("hidden", "Tạm ẩn khỏi Khám phá và dừng nhận lời mời")}
 ${join ? '<label><input name="consent" type="checkbox" required> Tôi đủ 18 tuổi và đồng ý lưu, chia sẻ hồ sơ với thành viên khác để ghép đôi.</label>' : ""}`,
    ],
  ];
  return `<form class="wizard" novalidate id="${type}" data-step="0"><div class="progress">${steps.map(([t], i) => btn("step", String(i + 1), i ? "" : "current", i)).join("")}</div>
 ${steps.map(([title, html], i) => `<section class="stage" ${i ? "hidden" : ""}><small>Bước ${i + 1} / 5</small><h2>${title}</h2>${html}</section>`).join("")}
 <div class="controls">${btn("prev", "Quay lại")}<button type="submit" class="primary">Tiếp tục →</button></div>${join ? btn("login", "Đã có tài khoản? Đăng nhập") : ""}</form>`;
}
function advance(f, next) {
  const i = +f.dataset.step,
    stages = f.querySelectorAll(".stage"),
    b = Object.fromEntries(new FormData(f)),
    x = readExtra(b);
  if (next > i) {
    const bad = Array.from(
      stages[i].querySelectorAll("input,select,textarea"),
    ).find((el) => !el.checkValidity());
    if (bad) {
      bad.reportValidity();
      return false;
    }
    if (
      i === 0 &&
      b.login &&
      !/^[a-zA-Z0-9._-]{4,30}$|^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.login.trim())
    ) {
      note("Nhập email hoặc tên không dấu 4–30 ký tự.");
      return false;
    }
    if (i === 1 && x.min > +b.budget) {
      note("Ngân sách tối thiểu cần nhỏ hơn hoặc bằng mức tối đa.");
      return false;
    }
    if (i === 2)
      for (const [k, [lo, hi]] of Object.entries(x.tolerances))
        if (lo > hi) {
          note(
            habits[k][0] + ": mức bắt đầu phải nhỏ hơn hoặc bằng mức kết thúc.",
          );
          return false;
        }
    if (i === 4) return true;
  }
  if (next < 0) {
    if (f.id === "join") open(loginForm());
    else {
      page = "discover";
      render();
    }
    return false;
  }
  if (next > i + 1) return false;
  if (next === 4) {
    const warnings = checkProfileConsistency(
      { ...x, bio: b.bio, budget_max: (+b.budget + 1) * 500 },
      x.answers,
    ).filter((v) => v.field !== "lifestyle.ac_temp");
    $("#review").innerHTML =
      `<h3>${esc(b.name)}, ${b.age} · ${fields.area[1][+b.area]}</h3><p>${fields.budget[1][x.min].split(" ")[0]} – ${fields.budget[1][+b.budget]} · ${Object.keys(x.answers).length} tình huống đã trả lời</p>` +
      Object.entries(habits)
        .map(
          ([k, [label, v]]) =>
            `<div class="spread">${label}<b>${v[x.habits[k] - 1]}</b></div>`,
        )
        .join("") +
      warnings
        .map((w) => '<p class="warn">' + esc(w.message) + "</p>")
        .join("");
  }
  f.dataset.step = next;
  stages[i].hidden = true;
  stages[next].hidden = false;
  f.querySelectorAll(".progress button").forEach((el, j) => {
    el.classList.toggle("current", j <= next);
    el.disabled = j > next;
  });
  f.querySelector("[type=submit]").textContent =
    next === 4 ? (me ? "Lưu thay đổi" : "Tạo hồ sơ và tìm bạn") : "Tiếp tục →";
  if (modal.open) modal.scrollTop = 0;
  else scrollTo(0, 0);
  return false;
}
function breakdown(m, p) {
  const { parts: t, lifestyle: l } = m;
  const metrics = [
    ["Bạn chấp nhận nếp sống của họ", m.you_accept],
    ["Họ chấp nhận nếp sống của bạn", m.other_accept],
    ["Thói quen tương đồng", t.habits],
    ["Ngân sách giao nhau", t.budget],
    ["Ngày chuyển vào", me.extra?.move && p.extra?.move ? t.move : null],
    ["Tình huống sống chung", t.lifestyle],
  ];
  return `<div class="insight"><strong>${m.eligible ? "Đạt điều kiện ghép đôi" : "Chưa phù hợp để kết nối"}</strong>
 ${m.reasons.map((r) => "<p>" + esc(r) + "</p>").join("")}
 ${!me.extra || !p.extra ? "<p>Điểm tạm tính. Hồ sơ cũ chưa bổ sung đủ tùy chọn nên dùng khoảng chấp nhận mặc định.</p>" : ""}
 ${metrics.map(([title, n]) => `<div class="spread">${title}<b>${n == null ? "Chưa rõ" : n + "%"}</b></div>${n == null ? "" : '<meter min="0" max="100" value="' + n + '"></meter>'}`).join("")}
 <p>${l.aligned}/${l.compared} tình huống cùng quan điểm. Trường học ${t.school ?? "—"} điểm · Quê quán ${t.hometown ?? "—"} điểm.</p></div>
 ${
   l.discuss.length
     ? "<h3>Câu hỏi nên trao đổi</h3>" +
       prompts
         .filter((q) => l.discuss.includes(q.id))
         .map(
           (q) =>
             `<details><summary>${esc(q.topic)}</summary><p>${esc(q.discussion)}</p>Bạn · ${esc(q.options[me.extra.answers[q.id] - 1])}<br>Đối phương · ${esc(q.options[p.extra.answers[q.id] - 1])}</details>`,
         )
         .join("")
     : ""
 }
 <details><summary>Cách tính điểm</summary>Hai chiều cần đạt 65 điểm mỗi bên và trung bình nhân từ 70. Điểm tổng gồm chấp nhận hai chiều (32), thói quen (20), ngân sách (14), ngày chuyển (10), tình huống (14), cộng điều chỉnh trường và quê khi có dữ liệu. Thiếu ngày hoặc câu trả lời được tính ở mức trung lập. Tổng ${m.raw}/${m.max} quy về %. Điểm không xác minh danh tính.</details>`;
}
modal.addEventListener("close", () => {
  if (modal.open) return;
  const alert = modal.querySelector("[role=alert]");
  if (alert) {
    alert.hidden = true;
    document.body.append(alert);
  }
  modal.replaceChildren();
});
function open(html) {
  if (modal.querySelector("[role=alert]"))
    document.body.append(modal.querySelector("[role=alert]"));
  modal.innerHTML = btn("close", "Đóng ×", "close") + html;
  if (!modal.open) modal.showModal();
  modal
    .querySelectorAll(".progress button:not(.current)")
    .forEach((b) => (b.disabled = true));
  modal.scrollTop = 0;
}
function versus() {
  const saved = people.filter((p) => p.saved);
  const selectors = ["Bên trái", "Bên phải"].map((t, i) =>
    pick(
      t,
      "side" + i,
      saved.map((v) => v.name + ", " + v.age),
      i,
    ),
  );
  open(
    '<h2>So sánh với bạn</h2><div class="pairs" id="sides">' +
      selectors.join("") +
      '</div><div id="compare"></div>',
  );
  sides();
}
function sides() {
  const saved = people.filter((p) => p.saved);
  const [a, b] = [...$("#sides").querySelectorAll("select")].map(
    (s) => saved[s.value],
  );
  if (a === b) {
    $("#compare").textContent = "Hãy chọn hai người khác nhau.";
    return;
  }
  const x = match(a),
    y = match(b);
  const row = (label, l, r) =>
    "<tr><td>" +
    label +
    "</td><td>" +
    esc(l) +
    "</td><td>" +
    esc(r) +
    "</td></tr>";
  $("#compare").innerHTML =
    "<table><thead><tr><th>Tiêu chí</th><th>" +
    esc(a.name) +
    "</th><th>" +
    esc(b.name) +
    "</th></tr></thead><tbody>" +
    row("Tương thích", x.score + "%", y.score + "%") +
    row(
      "Ghép đôi",
      x.eligible ? "Đạt" : "Chưa đạt",
      y.eligible ? "Đạt" : "Chưa đạt",
    ) +
    row("Bạn chấp nhận", x.you_accept + "%", y.you_accept + "%") +
    row("Họ chấp nhận", x.other_accept + "%", y.other_accept + "%") +
    x.rows.map((r, i) => row(r.label, r.them, y.rows[i].them)).join("") +
    '</tbody></table><div class="spread">' +
    [a, b].map((p) => btn("detail", "Xem " + esc(p.name), "", p.id)).join("") +
    "</div>";
}
function agreement(p) {
  const n = p.note;
  return `<details id="shared"><summary>Thống nhất trước khi ở chung</summary><p>Ghi chú chung để hai bạn cùng xem. Khi sửa, người kia cần xác nhận lại. Ngắt kết nối sẽ xóa ghi chú.</p>
 ${n ? `<p class="insight">Bản ${n.version} · ${n.both ? "Cả hai đã đồng ý" : n.mine ? "Đợi người kia xác nhận" : "Chờ bạn xác nhận"}</p><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(n.text)}</p>${!n.mine ? btn("agree", "Đồng ý với bản này", "primary") : ""}` : ""}
 <form id="agreement"><label>Đề xuất của bạn<textarea required name="text" maxlength="500" rows="5" placeholder="Chia tiền nhà, ngày đóng tiền, lịch dọn dẹp, giờ yên tĩnh, khách ở lại…">${esc(n?.text)}</textarea></label><button class="primary">Gửi đề xuất</button></form></details>`;
}
async function record(action, data = {}) {
  const p = people.find((v) => v.id === focusId);
  await request(action, { ...data, to: p.id, version: p.note?.version || 0 });
  detail(p.id);
  $("#shared").open = true;
  $("#shared").scrollIntoView();
}
function detail(id) {
  const p = (me ? people : examples).find((x) => x.id === id);
  if (!p) return modal.close();
  focusId = id;
  const m = match(p),
    { score, rows } = m;
  const connected = p.sent && p.received;
  open(`<div class="person">${portrait(p)}<div><h3>${esc(p.name)}, ${p.age}</h3>${genders[p.gender]} · ${fields.area[1][p.area]}</div></div>
 <p>${[p.extra?.school, p.extra?.hometown].filter(Boolean).map(esc).join(" · ")}</p><p>${esc(p.bio)}</p>${me ? btn("save", p.saved ? "♥ Đã lưu" : "♡ Lưu hồ sơ", "bookmark") : ""}
 ${connected ? `<div id="msgs"></div><form id="chat"><input name="text" aria-label="Tin nhắn" placeholder="Viết tin nhắn…" maxlength="350" required><button class="primary">Gửi</button></form>${btn("refresh", "Tải tin mới")}${btn("suggest", "Gợi ý mở lời")}${agreement(p)}` : ""}
 <h2>${score}% tương thích</h2>
 <p>${me ? "Điểm tham khảo từ hồ sơ của hai bạn." : "Hồ sơ minh họa. So sánh theo 3 lựa chọn trên trang chủ."}</p>
 ${me ? breakdown(m, p) : ""}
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
 ${me ? "" : `<details><summary>Cách tính điểm</summary>Trọng số ${rows.map((r) => r.label.toLowerCase() + " " + r.w).join(", ")}. Khu vực cần trùng, ngân sách tính theo mức thấp chia mức cao. Thói quen lệch một mức được nửa điểm, hai mức được 0. Tổng quy về 100%. Điểm này không xác minh danh tính.</details>`}
 ${me ? (p.sent ? btn("withdraw", connected ? "Ngắt kết nối" : "Rút lời mời") : (m.eligible && !me.extra?.hidden ? btn("invite", p.received ? "Chấp nhận lời mời" : "Gửi lời mời", "primary") : "") + (p.received ? btn("decline", "Từ chối") : "")) + btn("block", "Chặn", "danger") : go}`);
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
  if (d.optionsJSON) return d;
  hasKey = d.hasKey;
  me = d.me;
  people = d.people || [];
  return d;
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
  if (f.matches(".wizard") && !advance(f, +f.dataset.step + 1)) return;
  if (s) s.disabled = true;
  try {
    if (["rotate", "removeKey", "enroll"].includes(f.id)) {
      if (f.id === "enroll") {
        const { optionsJSON } = await request("enrollStart", b);
        b.response = await SimpleWebAuthnBrowser.startRegistration({
          optionsJSON,
        });
      }
      const d = await request(f.id, b);
      modal.close();
      $(".settings").outerHTML = settings();
      if (d.recovery) backup(d.recovery);
      else
        note(
          f.id === "enroll" ? "Đã thêm khóa truy cập." : "Đã gỡ khóa truy cập.",
        );
      return;
    }
    if (f.id === "erase") {
      await request("delete", b);
      location.reload();
      return;
    }
    if (f.id === "agreement") {
      await record("agreement", b);
      return;
    }
    if (f.id === "chat") {
      await request("message", { to: focusId, text: b.text });
      f.reset();
      messages(people.find((p) => p.id === focusId));
      return;
    }
    if (f.matches(".wizard")) {
      b.extra = readExtra(b);
      b.sleep = Math.floor((b.extra.habits.sleep - 1) / 2);
      b.clean =
        b.extra.habits.clean >= 4 ? 0 : b.extra.habits.clean === 3 ? 1 : 2;
      b.guest = Math.floor((b.extra.habits.guests - 1) / 2);
      for (const k of Object.keys(b))
        if (/^(h|w|lo|hi|q)_/.test(k)) delete b[k];

      b.photo = b.file.size
        ? await photo(b.file)
        : b.remove
          ? ""
          : me?.photo || "";
      delete b.file;
      for (const k of [...Object.keys(fields), "age", "gender"]) b[k] = +b[k];
      b.consent = !!b.consent;
    }
    const result = await request(f.id === "edit" ? "update" : f.id, b);
    modal.close();
    page = "discover";
    filter = {};
    render();
    scrollTo(0, 0);
    if (result.recovery) backup(result.recovery);
  } catch (err) {
    note(
      err.name === "NotAllowedError"
        ? "Đã hủy yêu cầu khóa truy cập."
        : err.message,
    );
  } finally {
    if (f.matches(".wizard") && !advance(f, +f.dataset.step + 1)) return;
    if (s) s.disabled = false;
  }
});
document.onchange = (e) => {
  if (e.target.closest("#sides")) return sides();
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
  if (a === "eye") {
    const input = b.parentElement.querySelector("input");
    input.type = input.type === "password" ? "text" : "password";
    b.textContent = input.type === "password" ? "Hiện" : "Ẩn";
    return;
  }
  if (a === "step" || a === "prev") {
    const f = b.closest("form");
    return advance(f, a === "prev" ? +f.dataset.step - 1 : +b.dataset.id);
  }
  if (a === "recover")
    return open(
      `<form id="recover"><h2>Đặt lại mật khẩu</h2><p>Dùng mã khôi phục một lần. Khóa truy cập cũ sẽ bị gỡ sau khi đặt lại.</p>${account}<label>Mã khôi phục<input name="code" required maxlength="64" autocomplete="off"></label>${password(true)}<button class="primary">Đặt lại mật khẩu</button>${btn("login", "Quay lại đăng nhập")}</form>`,
    );
  if (["rotate", "removeKey", "enroll"].includes(a))
    return open(
      `<form id="${a}"><h2>${b.textContent}</h2><p>Nhập mật khẩu để xác nhận. ${a === "rotate" ? "Mã cũ sẽ hết hiệu lực." : ""}</p>${password()}<button class="primary">Xác nhận</button></form>`,
    );
  if (a === "versus") return versus();
  if (a === "suggest") {
    const p = people.find((v) => v.id === focusId),
      input = $("#chat input");
    const q = prompts.find((v) => match(p).lifestyle.discuss.includes(v.id));
    if (!input.value)
      input.value =
        q?.discussion ||
        "Chào bạn! Mình muốn hỏi bạn dự định chuyển đến khi nào và muốn chia chi phí chung thế nào?";
    input.focus();
    return;
  }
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
    if (a === "copyCode") {
      await navigator.clipboard.writeText($("dialog code").textContent);
      b.textContent = "Đã sao chép";
      return;
    }
    if (a === "keyLogin") {
      const field = $("#login [name=login]");
      if (!field.reportValidity()) return;
      const login = field.value;
      const { optionsJSON } = await request("keyStart", { login });
      const response = await SimpleWebAuthnBrowser.startAuthentication({
        optionsJSON,
      });
      await request("keyLogin", { login, response });
      modal.close();
      page = "discover";
      filter = {};
      render();
      scrollTo(0, 0);
      return;
    }
    if (a === "agree") {
      await record("agree");
      return;
    }
    if (
      a === "withdraw" &&
      people.find((v) => v.id === focusId)?.received &&
      !confirm("Ngắt kết nối và xóa ghi chú chung của hai bạn?")
    )
      return;
    if (a === "save") {
      await request("save", { to: focusId });
      dashboard();
      detail(focusId);
      return;
    }
    if (["home", "discover", "connections", "edit"].includes(a)) {
      await request("read");
      page = a === "home" ? "discover" : a;
    } else if (a === "refresh") {
      await request("read");
      const p = people.find((p) => p.id === focusId);
      if (p?.sent && p.received) {
        messages(p);
        if ($("#shared") && !$("#shared").open)
          $("#shared").outerHTML = agreement(p);
        return;
      }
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
    note(
      err.name === "NotAllowedError"
        ? "Đã hủy yêu cầu khóa truy cập."
        : err.message,
    );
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
