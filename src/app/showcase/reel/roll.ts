// Đường đi của cuộn phim (strip.ts vẽ): các khung nối nhau trên dải phim, dải phim uốn ra sao ở từng quãng cuộn, máy quay đứng đâu.
// Mốc cuộn tính bằng phần trăm chiều cao màn hình kể từ lúc khung dính lại (số âm là lúc khu này còn đang trồi lên).
// Mỗi phim có một quãng dừng: dải phim phẳng lại, khung chính nằm ngay trước mặt và thẻ <video> thật nằm khít lên nó.

import { camera, times, type Mat4, type Vec3 } from "../../gl/space";
import { mix, seg, smooth, type Span } from "../../stage/timeline";
import frames from "./frames.json";

/** Mép phim ngoài khung hình, và khoảng cách giữa hai lỗ răng cưa; khung hình luôn có cạnh cắt ngang dải phim bằng 1. */
export const BAND = 0.13;
export const PITCH = 0.125;
const GAP = 0.045, SPLICE = 0.36, LEAD = 5, TAIL = 0.7;

export type Piece = { film: number; from: number; to: number; part: readonly [x: number, width: number] | null; main: boolean; glow: Vec3 };
export type Column = { piece: Piece; u: number; at: Vec3; across: Vec3; normal: Vec3 };
export type Pose = {
  columns: Column[];
  lens: Mat4;
  eye: Vec3;
  focus: number;
  blur: number;
  /** Độ dài vệt mờ do phim chạy, theo chiều dọc dải phim: nơi gọi tự tính theo tốc độ thật, đứng yên thì bằng 0. */
  rush: number;
  now: number;
  tall: boolean;
  /** Dải phim đang nằm yên, không cần vẽ tiếp cho tới khi cuộn. */
  still: boolean;
  glow: { spot: [number, number, number, number]; tint: Vec3 };
  /** Phim đang ở giữa khung, thẻ video của nó hiện rõ bao nhiêu, và ma trận CSS để thẻ nằm khít lên khung phim. */
  film: number;
  screen: number;
  matrix: string;
};

export const CODES = Object.keys(frames) as (keyof typeof frames)[];

/** Quãng dừng ở mỗi phim và quãng chạy giữa hai phim. */
const FIRST = 30, HOLD = 46, RUN = 70, LAST = 62;
export const holds: Span[] = CODES.map((_, index) => [FIRST + index * (HOLD + RUN), FIRST + index * (HOLD + RUN) + HOLD]);
export const LONG = holds[holds.length - 1][1] + LAST;
/** Chỗ dừng khi bấm chọn một phim. */
export const stopAt = (film: number) => (holds[film][0] + holds[film][1]) / 2 - 8;
export const filmAt = (at: number) => holds.reduce((best, [from], index) => (at > from - RUN / 2 ? index : best), 0);

export type Roll = {
  tall: boolean;
  width: number;
  height: number;
  pieces: Piece[];
  /** Tâm khung chính của mỗi phim trên dải, và nửa bề dài của nó. */
  mains: { at: number; half: number; ratio: number }[];
  /** Khung chính của mỗi phim khi dừng: cạnh cắt ngang dải phim dài bao nhiêu điểm ảnh, tâm nằm đâu trên màn hình. */
  rest: { size: number; x: number; y: number }[];
};

export function layRoll(width: number, height: number): Roll {
  const tall = width < 760 && height > width, pieces: Piece[] = [], mains: Roll["mains"] = [], rest: Roll["rest"] = [];
  let at = 0;
  const add = (film: number, long: number, part: Piece["part"] = null, main = false, glow: Vec3 = [0, 0, 0]) => {
    pieces.push({ film, from: at, to: at + long, part, main, glow });
    at += long;
  };
  add(0, LEAD);
  CODES.forEach((code, film) => {
    if (film) add(film, SPLICE);
    frames[code].forEach((frame) => {
      const long = tall ? 1 / frame.ratio : frame.ratio, main = "kind" in frame && frame.kind === "main";
      add(film, long, [frame.x, frame.w], main, frame.glow as unknown as Vec3);
      if (main) {
        mains.push({ at: at - long / 2, half: long / 2, ratio: frame.ratio });
        // Màn hình rộng: chừa hàng chữ ở dưới. Điện thoại: khung hình ở trên, chữ và nút ở dưới.
        const room = tall ? height - 262 : height - Math.max(150, height * 0.2);
        const size = tall ? Math.min(width * (frame.ratio > 1 ? 0.92 : 0.78), (room - 20) * frame.ratio) : Math.min(room / (1 + BAND * 2), (width * 0.56) / frame.ratio);
        rest.push({ size, x: width / 2, y: tall ? 14 + (room - 14) / 2 : 12 + (room - 12) / 2 });
      }
      add(film, GAP);
    });
  });
  add(CODES.length - 1, TAIL);
  return { tall, width, height, pieces, mains, rest };
}

