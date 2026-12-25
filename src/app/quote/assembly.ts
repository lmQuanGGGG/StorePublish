// Đường đi của cảnh lắp bảng tính, theo tiến độ cuộn p (0 là lúc khung vừa dính, 1 là lúc nhả ra và bảng tính nằm đúng chỗ):
// tám khối dịch vụ rơi xuống chồng trên máy tính tiền, số trên máy chạy lên → máy trượt sang cột phải
// → kệ trồi lên từ dưới, từng khối nhảy khỏi chồng về đúng ô của nó.

import { both, spin, type Quat, type Vec3 } from "../gl/space";
import { mix, seg, smooth, track, type Span } from "../stage/timeline";
import { aim, type Block, type Shot } from "./blocks";
import type { Kind } from "./kinds";

/** Một chỗ trên khung nhìn, tính bằng px. Với máy là điểm giữa chân máy, với ô trên kệ là tâm khối; `unit` là bề ngang một khối. */
export type Spot = { x: number; y: number; unit: number };

/** Máy quay đứng xa bằng này lần bề ngang một khối, ở cảnh lắp cũng như ở máy thật, nên đổi từ hình này sang hình kia không bị lệch. */
const FAR = 20;
/** Góc mở của khung cao `height` để máy quay đứng đúng quãng FAR. */
export const lens = (height: number, unit: number) => 2 * Math.atan(height / (2 * unit * FAR));

/** Góc xoay của máy lúc vừa vào chỗ; sau đó CalcStage xoay tiếp theo tay cuộn. */
export const PARKED = -0.24;
export const PITCH = 0.16;

/** Chỗ của từng khối trong chồng, xếp theo thứ tự rơi. `tile` là số thứ tự ô trên kệ. */
const PILE: { tile: number; kind: Kind; x: number; line: number }[] = [
  { tile: 4, kind: "crm", x: -1, line: 0 },
  { tile: 6, kind: "film", x: 1, line: 0 },
  { tile: 5, kind: "ai", x: 0, line: 0 },
  { tile: 7, kind: "ads", x: 1, line: 1 },
  { tile: 0, kind: "android", x: -1, line: 1 },
  { tile: 1, kind: "account", x: 0, line: 1 },
  { tile: 2, kind: "web", x: -0.5, line: 2 },
  { tile: 3, kind: "app", x: 0.5, line: 2 },
];
/** Thứ tự rời chồng: khối trên cùng đi trước, hàng trên của kệ đầy trước. */
const LEAVE = [2, 3, 1, 0, 7, 6, 5, 4];
const STEP = 1.012, TURN = Math.PI * 2;

const fallOf = (k: number): Span => [-0.36 + k * 0.078, -0.26 + k * 0.078];
const flightOf = (tile: number): Span => {
  const from = 0.45 + LEAVE.indexOf(tile) * 0.0385;
  return [from, from + 0.255];
};

const yaw = track([[-0.6, -1.15], [0, -0.62], [0.3, 0.36], [0.46, 0.4], [0.8, -0.14], [1, PARKED]]);
const pitch = track([[-0.6, 0.32], [0, 0.25], [0.45, 0.23], [0.95, PITCH]]);
/** Số trên máy chạy lên theo từng khối rơi xuống. */
export const counted = (p: number) => smooth(seg(p, [-0.3, 0.34]));

const blend = (a: Quat, b: Quat, t: number): Quat => {
  const way = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((value, i) => mix(value, b[i] * way, t)), size = Math.hypot(...q);
  return [q[0] / size, q[1] / size, q[2] / size, q[3] / size];
};
const along = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * `roof` là mép dưới của tiêu đề, chồng khối không được cao quá đó. `seat` là chỗ máy thật ở cột phải, null khi màn hình hẹp (máy trượt ra khỏi khung).
 * `sockets` là tám ô trên kệ. Trả về hình cần vẽ và mức "đã nằm trong ô" của từng ô (0 tới 1).
 */
