# Văn phòng StorePublish: ghi chú

**Trạng thái: XONG.** Đủ 60 hình (17 ngang, 17 dọc, 2 mở màn, 24 hình bù), tất cả `ready: true` trong `out/views.json`. Không còn gì đang chạy.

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
- XONG bản cuối ngang d-00..16, 2240x1400, 36 mẫu: 124 phút cả bộ (700-952 giây một hình, chạy hai hình cùng lúc). Đã xem từng hình. So với bản nhanh đã duyệt: không xê dịch điểm nào, độ sáng chênh dưới 2/255, chỉ khác trời sau cửa sổ trái, biển số "S2.05", chữ trên poster và độ nét.
- XONG fill-15..21, 1280x800, 32 mẫu: 18 phút cả bộ (234-285 giây một hình, chạy hai hình cùng lúc). Đúng bảy góc và đúng thứ tự đã đặt. Đã xem từng hình: không lấm tấm hạt sáng; chữ "digital" trên poster đủ chữ g ở fill-15, còn ở fill-16 và fill-19 poster ở xa nên dòng chữ nhỏ mờ, đừng lấy hai hình này làm nguồn chính cho mặt poster. `mesh.bin`, `scene.json` không đổi.
- ĐỔI TÊN: hai hình bù góc rộng 118 độ (trước là fill-15, fill-16, đẩy lúc 02:42 và 02:44 UTC) nay là fill-22 và fill-23, nhường số 15..21 cho bảy góc phiên kia đặt. Nếu đã tải hai tệp cũ, hãy tải lại cả `views.json` và hình. Hai hình này che mép khung dọc ở khung đầu tiên (p 0) và dải trần ở cửa phòng họp (p khoảng 0,76). Khung ngang gần như không cần hai hình này, nên bản máy tính có thể bỏ qua. `mesh.bin` và `scene.json` không đổi.
- Hình ngang nay lớn hơn màn hình của nhiều máy: nên bật mipmap và lọc dị hướng cho ảnh chiếu, nếu không chữ nhỏ và gáy sách có thể lấp lánh khi cuộn.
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
python renders/office/export.py views                          # chỉ views.json, giữ nguyên khối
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
`check.py mix` chiếu hình ngang (bản cuối) và 17 hình bù (chưa có fill-15..21) lên khối đã xuất, tại 4 góc nằm giữa hai mốc, so với hình Cycles dựng thật ở đúng góc đó. Ảnh ghép `preview/check-*.webp`: trái là chiếu, giữa là thật, phải là sai khác nhân 4, hồng là chỗ hở.

| p | hở khi chưa có hình bù | hở hiện nay | lệch trung vị | lệch trung bình | điểm lệch quá 24/255 |
|---|---|---|---|---|---|
| 0,2425 | 1,11% | 0,36% | 1,33 | 4,61 | 3,47% |
| 0,41 | 2,80% | 0,41% | 1,02 | 4,04 | 3,60% |
| 0,575 | 3,46% | 0,19% | 1,13 | 2,86 | 1,52% |
| 0,79 | 1,45% | 0,09% | 1,42 | 3,40 | 2,26% |

Khối và hình trùng nhau: sai khác nằm ở viền nét, ở cây và phố sau cửa sổ, ở mặt bóng nhìn từ góc khác. So với lúc đo bằng bản nhanh, góc 0,41 và 0,575 lệch thêm chút ở viền (3,28% lên 3,60%, 1,08% lên 1,52%): hình đối chứng chỉ 960x600 nên mềm hơn bản cuối; thu nhỏ hình cuối trước khi so chỉ kéo lại được một phần. Không có xê dịch.

## Chỗ hở
Đo dọc đường máy quay, mỗi điểm thêm lệch ngang ±0,18 m, khung ngang và dọc, lưới 192x120. Chỉ có 34 hình chính: hở 1,8% (đo đủ 80 điểm). Có thêm 24 hình bù và 2 hình mở màn: hở 0,11%, chỗ nhiều nhất 0,61% (đo đủ 80 điểm); trước khi có fill-15..21 là 0,18% và 0,98%. Lần đo 20 điểm trước đó đã bỏ sót mép khung dọc ở p 0 (tới 3,09% khi máy lệch ngang), nay đã che bằng fill-22. Phần còn lại là khe lá cây và gầm bàn.

## Thời gian
Máy cloud 4 nhân, không có card đồ hoạ. Hình 960x600, 40 mẫu: 155-190 giây một hình khi chạy hai hình cùng lúc.
Hình cuối giảm còn ngang 2240x1400, dọc 900x1738, 32-40 mẫu. Đợt nhanh 1600x1000, 32 mẫu: 340-480 giây một hình khi chạy hai hình cùng lúc, cả đợt 69 phút. 

| Bộ | Cỡ | Mẫu | Thời gian cả bộ | Một hình |
|---|---|---|---|---|
| d-00..16 | 2240x1400 | 36 | 124 phút | 700-952 giây |
| m-00..16 | 900x1738 | 36 | 62 phút | 307-485 giây |
| o-00, o-01 | 1440x1800 | 36 | 11 phút | 596 và 634 giây |
| fill-00..14 | 1280x800 | 32 | 31 phút | 181-258 giây |
| fill-15..21 | 1280x800 | 32 | 18 phút | 234-285 giây |
| fill-22, 23 | 1280x800 | 32 | 5 phút rưỡi | 204 và 319 giây |

Tổng bản cuối khoảng 4 giờ 10 phút, cộng đợt nhanh 69 phút.

## Chỗ chưa ưng
- Phòng họp tối hơn khu làm việc một chút. Đã thử tăng đèn rồi rút lại để giữ đúng ánh sáng đã duyệt; muốn sáng hơn phải dựng lại các hình thấy phòng họp.
- Mặt bóng (sàn, tivi, kính) đổi phản chiếu nhẹ khi chuyển từ hình này sang hình kế, vì phản chiếu nằm sẵn trong hình.
- Khe lá cây còn hở li ti khi máy đi sát chậu cây.
