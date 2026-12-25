import { mix, seg, smooth, track } from "../../stage/timeline";
import { A3, GAP, type Desk, type Look, type Paper } from "./paper";

// Kịch bản khu nhận diện: cuộn tới đâu thì tờ nào bay vào, máy quay lướt tới đâu trên mặt giấy.
// Mọi mốc tính bằng "vh đã cuộn kể từ lúc khung dính lại" chia cho PACE; số âm là lúc khu này còn đang trồi lên từ mép dưới.

export const LONG = 484;
export const PACE = 0.8;
/** Chữ giới thiệu từng thương hiệu: [bắt đầu hiện, hiện hẳn, bắt đầu tan, tan hết]. */
export const TELLS = [
  { code: "hy", at: [200, 216, 250, 264] },
  { code: "tasting", at: [408, 424, LONG + 200, LONG + 300] },
] as const;

/** Tờ nào máy quay bay sát mặt giấy thì nạp bản nét. */
export const SHEETS = [
  { name: "hy-garden-menu-gk", set: 0, close: false },
  { name: "hy-garden-menu-en", set: 0, close: false },
  { name: "hy-garden-menu-a3", set: 0, close: true },
  { name: "tasting-menu-02", set: 1, close: false },
  { name: "tasting-menu-03", set: 1, close: false },
  { name: "tasting-menu-01", set: 1, close: true },
] as const;
export type SheetName = (typeof SHEETS)[number]["name"];

/** Bảng màu đo từ chính các tờ menu. */
export const INKS = [["#0E4735", "#A22119", "#F8F4E8", "#D0C295"], ["#E33B34", "#1A1917", "#F7F0E4", "#900715"]] as const;
const CARD = [0.62, 0.9] as const;

type Pose = { at: number; x?: number; y?: number; z?: number; yaw?: number; pitch?: number; roll?: number; dir?: number; from?: number; cup?: number; curl?: number };
type Shot = { at: number; x?: number; z?: number; w?: number; h?: number; tilt?: number; side?: number; lean?: number; right?: number; up?: number; fx?: number; fz?: number; iris?: number };

/** Nối các mốc thành đường liền; mốc nào không ghi thì giữ số của mốc trước. */
function road<K extends { at: number }>(keys: readonly K[], start: Record<Exclude<keyof K, "at">, number>) {
  const lines = Object.entries(start as Record<string, number>).map(([name, first]) => {
    let last = first;
    return [name, track(keys.map((key) => [key.at, (last = (key as unknown as Record<string, number | undefined>)[name] ?? last)] as const))] as const;
  });
  return (at: number) => Object.fromEntries(lines.map(([name, read]) => [name, read(at)])) as Record<Exclude<keyof K, "at">, number>;
}
const pose = (keys: readonly Pose[]) => road(keys, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, dir: 0, from: 9, cup: 0, curl: 0 });
const shot = (keys: readonly Shot[]) => road(keys, { x: 0, z: 0, w: 10, h: 6, tilt: 1, side: 0, lean: 0, right: 0, up: 0, fx: 0, fz: 0, iris: 0.03 });

/**
 * Ba tờ nằm chồng lên nhau, cách nhau từng lớp giấy. Tờ dưới lúc nào cũng phải thấp hơn tờ trên, kể cả lúc đang bay và chỗ cong cao nhất:
 * cao hơn một chút là bóng của nó in ngược lên mặt tờ trên. Vì vậy tờ trên nhấc lên trước, đáp xuống sau cùng.
 */
const LOW = 0.008, MID = 0.024, TOP = 0.042;

/** Tờ giấy bay từ ngoài vào rồi đáp xuống: mép sau chạm bàn trước, mép trước xoè ra sau cùng. */
const land = (from: number, to: number, start: Pose, end: Pose): Pose[] => {
  const at = (t: number) => mix(from, to, t), way = (name: keyof Pose, t: number) => mix(start[name] ?? 0, end[name] ?? 0, t), dir = start.dir ?? 0;
  return [
    { ...start, at: from, from: 9, curl: 0 },
    { at: at(0.42), x: way("x", 0.62), z: way("z", 0.62), y: mix(start.y ?? 0, 0, 0.55), yaw: way("yaw", 0.55), pitch: (start.pitch ?? 0) * 0.6, roll: (start.roll ?? 0) * 0.62, dir, cup: (start.cup ?? 0) * 0.8 },
    { at: at(0.74), x: way("x", 0.93), z: way("z", 0.93), y: Math.min(0.16, (start.y ?? 0) * 0.12 + (end.y ?? 0)), yaw: way("yaw", 0.9), pitch: (start.pitch ?? 0) * 0.12, roll: (start.roll ?? 0) * 0.2, dir, cup: (start.cup ?? 0) * 0.42 },
    { at: to, x: end.x, z: end.z, y: end.y, yaw: end.yaw, pitch: 0, roll: 0, dir, cup: 0.003 },
  ];
};

