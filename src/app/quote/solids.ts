// Dựng hình các khối và núm vặn cho cảnh báo giá: lấy một mặt cắt (chữ nhật bo góc, hình tròn, tam giác)
// rồi kéo dọc trục z theo một đường viền, nên cạnh bo tròn, nút lõm hay vành ống kính đều ra từ một hàm.

export type Solid = { vertex: Float32Array; index: Uint16Array };

/** Điểm trên đường viền: thụt vào bao nhiêu so với mép ngoài, và cao bao nhiêu trên trục z. Đi từ lưng ra mặt. */
type Point = readonly [inset: number, z: number];
/** Mặt cắt ở độ thụt cho trước: dãy x, y, và hướng ra ngoài, ngược chiều kim đồng hồ. */
type Section = (inset: number) => number[];

const TAU = Math.PI * 2;

const arcs = (corners: [x: number, y: number, from: number, to: number][], radius: number, steps: number) => {
  const out: number[] = [];
  for (const [x, y, from, to] of corners) {
    for (let i = 0; i <= steps; i += 1) {
      const a = from + ((to - from) * i) / steps, c = Math.cos(a), s = Math.sin(a);
      out.push(x + radius * c, y + radius * s, c, s);
    }
  }
  return out;
};

export const rounded = (w: number, h: number, corner: number, steps = 10): Section => (inset) => {
  const r = Math.max(corner - inset, 0.0001), x = w / 2 - inset - r, y = h / 2 - inset - r, q = Math.PI / 2;
  return arcs([[x, y, 0, q], [-x, y, q, q * 2], [-x, -y, q * 2, q * 3], [x, -y, q * 3, TAU]], r, steps);
};

/** Hình tròn; `teeth` là số khía quanh núm vặn. */
export const round = (radius: number, steps = 56, teeth = 0): Section => (inset) => {
  const out: number[] = [], count = teeth ? teeth * 4 : steps;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * TAU, c = Math.cos(a), s = Math.sin(a);
    const dent = teeth ? (i % 4 === 0 || i % 4 === 1 ? 0 : 0.035) : 0, r = Math.max(radius - inset, 0) * (1 - dent);
    out.push(r * c, r * s, c, s);
  }
  return out;
};

export const triangle = (size: number, corner: number, steps = 6): Section => (inset) => {
  const r = Math.max(corner - inset, 0.0001), d = size - corner, third = TAU / 3;
  return arcs([0, 1, 2].map((k) => [Math.cos(k * third) * d, Math.sin(k * third) * d, k * third - third / 2, k * third + third / 2]), r, steps);
};

/** Cung tròn một phần tư, dùng cho cạnh bo. */
const bend = (at: (a: number) => Point, steps = 6) => Array.from({ length: steps + 1 }, (_, i) => at((i / steps) * (Math.PI / 2)));

/** Thân hộp dày từ z0 tới z1, bo cạnh lưng và cạnh mặt. */
export const slab = (z0: number, z1: number, back: number, front: number): Point[][] => [
  [
    ...bend((a) => [back * (1 - Math.sin(a)), z0 + back * (1 - Math.cos(a))], back > 0.02 ? 8 : 3),
    ...bend((a) => [front * (1 - Math.cos(a)), z1 - front * (1 - Math.sin(a))], front > 0.02 ? 8 : 3),
  ],
];

/** Nút bấm mặt hơi lõm. */
export const dished = (radius: number, z0: number, z1: number, edge: number, dip: number): Point[][] => [
  [[0, z0], ...bend((a) => [edge * (1 - Math.cos(a)), z1 - edge * (1 - Math.sin(a))])],
  Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return [edge + (radius - edge) * t, z1 - dip * (1 - (1 - t) ** 2)] as Point;
  }),
];

/** Mặt vồng, như mặt kính ống ngắm. */
export const dome = (radius: number, z0: number, rise: number): Point[][] => [
  Array.from({ length: 12 }, (_, i) => {
    const a = (i / 11) * (Math.PI / 2);
    return [radius * (1 - Math.cos(a)), z0 + rise * Math.sin(a)] as Point;
  }),
];

/** `caps`: có bịt mặt lưng, mặt trước hay không. */
export function solid(section: Section, outline: Point[][], caps: [back: boolean, front: boolean] = [true, true]): Solid {
  const vertex: number[] = [], index: number[] = [];
  for (const path of outline) {
    let row = 0, width = 0;
    path.forEach(([inset, z], i) => {
      const [i0, z0] = path[Math.max(0, i - 1)], [i1, z1] = path[Math.min(path.length - 1, i + 1)];
      const size = Math.hypot(z1 - z0, i1 - i0) || 1, out = (z1 - z0) / size, up = (i1 - i0) / size, ring = section(inset);
      const start = vertex.length / 6;
      width = ring.length / 4;
      for (let j = 0; j < ring.length; j += 4) vertex.push(ring[j], ring[j + 1], z, ring[j + 2] * out, ring[j + 3] * out, up);
      if (i) {
        for (let j = 0; j < width; j += 1) {
          const k = (j + 1) % width;
          index.push(row + j, row + k, start + j, row + k, start + k, start + j);
        }
      }
      row = start;
    });
  }
  const cap = ([inset, z]: Point, up: 1 | -1) => {
    const ring = section(inset), start = vertex.length / 6, width = ring.length / 4;
    vertex.push(0, 0, z, 0, 0, up);
    for (let j = 0; j < ring.length; j += 4) vertex.push(ring[j], ring[j + 1], z, 0, 0, up);
    for (let j = 0; j < width; j += 1) {
      const a = start + 1 + j, b = start + 1 + ((j + 1) % width);
      index.push(start, up > 0 ? a : b, up > 0 ? b : a);
    }
  };
  const last = outline[outline.length - 1];
  if (caps[0]) cap(outline[0][0], -1);
  if (caps[1]) cap(last[last.length - 1], 1);
  return { vertex: new Float32Array(vertex), index: new Uint16Array(index) };
}
