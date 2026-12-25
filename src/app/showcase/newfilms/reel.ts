import type { Vec3 } from "../../gl/space";
import { clamp01, mix, seg, smooth, track, type Span } from "../../stage/timeline";
import type { Letters, Picture, Rect, ShotName, View, Weather } from "./relief";

// Kịch bản của khu Phim mới: cuộn tới đâu thì máy quay đứng ở đâu, khung hình rộng bao nhiêu, đang chiếu phim nào.
// Mọi mốc tính bằng "vh đã cuộn kể từ lúc khung dính lại", số âm là lúc khu này còn đang trồi lên từ mép dưới màn hình.

export const LONG = 900;
/** Cuộn bấy nhiêu vh thì qua một mốc: nhỏ hơn 1 là cảnh chạy nhanh hơn tay cuộn một chút, khỏi phải cuộn quá dài. */
export const PACE = 0.76;

/** Đoạn phim nằm yên trên màn chiếu: [bắt đầu hiện, hiện hẳn, bắt đầu tan, tan hết]. */
export const HOLDS = [
  { code: "kiem-hiep-3d", at: [379, 386, 474, 490] },
  { code: "the-ninth-bell", at: [801, 808, LONG + 200, LONG + 300] },
] as const;
/** Bấm chọn phim thì cuộn tới đây. */
export const STOPS = [424, 852] as const;

export type Layout = { width: number; height: number; tall: boolean; poster: Rect; inset: Rect; screen: Rect; full: Rect };

/** Chỗ đứng của các khung hình trên màn hình cỡ này. */
export function layout(width: number, height: number): Layout {
  const tall = width < height * 0.95;
  const box = (w: number, h: number, middle: number): Rect => ({ x: (width - w) / 2, y: middle - h / 2, w, h });
  const full = { x: 0, y: 0, w: width, h: height };
  if (tall) {
    const w = width - 36, h = Math.min(height * 0.6, w * 1.42), sw = width - 24;
    return { width, height, tall, full, poster: box(w, h, height * 0.55), inset: box(w, h * 0.92, height * 0.47), screen: box(sw, (sw * 9) / 16, height * 0.4) };
  }
  const w = Math.min(width * 0.62, height * 0.64 * (16 / 9)), sw = Math.min(width * 0.8, (height - 170) * (16 / 9));
  return { width, height, tall, full, poster: box(w, (w * 9) / 16, height * 0.565), inset: box(Math.min(width * 0.76, height * 1.36), Math.min(width * 0.76, height * 1.36) * 0.5, height * 0.48), screen: box(sw, (sw * 9) / 16, height / 2 - 34) };
}

type Key = { at: number; eye: Vec3; turn?: Vec3; focus?: number; blur?: number; zoom?: number; pan?: readonly [number, number] };

/** Đường máy quay đi qua các mốc; chỗ nào không ghi thì giữ số của mốc trước. */
function follow(keys: readonly Key[]) {
  const line = (read: (key: Key) => number | undefined, first: number) => {
    let last = first;
    return track(keys.map((key) => [key.at, (last = read(key) ?? last)] as const));
  };
  const eye = [0, 1, 2].map((i) => line((key) => key.eye[i], 0)), turn = [0, 1, 2].map((i) => line((key) => key.turn?.[i], 0));
  const focus = line((key) => key.focus, 6), blur = line((key) => key.blur, 0), zoom = line((key) => key.zoom, 1.05);
  const pan = [0, 1].map((i) => line((key) => key.pan?.[i], 0.5));
  return (at: number) => ({
    eye: eye.map((read) => read(at)) as unknown as Vec3,
    turn: turn.map((read) => read(at)) as unknown as Vec3,
    focus: focus(at), blur: blur(at), zoom: zoom(at), pan: [pan[0](at), pan[1](at)] as const,
  });
}

const between = (a: Rect, b: Rect, t: number): Rect => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t), h: mix(a.h, b.h, t) });

/** Đặt khung phim 16:9 phủ kín cửa sổ, phóng `zoom` lần, điểm `pan` của khung nằm giữa cửa sổ (nhưng không để hở mép). */
function cover(window: Rect, zoom: number, [u, v]: readonly [number, number]): Rect {
  const w = Math.max(window.w, (window.h * 16) / 9) * zoom, h = (w * 9) / 16;
  const x = Math.min(window.x, Math.max(window.x + window.w - w, window.x + window.w / 2 - u * w));
  const y = Math.min(window.y, Math.max(window.y + window.h - h, window.y + window.h / 2 - v * h));
  return { x, y, w, h };
}

