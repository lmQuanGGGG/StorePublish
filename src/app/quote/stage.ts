// Đường đi của các khối ở cảnh bảng giá, theo tiến độ cuộn p (0 là lúc khung vừa dính, 1 là lúc nhả ra):
// khối Android rơi xuống → lăn đi, khối iOS lăn vào → hai khối hít vào nhau thành Combo → khối Pro rơi lên trên
// → bung ra cho thấy ruột → lùi máy, bốn bộ đứng thành hàng, mỗi bộ đúng trên cột chữ của nó.

import { mix, seg, smooth, track, type Span } from "../stage/timeline";
import { aim, both, spin, type Block, type Shot } from "./blocks";
import type { Quat, Vec3 } from "../gl/space";

/** Chỗ đứng của một bộ khối trên khung nhìn: điểm giữa chân bộ khối và bề rộng một khối, tính bằng px. */
export type Seat = { x: number; y: number; unit: number };

/** Khoảng hiện chữ của từng gói. */
export const TURNS: Span[] = [[0.02, 0.235], [0.255, 0.445], [0.475, 0.645], [0.675, 0.85]];
/** Giữa hai gói thì giá lật sang số kế tiếp ở mốc này. */
export const FLIPS: Span[] = [[0.2, 0.3], [0.43, 0.52], [0.64, 0.73]];
export const LINE_UP: Span = [0.85, 0.955];

const TURN = Math.PI / 2, PAIR = 0.506;

/** Khối vuông bo góc lăn trên sàn: đã lăn `turns` phần tư vòng tính từ chỗ đứng `x`, sang trái (-1) hoặc phải (1). */
export const roll = (x: number, way: -1 | 1, turns: number): { at: Vec3; turn: Quat } => {
  const whole = Math.floor(turns), angle = (turns - whole) * TURN, flat = 0.33, corner = 0.17;
  const c = Math.cos(angle), s = Math.sin(angle);
  return {
    at: [x + way * (whole + 0.5 - 0.5 * (c - s)), flat * (c + s) + corner, 0],
    turn: spin([0, 0, 1], -way * (whole * TURN + angle)),
  };
};
/** Rơi tự do rồi nảy nhẹ một cái: trả về độ cao còn lại (0 là chạm chỗ đứng). */
const drop = (p: number, [from, to]: Span, high: number) => {
  const t = seg(p, [from, to]), hop = seg(p, [to, to + (to - from) * 0.42]);
  return (1 - t * t) * high + 0.075 * 4 * hop * (1 - hop);
};

const pitch = track([[-0.15, 0.3], [0.09, 0.17], [0.2, 0.12], [0.63, 0.13], [0.74, 0.24], [0.84, 0.2], [0.95, 0.25]]);
const yaw = track([[-0.15, 0.7], [0.09, 0.3], [0.2, -0.24], [0.33, 0.22], [0.42, -0.12], [0.52, 0.06], [0.63, -0.1], [0.72, 0.04], [0.785, -0.74], [0.85, -0.12], [0.95, 0]]);

export function packs(p: number, width: number, height: number, seats: Seat[]): Shot {
  const narrow = width < height, line = smooth(seg(p, LINE_UP));
  // Điện thoại: chữ nằm ngay dưới sàn (.packs-turn trong quote.css), máy thấp thì sàn nhích lên cùng chữ.
  const low = narrow && height <= 572, floor = !narrow ? 0.84 : low ? 0.575 : 0.61, pile = !narrow ? 0.25 : low ? 0.19 : 0.225;
  // Bề rộng một khối (px) và mực sàn trong từng đoạn.
  const wide = (tall: number, across: number) => Math.min(height * tall, width * across);
  const unit = mix(track([[0.2, wide(low ? 0.35 : 0.4, 0.5)], [0.42, wide(low ? 0.35 : 0.4, 0.5)], [0.52, wide(0.35, 0.4)], [0.62, wide(0.35, 0.4)], [0.72, wide(pile, 0.31)]])(p), seats[3]?.unit ?? 100, line);
  const x = mix(width / 2, seats[3]?.x ?? width / 2, line), y = mix(height * floor, seats[3]?.y ?? height, line);
  const far = width / 2 / unit + 1, turns = Math.ceil(far), high = y / unit + 0.6;
  const blocks: Block[] = [];

  // Android: rơi xuống, lăn sang trái, lăn về rồi hít vào khối iOS.
  const away = smooth(seg(p, [0.2, 0.315])), again = smooth(seg(p, [0.42, 0.505])), snap = seg(p, [0.505, 0.528]) ** 2.4;
  const inside = Math.sin(Math.PI * seg(p, [0.735, 0.85])) ** 0.7 * 0.62 || 0;
  if (p < 0.2) {
    const t = seg(p, [-0.04, 0.06]), rock = seg(p, [0.06, 0.105]);
    blocks.push({
      kind: "android",
      at: [0, 0.5 + drop(p, [-0.04, 0.06], high), 0],
      turn: both(spin([0, 0, 1], Math.sin(rock * TURN * 4) * 0.05 * (1 - rock)), spin([0.5, 1, 0.35], (1 - t) ** 1.2 * 3.1)),
      on: smooth(seg(p, [0.1, 0.125])),
    });
  } else if (p < 0.42) blocks.push({ kind: "android", ...roll(0, -1, away * turns) });
  else {
    const gap = 0.36 * (1 - snap), rest = roll(-PAIR - gap, -1, (1 - again) * turns);
    blocks.push({ kind: "android", ...rest, open: inside });
  }

  // iOS: lăn từ phải vào giữa, sau đó nhường chỗ cho Android.
  const enter = smooth(seg(p, [0.215, 0.33])), aside = smooth(seg(p, [0.425, 0.5])), hit = seg(p, [0.528, 0.56]);
  if (p > 0.2) blocks.push({
    kind: "ios",
    ...(enter < 1 ? roll(0, 1, (1 - enter) * turns) : { at: [PAIR * aside + 0.05 * Math.sin(hit * Math.PI) * (1 - hit), 0.5, 0] as Vec3 }),
    on: smooth(seg(p, [0.335, 0.365])),
    open: inside,
  });

  // Khối chăm sóc của gói Pro rơi lên trên hai khối kia.
  if (p > 0.6) blocks.push({
    kind: "care",
    at: [0, 1.508 + drop(p, [0.615, 0.7], high), 0],
    turn: spin([0.12, 1, 0], (1 - seg(p, [0.615, 0.7])) * 3.4),
    on: smooth(seg(p, [0.705, 0.76])),
  });

  // Ba bộ còn lại rơi vào hàng.
  const join = (seat: Seat | undefined, from: number, kinds: Block["kind"][]) => {
    if (!seat || p < from) return;
    const span: Span = [from, from + 0.055], t = seg(p, span), up = drop(p, span, seat.y / unit + 1);
    kinds.forEach((kind, k) => blocks.push({
      kind,
      at: [(seat.x - x) / unit + (k - (kinds.length - 1) / 2) * PAIR * 2, 0.5 + up, 0],
      turn: spin([0.25, 1, 0.2], (1 - t) * (1.6 + from)),
    }));
  };
  join(seats[0], 0.865, ["android"]);
  join(seats[1], 0.88, ["ios"]);
  join(seats[2], 0.895, ["android", "ios"]);

  return { ...aim(width, height, unit, x, y, pitch(p), yaw(p)), blocks };
}
