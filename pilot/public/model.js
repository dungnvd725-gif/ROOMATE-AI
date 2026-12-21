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
