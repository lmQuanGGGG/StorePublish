// Tư thế của máy báo giá do tay cuộn quyết định (CalcStage.tsx đặt), để cảnh lắp máy và máy thật ở cột phải khớp nhau từng điểm ảnh.

import type { Blocks } from "./blocks";

export const stand = {
  /** Máy quay đi vòng quanh máy một góc bằng này. */
  yaw: 0,
  /** Số tiền đã chạy lên được bao nhiêu phần: 0 là số không, 1 là đủ. */
  count: 1,
  /** Máy đã đứng vào chỗ: các khối đang chọn được phép rơi xuống. */
  ready: true,
  /** Còn đang ở giữa cảnh lắp thì máy thật khỏi vẽ cho nhẹ. */
  near: true,
  /** Bề ngang một khối trên máy thật (px); Machine.tsx ghi vào đây mỗi khi đổi cỡ hoặc đổi khối. */
  unit: 100,
  /** Chữ trên màn chấm khi số đã chạy được `share` phần. */
  read: (share: number): string => (share ? "0" : ""),
  said: "",
};

/** Viết số lên màn chấm. Cả trang dùng chung một bộ vẽ nên chữ đang hiện được nhớ ở đây; trả về true nếu chữ vừa đổi. */
export function tell(blocks: Blocks, text: string) {
  if (text === stand.said) return false;
  stand.said = text;
  blocks.say(text);
  return true;
}