/** Một lần khung hình đổi cỡ. */
type Turn = readonly [span: Span, to: "poster" | "inset" | "screen" | "full"];

function windowAt(at: number, start: "poster" | "screen" | "full", turns: readonly Turn[], plan: Layout) {
  let box: Rect = plan[start], flat = start === "full" ? 1 : 0;
  for (const [span, to] of turns) {
    const t = smooth(seg(at, span));
    if (t <= 0) break;
    box = between(box, plan[to], t);
    flat = mix(flat, to === "full" ? 1 : 0, t);
  }
  return { box, flat };
}

const SNOW: Weather = { kind: "snow", much: 1 }, RAIN: Weather = { kind: "rain", much: 1 };
const FLASH = {
  ice: { core: [1, 1, 1], edge: [0.74, 0.84, 1], reach: 1, burn: 2.4 },
  ember: { core: [0.72, 0.16, 0.03], edge: [0.02, 0.004, 0.004], reach: 0.52, burn: 0.5 },
} as const;

const wideRoads = {
  dragon: follow([
    { at: -100, eye: [-0.2, -0.05, 0.05], zoom: 1.1 }, { at: 0, eye: [0, 0, 0] }, { at: 70, eye: [0.1, 0.04, -0.14], zoom: 1.06 },
    { at: 120, eye: [0.32, 0.14, -0.66] }, { at: 152, eye: [0.5, 0.24, -1.3] },
  ]),
  clash: follow([
    { at: 146, eye: [-0.02, -0.07, -0.32], focus: 0.72, blur: 8, zoom: 1.08 }, { at: 186, eye: [-0.12, -0.03, -0.16], focus: 0.8 }, { at: 214, eye: [-0.34, 0.03, -0.06], turn: [0.05, 0, 0], focus: 1.9 },
    { at: 240, eye: [-0.44, 0.06, -0.08], turn: [0.07, 0, 0], focus: 2.2 }, { at: 266, eye: [-0.3, 0.1, -0.55], turn: [0.04, 0, 0] }, { at: 292, eye: [-0.12, 0.12, -1.3], turn: [0, 0, 0] },
  ]),
  gate: follow([{ at: 268, eye: [6.6, 1.5, -15], turn: [0.02, 0, 0], zoom: 1.04 }, { at: 300, eye: [5.6, 1.2, -11.5] }, { at: 344, eye: [1.7, 0.5, -3.7], turn: [0, 0, 0] }, { at: 379, eye: [0, 0, 0], zoom: 1 }]),
  giant: follow([
    { at: 474, eye: [0, -0.05, -0.2], zoom: 1, pan: [0.5, 0.5] }, { at: 530, eye: [0, -0.25, -1.3], zoom: 1.16, pan: [0.5, 0.47] }, { at: 560, eye: [0.15, 0, -2] },
    { at: 588, eye: [0.7, 1.1, -4.4], zoom: 1.06 }, { at: 614, eye: [1.14, 2, -6.9] },
  ]),
  robot: follow([
    { at: 606, eye: [0.5, 0.45, -3.6], turn: [0.02, 0, 0], zoom: 1.05 }, { at: 646, eye: [0.06, 0.05, -0.35], turn: [0, 0, 0] }, { at: 660, eye: [0.2, 0.02, -0.5], turn: [0.01, 0, 0] },
    { at: 692, eye: [2.1, -0.2, -4.6], turn: [0.14, -0.02, 0] }, { at: 722, eye: [5, -1.3, -12.5], turn: [0.34, -0.08, 0] },
  ]),
  city: follow([{ at: 700, eye: [-0.2, -2.6, -48], turn: [0, 0.235, 0], zoom: 1.04 }, { at: 728, eye: [-0.2, -2.1, -37], turn: [0, 0.21, 0] }, { at: 766, eye: [0, -1, -15], turn: [0, 0.1, 0] }, { at: 801, eye: [0, 0, 0], turn: [0, 0, 0], zoom: 1 }]),
};
const tallRoads: typeof wideRoads = {
  ...wideRoads,
  dragon: follow([
    { at: -100, eye: [-0.1, -0.03, 0], zoom: 1.02, pan: [0.3, 0.5] }, { at: 0, eye: [0, 0, 0], pan: [0.36, 0.5] }, { at: 70, eye: [0.1, 0.04, -0.12], pan: [0.55, 0.5] },
    { at: 120, eye: [0.24, 0.12, -0.6], pan: [0.66, 0.5] }, { at: 152, eye: [0.4, 0.2, -1.2] },
  ]),
  clash: follow([
    { at: 146, eye: [0, -0.07, -0.26], focus: 0.72, blur: 6, zoom: 1.04, pan: [0.78, 0.5] }, { at: 190, eye: [-0.12, -0.03, -0.12], focus: 0.85, pan: [0.62, 0.5] }, { at: 222, eye: [-0.34, 0.03, -0.04], turn: [0.05, 0, 0], focus: 2, pan: [0.42, 0.5] },
    { at: 244, eye: [-0.4, 0.06, -0.08], turn: [0.06, 0, 0], focus: 2.2 }, { at: 268, eye: [-0.3, 0.1, -0.5], turn: [0.03, 0, 0], pan: [0.5, 0.5] }, { at: 292, eye: [-0.12, 0.12, -1.2], turn: [0, 0, 0] },
  ]),
  giant: follow([
    { at: 474, eye: [0, -0.05, -0.2], zoom: 1, pan: [0.52, 0.5] }, { at: 530, eye: [0, -0.2, -0.8], zoom: 1.06, pan: [0.53, 0.47] }, { at: 560, eye: [0.1, 0, -1.4], zoom: 1.04, pan: [0.55, 0.5] },
    { at: 588, eye: [0.6, 1.1, -4.2] }, { at: 614, eye: [1.1, 2, -6.8] },
  ]),
  robot: follow([
    { at: 606, eye: [0.5, 0.45, -3.4], zoom: 1.02, pan: [0.52, 0.5] }, { at: 646, eye: [0.06, 0.05, -0.3], pan: [0.55, 0.5] }, { at: 662, eye: [0.2, 0.02, -0.5], pan: [0.6, 0.5] },
    { at: 692, eye: [2.1, -0.2, -4.6], turn: [0.14, -0.02, 0], pan: [0.66, 0.5] }, { at: 722, eye: [5, -1.3, -12.5], turn: [0.34, -0.08, 0], pan: [0.5, 0.5] },
  ]),
};

