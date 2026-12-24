# Chuyển dữ liệu pilot sang Supabase PostgreSQL

Chạy trong thư mục pilot bằng Node 24 với các gói từ package.json. Chạy `node --test storage.test.mjs` và `node verify.mjs`. Kiểm thử hồ sơ dùng bộ nhớ tạm. Nếu đã đặt SUPABASE_DB_PASSWORD thì verify cũng kiểm tra kết nối chỉ đọc.

Mặc định ứng dụng vẫn dùng Blob. Khi chuyển, PostgreSQL lưu hai bản ghi riêng cho hồ sơ và báo cáo. Ảnh nén đi cùng hồ sơ, dưới 20.000 ký tự. Không cần bucket công khai. Mỗi thay đổi vẫn ghi lại toàn bộ danh sách thành viên với kiểm tra phiên bản. Cần tách bảng theo người dùng khi quy mô tăng.

1. Kiểm tra đúng dự án Supabase trong lib/database.js và đúng deployment Vercel. Chỉ đặt SUPABASE_DB_PASSWORD và BLOB_READ_WRITE_TOKEN ở môi trường máy chủ tin cậy. Không đưa bí mật hay tệp sao lưu vào Git. Dùng dự án riêng cho preview.
2. Chặn ghi từ mọi deployment cũ, kể cả tên miền phụ. Lưu bản sao riêng tư mới nhất của pilot-v1.json và pilot-v1.json.reports.json. Nếu Blob bị khóa và không có bản sao đáng tin cậy, dừng tại đây. Không khởi tạo danh sách rỗng.
3. Trên máy tin cậy, chạy `PILOT_STORAGE=blob node migrate.mjs --import-frozen` để đọc trực tiếp Blob. Nếu dùng sao lưu, thêm đường dẫn thư mục chứa cả hai tệp sau --import-frozen. Chỉ dùng [] cho báo cáo nếu đã xác minh chưa có báo cáo nào. Script tạo bảng trong giao dịch, kiểm tra từng bản ghi và dừng nếu bảng đã tồn tại. Không chạy trong build.
4. Đối chiếu số thành viên. Đặt PILOT_STORAGE=postgres cho Production và triển khai đúng bản đã kiểm thử. Giữ chặn ghi cho đến khi kiểm tra đăng nhập, ảnh cũ và báo cáo bằng tài khoản thử nghiệm. Sau khi mở lại, thử đổi ảnh trên Safari và Chrome, lưu rồi tải lại trang.
5. Trước khi có ghi mới có thể chuyển lại PILOT_STORAGE=blob nếu Blob còn hoạt động. Sau khi có ghi mới, giữ PostgreSQL làm nguồn chính, dừng ghi và sao lưu trước mọi thao tác khôi phục. Không chuyển về bản Blob cũ gây mất thay đổi.
