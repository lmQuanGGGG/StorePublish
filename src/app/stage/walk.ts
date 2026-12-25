import { guard, pacer, sharpness } from "../gl/kit";
import { times, type Vec3 } from "../gl/space";
import { aspectOf, createOffice, focalOf, gaze, lens, type Lens, type ShotSet } from "./office";
import data from "./office.json";
import { createSign, type SignName } from "./sign";
import { HOUSE, mix, seg, SHOTS, smooth, track } from "./timeline";

// Một cú máy liền: từ vỉa hè, lướt qua nóc biển chữ, vào cửa, qua khu làm việc, phòng khách, rồi đi thẳng vào màn hình phòng họp.
// Hình và khối của căn nhà ở office.ts, biển chữ ở sign.ts; tệp này lo đường đi, khung hình và trang trắng trong tivi.

/** Trang trắng đang trượt lên trong tivi, tính theo phần của khung nhìn (0..1); zoom = 1 khi máy quay vào tới nơi. */
export type Sheet = { left: number; right: number; top: number; bottom: number; edge: number; zoom: number };

/** Tấm ảnh nền lúc mở trang nằm ở đâu trong khung nhìn: tâm ảnh và bề rộng (px). Cảnh 3D mở màn trùng khít với nó. */
export type Opening = { x: number; y: number; width: number };

export type Walk = {
  /** Vẽ một khung hình; trả về vị trí trang trắng trong tivi nếu nó đang hiện. light: đèn trong nhà, on: biển chữ đã sáng tới đâu. */
  render: (p: number, light: number, on: number, pointer: { x: number; y: number }) => Sheet | null;
  /** tall: khung dọc, đi đường riêng và dùng bộ hình dọc. */
  resize: (width: number, height: number, opening: Opening, tall: boolean) => void;
  /** Đổi biển chữ theo ngôn ngữ và khung màn hình. */
  setSign: (name: SignName) => void;
  dispose: () => void;
};

type Options = { canvas: HTMLCanvasElement; sign: SignName; tall: boolean; onAsset: () => void; onLost: () => void };

const KEYS = data.path.d.map(([p]) => p);

export async function createWalk({ canvas, sign: firstSign, tall, onAsset, onLost }: Options): Promise<Walk> {
  const context = canvas.getContext("webgl2", { alpha: false, antialias: true });
  if (!context) throw new Error("Trình duyệt không chạy được WebGL2");
  const gl = context, release = guard(gl, onLost);

  let set: ShotSet = tall ? "m" : "d", width = 1, height = 1, near = 1;
  let opening: Lens = { focal: 1, x: 0, y: 0 }, usual = opening;
  const office = await createOffice(gl, HOUSE, onAsset), sign = createSign(gl);
  sign.show(firstSign);
  await office.attend(set, 0, 1);

  const [tvX, tvRight, tvLow, , tvLeft, tvHigh] = office.tv, middle: Vec3 = [tvX, (tvLeft + tvRight) / 2, (tvHigh + tvLow) / 2];
  /** Đường máy quay, thêm chặng cuối vào sát tivi; dừng khi màn hình vừa phủ kín khung nhìn nên phải tính theo cỡ cửa sổ. */
  const route = () => {
    const end = SHOTS.white[0] + 0.012, stop = [end, tvX - near, middle[1], middle[2], tvX, middle[1], middle[2]];
    return Array.from({ length: 6 }, (_, axis) => track([...data.path[set], stop].map((key) => [key[0], key[axis + 1]] as const)));
  };
  let axes = route();

  let share = 1, drawn = 0;
  const spread = () => {
    const ratio = sharpness(width, height, 2, 3.6e6) * share;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const pace = pacer((next) => {
    share = next;
    spread();
  });

  const legOf = (p: number) => {
    const i = KEYS.findLastIndex((key) => key <= p);
    return i >= KEYS.length - 1 ? KEYS.length - 1 : i + (p - KEYS[i]) / (KEYS[i + 1] - KEYS[i]);
  };

  return {
    render(p, light, on, pointer) {
      const now = performance.now();
      if (on >= 1) pace((now - drawn) / 1000); // lúc mới mở trang máy còn bận nạp, chưa tính
      drawn = now;
      const settle = 1 - smooth(seg(p, [0.79, 0.91])), start = 1 - smooth(seg(p, SHOTS.frame));
      const at = axes.map((axis) => axis(p)), look = at.slice(3) as unknown as Vec3;
      const flat = Math.hypot(look[0] - at[0], look[1] - at[1]) || 1, side = pointer.x * 0.16 * settle;
      const eye: Vec3 = [at[0] + ((look[1] - at[1]) / flat) * side, at[1] - ((look[0] - at[0]) / flat) * side, at[2] - pointer.y * 0.07 * settle];
      const frame = { focal: mix(usual.focal, opening.focal, start), x: mix(usual.x, opening.x, start), y: mix(usual.y, opening.y, start) };
      const view = times(lens(frame, width, height), gaze(eye, look)), leg = legOf(p), page = smooth(seg(p, SHOTS.screen));
      void office.attend(set, leg).catch(() => undefined);
      const glow = sign.glow ?? { rows: [], foot: [0, 0, 99, 99] as [number, number, number, number] };
      if (!office.draw(set, { eye, view, leg, lamps: light, doors: smooth(seg(p, SHOTS.doors)), page, glow: { on, ...glow } })) return null;
      if (at[1] < -1) sign.draw(view, eye, on, light);
      if (page <= 0) return null;
      const spot = (y: number, z: number) => {
        const w = view[3] * tvX + view[7] * y + view[11] * z + view[15];
        return [((view[0] * tvX + view[4] * y + view[8] * z + view[12]) / w + 1) / 2, (1 - (view[1] * tvX + view[5] * y + view[9] * z + view[13]) / w) / 2];
      };
      const [left, top] = spot(tvLeft, tvHigh), [right, bottom] = spot(tvRight, tvLow);
      return { left, right, top, bottom, edge: bottom - page * (bottom - top), zoom: near / Math.max(near, tvX - eye[0]) };
    },
    resize(w, h, first, upright) {
      width = w;
      height = h;
      set = upright ? "m" : "d";
      opening = { focal: focalOf(upright ? "o" : "d") * first.width, x: first.x, y: first.y };
      spread();
      // Hình phủ kín khung nhìn, dư một chút để rê chuột không hở mép.
      usual = { focal: focalOf(set) * Math.max(w, h * aspectOf(set)) * 1.03, x: w / 2, y: h / 2 };
      near = Math.min(((tvLeft - tvRight) * usual.focal) / w, ((tvHigh - tvLow) * usual.focal) / h) * 0.94;
      axes = route();
    },
    setSign: (name) => sign.show(name),
    dispose() {
      office.dispose();
      sign.dispose();
      release();
    },
  };
}