const STEP = 0.04, BEHIND = -6.4, AHEAD = 13, LENS = 0.52;
const bump = (x: number) => (x <= 0 || x >= 1 ? 0 : 2 * Math.sin(Math.PI * x) ** 2);

/** Dải phim cong bao nhiêu và vặn bao nhiêu ở điểm cách khung chiếu một đoạn `s`; `loose` là 0 khi dừng, 1 khi đang chạy. */
function bend(s: number, half: number, loose: number, wave: number, tall: boolean): [bend: number, twist: number] {
  const r = Math.abs(s) - half - 0.09, coil = half + (tall ? 1.7 : 2.5), side = s > 0 ? 1 : -1;
  if (s > coil) {
    const into = smooth(seg(s, [coil, coil + 0.7]));
    return [into / Math.max(0.3, 0.74 - 0.026 * (s - coil)), 0.05];
  }
  const still = side > 0 ? 1.16 * bump(r / 1.25) / 1.25 : -0.5 * bump(r / 1.7) / 1.7;
  const twist = side > 0 ? 0.1 * bump(r / 2) : -0.16 * bump(r / 2.4);
  const calm = smooth(seg(Math.abs(s), [0, 0.5])), loops = 1.3 * Math.cos(1.5 * s - wave) * (0.35 + 0.65 * calm) + (side > 0 ? 0.55 : 0.36) * smooth(seg(Math.abs(s), [0.5, 1.8]));
  return [mix(still, loops, loose), mix(twist, 0.3 * Math.sin(1.1 * s + wave * 0.6), loose)];
}

export type Sway = { x: number; y: number };

