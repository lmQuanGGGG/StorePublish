# Văn phòng StorePublish: ghi chú

**Trạng thái: đang làm.** Cảnh và khối đã chốt. Bộ dọc, hình mở màn, hình bù đã xong; đang dựng nốt bản cuối ngang 2240x1400 đè cùng tên. Hình nào đã có thì `ready: true` trong `out/views.json`.

## Cho phiên ghép trang
- Đã làm ba góp ý (ánh trời +18%, ánh ấm ra bậc thềm, hai khung tranh cạnh logo) và xuất lại khối cùng lượt: 259.346 tam giác. Hãy tải lại `mesh.bin`, `scene.json`, `views.json`.
- `views.json`: chỉ nạp hình có `ready: true`; `size` là cỡ thật của tệp; `doorReady` cho hình cửa riêng. Mỗi lần đẩy hình đều cập nhật tệp này.
- Giữa các mốc, máy quay đi theo nội suy PCHIP từng thành phần của `eye` và `look`, giống `pose()` trong `scene.py`.
- Bầu trời sau cửa sổ trái: đã tách riêng. Máy quay (kể cả nhìn qua kính) thấy trời xanh đậm dịu dần xuống chân trời, chỗ sáng nhất khoảng 52% trắng; ánh trời chiếu vào cảnh và phản chiếu giữ y như cũ. Áp dụng cho d-06 tới d-12 của đợt nhanh và toàn bộ bản cuối; d-00 tới d-05 bản nhanh vẫn là trời cũ.
- Sửa thêm biển số nhà "S2.05" bị mất số 0. Chỉ nằm trong hình, khối không đổi, không cần tải lại `mesh.bin`.
- Đợt nhanh 17 hình ngang 1600x1000 đã đủ và đã duyệt (69 phút).
- Set `o` (hai hình mở màn khung dọc, 1440x1800, fovX 50): đã thêm vào cuối `views.json`, `p` để null. Mục cũ, `mesh.bin`, `scene.json` không đổi. Đã xem nháp cả hai góc: biển tiệm nằm trọn khung, sân và bậc thềm trống, cửa ẩn.
- Thứ tự mới: bộ dọc m-00..16 cỡ cuối 900x1738, o-00 và o-01, hình bù fill-00..14, rồi bản cuối ngang d-00..16 đè cùng tên. Bỏ hình cửa riêng, trang tự tô cửa.
- Cảnh, khối, ánh sáng, độ phơi sáng, đường máy quay giữ y như đợt nhanh đã duyệt. Ghi chú trước đó về việc tăng đèn phòng họp đã rút lại, chưa hình nào dùng tới. Khác biệt duy nhất so với d-00..05 và d-13..16 bản nhanh: trời sau cửa sổ trái, biển số "S2.05" và chữ "digital" trên poster.
- Có thêm fill-14 ngoài 14 hình bù đã định (tường phòng họp không nhìn xuyên kính), nằm cuối danh sách trong `views.json`.
- XONG bộ dọc m-00..16, 900x1738, 36 mẫu: 62 phút cả bộ (307-485 giây một hình, chạy hai hình cùng lúc).
- XONG o-00 và o-01, 1440x1800, 36 mẫu: 11 phút (596 và 634 giây).
- XONG fill-00..14, 1280x800, 32 mẫu: 31 phút (181-258 giây một hình).
- Quy tắc kính bên dưới đã thử trong `check.py` (hàm `crosses`, trọng số nhân 0,0001 khi hình nhìn qua kính thừa, và tiếp tục tìm hình xa hơn cho điểm đó): tường trái phòng họp ở p 0,79 sạch hẳn, điểm lệch quá 24/255 giảm từ 7,41% xuống 2,01%. Nên áp dụng trong trang.
- Bản cuối ngang 2240x1400, 36 mẫu: d-00..05 và d-13..16 đã đẩy (67 phút, 700-952 giây một hình, chạy hai hình cùng lúc), đã xem từng hình. Đang chạy tiếp d-06..12; trong lúc chờ, 7 hình này là bản nhanh 1600x1000 và vẫn khớp khối.
- Đính chính: chữ "digital" trên poster vẫn thiếu chữ "g" trong m-10..12 vừa đẩy (chưa sửa tận gốc). Nay đã sửa và đẩy lại m-10, m-11, m-12, chỉ thay mặt poster; hãy tải lại 3 tệp này. Khối không đổi. Đã kiểm 207 chữ của cả ba phông, không còn chữ nào hỏng.
- Khi trộn hình: nếu đường từ mắt của một hình tới điểm đang vẽ đi xuyên một tấm `glass` mà đường từ máy quay của trang thì không, hãy giảm mạnh trọng số hình đó. Nếu không, tường trái phòng họp ở p khoảng 0,79 dính bóng mờ của cánh cửa kính (thấy rõ trong `preview/check-790.webp`). Hình bù số 14 chụp chỗ này không qua kính.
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

## Tự kiểm
`check.py mix` chiếu hình ngang (đợt nhanh) và hình bù lên khối đã xuất, tại 4 góc nằm giữa hai mốc, so với hình Cycles dựng thật ở đúng góc đó. Ảnh ghép `preview/check-*.webp`: trái là chiếu, giữa là thật, phải là sai khác nhân 4, hồng là chỗ hở.

| p | hở khi chưa có hình bù | hở hiện nay | lệch trung vị | lệch trung bình | điểm lệch quá 24/255 |
|---|---|---|---|---|---|
| 0,2425 | 1,11% | 0,40% | 1,36 | 5,17 | 3,96% |
| 0,41 | 2,80% | 0,41% | 1,05 | 3,86 | 3,28% |
| 0,575 | 3,46% | 0,19% | 1,13 | 2,59 | 1,08% |
| 0,79 | 1,45% | 0,10% | 1,33 | 3,00 | 2,01% |

Khối và hình trùng nhau: sai khác nằm ở viền nét, ở cây và phố sau cửa sổ (d-03..05 bản nhanh còn trời cũ), ở mặt bóng nhìn từ góc khác. Các góc 0,2425; 0,41; 0,575 sẽ đo lại khi có bản cuối ngang.

## Chỗ hở
Đo dọc đường máy quay, mỗi điểm thêm lệch ngang ±0,18 m, khung ngang và dọc, lưới 192x120. Chỉ có 34 hình chính: hở 1,8% (đo đủ 80 điểm). Có thêm 15 hình bù và 2 hình mở màn: hở 0,23%, chỗ nhiều nhất 1,01% (đo 20 trong 80 điểm, cách đều). Phần còn lại là khe lá cây và gầm bàn.

## Thời gian
Máy cloud 4 nhân, không có card đồ hoạ. Hình 960x600, 40 mẫu: 155-190 giây một hình khi chạy hai hình cùng lúc.
Hình cuối giảm còn ngang 2240x1400, dọc 900x1738, 32-40 mẫu. Đợt nhanh 1600x1000, 32 mẫu: 340-480 giây một hình khi chạy hai hình cùng lúc, cả đợt 69 phút. Thời gian bản cuối sẽ ghi ở đây khi xong.
