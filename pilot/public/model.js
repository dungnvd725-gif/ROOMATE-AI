export const areas =
  "Cầu Giấy|Hà Đông|Thanh Xuân|Đống Đa|Hai Bà Trưng|Nam Từ Liêm|Bắc Từ Liêm|Tây Hồ|Long Biên|Hoàng Mai|Ba Đình|Hoàn Kiếm|Gia Lâm|Hoài Đức|Thanh Trì|Đông Anh|Thạch Thất|Sơn Tây|Sóc Sơn|Khác ở Hà Nội".split(
    "|",
  );
export const fields = {
  area: ["Khu vực", areas, 20],
  budget: [
    "Ngân sách mỗi người",
    Array.from(
      { length: 24 },
      (_, i) => ((i + 1) / 2).toLocaleString("vi-VN") + " triệu/tháng",
    ),
    20,
  ],
  sleep: ["Giờ ngủ", ["Trước 22h", "22h – 0h", "Sau 0h"], 15],
  clean: ["Dọn dẹp", ["Hằng ngày", "Vài lần mỗi tuần", "Cuối tuần"], 15],
  guest: [
    "Khách đến chơi",
    ["Ít tiếp khách", "Thỉnh thoảng", "Thường xuyên"],
    10,
  ],
  noise: ["Không gian", ["Yên tĩnh", "Trò chuyện nhẹ", "Sôi nổi"], 10],
  smoke: ["Thuốc lá", ["Không hút", "Chỉ hút bên ngoài", "Hút trong nhà"], 10],
};
export function compare(a, b, keys = Object.keys(fields)) {
  let score = 0,
    total = 0;
  const rows = keys.map((k) => {
    const [label, options, w] = fields[k],
      d = Math.abs(a[k] - b[k]);
    const ratio =
      k === "area"
        ? Number(!d)
        : k === "budget"
          ? 1 - d / (Math.max(a[k], b[k]) + 1)
          : 1 - d / 2;
    score += w * ratio;
    total += w;
    return { label, you: options[a[k]], them: options[b[k]], same: !d, w };
  });
  return { rows, score: Math.round((score * 100) / total) };
}

import { evaluate, DEFAULT_W, HABITS } from "./matching.js";
import { compareLifestyle, scenarios } from "./cohabitation.js";
export const habits = {
  sleep: ["Giờ ngủ", ["Trước 22h", "22–23h", "23–0h", "0–1h", "Sau 1h"]],
  clean: [
    "Dọn dẹp",
    [
      "Ít hơn mỗi tuần",
      "Mỗi tuần",
      "2–3 lần/tuần",
      "Hằng ngày",
      "Ngay khi dùng xong",
    ],
  ],
  guests: [
    "Mời khách",
    ["Không bao giờ", "Mỗi tháng", "Mỗi tuần", "Vài lần/tuần", "Hằng ngày"],
  ],
  pets: [
    "Thú cưng",
    [
      "Không nuôi",
      "Ít tiếp xúc",
      "Thỉnh thoảng chăm",
      "Nuôi trong nhà",
      "Nuôi trong phòng",
    ],
  ],
};
export const genders = ["Nữ", "Nam", "Khác"];
export const prompts = scenarios.filter((s) => s.id !== "allergy_health");
export function defaults(p) {
  const h = {
    sleep: [1, 3, 5][p.sleep ?? 1],
    clean: [4, 3, 2][p.clean ?? 1],
    guests: [1, 3, 5][p.guest ?? 0],
    pets: 1,
  };
  return {
    habits: h,
    weights: { ...DEFAULT_W },
    tolerances: Object.fromEntries(
      HABITS.map((k) => [k, [Math.max(1, h[k] - 1), Math.min(5, h[k] + 1)]]),
    ),
    answers: {},
    min: 0,
    move: "",
    preferred: 0,
    school: "",
    hometown: "",
    noPets: false,
    noSmoking: false,
    hidden: false,
    ...p.extra,
  };
}
export function profileFor(p) {
  const x = defaults(p);
  return {
    ...x,
    area: p.area,
    bio: p.bio,
    gender: genders[p.gender],
    preferred_gender: genders[x.preferred - 1] || "Không quan trọng",
    budget_min: 500 * (x.min + 1),
    budget_max: 500 * (p.budget + 1),
    move_days: x.move ? Date.parse(x.move) / 86400000 : null,
    no_pets: x.noPets,
    pets: x.habits.pets >= 4,
    no_smoking: x.noSmoking,
    smoking: p.smoke > 0,
  };
}
// Read snapshots are shared only within a single batch. Cache by object identity,
// never by member id. A new database snapshot has fresh profile objects.
const prepared = new WeakMap();
function prepareScore(p) {
  if (!prepared.has(p)) prepared.set(p,profileFor(p));
  return prepared.get(p);
}
export function fullScore(a, b, compact=false) {
  const A = compact===true?prepareScore(a):profileFor(a),
    B = compact===true?prepareScore(b):profileFor(b);
  const lifestyle = compareLifestyle(A.answers, B.answers);
  // Neutral date component when either member has not picked a date.

  const result = evaluate(A, B, lifestyle);
  const max = 90 + (result.parts.school == null ? 0 : 4) + (result.parts.hometown == null ? 0 : 2);
  const score=Math.max(0, Math.min(100, Math.round((result.score * 100) / max)));
  if(compact===true)return {score,eligible:result.eligible,canInvite:result.canInvite};
  const rows = compare(a, b).rows.filter((_, i) => [0, 5, 6].includes(i));
  const add = (label, you, them) =>
    rows.push({ label, you, them, same: you === them });
  const range = (x) =>
    x.budget_min / 1000 + "–" + x.budget_max / 1000 + " triệu";
  const day = (x) =>
    x.move ? x.move.split("-").reverse().join("/") : "Linh hoạt";
  add("Ngân sách", range(A), range(B));
  add("Chuyển vào", day(A), day(B));
  for (const [k, [label, values]] of Object.entries(habits))
    add(label, values[A.habits[k] - 1], values[B.habits[k] - 1]);
  // Normalize the original 90 points, plus campus and hometown, to a percentage.
  return {
    ...result,
    raw: result.score,
    score,
    rows,
    lifestyle,
    max,
  };
}
