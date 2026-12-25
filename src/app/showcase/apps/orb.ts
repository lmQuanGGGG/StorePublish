// Hình học của vòng thẻ dự án (PublishedApps.tsx). Thẻ nào cũng đứng thẳng, quay mặt về người xem, xếp quanh một vòng tròn lớn:
// chỗ chính to nhất và nằm trên cùng, càng xa chỗ chính càng nhỏ. Màn hình ngang thì chỗ chính ở bên phải vòng, chữ đứng cạnh;
// màn hình đứng thì chỗ chính ở đáy vòng, chữ nằm bên dưới.

import { clamp01, mix, smooth } from "../../stage/timeline";

/** Bề cao so với bề ngang của thẻ. */
export const RATIO = 3 / 4;
/** Thẻ ở xa nhất chỉ còn chừng này so với thẻ chính. */
const LEAST = 0.07;
/** Giữa hai nấc, từ chính giữa ra mỗi bên chừng này nấc là khúc thẻ sau lướt phủ lên thẻ trước. Vòng nghỉ lệch tối đa 0,11 nấc nên khúc này không chạm tới lúc nghỉ. */
const COVER = 0.36;
const TAU = Math.PI * 2;

export type Pose = { x: number; y: number; scale: number; turn: number };
/** Chỗ của icon trong một tấm hình: tâm và bề rộng theo phần của bề ngang, bề cao tấm hình; độ nghiêng theo chiều kim đồng hồ. */
export type Spot = readonly [x: number, y: number, size: number, turn: number];

export type Layout = {
  upright: boolean;
  /** Bề ngang thẻ chính, tâm vòng và bán kính vòng, tính bằng px từ góc trên bên trái khung. */
  card: number;
  x: number;
  y: number;
  radius: number;
  /** Cột chữ của thẻ chính: mép trái, bề ngang; `y` là đường giữa cột khi màn hình ngang, mép trên khi màn hình đứng. */
  info: { x: number; y: number; width: number };
  /** Câu dẫn đứng riêng ở bên trái vòng; không đủ chỗ thì nằm gọn dưới tiêu đề. */
  side: { x: number; width: number } | null;
  /** Màn hình đứng còn đủ chỗ cho câu dẫn ở mép dưới. */
  foot: boolean;
};

const between = (low: number, value: number, high: number) => Math.min(high, Math.max(low, value));

/** Xếp vòng, tiêu đề và cột chữ vừa khung nhìn; `bar` là chiều cao thanh menu che ở trên cùng. */
export function layOut(width: number, height: number, bar: number): Layout {
  const tall = height - bar, edge = between(20, width * 0.044, 72);
  if (width < tall) {
    const words = between(156, width * 0.27, 210), foot = tall >= 560;
    const room = tall - words - (foot ? 94 : 44), wide = Math.min(width, room, 640);
    const card = wide * 0.72, radius = wide * 0.35;
    const y = bar + 14 + (room - wide) * 0.42 + card * LEAST * RATIO * 0.5 + radius;
    const line = Math.min(width - edge * 2, 460);
    return { upright: true, card, x: width / 2, y, radius, info: { x: (width - line) / 2, y: y + radius + card * RATIO * 0.5 + 16, width: line }, side: null, foot };
  }
  const gap = between(18, width * 0.024, 56), words = between(206, width * 0.19, 420);
  const card = Math.min(tall * 0.5, width * 0.285, (width - edge * 2 - gap - words) / 1.925), radius = card * 0.695, ring = card * 1.925;
  const spare = width - edge * 2 - ring - gap - words, aside = spare >= 176 + gap ? Math.min(Math.max(250, width * 0.12), spare - gap) : 0;
  const start = Math.max(edge, (width - ring - gap - words - (aside && aside + gap)) / 2), x = start + (aside && aside + gap) + card * 0.73, y = bar + tall / 2;
  return { upright: false, card, x, y, radius, info: { x: x + radius + card / 2 + gap, y, width: words }, side: aside ? { x: start, width: aside } : null, foot: false };
}

/** Đưa khoảng cách tới thẻ chính về phía gần hơn của vòng: -count/2 tới count/2. */
export const nearest = (away: number, count: number) => away - Math.round(away / count) * count;

