// Phép tính không gian vừa đủ cho các cảnh 3D của trang: ma trận 4x4 xếp theo cột như WebGL cần, và góc xoay dạng quaternion.

export type Vec3 = readonly [number, number, number];
export type Quat = readonly [number, number, number, number];
export type Mat4 = Float32Array;

export const STILL: Quat = [0, 0, 0, 1];

export const spin = (axis: Vec3, angle: number): Quat => {
  const size = Math.hypot(...axis) || 1, s = Math.sin(angle / 2) / size;
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
};

/** Xoay b trước rồi tới a. */
export const both = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];

export const times = (a: Mat4, b: Mat4): Mat4 => {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) {
    let sum = 0;
    for (let k = 0; k < 4; k += 1) sum += a[k * 4 + r] * b[c * 4 + k];
    out[c * 4 + r] = sum;
  }
  return out;
};

export const place = ([x, y, z]: Vec3, [qx, qy, qz, qw]: Quat, size = 1): Mat4 => new Float32Array([
  (1 - 2 * (qy * qy + qz * qz)) * size, 2 * (qx * qy + qz * qw) * size, 2 * (qx * qz - qy * qw) * size, 0,
  2 * (qx * qy - qz * qw) * size, (1 - 2 * (qx * qx + qz * qz)) * size, 2 * (qy * qz + qx * qw) * size, 0,
  2 * (qx * qz + qy * qw) * size, 2 * (qy * qz - qx * qw) * size, (1 - 2 * (qx * qx + qy * qy)) * size, 0,
  x, y, z, 1,
]);

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const size = Math.hypot(...a) || 1;
  return [a[0] / size, a[1] / size, a[2] / size];
};
const along = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Máy quay đứng ở `eye` nhìn vào `look`; `tall` là góc mở dọc (radian); `shift` dời tâm khung hình (theo nửa khung). */
export const camera = (eye: Vec3, look: Vec3, tall: number, aspect: number, shift: readonly [number, number] = [0, 0]): Mat4 => {
  const back = unit(minus(eye, look)), right = unit(cross([0, 1, 0], back)), up = cross(back, right);
  const view = new Float32Array([right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, -along(right, eye), -along(up, eye), -along(back, eye), 1]);
  const f = 1 / Math.tan(tall / 2), near = 0.5, far = 80;
  const lens = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -shift[0], -shift[1], (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
  return times(lens, view);
};

/** Nghịch đảo ma trận 4x4 bất kỳ. */
export const back = (m: Mat4): Mat4 => {
  const a = Array.from({ length: 4 }, (_, r) => Array.from({ length: 8 }, (_, c) => (c < 4 ? m[c * 4 + r] : c - 4 === r ? 1 : 0)));
  for (let c = 0; c < 4; c += 1) {
    let best = c;
    for (let r = c + 1; r < 4; r += 1) if (Math.abs(a[r][c]) > Math.abs(a[best][c])) best = r;
    [a[c], a[best]] = [a[best], a[c]];
    const lead = a[c][c] || 1e-9;
    for (let k = 0; k < 8; k += 1) a[c][k] /= lead;
    for (let r = 0; r < 4; r += 1) {
      if (r === c) continue;
      const by = a[r][c];
      for (let k = 0; k < 8; k += 1) a[r][k] -= by * a[c][k];
    }
  }
  return new Float32Array(Array.from({ length: 16 }, (_, i) => a[i % 4][4 + Math.floor(i / 4)]));
};

/** Điểm trong không gian rơi vào đâu trên khung hình: x, y từ 0 tới 1, gốc ở góc trên bên trái. */
export const onScreen = (m: Mat4, [x, y, z]: Vec3): [number, number] => {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 + 0.5, 0.5 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5];
};
