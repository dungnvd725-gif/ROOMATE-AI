// Each option identifies one Hanoi campus. Zones are coarse groups of nearby
// campuses, not road distances or estimates of a commute.
export const SCHOOL_CAMPUSES = [
    { value: "PTIT", label: "Học viện Công nghệ Bưu chính Viễn thông (PTIT) – Hà Đông", zone: "nguyen-trai",
        aliases: ["Học viện Công nghệ Bưu chính Viễn thông", "Học viện Bưu chính Viễn thông", "Học viện Bưu chính"] },
    { value: "Đại học Kiến trúc", label: "Đại học Kiến trúc Hà Nội – Nguyễn Trãi", zone: "nguyen-trai",
        aliases: ["ĐH Kiến trúc", "Đại học Kiến trúc Hà Nội", "HAU"] },
    { value: "Học viện An ninh", label: "Học viện An ninh nhân dân – Trần Phú", zone: "nguyen-trai",
        aliases: ["Học viện An ninh nhân dân", "HV An ninh"] },
    { value: "Đại học Hà Nội", label: "Đại học Hà Nội (HANU) – Nguyễn Trãi", zone: "nguyen-trai",
        aliases: ["ĐH Hà Nội", "HANU"] },
    { value: "Đại học Phenikaa", label: "Đại học Phenikaa – Nguyễn Trác", zone: "duong-noi",
        aliases: ["Phenikaa", "Trường Đại học Phenikaa"] },
    { value: "Đại học Đại Nam", label: "Đại học Đại Nam – Phố Xốm", zone: "pho-xom",
        aliases: ["ĐH Đại Nam", "DNU"] },
    { value: "Đại học Sư phạm Hà Nội", label: "Đại học Sư phạm Hà Nội – Xuân Thủy", zone: "xuan-thuy",
        aliases: ["HNUE", "ĐH Sư phạm Hà Nội"] },
    { value: "Đại học Ngoại ngữ - ĐHQGHN", label: "Đại học Ngoại ngữ - ĐHQGHN (ULIS) – Phạm Văn Đồng", zone: "xuan-thuy",
        aliases: ["ULIS", "ĐH Ngoại ngữ"] },
    { value: "Đại học Thương mại", label: "Đại học Thương mại (TMU) – Hồ Tùng Mậu", zone: "ho-tung-mau",
        aliases: ["TMU", "ĐH Thương mại"] },
    { value: "Đại học Công nghiệp Hà Nội", label: "Đại học Công nghiệp Hà Nội (HaUI) – Minh Khai", zone: "minh-khai",
        aliases: ["HaUI", "ĐH Công nghiệp Hà Nội"] },
    { value: "Đại học Giao thông vận tải", label: "Đại học Giao thông vận tải (UTC) – Cầu Giấy", zone: "lang",
        aliases: ["UTC", "ĐH Giao thông vận tải"] },
    { value: "Đại học Ngoại thương", label: "Đại học Ngoại thương (FTU) – Chùa Láng", zone: "lang",
        aliases: ["FTU", "Ngoại thương", "ĐH Ngoại thương"] },
    { value: "Đại học Bách Khoa", label: "Đại học Bách khoa Hà Nội (HUST) – Đại Cồ Việt", zone: "bach-mai",
        aliases: ["Bách Khoa", "HUST", "Đại học Bách khoa Hà Nội"] },
    { value: "Đại học Kinh tế Quốc dân", label: "Đại học Kinh tế Quốc dân (NEU) – Giải Phóng", zone: "bach-mai",
        aliases: ["NEU", "Kinh tế Quốc dân", "ĐH Kinh tế Quốc dân"] },
    ...[
  "Đại học Xây dựng Hà Nội|HUCE NUCE",
  "Đại học Y Hà Nội|HMU",
  "Đại học Luật Hà Nội|HLU",
  "Học viện Ngân hàng|BA",
  "Học viện Ngoại giao|DAV",
  "Học viện Báo chí và Tuyên truyền|AJC",
  "Đại học Thủy lợi|TLU",
  "Đại học Công đoàn|TUU",
  "Đại học Dược Hà Nội|HUP",
  "Đại học Văn hóa Hà Nội|HUC",
  "Đại học Mở Hà Nội|HOU",
  "Đại học Thăng Long|ThangLong",
  "Đại học FPT Hà Nội|FPT",
  "Đại học Điện lực|EPU",
  "Đại học Mỏ Địa chất|HUMG",
  "Đại học Tài nguyên và Môi trường Hà Nội|HUNRE",
  "Đại học Khoa học Tự nhiên - ĐHQGHN|HUS",
  "Đại học Khoa học Xã hội và Nhân văn - ĐHQGHN|USSH",
  "Đại học Công nghệ - ĐHQGHN|UET",
  "Đại học Kinh tế - ĐHQGHN|UEB",
  "Đại học Giáo dục - ĐHQGHN|UED",
  "Đại học Luật - ĐHQGHN|UL VNU-Law",
  "Đại học Y Dược - ĐHQGHN|UMP",
  "Đại học Việt Nhật - ĐHQGHN|VJU",
  "Đại học CMC|CMC",
  "Đại học VinUni|VinUniversity",
  "Đại học Sân khấu Điện ảnh Hà Nội|SKDA",
  "Đại học Mỹ thuật Công nghiệp|MTCN",
  "Đại học Công nghệ Giao thông vận tải|UTT",
  "Đại học Kinh doanh và Công nghệ Hà Nội|HUBT",
  "Đại học Công nghiệp Dệt May Hà Nội|HTU",
  "Đại học Lao động Xã hội|ULSA",
  "Đại học Y tế công cộng|HUPH",
  "Đại học Khoa học và Công nghệ Hà Nội|USTH",
  "Đại học Nguyễn Trãi|NTU",
  "Đại học Đông Đô|HDIU",
  "Đại học Sư phạm Nghệ thuật Trung ương|NUAE",
  "Đại học Công nghiệp Việt Hung|VIU",
  "Học viện Nông nghiệp Việt Nam|VNUA",
  "Học viện Tài chính|AOF",
  "Học viện Kỹ thuật Mật mã|KMA",
  "Học viện Kỹ thuật Quân sự|MTA",
  "Học viện Quân y|VMMU",
  "Học viện Cảnh sát nhân dân|CSND",
  "Học viện Phụ nữ Việt Nam|VWA",
  "Học viện Chính sách và Phát triển|APD",
  "Học viện Âm nhạc Quốc gia Việt Nam|VNAM",
  "Cao đẳng FPT Polytechnic Hà Nội|FPOLY",
  "Cao đẳng Du lịch Hà Nội|HTC",
  "Cao đẳng Công nghệ cao Hà Nội|HHT",
  "Đi làm|người đi làm",
  "Trường ngoài danh mục|khác"
].map((line,i)=>{
      const [value,codes]=line.split("|");
      return {value,label:value,zone:"campus-"+i,aliases:codes.split(" ")};
    }),
];
// Keep stored values and old labels valid for existing profiles and searches.
for(const item of SCHOOL_CAMPUSES){
 const old=item.label
 if(old.startsWith('Đại học ')&&!/^Đại học (Bách khoa Hà Nội|Kinh tế Quốc dân|Công nghiệp Hà Nội|Phenikaa)( |$)/.test(old)) item.label='Trường '+old
 if(item.value==='Đại học Kiến trúc')item.label='Trường Đại học Kiến trúc Hà Nội (HAU) – Trần Phú'
 if(item.value==='Đại học Mỏ Địa chất')item.label='Trường Đại học Mỏ – Địa chất'
 if(item.value==='Đại học FPT Hà Nội')item.label='Trường Đại học FPT – Hòa Lạc'
 if(old!==item.label)item.aliases.push(old)
 const display=item.label.replace(/ – (?!Địa chất)/g,', ')
 if(display!==item.label){item.aliases.push(item.label);item.label=display}
}
export const NO_SCHOOL = "Đi làm";
export const OTHER_SCHOOL = "Trường ngoài danh mục";
// Current provinces and centrally governed cities (Nghị quyết 202/2025/QH15).
export const HOMETOWNS = [
    "An Giang", "Bắc Ninh", "Cà Mau", "Cần Thơ", "Cao Bằng", "Đà Nẵng", "Đắk Lắk", "Điện Biên",
    "Đồng Nai", "Đồng Tháp", "Gia Lai", "Hà Nội", "Hà Tĩnh", "Hải Phòng", "Huế", "Hưng Yên",
    "Khánh Hòa", "Lai Châu", "Lâm Đồng", "Lạng Sơn", "Lào Cai", "Nghệ An", "Ninh Bình",
    "Phú Thọ", "Quảng Ngãi", "Quảng Ninh", "Quảng Trị", "Sơn La", "Tây Ninh", "Thái Nguyên",
    "Thanh Hóa", "Thành phố Hồ Chí Minh", "Tuyên Quang", "Vĩnh Long",
];
// Preserve these as distinct hometowns. Two former provinces can now share
// an administrative name without being the same hometown for the user.
export const FORMER_HOMETOWNS = [
    "Bà Rịa - Vũng Tàu", "Bạc Liêu", "Bắc Giang", "Bắc Kạn", "Bến Tre", "Bình Định", "Bình Dương",
    "Bình Phước", "Bình Thuận", "Đắk Nông", "Hà Giang", "Hà Nam", "Hải Dương", "Hậu Giang", "Hòa Bình",
    "Kiên Giang", "Kon Tum", "Long An", "Nam Định", "Ninh Thuận", "Phú Yên", "Quảng Bình", "Quảng Nam",
    "Sóc Trăng", "Thái Bình", "Thừa Thiên Huế", "Tiền Giang", "Trà Vinh", "Vĩnh Phúc", "Yên Bái",
];
HOMETOWNS.push(...FORMER_HOMETOWNS);
export function catalogKey(value) {
    return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("đ", "d")
        .trim().replace(/\s+/g, " ");
}
const schoolsByName = new Map(SCHOOL_CAMPUSES.flatMap((campus) => [campus.value, campus.label, ...campus.aliases].map((name) => [catalogKey(name), campus])));
const hometownsByName = new Map([...HOMETOWNS, ...FORMER_HOMETOWNS].map((name) => [catalogKey(name), name]));
for (const name of ["TP HCM", "TP. HCM", "TP.HCM", "HCM", "Hồ Chí Minh"]) {
    hometownsByName.set(catalogKey(name), "Thành phố Hồ Chí Minh");
}
export function schoolCampus(value) {
    return schoolsByName.get(catalogKey(value));
}
export function catalogSchool(value) {
    const key = catalogKey(value);
    if (!key)
        return "";
    if (key === "di lam" || key === "nguoi di lam")
        return NO_SCHOOL;
    if (key === catalogKey(OTHER_SCHOOL))
        return OTHER_SCHOOL;
    return schoolCampus(value)?.value;
}
export function catalogHometown(value) {
    const key = catalogKey(value);
    return key ? hometownsByName.get(key) : "";
}
