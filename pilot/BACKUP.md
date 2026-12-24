# Sao lưu RoommateMatch

Vercel Cron gọi GET /api/backup lúc 20:15 UTC mỗi ngày (03:15 hôm sau tại Việt Nam, giờ thực tế có thể xê dịch). Cần CRON_SECRET, RM_BACKUP_KEY_V1 gồm 64 ký tự hex ngẫu nhiên, SUPABASE_DB_PASSWORD và BLOB_READ_WRITE_TOKEN thuộc kho private. Chỉ đặt các biến này trên máy chủ production. Không ghi khóa hay bản sao vào Git.

Bản sao ứng dụng lấy live_objects trong một câu truy vấn. Dữ liệu gồm tài khoản, thông tin xác thực, hồ sơ, album, báo cáo và thống kê. Loại bỏ phiên đăng nhập, thử thách tạm thời và phiên quản trị. Đây không phải bản sao toàn máy chủ PostgreSQL hoặc cấu hình Vercel.

- Supabase lưu tối đa 30 ngày trong rm_hanoi_v1.daily_v1. Cột payload là tệp nhị phân. Bảng riêng này không hiện trong mục sao lưu tự động của nhà cung cấp.
- Vercel Blob private lưu daily-v1/YYYY-MM-DD.enc. Không tự động xóa bản sao bên ngoài. Theo dõi dung lượng khi số ảnh tăng.
- Dữ liệu được nén gzip và mã hóa AES-256-GCM. Giữ một bản riêng của RM_BACKUP_KEY_V1 trong trình quản lý mật khẩu. Không đổi hoặc xóa khóa nếu chưa giữ lại khóa cũ.
- Nhật ký RM_DAILY_SQL_OK rồi RM_DAILY_PRIVATE_OK cho biết cả hai bước đã thành công. Nếu bước thứ hai lỗi, chạy lại Cron trong cùng ngày để gửi lại bản đã lưu. Không phụ thuộc Blob để đăng nhập.
- Để kiểm tra, tải tệp riêng tư về máy an toàn ngoài thư mục Git. Nạp biến môi trường RM_BACKUP_KEY_V1 bằng trình quản lý bí mật, chạy node check-backup.mjs /duong-dan/ban-sao.enc trong pilot. Không truyền khóa qua tham số.
- Khi cần phục hồi, dùng openBackup trong lib/daily.js để lấy rows gồm name, body, version. Nạp vào bảng thử nghiệm cùng cấu trúc trong môi trường tách biệt, đối chiếu tài khoản, album và đăng nhập. Sao lưu bản đang chạy, tạm dừng ghi và xử lý thay đổi mới trước khi chuyển dữ liệu. Không tự động ghi đè production.