export function direct(at: number, roll: Roll, time: number, sway: Sway): Pose {
  const { tall, width, height, mains, rest } = roll, film = filmAt(at);
  // Dải phim đã chạy tới đâu, và đang ở giữa hai phim nào.
  let now = mains[0].at, a = 0, b = 0, t = 0, loose = 0;
  if (at < holds[0][0]) {
    const come = seg(at, [-105, holds[0][0]]), left = 1 - come;
    now -= 4.6 * left ** 2.2;
    loose = smooth(Math.min(1, left * 1.7));
  } else {
    for (let i = 0; i < holds.length; i += 1) {
      const next = holds[i + 1];
      if (at >= holds[i][1]) {
        a = i;
        b = next ? i + 1 : i;
        t = seg(at, [holds[i][1], next ? next[0] : LONG + 70]);
      }
    }
    if (at >= holds[holds.length - 1][1]) {
      a = b = holds.length - 1;
      now = mains[a].at + 4.2 * t ** 1.8;
      loose = smooth(Math.min(1, t * 1.5));
    } else {
      now = mix(mains[a].at, mains[b].at, smooth(t));
      loose = t > 0 && t < 1 ? Math.sin(Math.PI * t) ** 1.4 : 0;
      if (at < holds[0][1]) now = mains[0].at;
    }
  }
  const half = mix(mains[a].half, mains[b].half, smooth(t)), wave = now * 0.9 + time * 0.12;

  // Cộng dồn độ cong từ khung chiếu ra hai phía để có đường đi của dải phim.
  const along: Vec3 = tall ? [0, -1, 0] : [1, 0, 0], across: Vec3 = tall ? [1, 0, 0] : [0, 1, 0];
  const walk = (way: 1 | -1, long: number) => {
    const list: { at: Vec3; across: Vec3; normal: Vec3 }[] = [];
    let p: number[] = [0, 0, 0], T: number[] = [...along], B: number[] = [...across], N: number[] = [0, 0, 1];
    for (let i = 0; i <= Math.ceil(long / STEP); i += 1) {
      list.push({ at: p as unknown as Vec3, across: B as unknown as Vec3, normal: N as unknown as Vec3 });
      const [k, w] = bend(way * (i + 0.5) * STEP, half, loose, wave, tall), dk = k * STEP * way, dw = w * STEP * way;
      const T2 = T.map((v, j) => v - N[j] * dk), N2 = N.map((v, j) => v + T[j] * dk - B[j] * dw), B2 = B.map((v, j) => v + N[j] * dw);
      const fix = (v: number[]) => { const size = Math.hypot(...v); return v.map((x) => x / size); };
      const mid = T.map((v, j) => (v + T2[j]) / 2);
      p = p.map((v, j) => v + mid[j] * STEP * way);
      T = fix(T2);
      N = fix(N2);
      B = fix(B2);
    }
    return list;
  };
  const right = walk(1, AHEAD), left = walk(-1, -BEHIND);
  const spot = (s: number) => {
    const list = s >= 0 ? right : left, k = Math.min(list.length - 1.001, Math.abs(s) / STEP), i = Math.floor(k), f = k - i, one = list[i], two = list[i + 1];
    const blend = (x: Vec3, y: Vec3) => x.map((v, j) => mix(v, y[j], f)) as unknown as Vec3;
    return { at: blend(one.at, two.at), across: blend(one.across, two.across), normal: blend(one.normal, two.normal) };
  };
  const columns: Column[] = [];
  for (const piece of roll.pieces) {
    if (piece.to - now < BEHIND + 0.02 || piece.from - now > AHEAD - 0.02) continue;
    const parts = Math.max(1, Math.ceil((piece.to - piece.from) / 0.075));
    for (let i = 0; i <= parts; i += 1) {
      const u = mix(piece.from, piece.to, i / parts), s = u - now;
      if (s < BEHIND || s > AHEAD - 0.05) continue;
      columns.push({ piece, u, ...spot(s) });
    }
  }

  // Máy quay: đứng thẳng trước khung khi dừng; khi phim chạy thì lùi ra, vòng sang một bên và nhìn chếch xuống.
  const gate = (i: number) => height / (2 * rest[i].size * Math.tan(LENS / 2)), size = mix(rest[a].size, rest[b].size, smooth(t));
  const turn = (a % 2 ? -1 : 1) * loose, reach = mix(gate(a), gate(b), smooth(t)) * (1 + loose * (tall ? 0.5 : 0.42));
  const yaw = turn * (tall ? 0.34 : 0.62) + sway.x * 0.07, pitch = loose * (tall ? 0.1 : 0.2) - sway.y * 0.05;
  const look: Vec3 = tall ? [0, -0.25 * loose, -0.2 * loose] : [0.32 * loose, 0, -0.35 * loose];
  const eye: Vec3 = [look[0] + Math.sin(yaw) * Math.cos(pitch) * reach, look[1] + Math.sin(pitch) * reach, look[2] + Math.cos(yaw) * Math.cos(pitch) * reach];
  const x = mix(rest[a].x, rest[b].x, t), y = mix(rest[a].y, rest[b].y, smooth(t));
  const shift: [number, number] = [(x / width) * 2 - 1, 1 - (mix(y, height / 2, loose * 0.5) / height) * 2];
  const lens = camera(eye, look, LENS, width / height, shift);

  // Ma trận đặt thẻ video lên đúng khung phim: điểm ảnh của thẻ → không gian → màn hình.
  const main = mains[film], s = main.at - now, unit = 1 / rest[film].size, wide = tall ? 1 : main.half * 2, high = tall ? main.half * 2 : 1;
  const off = tall ? [0, -s, 0] : [s, 0, 0];
  const plane = new Float32Array([unit, 0, 0, 0, 0, -unit, 0, 0, 0, 0, unit, 0, off[0] - wide / 2, off[1] + high / 2, 0.001, 1]);
  const view = new Float32Array([width / 2, 0, 0, 0, 0, -height / 2, 0, 0, 0, 0, 1, 0, width / 2, height / 2, 0, 1]);
  const matrix = `matrix3d(${Array.from(times(view, times(lens, plane)), (v) => v.toFixed(7)).join(",")})`;
  const screen = at > holds[0][0] - 12 && at < LONG ? 1 - smooth(seg(Math.abs(s), [0.03, 0.09])) : 0;

  // Quầng sáng sau khung chiếu, lấy màu của chính khung đang tới.
  const tint: number[] = [0, 0, 0];
  let weight = 0;
  for (const piece of roll.pieces) {
    if (!piece.part) continue;
    const near = Math.exp(-(((piece.from + piece.to) / 2 - now) ** 2) * 1.4);
    weight += near;
    piece.glow.forEach((v, j) => { tint[j] += v * near; });
  }
  const power = 0.44 / Math.max(weight, 0.35);
  const spread = size / height;
  return {
    columns, lens, eye, focus: Math.hypot(eye[0], eye[1], eye[2]), blur: 0.03 * (reach / 3.4), rush: 0, now, tall, still: loose === 0, film, screen, matrix,
    glow: { spot: [shift[0], shift[1], tall ? 1.7 : 1.25, spread * (tall ? 2.4 : 2.1)], tint: tint.map((v) => v * power) as unknown as Vec3 },
  };
}
