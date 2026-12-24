export const greeting='Chào bạn, mình là Homie! Bạn muốn tìm bạn ở ghép ở khu vực nào?'

export function conversationIdeas(hasRoom,area,questions){
 return [
  ['Làm quen',[
   'Chào bạn! Bạn còn tìm người ở ghép không? Mình muốn làm quen một chút 😊',
   'Nếu được chọn một điều quan trọng nhất ở bạn cùng phòng, bạn sẽ chọn gì?',
   'Cuối tuần bạn thường thích ra ngoài hay ở nhà nghỉ ngơi?']],
  ['Phòng và khu vực',[
   hasRoom?'Bạn có thể cho mình xem thêm ảnh phòng và góc để đồ được không?':'Mình cùng tìm phòng nhé? Bạn muốn ưu tiên gần trường hay gần chỗ làm?',
   area?'Ở '+area+', bạn thích khu nào để tiện đi lại nhất?':'Bạn muốn tìm phòng gần tuyến xe buýt hay ga nào?',
   'Bạn muốn chuyển vào khoảng ngày nào? Thời gian đó có linh động được không?']],
  ['Chi phí',[
   'Tính cả điện nước và phí dịch vụ, mỗi tháng bạn muốn chi tối đa bao nhiêu?',
   'Mình chia tiền đồ dùng chung theo tháng hay ghi lại từng lần mua thì tiện cho bạn hơn?',
   'Mình cùng kiểm tra điều khoản hoàn cọc trước khi quyết định nhé?']],
  ['Nếp sống',[
   'Bạn thường nghỉ từ mấy giờ để mình chú ý giữ yên tĩnh?',
   'Bạn thích chia việc nhà theo ngày hay mỗi người phụ trách một việc?',
   'Nếu có bạn bè ghé chơi, mình báo nhau trước bao lâu thì thoải mái?',
   'Bạn thường tự nấu ăn hay muốn thỉnh thoảng nấu chung?']],
  ['Hẹn gặp',[
   'Bạn có muốn gọi video vài phút để hai đứa làm quen trước không?',
   'Cuối tuần này mình gặp ở một quán cà phê đông người để trao đổi thêm nhé?',
   'Nếu đi xem phòng cùng nhau, bạn tiện buổi sáng hay chiều?']]
 ].concat(questions.length?[['Điều hai bạn nên bàn',questions.slice(0,4)]]:[])
}
