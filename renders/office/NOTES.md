# Văn phòng StorePublish: ghi chú

**Trạng thái: đang làm.** Cảnh, khối xuất ra và bộ tự kiểm đã có; hình cuối cỡ lớn chưa dựng.

## Chạy
```bash
pip install bpy numpy pillow fonttools skia-pathops
python renders/office/scene.py --views 0-16 --set d            # 17 hình ngang 2560x1600
python renders/office/scene.py --views 0-16 --set m            # 17 hình dọc 1040x2008
python renders/office/scene.py --views 0-5 --set d --scale .3 --samples 20   # nháp
python renders/office/export.py                                # mesh.bin, scene.json, views.json
python renders/office/check.py mix .24 .43 .72                 # tự kiểm góc nằm giữa hai mốc
python renders/office/check.py holes                           # đo phần hở
```
Chia việc: mỗi hình chỉ phụ thuộc số thứ tự, nên mỗi máy lấy một khoảng `--views`. `--threads` để giới hạn số luồng.

## Chất liệu, mô hình
Không tải mô hình, HDRI hay ảnh chất liệu nào: chủ trang đã dặn "dựng hết bằng code". Gỗ, đá, vải, vỏ cây, bầu trời đều là node trong `kit.py`. Vì vậy không dùng Poly Haven hay ambientCG, và cũng không cài bộ skill Blender bên ngoài.
Phông chữ (giấy phép OFL, kèm trong `fonts/`): Montserrat từ npm `@fontsource/montserrat`, Caveat (chữ viết tay trên bảng trắng) từ npm `@fontsource/caveat`.
Logo SP lấy đúng nét đã đồ trong `renders/hero/scene.py`. Màn hình máy tính không có logo hãng nào.

## Cách xuất khối
- `scene.json` có nhãn `static`, `glass`, `door-l`, `door-r`, `tv`, thêm `sky` (vòm xa để hứng hình bầu trời, không có trong cảnh dựng).
- Nét vẽ dán sát mặt (dòng chữ nhỏ, chữ poster, sơ đồ trên bảng, logo trên tivi) mỏng dưới 4 mm nên chỉ có trong hình, không xuất khối.
- Đường máy quay giữa các mốc: nội suy PCHIP theo p, hàm `pose()` trong `scene.py`; các mốc ghi trong `views.json`.

## Thời gian
Máy cloud 4 nhân, không có card đồ hoạ. Hình duyệt 960x600, 40 mẫu: khoảng 155-190 giây một hình khi chạy hai hình cùng lúc.
Suy ra hình cuối 48 mẫu: khoảng 12 phút một hình ngang, 6 phút một hình dọc, cả bộ 34 hình khoảng 5 giờ, **quá mức 2,5 giờ**. Máy khác có thể dựng giúp một phần theo cách chia việc ở trên.
