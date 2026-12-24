# Hero StorePublish: ghi chú

Trạng thái: 4 HÌNH DUYỆT (khung 8, 30, 48, 64), phòng chụp nền sáng. Chưa render cả đoạn 72 khung, đang chờ duyệt.

## Số đo
- Máy: 4 nhân CPU (Xeon 2.1 GHz), không có card đồ hoạ.
- Cỡ 1200x1200, 64 mẫu, khử nhiễu: khoảng 80 (từ 75 đến 82) giây một khung hình, cộng khoảng 7 giây cho hình UV.
- Cả 72 khung trên một máy như vậy: khoảng 105 phút.
- Icon thật: KHÔNG tải (mạng chặn `itunes.apple.com`). Mặt icon để xám #d9d9d9, ghép icon thật qua hình UV.

## Có gì trong thư mục
- `stills/008.webp`, `030.webp`, `048.webp`, `064.webp`: hình duyệt, nén không mất dữ liệu.
- `stills/uv/048.png`: bản đồ UV của khung 48.
- `contact.jpg`: bản nháp cỡ nhỏ của cả chuyển động, cách 2 khung một hình.
- `scene.py`: toàn bộ cảnh, dựng bằng code. `fonts/`: Hanken Grotesk, giấy phép OFL kèm theo.

## Hình UV
PNG 16-bit RGBA, giá trị tuyến tính, không khử răng cưa trên R, G, B:
- R = U, G = V, gốc ở góc trên bên trái của icon.
- B = (số thứ tự icon + 1) / 32. Số thứ tự: 0-11 là lưới, trái sang phải rồi trên xuống dưới; 12-15 là hàng dưới cùng, trái sang phải.
- A = phần mặt trước icon còn nhìn thấy trong điểm ảnh, đã trừ chỗ bị che.
- Từ khung 50, icon trôi tới mép trái/phải thì tan dần vào màu nền (để không bị mép ảnh cắt ngang); A đã nhân sẵn độ tan này.

Cách ghép, tính trong không gian tuyến tính: `kết quả = hình x (1 - A) + icon(U, V) x hình / #d9d9d9 x A`. Nhân với `hình / #d9d9d9` để icon giữ đúng sáng tối của đèn. Đã thử ghép hình đánh số lên cả 16 ô ở khung 48: đúng chiều, đúng số, khít mép.

## Lưu ý khi nén
WebP có mất dữ liệu (kể cả chất lượng 95) không giữ được đúng #f5f5f7: nền thành (246,245,248) và sàn bị vệt ô vuông rất nhạt. Hình ở đây là WebP không mất dữ liệu nên nền đúng tuyệt đối. Nếu lúc đưa lên web phải nén nhẹ hơn, nên kiểm lại mép hình.

## Điểm cần quyết
Khi điện thoại quay chính diện, nó đứng đúng trước chữ O nên hàng chữ đọc thành "ST▮RE". Với hàng chữ cao nửa điện thoại, đứng sau và nằm gọn trong khung vuông thì không tránh được. Cách xử lý:
1. Giữ nguyên, coi điện thoại là chữ O.
2. Tăng `WORD_HEIGHT` / đưa chữ lên cao để chữ ló trên đầu điện thoại (phải bỏ kiểu đứng trên sàn).
3. Để điện thoại lệch sang một bên, chữ nằm bên còn lại (chữ nhỏ hơn).

## Chạy
    pip install bpy pillow numpy fonttools brotli skia-pathops OpenEXR
    python renders/hero/scene.py --frames 0-71 --out <thư mục>

- Chia máy: mỗi máy nhận một khoảng `--frames` khác nhau.
- Đổi chữ hoặc font: sửa `WORD`, `FONT`, `FONT_AXES` ở đầu `scene.py`.
- Vị trí và giờ bay của từng icon: bảng `FLY`.