export function assemble(p: number, width: number, height: number, roof: number, seat: Spot | null, sockets: Spot[]): { shot: Shot; landed: number[] } {
  const ground = height * (seat ? 0.875 : 0.9), big = Math.min((ground - roof) / 4.25, width / 3.95);
  const go = smooth(seg(p, seat ? [0.4, 0.74] : [0.46, 0.8]));
  const unit = mix(big, seat?.unit ?? big * 0.94, go), x = mix(width / 2, seat?.x ?? width + big * 2.4, go);
  // Máy đứng yên một độ cao cho tới khi cột phải trồi lên ngang chân máy thì đi theo cột.
  const low = seat ? seat.y : ground, soft = Math.max(0, 60 - Math.abs(low - ground)) / 60, y = Math.min(low, ground) - soft * soft * 15 * (seat ? 1 : 0);
  const theta = yaw(p), phi = pitch(p), c = Math.cos(theta), s = Math.sin(theta);
  const right: Vec3 = [c, 0, -s], up: Vec3 = [-Math.sin(phi) * s, Math.cos(phi), -Math.sin(phi) * c], near: Vec3 = [Math.cos(phi) * s, Math.sin(phi), Math.cos(phi) * c];
  const eye = both(spin([0, 1, 0], theta), spin([1, 0, 0], -phi)), high = y / unit + 1;

  const blocks: Block[] = [{ kind: "meter", at: [0, 0.5, 0] }], landed = sockets.map(() => 0);
  PILE.forEach(({ tile, kind, x: across, line }, k) => {
    const socket = sockets[tile], home: Vec3 = [across * STEP, 1.5 + line * STEP, 0], flight = flightOf(tile), t = seg(p, flight);
    if (socket) landed[tile] = seg(t, [0.9, 0.96]);
    if (t >= 1 || !socket) return;
    if (!t) {
      // Khung chưa dính thì mép trên của canvas còn ở giữa màn hình: mấy khối đầu hiện ra ngay dưới tiêu đề cho khỏi bị cắt ngang.
      const span = fallOf(k), down = seg(p, span), hop = seg(p, [span[1], span[1] + 0.045]), early = span[0] < 0, from = early ? Math.max(1.2, (y - roof) / unit - home[1] - 0.55) : high;
      if (!down) return;
      blocks.push({
        kind,
        at: [home[0], home[1] + (1 - down * down) * from + 0.07 * 4 * hop * (1 - hop), 0],
        turn: spin([0.4, 1, 0.3 - (k % 3) * 0.3], (1 - down) ** 1.3 * (k % 2 ? -2.6 : 2.6)),
        on: smooth(seg(p, [0.26 + k * 0.014, 0.3 + k * 0.014])),
        fade: early ? seg(down, [0, 0.2]) : 1,
      });
      return;
    }
    // Bay theo trục của máy quay: từ chỗ trong chồng tới tâm ô, vòng lên cao và lại gần người xem ở giữa đường.
    // Đi 9 phần 10 quãng là đã nằm yên trong ô, phần còn lại để ảnh chụp sẵn hiện lên thay cho khối.
    const fly = seg(t, [0, 0.9]), e = smooth(fly), arc = Math.sin(Math.PI * fly), size = mix(1, socket.unit / unit, e);
    const tx = (socket.x - x) / unit, ty = (y - socket.y) / unit;
    const X = mix(along(right, home), tx, e), Y = mix(along(up, home), ty, e) + arc * (0.75 + (tile % 3) * 0.2), Z = mix(along(near, home), 0, e) + arc * 1.7;
    // Tới nơi thì khối quay mặt thẳng về người xem, chỉ hở mặt trên một chút như ảnh chụp sẵn trên kệ.
    const ex = -X, ey = -Y, ez = FAR - Z, face = both(spin([0, 1, 0], Math.atan2(ex, ez)), spin([1, 0, 0], -Math.asin(ey / Math.hypot(ex, ey, ez))));
    const rest = both(eye, both(face, spin([1, 0, 0], 0.045)));
    blocks.push({
      kind,
      at: [right[0] * X + up[0] * Y + near[0] * Z, right[1] * X + up[1] * Y + near[1] * Z, right[2] * X + up[2] * Y + near[2] * Z],
      turn: both(blend([0, 0, 0, 1], rest, e), spin([0.3, tile % 2 ? 1 : -1, 0.22], e * TURN)),
      size,
      air: smooth(seg(t, [0.06, 0.4])),
      fade: 1 - seg(t, [0.94, 1]),
    });
  });
  return { shot: { ...aim(width, height, unit, x, y, phi, theta, lens(height, unit)), blocks }, landed };
}