const TURNS = {
  dragon: [[[14, 82], "full"]],
  clash: [[[162, 206], "inset"], [[244, 282], "full"]],
  gate: [[[316, 379], "screen"]],
  giant: [[[494, 528], "poster"], [[556, 592], "full"]],
  city: [[[742, 801], "screen"]],
} as const satisfies Record<string, readonly Turn[]>;

/** Chữ trồi lên lần lượt từ sau đường chân chữ. */
const rise = (at: number, from: number, step: number) => (glyph: number) => 1 - smooth(clamp01((at - from - glyph * step) / 26));

/** Vẽ gì ở mốc `at`; `sway` là độ lắc nhẹ của máy quay theo con trỏ và nhịp thở. */
export function direct(at: number, plan: Layout, time: number, sway: readonly [number, number]): Picture | null {
  if (at >= HOLDS[0].at[1] + 4 && at < HOLDS[0].at[2] - 2) return null;
  if (at >= HOLDS[1].at[1] + 4) return null;
  const roads = plan.tall ? tallRoads : wideRoads;
  let floor = 0;
  const view = (shot: ShotName, road: (at: number) => ReturnType<ReturnType<typeof follow>>, start: "poster" | "screen" | "full", turns: readonly Turn[], loose: number, extra: Partial<View> = {}): View => {
    const { eye, turn, focus, blur, zoom, pan } = road(at), { box, flat } = windowAt(at, start, turns, plan);
    floor = Math.max(floor, 1 - flat);
    return { shot, eye: [eye[0] + sway[0] * loose, eye[1] + sway[1] * loose, eye[2]], turn, focus, blur, window: box, frame: cover(box, zoom, pan), round: mix(plan.tall ? 16 : 20, 0, flat), ...extra };
  };
  const line = (sheet: string, on: number, spot: Omit<Letters, "sheet" | "on" | "sink">, sink: Letters["sink"]): Letters[] => (on > 0 ? [{ sheet, on, sink, ...spot }] : []);

  // Khung dọc: cỡ chữ đo theo chiều cao khung hình, nên máy càng cao thì phải bớt lại cho dòng chữ không rộng hơn tấm hình.
  const slim = Math.min(1, (1.12 * plan.poster.w) / plan.poster.h);
  const dragon = () => view("k2b", roads.dragon, "poster", TURNS.dragon, 0.05, {
    weather: SNOW,
    letters: line("new", 1 - seg(at, [70, 92]), { under: "roof", depth: 7, align: 0.5, ...(plan.tall ? { at: [0.345, 0.02], size: 0.085 * slim } : { at: [0.55, 0], size: 0.205 }) }, rise(at, -88, 5)),
  });
  const clash = () => view("k3b", roads.clash, "full", TURNS.clash, 0.03, { weather: { kind: "sparks", much: 1 - seg(at, [262, 284]), from: [-0.034, 0.01, -1.33] } });
  const gate = () => view("k1", roads.gate, "full", TURNS.gate, 0.12 * (1 - seg(at, [330, 379])), { weather: { ...SNOW, much: 1 - seg(at, [350, 379]) } });
  const bell = 1 - seg(at, [580, 598]);
  const giant = () => view("c3", roads.giant, "screen", TURNS.giant, 0.12 * seg(at, [474, 520]), {
    weather: { ...RAIN, much: 0.8 }, move: { layer: "giant", by: [0, mix(-10.5, 0, smooth(seg(at, [482, 536]))), 0] },
    letters: plan.tall
      ? line("whole", bell, { under: "right", depth: 16, align: 0.5, at: [0.546, -0.05], size: 0.06 * slim }, rise(at, 508, 1.6))
      : [...line("the-ninth", bell, { under: "right", depth: 16, align: 1, at: [0.458, 0.075], size: 0.106 }, rise(at, 506, 1.8)), ...line("bell", bell, { under: "right", depth: 16, align: 0, at: [0.694, 0.075], size: 0.106 }, rise(at, 522, 1.8))],
  });
  const robot = () => view("c2", roads.robot, "full", [], 0.06, { weather: RAIN });
  const city = () => view("c0", roads.city, "full", TURNS.city, 0.35 * (1 - seg(at, [750, 801])), { weather: { ...RAIN, much: 1 - seg(at, [770, 801]) } });

  const one = (first: View, flash?: Picture["flash"]): Picture => ({ views: [first], mixed: 0, flash, floor, time });
  const two = (first: View, second: View, span: Span, flash?: Picture["flash"]): Picture => ({ views: [first, second], mixed: smooth(seg(at, span)), flash, floor, time });
  const burst = (color: (typeof FLASH)[keyof typeof FLASH], up: Span, down: Span) => ({ ...color, much: Math.min(smooth(seg(at, up)), 1 - smooth(seg(at, down))) });

  const ice = burst(FLASH.ice, [131, 147], [152, 168]), ember = burst(FLASH.ember, [592, 608], [612, 632]);
  if (at < 146) return one(dragon(), ice);
  if (at < 154) return two(dragon(), clash(), [146, 154], ice);
  if (at < 268) return one(clash(), ice);
  if (at < 292) return two(clash(), gate(), [268, 292]);
  if (at < 400) return one(gate());
  if (at < 606) return one(giant(), ember);
  if (at < 614) return two(giant(), robot(), [606, 614], ember);
  if (at < 700) return one(robot(), ember);
  if (at < 722) return two(robot(), city(), [700, 722]);
  return one(city());
}

/** Cảnh cần nạp sẵn khi đang ở mốc `at`: cảnh đang hiện và những cảnh sắp tới. */
export const REEL: readonly { shot: ShotName; from: number; to: number }[] = [
  { shot: "k2b", from: -100, to: 150 }, { shot: "k3b", from: 146, to: 292 }, { shot: "k1", from: 268, to: 400 },
  { shot: "c3", from: 470, to: 612 }, { shot: "c2", from: 606, to: 722 }, { shot: "c0", from: 700, to: 830 },
];

/** Phim đang hiện trên màn chiếu ở mức nào (0 tới 1). */
export const onScreen = (at: number, film: number) => {
  const [come, here, leave, gone] = HOLDS[film].at;
  return Math.min(seg(at, [come, here]), 1 - seg(at, [leave, gone]));
};
