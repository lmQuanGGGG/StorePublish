// Mỗi dịch vụ là một khối. Khối nào cũng gồm nắp trước, thân, nắp sau (bên trong có bảng mạch và lõi),
// khác nhau ở thứ gắn trên mặt: nút phát, công tắc, núm vặn, màn hình, thanh trượt, ống kính...

import { tileOf, type Face } from "./faces";
import { dished, dome, round, rounded, slab, solid, triangle, type Solid } from "./solids";

export const KINDS = ["android", "ios", "care", "account", "web", "app", "crm", "ai", "film", "ads", "addon", "meter"] as const;
export type Kind = (typeof KINDS)[number];

type Rgb = readonly [number, number, number];
/** Lớp của khối, để lúc bung ra mỗi lớp đi một quãng khác nhau. */
type Layer = "front" | "board" | "core" | "body" | "rear";

export type Part = {
  solid: string;
  layer: Layer;
  at?: readonly [x: number, y: number, z: number];
  tint: Rgb;
  rough: number;
  metal?: number;
  clear?: number;
  /** 0 trơn, 1 có hình vẽ và lồi lõm, 2 màn kính, 3 ống kính. */
  look?: 0 | 1 | 2 | 3;
  faces?: readonly [front: number, side: number, back: number];
  half?: readonly [x: number, y: number, z: number];
  /** Màn chấm: kiểu (0 hình vẽ, 1 chữ chạy, 2 sóng tròn), số cột, số hàng, ngả màu. */
  show?: readonly [mode: number, columns: number, rows: number, tinted: number];
  /** Phần động: `on` đi từ 0 (tắt) tới 1 (bật). Trả về độ dời và góc xoay quanh trục z. */
  move?: (on: number) => { x?: number; y?: number; z?: number; spin?: number };
  /** Xoay cố định quanh trục y (bánh xe cuộn). */
  yaw?: number;
  /** Chỉ vẽ lúc khối khép kín, hoặc chỉ vẽ lúc bung ra. */
  only?: "shut" | "open";
};

/** Màu ghi theo mã hex, đổi sang ánh sáng thật để tính. */
const rgb = (hex: string): Rgb => {
  const value = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [value(1), value(3), value(5)];
};

export const SHELL = rgb("#e9e7e1"), DARK = rgb("#2a2b2f"), STONE = rgb("#8f9493");
const HOT = rgb("#f0581c"), INK = rgb("#1a1b1e"), PAPER = rgb("#f1efe9"), GOLD = rgb("#d9b36c"), STEEL = rgb("#b9bbbd");

const CORNER = 0.17, EDGE = 0.085, SEAM = 0.013;

