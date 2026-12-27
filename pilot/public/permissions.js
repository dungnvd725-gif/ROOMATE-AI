// One permission catalogue for the API and owner controls.
export const groups=[
 ['Báo cáo',[
  ['summary','Tổng quan, tăng trưởng và báo cáo chi tiết'],
  ['behavior','Phân tích hành vi chuyên sâu','summary'],
  ['traffic','Lượt truy cập'],
  ['archives','Xem bản sao báo cáo','summary']]],
 ['Dữ liệu thành viên',[
  ['members','Danh sách và thông tin thành viên'],
  ['history','Lịch sử hoạt động từng người','members'],
  ['pairs','Danh sách cặp ghép và mức tương thích','members'],
  ['flags','Báo cáo vi phạm','members'],
  ['audit','Lịch sử kiểm duyệt hồ sơ','members']]],
 ['Thao tác kiểm duyệt',[
  ['resolve','Đánh dấu đã xử lý vi phạm','flags'],
  ['hide','Ẩn hồ sơ','members'],['restore','Gỡ ẩn hồ sơ','members'],
  ['limit','Giới hạn lời mời','members'],['allow','Gỡ giới hạn lời mời','members'],
  ['lock','Khóa tài khoản','members'],['unlock','Mở khóa tài khoản','members']]],
 ['Xuất dữ liệu trong phạm vi được xem',[
  ['csv','Tải CSV'],['excel','Tải Excel'],['print','In hoặc lưu PDF từ trang quản trị']]]
]
export const rules=groups.flatMap(([,items])=>items)
export const keys=rules.map(([key])=>key)
export const views=['summary','members','pairs','behavior','flags','audit','summary','traffic','summary']
export function validRules(list){
 return Array.isArray(list)&&list.length===new Set(list).size&&list.every(k=>keys.includes(k))&&
  rules.every(([k,,parent])=>!parent||!list.includes(k)||list.includes(parent))&&
  (list.length===0||views.some(k=>list.includes(k)))
}
export function effective(entry){
 if(!entry)return []
 if(entry.permissions===undefined)return [...keys]
 return validRules(entry.permissions)?entry.permissions:[]
}
