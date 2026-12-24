// Mốc thời gian của màn đầu trang, tính theo tiến độ cuộn 0..1.
// Hình (walk.ts) và chữ (HeroStage.tsx) dùng chung nên luôn khớp nhau: muốn chỉnh nhịp thì sửa ở đây.

export type Span = readonly [from: number, to: number];

export const SHOTS = {
  /** Khung hình lúc mở trang (thấy trọn biển chữ) chuyển dần về khung đi bộ. */
  frame: [0.03, 0.155],
  /** Chân ảnh tối dưới biển chữ (màn hình dọc) tan đi. */
  foot: [0.04, 0.085],
  /** Hai cánh cửa kính mở ra. */
  doors: [0.115, 0.205],
  /** Ánh đèn trong nhà đổi từ vàng sáng (nhìn từ phố) sang dịu (đứng bên trong). */
  inside: [0.07, 0.19],
  /** Khung cửa đen lướt ngang ống kính để sang phòng kế: khu làm việc → phòng khách → phòng họp. */
  wipes: [[0.45, 0.55], [0.67, 0.77]],
  /** Trong màn hình phòng họp, trang của khu kế tiếp trượt lên trong lúc máy quay đi thẳng vào. */
  screen: [0.872, 0.93],
  /** Trắng hẳn, bằng màu nền của khu kế tiếp. */
  white: [0.93, 0.955],
} as const satisfies Record<string, Span | readonly Span[]>;

/** Khoảng hiện của từng khối chữ, theo thứ tự các phòng đi qua. */
export const CAPTIONS = {
  intro: [-1, 0.05],
  rooms: [[0.222, 0.316], [0.338, 0.438], [0.555, 0.66], [0.775, 0.872]],
} as const satisfies Record<string, Span | readonly Span[]>;

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
export const seg = (p: number, [from, to]: Span) => clamp01((p - from) / (to - from));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Vị trí ngang của khung cửa lướt qua (1 = mép phải, 0 = mép trái); bắt đầu và kết thúc ở ngoài màn hình. */
export const seam = (p: number, span: Span) => {
  const t = seg(p, span);
  return mix(1.14, -0.14, mix(t, smooth(t), 0.4));
};

/** Đường cong mượt đi qua các mốc [tiến độ, giá trị]; không vọt lố và không khựng ở giữa mốc. */
export function track(keys: readonly (readonly [p: number, value: number])[]) {
  const n = keys.length;
  const slope = keys.slice(1).map(([p, v], i) => (v - keys[i][1]) / (p - keys[i][0]));
  const tangent = keys.map((_, i) => {
    if (i === 0 || i === n - 1) return 0;
    const a = slope[i - 1], b = slope[i];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (p: number) => {
    if (p <= keys[0][0]) return keys[0][1];
    if (p >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (p > keys[i + 1][0]) i += 1;
    const width = keys[i + 1][0] - keys[i][0], t = (p - keys[i][0]) / width, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * keys[i][1] + (t3 - 2 * t2 + t) * width * tangent[i] + (3 * t2 - 2 * t3) * keys[i + 1][1] + (t3 - t2) * width * tangent[i + 1];
  };
}
