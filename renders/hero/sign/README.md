# Tiêu đề dựng thành biển chữ trước cửa tiệm

Ảnh ở đây thay cho ảnh `public/storepublish-office.png` ở phần mở đầu. Tiêu đề là hộp đèn thật trong cảnh, đúng phối cảnh, có bóng, có ánh hắt xuống bậc thềm. Đèn trong phòng đã giảm nhẹ để chữ nổi hơn.

Chủ trang ĐÃ DUYỆT kiểu này.

| Màn hình | Tiếng Việt | Tiếng Anh |
|---|---|---|
| Ngang | `sign-vi.webp` | `sign-en.webp` |
| Điện thoại, khung dọc (1144x1720) | `sign-vi-tall.webp` | `sign-en-tall.webp` |

Cách lắp (bản chạy thật nằm trong `xem-thu.html`, chép phần `.hero` là đủ):
- Bỏ dòng tiêu đề HTML đang nằm đè lên ảnh. Vẫn giữ một `<h1>` ẩn (kiểu `sr-only`) để máy tìm kiếm và trình đọc màn hình đọc được.
- Màn hình ngang: ảnh neo theo phần dưới để hai dòng chữ luôn nằm trong khung: `width: 100%; height: calc(100% + 3.87vw); object-fit: cover; object-position: 50% 100%`, khung ngoài `overflow: hidden`.
- Đoạn mô tả và hai nút ở góc DƯỚI BÊN TRÁI, rộng `min(372px, 34vw)`. Đặt bên phải sẽ đè lên chữ.
- Khung dọc (`max-width: 720px` hoặc `max-aspect-ratio: 1/1`): dùng ảnh `-tall` rộng hết màn hình, mô tả và nút nằm bên dưới ảnh.
- Đổi ngôn ngữ thì đổi ảnh.

Đã thử ở 1440x810, 1920x900, 820x1180 và 390x844: không tràn ngang, không lỗi.

Font tiêu đề chủ trang đã chọn: Mona Sans, đậm 700, độ rộng 115%, khoảng chữ -0.035em, khoảng từ 0.05em. Có trong `next/font/google` (`Mona_Sans`, `subsets: ["latin", "vietnamese"]`, `axes: ["wdth"]`), đã chạy thử `next build` trên bản sao của `main`: được.

Dựng lại: `python renders/hero/sign/sign.py vi|en|vi-tall|en-tall` (khoảng 3 phút một ảnh). Muốn đổi câu chữ thì sửa cả `letters.json` (vị trí từng chữ, đo từ trình duyệt).