/** Hình khối dùng chung; tên có số là cỡ rộng x cao của vỏ. */
export const SOLIDS: Record<string, () => Solid> = {
  button: () => solid(round(0.262, 72), dished(0.262, 0.47, 0.575, 0.022, 0.016), [false, false]),
  play: () => solid(triangle(0.108, 0.026), slab(0.54, 0.576, 0.001, 0.008)),
  thumb: () => solid(round(0.15, 64), dished(0.15, 0.47, 0.57, 0.024, 0.012), [false, false]),
  skirt: () => solid(round(0.262, 72), slab(0.49, 0.522, 0.001, 0.012)),
  knob: () => solid(round(0.222, 0, 34), dished(0.222, 0.5, 0.655, 0.02, 0.014), [false, false]),
  mark: () => solid(rounded(0.026, 0.12, 0.012, 4), slab(0.63, 0.662, 0.001, 0.004)),
  pocket: () => solid(rounded(0.74, 0.4, 0.06), slab(0.49, 0.565, 0.001, 0.02)),
  card: () => solid(rounded(0.56, 0.5, 0.045), slab(0.503, 0.53, 0.003, 0.006)),
  chip: () => solid(rounded(0.1, 0.08, 0.015, 4), slab(0.524, 0.534, 0.001, 0.003)),
  screen: () => solid(rounded(0.8, 0.8, 0.075), slab(0.48, 0.507, 0.001, 0.008)),
  phone: () => solid(rounded(0.52, 0.84, 0.085), slab(0.48, 0.52, 0.001, 0.012)),
  wheel: () => solid(round(0.12, 0, 22), slab(-0.055, 0.055, 0.012, 0.012)),
  fader: () => solid(rounded(0.155, 0.1, 0.026), slab(0.505, 0.59, 0.004, 0.02)),
  groove: () => solid(rounded(0.13, 0.012, 0.005, 3), slab(0.58, 0.593, 0.001, 0.002)),
  orb: () => solid(round(0.392, 88), slab(0.48, 0.508, 0.001, 0.01)),
  grip: () => solid(round(0.4, 0, 54), slab(0.49, 0.6, 0.002, 0.016)),
  barrel: () => solid(round(0.352, 88), [[[0, 0.58], [0, 0.665], [0.008, 0.674]], [[0.008, 0.674], [0.05, 0.674]], [[0.05, 0.674], [0.075, 0.62]]], [false, false]),
  glass: () => solid(round(0.285, 72), dome(0.285, 0.606, 0.05), [false, false]),
  needle: () => solid(rounded(0.014, 0.4, 0.006, 3), slab(0.512, 0.522, 0.001, 0.002)),
  hub: () => solid(round(0.045, 40), slab(0.5, 0.54, 0.001, 0.01)),
  board: () => solid(rounded(0.84, 0.84, 0.1), slab(0.18, 0.205, 0.002, 0.002)),
  core: () => solid(rounded(0.72, 0.72, 0.07), slab(-0.22, 0.14, 0.02, 0.02)),
  plusA: () => solid(rounded(0.13, 0.03, 0.012, 4), slab(0.495, 0.515, 0.001, 0.006)),
  plusB: () => solid(rounded(0.03, 0.13, 0.012, 4), slab(0.495, 0.515, 0.001, 0.006)),
  lamp: () => solid(round(0.022, 32), slab(0.49, 0.51, 0.001, 0.008)),
};
for (const [name, w, h, corner] of [["unit", 1, 1, CORNER], ["low", 1, 0.36, 0.12], ["long", 3, 1, CORNER]] as const) {
  SOLIDS[`${name}-whole`] = () => solid(rounded(w, h, corner), slab(-0.5, 0.5, EDGE, EDGE));
  SOLIDS[`${name}-front`] = () => solid(rounded(w, h, corner), slab(0.3, 0.5, SEAM, EDGE));
  SOLIDS[`${name}-body`] = () => solid(rounded(w, h, corner), slab(-0.3, 0.3, SEAM, SEAM));
  SOLIDS[`${name}-rear`] = () => solid(rounded(w, h, corner), slab(-0.5, -0.3, EDGE, SEAM));
}
SOLIDS["long-glass"] = () => solid(rounded(2.76, 0.66, 0.09), slab(0.48, 0.507, 0.001, 0.009));

const NONE = -1;
const shell = (size: "unit" | "low" | "long", face: Face | null, skin: Rgb): Part[] => {
  const half = [size === "long" ? 1.5 : 0.5, size === "low" ? 0.18 : 0.5, 0.5] as const, side = size === "unit" ? tileOf("side") : NONE, inside = size === "unit" ? tileOf("inside") : NONE;
  const common = { tint: skin, rough: 0.44, look: 1 as const, half }, front = face ? tileOf(face) : NONE, back = size === "unit" ? tileOf("back") : NONE;
  return [
    { ...common, solid: `${size}-whole`, layer: "body", faces: [front, side, back], only: "shut" },
    { ...common, solid: `${size}-rear`, layer: "rear", faces: [inside, side, back], only: "open" },
    { ...common, solid: `${size}-body`, layer: "body", faces: [inside, side, NONE], only: "open" },
    { ...common, solid: `${size}-front`, layer: "front", faces: [front, side, NONE], only: "open" },
  ];
};
/** Ruột máy, chỉ thấy khi khối bung ra. */
export const INNARDS: Part[] = [
  { solid: "core", layer: "core", tint: DARK, rough: 0.5, look: 1, half: [0.36, 0.36, 0.5], faces: [tileOf("core"), NONE, NONE] },
  { solid: "board", layer: "board", tint: rgb("#15271f"), rough: 0.38, clear: 0.4, look: 1, half: [0.42, 0.42, 0.5], faces: [tileOf("board"), NONE, NONE] },
];

const front = (solid: string, tint: Rgb, rough: number, rest: Partial<Part> = {}): Part => ({ solid, layer: "front", tint, rough, ...rest });
const glass = (solid: string, half: Part["half"], rest: Partial<Part>): Part => front(solid, INK, 0.1, { clear: 1, look: 2, half, ...rest });

const press = (on: number) => ({ z: -0.022 * on });
const HANDLES: readonly [x: number, low: number, high: number, tint: Rgb][] = [[-0.23, -0.27, 0.06, INK], [0, -0.27, -0.12, HOT], [0.23, -0.27, 0.15, INK]];