/** Góc dưới bên phải của tờ nằm trên cùng hơi vểnh lên. */
const CORNER = { dir: -0.62, from: 1.85, curl: 0.62 } as const;

const wide = {
  papers: {
    "hy-garden-menu-a3": pose([
      ...land(-6, 50, { at: 0, x: 9.6, y: 3.6, z: 4.4, yaw: -0.95, pitch: 0.3, roll: 0.42, dir: 0.35, cup: 0.4 }, { at: 0, x: 0, y: TOP, z: 0.15, yaw: 0.07 }),
      { at: 132, x: 0, y: TOP, z: 0.15, yaw: 0.07, dir: -0.62, from: 9, cup: 0 }, { at: 156, x: 0.18, y: 0.6, z: 0.46, yaw: 0.01, pitch: 0.05, cup: 0.1 },
      { at: 178, x: 0.34, y: 0.48, z: 0.72, yaw: -0.03, pitch: 0.03, cup: 0.07 }, { at: 212, x: 0.42, y: TOP, z: 0.86, yaw: -0.05, pitch: 0, cup: 0, ...CORNER },
    ]),
    "hy-garden-menu-gk": pose(land(134, 186, { at: 0, x: 8.6, y: 0.5, z: -3.6, yaw: -0.7, pitch: -0.05, roll: 0.09, dir: 0.2, cup: 0.08 }, { at: 0, x: 2.0, y: LOW, z: -0.74, yaw: -0.13 })),
    "hy-garden-menu-en": pose(land(138, 194, { at: 0, x: -8.4, y: 0.6, z: -3.4, yaw: 0.7, pitch: -0.05, roll: -0.09, dir: -0.25, cup: 0.08 }, { at: 0, x: -1.3, y: MID, z: -0.92, yaw: 0.1 })),
    "tasting-menu-01": pose([{ at: 240, x: GAP, y: TOP, z: 0, yaw: -0.05, dir: -0.62 }, { at: 352 }, { at: 374, x: GAP + 0.18, y: 0.56, z: 0.38, yaw: -0.03, pitch: 0.05, cup: 0.1 }, { at: 394, x: GAP + 0.34, y: 0.46, z: 0.7, yaw: -0.04, pitch: 0.03, cup: 0.07 }, { at: 424, x: GAP + 0.42, y: TOP, z: 0.86, yaw: -0.05, pitch: 0, cup: 0, ...CORNER }]),
    "tasting-menu-02": pose([{ at: 240, x: GAP + 0.05, y: LOW, z: 0.03, yaw: 0.03 }, { at: 360 }, { at: 384, x: GAP - 0.6, y: 0.04, z: -0.5, yaw: 0.07, dir: -0.3, cup: 0.015 }, { at: 412, x: GAP - 1.3, y: LOW, z: -0.92, yaw: 0.1, cup: 0 }]),
    "tasting-menu-03": pose([{ at: 240, x: GAP - 0.04, y: MID, z: -0.04, yaw: 0.015 }, { at: 358 }, { at: 386, x: GAP + 1.0, y: 0.13, z: -0.4, yaw: -0.08, dir: 0.3, cup: 0.03 }, { at: 418, x: GAP + 2.0, y: MID, z: -0.74, yaw: -0.13, cup: 0 }]),
  } satisfies Record<SheetName, (at: number) => ReturnType<ReturnType<typeof pose>>>,
  camera: shot([
    { at: -100, x: 0, z: -0.1, w: 11.5, h: 6.4, tilt: 0.86, side: -0.34, lean: -0.03, fx: 0, fz: 0, iris: 0.03 },
    { at: 0, x: 0, z: 0, w: 9.6, h: 5.6, tilt: 0.98, side: -0.14, lean: -0.012 },
    { at: 44, x: 0, z: 0, w: 7.4, h: 4.4, tilt: 0.9, side: -0.2, lean: -0.02, fx: 0, fz: -0.6 },
    { at: 78, x: -0.1, z: -0.9, w: 1.75, h: 1.0, tilt: 0.62, side: -0.42, lean: -0.05, fx: -0.05, fz: -1.12, iris: 0.05 },
    { at: 104, x: -0.9, z: -0.62, w: 1.7, h: 1.0, tilt: 0.6, side: 0.1, lean: 0.02, fx: -0.9, fz: -0.7 },
    { at: 134, x: 0.75, z: -0.52, w: 1.7, h: 1.0, tilt: 0.62, side: 0.34, lean: 0.04, fx: 0.75, fz: -0.62 },
    { at: 164, x: 0.8, z: 0.1, w: 4.6, h: 2.7, tilt: 0.86, side: 0.2, lean: 0.02, fx: 0.6, fz: 0.1, iris: 0.035 },
    { at: 208, x: 0.5, z: -0.02, w: 11.3, h: 6.1, tilt: 1.12, side: 0.03, lean: 0, right: 0.29, fx: 0.4, fz: 0, iris: 0.02 },
    { at: 250, x: 0.5, z: -0.02, w: 10.9, h: 5.95, tilt: 1.14, side: 0 },
    { at: 280, x: 6.6, z: -0.2, w: 7.6, h: 4.4, tilt: 0.78, side: -0.36, lean: -0.05, right: 0.02, fx: 7.6, fz: -0.4, iris: 0.05 },
    { at: 306, x: GAP - 1.1, z: -0.5, w: 1.9, h: 1.1, tilt: 0.6, side: -0.4, lean: -0.05, right: 0, fx: GAP - 1.15, fz: -0.6, iris: 0.05 },
    { at: 336, x: GAP, z: -0.6, w: 1.8, h: 1.05, tilt: 0.62, side: 0.05, lean: 0.01, fx: GAP, fz: -0.62 },
    { at: 360, x: GAP + 1.0, z: -0.5, w: 2.3, h: 1.35, tilt: 0.68, side: 0.28, lean: 0.04, fx: GAP + 1.0, fz: -0.55 },
    { at: 418, x: GAP + 0.5, z: -0.02, w: 11.3, h: 6.1, tilt: 1.12, side: 0.03, lean: 0, right: 0.29, fx: GAP + 0.4, fz: 0, iris: 0.02 },
    { at: LONG, x: GAP + 0.5, z: -0.02, w: 10.9, h: 5.95, tilt: 1.15, side: 0 },
  ]),
  words: { at: [-3.9, -1.55], wide: 7.8 },
  /** Xấp thẻ màu xoè như quạt quanh một điểm ở dưới; `from` là chỗ thẻ bay tới, tránh bay ngang qua chữ. */
  inks: { x: -2.42, z: 2.34, long: 1.4, open: 0.26, from: [0.4, 3] },
};

