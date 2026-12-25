// Ảnh trên mặt thẻ dự án: mỗi dự án một góc bàn chụp nhỏ, icon thật là khối dày đứng giữa vài món đồ hợp với việc của app.
// Ảnh dựng bằng máy dò tia chạy trong trình duyệt, nằm trong thư mục cards/.

import type { Spot } from "./orb";
import { photos } from "./cards";

export type Face = { photo: readonly [small: string, large: string]; /** Chỗ của icon trong ảnh. */ spot: Spot };

/** Tra theo tên dự án trong data.ts. Dự án chưa có ảnh thì thẻ tự vẽ icon trên nền màu của nó. */
export const faces: Record<string, Face | undefined> = {
  "myFPT Next": { photo: photos.myfpt, spot: [0.524, 0.532, 0.336, -6] },
  "My VSP": { photo: photos.vsp, spot: [0.478, 0.555, 0.351, 2.3] },
  "lightbase.space": { photo: photos.lightbase, spot: [0.493, 0.332, 0.358, -14.8] },
  "FPTS EzTrade": { photo: photos.fpts, spot: [0.439, 0.602, 0.352, -3.8] },
  ZhaoXi: { photo: photos.zhaoxi, spot: [0.369, 0.533, 0.347, 0] },
  "ZhaoXi Partner": { photo: photos.partner, spot: [0.619, 0.549, 0.353, 0] },
  "Coco Drama": { photo: photos.coco, spot: [0.397, 0.563, 0.356, -0.6] },
  "NearU Secret": { photo: photos.nearu, spot: [0.5, 0.446, 0.35, 0] },
  "WeGo - An Toàn Về Nhà": { photo: photos.wego, spot: [0.435, 0.592, 0.36, -3.9] },
  "WeGo - Tài xế": { photo: photos.taixe, spot: [0.368, 0.6, 0.346, 3.2] },
  Hoantien24H: { photo: photos.hoantien, spot: [0.62, 0.547, 0.352, 0] },
  "Quada English": { photo: photos.quada, spot: [0.448, 0.583, 0.36, -4.7] },
  MilkManager: { photo: photos.milk, spot: [0.632, 0.571, 0.354, 0] },
  "Triệu Hỷ Media": { photo: photos.trieuhy, spot: [0.503, 0.471, 0.664, -1.4] },
  AutoFarm: { photo: photos.autofarm, spot: [0.381, 0.598, 0.346, 3.2] },
  CoCine: { photo: photos.cocine, spot: [0.567, 0.609, 0.361, 3.4] },
  "CoCine Audio": { photo: photos.audio, spot: [0.365, 0.574, 0.357, 0] },
};

/** Chỗ của icon trên thẻ tự vẽ, khớp với .orb-face img trong apps.css. */
export const PLAIN: Spot = [0.5, 0.5, 0.36, 0];

/** Chỗ từng icon đang lơ lửng trong đoạn phim điện thoại (khung 51, tính theo cạnh ảnh vuông), để thẻ nở ra từ đúng icon đó. */
export const floating: Record<string, Spot | undefined> = {
  "lightbase.space": [0.158, 0.186, 0.085, 5],
  "WeGo - An Toàn Về Nhà": [0.292, 0.082, 0.067, -3],
  "FPTS EzTrade": [0.707, 0.103, 0.069, 4],
  MilkManager: [0.846, 0.184, 0.084, -5],
  ZhaoXi: [0.076, 0.324, 0.1, -4],
  "Quada English": [0.268, 0.281, 0.075, 6],
  "My VSP": [0.737, 0.268, 0.073, -5],
  "Coco Drama": [0.927, 0.341, 0.101, 6],
  "CoCine Audio": [0.192, 0.412, 0.088, -6],
  CoCine: [0.323, 0.38, 0.068, 4],
  Hoantien24H: [0.672, 0.398, 0.068, -3],
  AutoFarm: [0.814, 0.41, 0.09, 6],
  "myFPT Next": [0.081, 0.783, 0.112, 5],
  "NearU Secret": [0.264, 0.865, 0.115, -7],
  "WeGo - Tài xế": [0.737, 0.826, 0.113, 5],
  "ZhaoXi Partner": [0.919, 0.8, 0.118, -4],
};