export const PARTS: Record<Kind, Part[]> = {
  android: [...shell("unit", "android", SHELL), front("button", HOT, 0.36, { at: [0, -0.03, 0], move: press }), front("play", PAPER, 0.42, { at: [-0.012, -0.03, 0], move: press })],
  ios: [...shell("unit", "ios", SHELL), front("thumb", HOT, 0.36, { at: [0, -0.035, 0], move: (on) => ({ x: -0.14 + 0.28 * on }) })],
  care: [
    ...shell("unit", "care", SHELL),
    front("skirt", STEEL, 0.32, { at: [0, -0.04, 0], metal: 1 }),
    front("knob", INK, 0.42, { at: [0, -0.04, 0], move: (on) => ({ spin: 2.27 - 4.54 * on }) }),
    front("mark", HOT, 0.4, { at: [0, -0.04, 0], move: (on) => ({ spin: 2.27 - 4.54 * on, y: 0.13 }) }),
  ],
  account: [
    ...shell("unit", "account", SHELL),
    front("card", INK, 0.3, { at: [0, 0.06, 0], clear: 0.5, move: (on) => ({ y: 0.12 * (1 - on) }) }),
    front("chip", GOLD, 0.3, { at: [-0.17, 0.2, 0], metal: 1, move: (on) => ({ y: 0.12 * (1 - on) }) }),
    front("pocket", SHELL, 0.44, { at: [0, -0.2, 0] }),
  ],
  web: [
    ...shell("unit", null, SHELL),
    glass("screen", [0.4, 0.4, 1], { faces: [tileOf("web"), NONE, NONE], show: [0, 0, 0, 0] }),
    front("wheel", INK, 0.42, { layer: "body", at: [0.24, 0.455, 0.06], yaw: Math.PI / 2 }),
  ],
  app: [...shell("unit", null, STONE), glass("phone", [0.26, 0.42, 1], { faces: [tileOf("app"), NONE, NONE], show: [0, 0, 0, 0] })],
  crm: [
    ...shell("unit", "crm", SHELL),
    ...HANDLES.flatMap(([x, low, high, tint]) => {
      const move = (on: number) => ({ y: low + (high - low) * on });
      return [front("fader", tint, 0.4, { at: [x, 0, 0], move }), front("groove", PAPER, 0.5, { at: [x, 0, 0], move })];
    }),
  ],
  ai: [...shell("unit", null, STONE), glass("orb", [0.392, 0.392, 1], { show: [2, 26, 26, 0] })],
  film: [
    ...shell("unit", "film", SHELL),
    front("grip", INK, 0.55, { at: [0, -0.01, 0], move: (on) => ({ spin: 0.9 * on }) }),
    front("barrel", rgb("#2f3034"), 0.3, { at: [0, -0.01, 0], metal: 0.6 }),
    front("glass", INK, 0.05, { at: [0, -0.01, 0], clear: 1, look: 3, half: [0.285, 0.285, 1] }),
  ],
  ads: [
    ...shell("unit", "ads", SHELL),
    front("needle", HOT, 0.4, { at: [0, -0.26, 0], move: (on) => ({ spin: 0.86 - 1.42 * on, y: 0.19 }) }),
    front("hub", INK, 0.4, { at: [0, -0.26, 0] }),
  ],
  addon: [...shell("low", null, SHELL), front("plusA", HOT, 0.4, { at: [-0.34, 0, 0] }), front("plusB", HOT, 0.4, { at: [-0.34, 0, 0] }), front("lamp", INK, 0.3, { at: [0.36, 0, 0] })],
  meter: [...shell("long", null, DARK), glass("long-glass", [1.38, 0.33, 1], { show: [1, 69, 16.5, 0] })],
};

/** Nửa cỡ hộp của khối, để tính bóng. */
export const HALF: Record<Kind, readonly [number, number, number]> = {
  ...(Object.fromEntries(KINDS.map((kind) => [kind, [0.5, 0.5, 0.5]])) as unknown as Record<Kind, readonly [number, number, number]>),
  addon: [0.5, 0.18, 0.5],
  meter: [1.5, 0.5, 0.5],
};

/** Lúc bung hết cỡ thì mỗi lớp đi xa bao nhiêu dọc trục z. */
export const SPREAD: Record<Layer, number> = { front: 1.25, board: 0.74, core: 0.3, body: -0.16, rear: -0.62 };
