# Hero StorePublish: ghi chú

Trạng thái: ĐÃ DỰNG XONG đoạn nền sáng, 123 khung cỡ 1200x1200.

## Khung đã có (`frames/`)
- Khung chẵn 000 đến 070: 36 tấm.
- Khung lẻ 009 đến 067: 30 tấm.
- Nửa khung 008_5 đến 047_5 (40 tấm) và 051_5 đến 067_5 (17 tấm), mỗi khung một tấm. `008_5.webp` là khung 8,5.
- Không có: khung lẻ 001 đến 007, 069, 071 và nửa khung 048_5 đến 050_5 (cố ý bỏ, chỗ đó chuyển động chậm).
- `frames/uv/`: 106 bản đồ UV cho mọi khung từ 014 đến 068 kể trên. Khung ngoài khoảng này không thấy icon nào nên không có tệp.

Định dạng: ảnh là WebP không mất dữ liệu, không hạt. Riêng 12 khung chẵn 000 đến 022 là WebP chất lượng 92 (dựng trước khi đổi yêu cầu). UV là WebP 8-bit không mất dữ liệu.
Dung lượng: ảnh 29 MB, UV 3 MB. Vượt mức 12 MB dự tính ban đầu, vì chuyển sang loại không mất dữ liệu và thêm 57 nửa khung.

## Số đo
- Máy: 4 nhân CPU (Xeon 2.1 GHz), không có card đồ hoạ. 64 mẫu, ngưỡng nhiễu 0,02, khử nhiễu.
- Ảnh: khoảng 65 giây một khung (từ 56 đến 105; các khung lâu là lúc máy phải dựng UV song song).
- UV: khoảng 5 đến 11 giây một khung khi chạy một mình, 8 đến 25 giây khi chạy song song với ảnh.
- Tổng thời gian máy cho 123 ảnh: khoảng 140 phút.
- Icon thật: KHÔNG tải (mạng chặn `itunes.apple.com`). Mặt icon để xám #d9d9d9, ghép icon thật qua hình UV.

## Sự cố và chỗ cần để ý
- Việc dựng không bị chết giữa chừng. Tôi có khởi động lại vài lần để đổi cách xuất tệp và thứ tự khung.
- 7 tệp (025, 032, 033, 040, 041, 048, 064) từng bị đẩy lên lúc đang ghi dở, thành 0 byte. Đã đẩy lại đủ. Giờ tệp được ghi dưới tên tạm rồi mới đổi tên, và mọi tệp đều được mở thử trước khi commit.
- Khung 15 đến 21: ánh đèn quét qua mặt kính nên màn hình hơi xám trong chốc lát. Đây là phản chiếu thật của đèn, không phải lỗi.
- Điện thoại đứng thay chữ O khi quay chính diện (đã chốt giữ như vậy).

## Có gì khác trong thư mục
- `stills/`: 4 hình duyệt cũ, TRƯỚC khi sửa đồng hồ 9:41 và logo SP. Dùng `frames/`, đừng dùng `stills/`.
- `contact.jpg`: toàn bộ khung chẵn thu nhỏ, lấy từ `frames/`.
- `scene.py`: toàn bộ cảnh, dựng bằng code. `fonts/`: Hanken Grotesk, giấy phép OFL kèm theo.

## Hình UV
`frames/uv/*.webp` là RGBA 8-bit, `stills/uv/048.png` là 16-bit. Cùng quy ước, giá trị tuyến tính, không khử răng cưa trên R, G, B:
- R = U, G = V, gốc ở góc trên bên trái của icon.
- B = (số thứ tự icon + 1) / 32. Số thứ tự: 0-11 là lưới, trái sang phải rồi trên xuống dưới; 12-15 là hàng dưới cùng, trái sang phải.
- A = phần mặt trước icon còn nhìn thấy trong điểm ảnh, đã trừ chỗ bị che.
- Từ khung 50, icon trôi tới mép trái/phải thì tan dần vào màu nền (để không bị mép ảnh cắt ngang); A đã nhân sẵn độ tan này.

Cách ghép, tính trong không gian tuyến tính: `kết quả = hình x (1 - A) + icon(U, V) x hình / #d9d9d9 x A`. Nhân với `hình / #d9d9d9` để icon giữ đúng sáng tối của đèn. Đã thử ghép hình đánh số lên cả 16 ô ở khung 48: đúng chiều, đúng số, khít mép.

## Lưu ý khi nén
WebP có mất dữ liệu (kể cả chất lượng 95) không giữ được đúng #f5f5f7: nền thành (246,245,248) và sàn bị vệt ô vuông rất nhạt. Các khung không mất dữ liệu có nền đúng tuyệt đối. Nếu lúc đưa lên web phải nén nhẹ hơn, nên kiểm lại mép hình.

## Chạy
    pip install bpy pillow numpy fonttools brotli skia-pathops OpenEXR
    python renders/hero/scene.py --frames 0-70:2,9-67:2,8.5-47.5:1,51.5-67.5:1 --out renders/hero/frames --uv yes --uvext webp --resume

- `--resume`: bỏ qua khung đã có. Nửa khung ghi dạng số thập phân, ví dụ `8.5-21.5:1`.
- Chia máy: mỗi máy nhận một khoảng `--frames` khác nhau.
- Đổi chữ hoặc font: sửa `WORD`, `FONT`, `FONT_AXES` ở đầu `scene.py`.
- Vị trí và giờ bay của từng icon: bảng `FLY`.