const tall = {
  ...wide,
  papers: {
    ...wide.papers,
    "hy-garden-menu-a3": pose([
      ...land(-6, 50, { at: 0, x: 6.6, y: 3.2, z: 5, yaw: -0.95, pitch: 0.3, roll: 0.42, dir: 0.35, cup: 0.4 }, { at: 0, x: 0, y: TOP, z: 0.15, yaw: 0.07 }),
      { at: 132, x: 0, y: TOP, z: 0.15, yaw: 0.07, dir: -0.62, from: 9, cup: 0 }, { at: 156, x: 0.08, y: 0.6, z: 0.12, yaw: 0.01, pitch: 0.05, cup: 0.1 },
      { at: 178, x: 0.1, y: 0.48, z: 0.1, yaw: -0.03, pitch: 0.03, cup: 0.07 }, { at: 212, x: 0.1, y: TOP, z: 0.1, yaw: -0.05, pitch: 0, cup: 0, ...CORNER },
    ]),
    "hy-garden-menu-gk": pose(land(134, 186, { at: 0, x: 6.2, y: 0.5, z: 4.4, yaw: -0.7, pitch: -0.05, roll: 0.09, dir: 0.2, cup: 0.08 }, { at: 0, x: 0.02, y: LOW, z: 1.9, yaw: 0.06 })),
    "hy-garden-menu-en": pose(land(138, 194, { at: 0, x: -6.2, y: 0.6, z: -4.4, yaw: 0.7, pitch: -0.05, roll: -0.09, dir: -0.25, cup: 0.08 }, { at: 0, x: -0.08, y: MID, z: -1.75, yaw: 0.045 })),
    "tasting-menu-01": pose([{ at: 240, x: GAP, y: TOP, z: 0, yaw: -0.05, dir: -0.62 }, { at: 352 }, { at: 374, x: GAP + 0.08, y: 0.56, z: 0.08, yaw: -0.03, pitch: 0.05, cup: 0.1 }, { at: 394, x: GAP + 0.1, y: 0.46, z: 0.1, yaw: -0.04, pitch: 0.03, cup: 0.07 }, { at: 424, x: GAP + 0.1, y: TOP, z: 0.1, yaw: -0.05, pitch: 0, cup: 0, ...CORNER }]),
    "tasting-menu-02": pose([{ at: 240, x: GAP + 0.05, y: LOW, z: 0.03, yaw: 0.03 }, { at: 360 }, { at: 384, x: GAP, y: 0.04, z: -1.1, yaw: 0.05, dir: 1.4, cup: 0.015 }, { at: 412, x: GAP - 0.08, y: LOW, z: -1.75, yaw: 0.045, cup: 0 }]),
    "tasting-menu-03": pose([{ at: 240, x: GAP - 0.04, y: MID, z: -0.04, yaw: 0.015 }, { at: 358 }, { at: 386, x: GAP, y: 0.13, z: 1.2, yaw: 0.05, dir: 1.4, cup: 0.03 }, { at: 418, x: GAP + 0.02, y: MID, z: 1.9, yaw: 0.06, cup: 0 }]),
  },
  camera: shot([
    { at: -100, x: 0, z: 0, w: 5.6, h: 8.4, tilt: 0.86, side: -0.3, lean: -0.03, fx: 0, fz: 0, iris: 0.03 },
    { at: 0, x: 0, z: 0, w: 4.7, h: 7.4, tilt: 1.02, side: -0.12, lean: -0.012 },
    { at: 44, x: 0, z: 0, w: 4.4, h: 6, tilt: 0.92, side: -0.2, lean: -0.02, fx: 0, fz: -0.6 },
    { at: 78, x: -0.05, z: -0.66, w: 1.15, h: 1.7, tilt: 0.66, side: -0.36, lean: -0.04, fx: -0.05, fz: -1.12, iris: 0.05 },
    { at: 104, x: -0.95, z: -0.3, w: 1.1, h: 1.7, tilt: 0.66, side: 0.05, lean: 0.02, fx: -0.95, fz: -0.62 },
    { at: 134, x: 0.7, z: -0.26, w: 1.1, h: 1.7, tilt: 0.68, side: 0.28, lean: 0.04, fx: 0.7, fz: -0.58 },
    { at: 164, x: 0.4, z: 0.1, w: 3, h: 4.5, tilt: 0.9, side: 0.16, lean: 0.02, fx: 0.4, fz: 0, iris: 0.035 },
    { at: 208, x: 0.02, z: 0.1, w: 5.1, h: 9.9, tilt: 1.2, side: 0.02, lean: 0, up: 0.32, fx: 0, fz: 0, iris: 0.02 },
    { at: 250, x: 0.02, z: 0.1, w: 4.95, h: 9.6, tilt: 1.22, side: 0 },
    { at: 278, x: 6, z: 0.1, w: 7.4, h: 9.4, tilt: 0.84, side: -0.3, lean: -0.05, up: 0, fx: 7.4, fz: 0, iris: 0.05 },
    { at: 306, x: GAP - 1.1, z: -0.16, w: 1.25, h: 1.9, tilt: 0.64, side: -0.34, lean: -0.05, fx: GAP - 1.15, fz: -0.6, iris: 0.05 },
    { at: 336, x: GAP, z: -0.2, w: 1.2, h: 1.8, tilt: 0.66, side: 0.05, lean: 0.01, fx: GAP, fz: -0.6 },
    { at: 360, x: GAP + 1.0, z: -0.12, w: 1.6, h: 2.4, tilt: 0.72, side: 0.24, lean: 0.04, fx: GAP + 1.0, fz: -0.55 },
    { at: 418, x: GAP + 0.02, z: 0.1, w: 5.1, h: 9.9, tilt: 1.2, side: 0.02, lean: 0, up: 0.32, fx: GAP, fz: 0, iris: 0.02 },
    { at: LONG, x: GAP + 0.02, z: 0.1, w: 4.95, h: 9.6, tilt: 1.22, side: 0 },
  ]),
  words: { at: [-2.05, -1.9], wide: 4.1 },
  inks: { x: 1.28, z: 4.3, long: 1.3, open: 0.26, from: [3.4, -0.6] },
} satisfies typeof wide;

