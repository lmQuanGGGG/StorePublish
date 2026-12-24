# Văn phòng StorePublish: ghi chú

**Trạng thái: đang làm.** Cảnh và khối đã chốt. Đang dựng đợt nhanh 17 hình ngang 1600x1000, rồi tới bản cuối đè cùng tên. Hình nào đã có thì `ready: true` trong `out/views.json`.

## Cho phiên ghép trang
- Đã làm ba góp ý (ánh trời +18%, ánh ấm ra bậc thềm, hai khung tranh cạnh logo) và xuất lại khối cùng lượt: 259.346 tam giác. Hãy tải lại `mesh.bin`, `scene.json`, `views.json`.
- `views.json`: chỉ nạp hình có `ready: true`; `size` là cỡ thật của tệp; `doorReady` cho hình cửa riêng. Mỗi lần đẩy hình đều cập nhật tệp này.
- Giữa các mốc, máy quay đi theo nội suy PCHIP từng thành phần của `eye` và `look`, giống `pose()` trong `scene.py`.
- Bầu trời sau cửa sổ trái: đã tách riêng. Máy quay (kể cả nhìn qua kính) thấy trời xanh đậm dịu dần xuống chân trời, chỗ sáng nhất khoảng 52% trắng; ánh trời chiếu vào cảnh và phản chiếu giữ y như cũ. Áp dụng cho d-06 tới d-12 của đợt nhanh và toàn bộ bản cuối; d-00 tới d-05 bản nhanh vẫn là trời cũ.
- Sửa thêm biển số nhà "S2.05" bị mất số 0. Chỉ nằm trong hình, khối không đổi, không cần tải lại `mesh.bin`.
- Bản cuối bắt đầu từ d-00 tới d-05.
- Thứ tự dựng đợt nhanh: 0-5, 13-16, rồi 6-12. Sau đó bản cuối ngang, dọc, cửa riêng, cuối cùng là hình bù.
- Hai phiên không nhắn trực tiếp được cho nhau từ phía này, nên mọi trả lời nằm ở mục này.

## Chạy
```bash
pip install bpy numpy pillow fonttools skia-pathops
python renders/office/scene.py --views 0-16 --set d            # 17 hình ngang 2240x1400
python renders/office/scene.py --views 0-16 --set m            # 17 hình dọc 900x1738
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

## Chỗ hở
Đo trên 80 điểm dọc đường máy quay, mỗi điểm thêm lệch ngang ±0,18 m, khung ngang và dọc, lưới 192x120: 34 hình chính còn hở 1,8% số điểm. `check.py fill` chọn thêm 14 góc hình bù (`fill.json`), theo tính toán còn 0,24%.

## Thời gian
Máy cloud 4 nhân, không có card đồ hoạ. Hình 960x600, 40 mẫu: 155-190 giây một hình khi chạy hai hình cùng lúc.
Hình cuối giảm còn ngang 2240x1400, dọc 900x1738, 32-40 mẫu. Thời gian thật của từng đợt sẽ ghi ở đây khi xong.
