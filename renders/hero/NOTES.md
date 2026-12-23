# Hero StorePublish: ghi chú

Trạng thái: HÌNH THÔ (960x540, 40 mẫu) để xem sớm, chưa phải bản chốt.

- Dựng bằng Blender 5.3.1 (`bpy`), Cycles CPU, khử nhiễu OpenImageDenoise.
- Máy render: 4 nhân CPU (Xeon 2.1 GHz). Thời gian khung 1600x900: sẽ đo ở lượt hình đủ cỡ.
- Icon ứng dụng: CHƯA tải được, mạng chặn `itunes.apple.com`. Đang là ô màu trơn. Thay file `icons/00.png` tới `icons/12.png` (512x512) theo đúng thứ tự mã app trong bản giao việc rồi render lại là xong.
- Đổi chữ khổng lồ: sửa `FONT` và `FONT_AXES` ở đầu `scene.py`. Đang dùng Archivo, độ rộng 125, độ đậm 690 (giấy phép trong `fonts/OFL.txt`).

Chạy:

    pip install bpy pillow numpy fonttools brotli
    python renders/hero/scene.py --frames 0-225 --orient land --size 1600x900 --samples 64 --out <thư mục>
    python renders/hero/scene.py --frames 0-225 --orient port --size 720x1280 --samples 64 --out <thư mục>

Chia máy: mỗi máy nhận một khoảng `--frames` khác nhau, hình ra giống hệt.