/** Tờ nằm trên cùng của mỗi bộ. */
const LEAD: readonly SheetName[] = ["hy-garden-menu-a3", "tasting-menu-01"];
const LIFT = 0.2, PULL = 0.34;

/** Bàn trông thế nào ở mốc `at`; `sway` là độ lắc của máy theo con trỏ, `lifted` là tờ nào đang được nhấc lên (tờ nằm dưới thì được kéo ra) bao nhiêu. */
export function direct(at: number, upright: boolean, time: number, sway: readonly [number, number], lifted: (name: SheetName) => number): Desk {
  const plan = upright ? tall : wide, c = plan.camera(at);
  const look: Look = {
    spot: [c.x + sway[0] * c.w * 0.012, 0, c.z], frame: [c.w, c.h], tilt: c.tilt - sway[1] * 0.02, side: c.side + sway[0] * 0.035, lean: c.lean,
    shift: [c.right, c.up], focus: [c.fx, 0.02, c.fz], iris: c.iris,
  };
  const inks = INKS.flatMap((set, group) => set.flatMap((ink, index): Paper[] => {
    const p = smooth(seg(at, [(group ? 392 : 184) + index * 5, (group ? 420 : 212) + index * 5])), out = 1 - p, { x, z, long, open, from } = plan.inks;
    if (p <= 0) return [];
    const angle = (1.5 - index) * open * p, high = long - CARD[1] / 2;
    return [{
      name: ink, size: CARD, at: [group * GAP + x - Math.sin(angle) * high + out * from[0], 0.05 + index * 0.012 + out * 1.6, z - Math.cos(angle) * high + out * from[1]],
      turn: [angle + out * 0.9, out * 0.7, out * -0.4], bend: [0.6, 9, out * 0.3, 0],
    }];
  }));
  const papers = SHEETS.filter(({ name, set }) => (set ? at > 214 : at < 380 && (name === LEAD[0] || at > 130))).map(({ name, set }): Paper => {
    const p = plan.papers[name](at), on = lifted(name), lead = plan.papers[LEAD[set]](at), x = p.x - lead.x, z = p.z - lead.z;
    const under = name !== LEAD[set], up = under ? 0 : on, out = under ? (on * PULL) / Math.max(0.5, Math.hypot(x, z)) : 0;
    return { name, size: A3, at: [p.x + x * out, p.y + up * LIFT, p.z + z * out], turn: [p.yaw, p.pitch + up * 0.03, p.roll], bend: [p.dir, p.from, p.cup + up * 0.02, p.curl] };
  });
  const seen = (paper: Paper) => Math.abs(paper.at[0] - c.x) < c.w * 1.2 + 4;
  // Ở phía Tasting, tờ 01 nằm trên cùng; hai tờ kia trượt ra từ bên dưới.
  return {
    look, time, papers: [...papers, ...inks].filter(seen),
    words: { name: "words", at: [plan.words.at[0], plan.words.at[1]], wide: plan.words.wide, on: 1 - smooth(seg(at, [70, 80])) },
  };
}

/** Chữ của bộ thứ `index` đang hiện ở mức nào. */
export const telling = (at: number, index: number) => {
  const [come, here, leave, gone] = TELLS[index].at;
  return Math.min(smooth(seg(at, [come, here])), 1 - smooth(seg(at, [leave, gone])));
};

/** Bốn góc của một tờ đang nằm trên bàn, đi vòng từ góc trên bên trái. */
export const corners = ({ at, size, turn }: Paper) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => {
  const a = (x * size[0]) / 2, b = (z * size[1]) / 2, c = Math.cos(turn[0]), s = Math.sin(turn[0]);
  return [at[0] + a * c + b * s, at[1], at[2] - a * s + b * c] as const;
});
