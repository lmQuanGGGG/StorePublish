# Tiêu đề dựng thành biển chữ trước cửa tiệm

`sign-vi.webp`, `sign-en.webp` (2896x2172): thay cho ảnh `public/storepublish-office.png` ở phần mở đầu. Tiêu đề là hộp đèn thật trong cảnh, đúng phối cảnh, có bóng, có ánh hắt xuống bậc thềm. Đèn trong phòng đã giảm nhẹ để chữ nổi hơn.

Cách lắp trên màn hình ngang:
- Bỏ dòng tiêu đề HTML đang nằm đè lên ảnh. Vẫn giữ một `<h1>` ẩn (kiểu `sr-only`) để máy tìm kiếm và trình đọc màn hình đọc được.
- Ảnh phủ kín khung, `object-fit: cover; object-position: 50% 70%` (với khung 16:9 thì thấy trọn biển hiệu phía trên và cả hai dòng chữ).
- Đoạn mô tả và hai nút đặt ở góc DƯỚI BÊN TRÁI, trên bụi cây tối, rộng tối đa khoảng 370px. Đặt bên phải sẽ đè lên chữ "nghiệp".
- Đổi ngôn ngữ thì đổi ảnh.

Chưa có: bản cho điện thoại cầm dọc. Khung dọc cắt mất hai đầu dòng chữ, nên tạm thời trên điện thoại giữ ảnh cũ và tiêu đề HTML.

Font tiêu đề chủ trang đã chọn: Mona Sans, đậm 700, độ rộng 115%, khoảng chữ -0.035em, khoảng từ 0.05em. Có trong `next/font/google` (`Mona_Sans`, `subsets: ["latin", "vietnamese"]`, `axes: ["wdth"]`), đã chạy thử `next build` trên bản sao của `main`: được.

Dựng lại: `python renders/hero/sign/sign.py vi|en` (khoảng 3 phút). Muốn đổi câu chữ thì sửa cả `letters.json` (vị trí từng chữ, đo từ trình duyệt).