/** Chỗ đứng trên vòng của tấm thẻ cách thẻ chính `away` nấc (số lẻ khi vòng đang xoay). */
export function poseOf(away: number, count: number, { upright, x, y, radius }: Layout): Pose {
  const angle = (away * TAU) / count, near = 1 - Math.abs(angle) / Math.PI;
  const scale = LEAST + (1 - LEAST) * near ** (upright ? 1.7 : 1.06), side = Math.sin(angle) * radius, front = Math.cos(angle) * radius;
  return upright ? { x: x + side, y: y + front, scale, turn: 0 } : { x: x + front, y: y - side, scale, turn: 0 };
}

/**
 * Hai thẻ to nhất chồng lên nhau gần hết. Đổi thứ tự trên dưới của chúng trong một khung hình thì nhìn như giật, nên giữa hai nấc thẻ sau (`next`)
 * nằm hẳn lên trên nhưng bị cắt mép đi trước: `cut` px (trên thẻ chưa thu nhỏ) giảm dần từ đúng chỗ thẻ trước đang che xuống dưới 0, vừa đủ chừa bóng đổ.
 */
export function covering(at: number, count: number, layout: Layout): { next: number; cut: number } | null {
  const first = Math.floor(at), t = (at - first - 0.5 + COVER) / (COVER * 2);
  if (t <= 0 || t >= 1) return null;
  const front = poseOf(first - at, count, layout), after = poseOf(first + 1 - at, count, layout), half = layout.card / 2;
  const lap = layout.upright
    ? front.x + front.scale * half - (after.x - after.scale * half)
    : after.y + after.scale * half * RATIO - (front.y - front.scale * half * RATIO);
  return { next: (first + 1 + count) % count, cut: mix(lap / after.scale, -layout.card * 0.2, smooth(t)) };
}

/** Tư thế của thẻ sao cho icon in trên thẻ (`spot`) trùng khít với icon đang lơ lửng ở (x, y), rộng `size`, nghiêng `turn` độ. */
export function matched({ x, y, size, turn }: { x: number; y: number; size: number; turn: number }, spot: Spot, card: number): Pose {
  const scale = size / (spot[2] * card), lean = turn - spot[3], angle = (lean * Math.PI) / 180;
  const across = (spot[0] - 0.5) * card * scale, down = (spot[1] - 0.5) * card * RATIO * scale;
  return { x: x - across * Math.cos(angle) + down * Math.sin(angle), y: y - across * Math.sin(angle) - down * Math.cos(angle), scale, turn: lean };
}

/** Bay từ `from` tới chỗ trên vòng: vừa bay vừa lượn quanh tâm vòng theo chiều kim đồng hồ, nên cả bầy cuốn vào thành vòng. */
export function glide(from: Pose, to: Pose, { x, y }: Layout, t: number): Pose {
  if (t >= 1) return to;
  const e = smooth(clamp01(t)), a = Math.atan2(from.y - y, from.x - x), reach = Math.hypot(from.x - x, from.y - y), end = Math.hypot(to.x - x, to.y - y);
  let swing = (Math.atan2(to.y - y, to.x - x) - a) % TAU;
  if (swing < 0) swing += TAU;
  if (swing > TAU * 0.72) swing -= TAU;
  const angle = a + swing * e, out = mix(reach, end, e);
  return { x: x + Math.cos(angle) * out, y: y + Math.sin(angle) * out, scale: from.scale * (to.scale / from.scale) ** e, turn: from.turn * (1 - e) };
}

/** Vòng xoay theo từng nấc: tay cuộn tới gần thẻ nào thì vòng lướt nhanh tới đúng thẻ đó rồi nghỉ, ngừng cuộn thì luôn dừng thẳng ở một thẻ. */
export function stepper() {
  let at = 0, speed = 0, aim = 0;
  return {
    get at() {
      return at;
    },
    /** `wanted`: chỗ tay cuộn đang tới, tính bằng số thẻ; `still`: đã ngừng cuộn. Trả về true khi vòng còn đang chuyển động. */
    move(dt: number, wanted: number, still: boolean) {
      const stop = Math.round(wanted), goal = still ? stop : stop + (wanted - stop) * 0.22;
      for (let left = dt; left > 0; left -= 1 / 120) {
        const step = Math.min(left, 1 / 120);
        aim += (goal - aim) * (1 - Math.exp(-step * 20));
        speed += (118 * (aim - at) - 21.5 * speed) * step;
        at += speed * step;
      }
      if (Math.abs(goal - at) > 0.0008 || Math.abs(speed) > 0.004) return true;
      at = aim = goal;
      speed = 0;
      return false;
    },
  };
}
