// Stable names for optional search preferences. Never store an address.
export const zones=[
 ['Dịch Vọng','Mai Dịch','Yên Hòa','Trung Hòa','Xuân Thủy','Nghĩa Tân'],
 ['Văn Quán','Nguyễn Khuyến','Trần Phú','Mộ Lao','Dương Nội','La Khê','Phú La','Văn Phú'],
 ['Nguyễn Trãi','Khương Đình','Nhân Chính','Thanh Xuân Bắc'],
 ['Láng Hạ','Chùa Láng','Thái Hà','Ô Chợ Dừa'],
 ['Bách Khoa','Bạch Mai','Minh Khai','Đồng Tâm'],
 ['Mỹ Đình','Mễ Trì','Phú Đô','Trung Văn'],
 ['Cổ Nhuế','Xuân Đỉnh','Phú Diễn','Đức Thắng'],
 ['Quảng An','Nhật Tân','Xuân La','Thụy Khuê'],
 ['Ngọc Lâm','Bồ Đề','Sài Đồng','Việt Hưng'],
 ['Định Công','Linh Đàm','Hoàng Liệt','Giáp Bát'],
 ['Kim Mã','Ngọc Khánh','Đội Cấn','Trúc Bạch'],
 ['Hàng Bài','Phúc Tân','Tràng Tiền'],
 ['Trâu Quỳ','Đa Tốn','Bát Tràng'],['An Khánh','Di Trạch','Vân Canh'],
 ['Văn Điển','Tân Triều','Tả Thanh Oai'],['Cổ Loa','Vĩnh Ngọc','Kim Chung'],
 ['Hòa Lạc','Thạch Hòa','Tân Xã'],['Xuân Khanh','Trung Sơn Trầm'],['Phù Lỗ','Nội Bài'],[]
]
export const zoneOf=name=>zones.findIndex(row=>row.includes(name))
