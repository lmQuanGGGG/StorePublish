// Đường đi của các khối theo tiến độ cuộn (0 là lúc khung vừa dính, 1 là lúc nhả ra; số âm là lúc khu này còn đang trồi lên).
// Phim chính là một khối lớn đặc nằm trên sàn → bung thành từng khối nhỏ, khối nào cũng lật nửa vòng → hai phim dọc bay vào hai bên
// → tất cả ráp khít lại, quay mặt ra, mỏng dần thành ba màn hình nằm đúng chỗ thẻ video trên trang.

import { both, place, spin, times, type Vec3 } from "../../gl/space";
import { mix, seg, smooth, track } from "../../stage/timeline";
import type { Cube } from "./cubes";

/** Chỗ của một thẻ video trên khung nhìn: tâm tính từ giữa khung, chiều dương lên trên. */
export type Spot = { x: number; y: number; width: number; height: number };

/** Từ mốc này thẻ video thật hiện lên thay hình vẽ. */
export const SETTLED = 0.8;
/** Từ mốc này hai phim dọc mới cần chạy. */
export const JOINED = 0.26;

/** Nhựa than chì cho cả ba phim: mặt có hình sáng hẳn lên, khối nhìn ra bề dày. */
const GRAPHITE: Vec3 = [0.034, 0.036, 0.042];
/** Lúc bung ra mỗi khối lùi hay tiến một kiểu cho có lớp gần lớp xa. */
const SCATTER = [0.7, -0.55, 0.35, -0.8, -0.35, 0.85, -0.65, 0.5];
const FREE = 1e5;

const x = track([[-0.45, 0.14], [0, 0.03], [0.14, -0.02], [0.42, 0.02], [0.66, 0]]);
const y = track([[-0.45, -0.18], [0, -0.055], [0.12, -0.055], [0.3, -0.13], [0.42, -0.13], [0.7, 0]]);
const scale = track([[-0.45, 0.9], [0, 1], [0.12, 1], [0.32, 0.78], [0.42, 0.76], [0.7, 1]]);
const yaw = track([[-0.45, -0.3], [0, -0.66], [0.15, -0.8], [0.42, 0.42], [0.7, 0]]);
const tilt = track([[-0.45, 0.2], [0, 0.3], [0.15, 0.32], [0.42, 0.24], [0.7, 0]]);
const burst = track([[0.1, 0], [0.33, 1], [0.43, 1], [0.66, 0]]);

export function fly(p: number, width: number, height: number, spots: readonly Spot[], tall: boolean, sway: readonly [number, number] = [0, 0]): { cubes: Cube[]; tilt: number; floor: number } {
  const main = spots[0], grid = tall ? [2, 3] : [4, 2], sideGrid = tall ? [2, 3] : [1, 2];
  const thin = 1 - smooth(seg(p, [0.54, 0.75])), flat = smooth(seg(p, [0.64, 0.77])), shade = 1 - smooth(seg(p, [0.5, 0.68]));
  const k = scale(p) * (tall ? mix(0.94, 1, flat) : 1), high = (main.height * k) / grid[1], deep = Math.max(1, high * 0.96 * thin), e = burst(p);
  const center: Vec3 = [main.x * smooth(seg(p, [0, 0.6])) + x(p) * width, main.y + y(p) * height, -deep / 2], loose = 1 - flat, way = yaw(p) + sway[0] * 0.16 * loose, turn = spin([0, 1, 0], way);
  const floor = center[1] - (main.height * k) / 2;
  const bend = high * 0.075 * thin, cubes: Cube[] = [];

  const put = (clip: number, [cols, rows]: readonly number[], size: Spot, tint: Vec3, spot: (col: number, row: number) => Pick<Cube, "at" | "turn" | "flip" | "yaw"> & { gap: readonly [number, number] }) => {
    const half: Vec3 = [size.width / cols / 2, size.height / rows / 2, deep / 2];
    for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) {
      const { gap, ...rest } = spot(col, row), side = gap[0] + 0.6 * bend, up = gap[1] + 0.6 * bend;
      cubes.push({
        clip, piece: [col, row, cols, rows], half, bend, tint, flat, shade, ...rest,
        free: [col ? side : FREE, col < cols - 1 ? side : FREE, row < rows - 1 ? up : FREE, row ? up : FREE],
      });
    }
  };

  // Khối chính: bung quanh tâm của nó, hàng trên nhấc cao hơn hàng dưới để không khối nào chìm xuống sàn.
  const w = main.width * k, h = main.height * k, frame = place(center, turn);
  put(0, grid, { ...main, width: w, height: h }, GRAPHITE, (col, row) => {
    const [cols, rows] = grid, order = col + (rows - 1 - row) * 0.9, a = (col + 0.5) / cols - 0.5, b = 0.5 - (row + 0.5) / rows, spread = 0.46 * e;
    const t = smooth(seg(p, [0.13 + order * 0.022, 0.36 + order * 0.022])), local: Vec3 = [a * w * (1 + spread), b * h * (1 + spread) + h * (0.23 + 0.1) * e, SCATTER[(row * cols + col) % SCATTER.length] * high * e];
    const at = times(frame, place(local, [0, 0, 0, 1]));
    return { at: [at[12], at[13], at[14]], turn: both(turn, spin([0, 1, 0], -Math.PI * (1 - t))), flip: "y", yaw: way - Math.PI * (1 - t), gap: [(w / cols) * spread, (h / rows) * spread] };
  });

  // Hai phim dọc: từng khối từ phía sau hai bên lăn tới, khối dưới vào trước, khối trên đặt lên.
  spots.slice(1).forEach((spot, index) => {
    const side = tall ? 1 : Math.sign(spot.x) || 1, [cols, rows] = sideGrid;
    put(index + 1, sideGrid, spot, GRAPHITE, (col, row) => {
      const late = (rows - 1 - row) * 0.055 + col * 0.03 + index * 0.05, t = seg(p, [0.25 + late, 0.56 + late]), away = (1 - t) ** 3;
      const a = (col + 0.5) / cols - 0.5, b = 0.5 - (row + 0.5) / rows, swing = side * away * 1.5;
      return {
        at: [spot.x + a * spot.width + side * away * width * 0.62, spot.y + b * spot.height + (rows - 1 - row) * away * height * 0.12, -deep / 2 - away * width * 0.5],
        turn: both(spin([0, 1, 0], swing), spin([1, 0, 0], -Math.PI * (1 - smooth(t)))), flip: "x", yaw: swing, gap: [away * width * 0.2, away * height * 0.42],
      };
    });
  });
  return { cubes, tilt: tilt(p) + sway[1] * 0.08 * loose, floor };
}
