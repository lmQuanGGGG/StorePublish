import { build } from "../gl/kit";
import type { Mat4, Vec3 } from "../gl/space";
import data from "./sign.json";

// Biển chữ đèn đứng trên sân trước cửa: tiêu đề trang là những hộp đèn thật trong cảnh, đi tới thì thấy thành chữ, thấy nóc chữ.
// sign.json giữ đường viền từng chữ của Mona Sans (phần vạn em) và chỗ đứng của từng dòng (mét: x sang phải, y vào nhà, z lên trên).

/** Ngôn ngữ, và khung ngang hay khung dọc (dòng đầu xếp thành hai tầng cho màn hình hẹp). */
export type SignName = keyof typeof data.signs;
type Glyph = { p: number[]; c: number[]; t: number[] };
type Row = { text: [letter: string, at: number][]; size: number; x: number; y: number; z: number; deep: number };
type Bar = [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number];

const VERTEX = `#version 300 es
layout(location = 0) in vec3 aAt;
layout(location = 1) in vec4 aSkin;    // hướng mặt (x, z), độ sâu 0..1, loại: 0 thành chữ, 1 mặt chữ, 2 bệ và thanh đỡ
layout(location = 2) in float aTurn;   // lượt sáng đèn của chữ, 0..1
uniform mat4 uView;
out vec3 vAt;
out vec4 vSkin;
flat out float vTurn;
void main() {
  vAt = aAt;
  vSkin = aSkin;
  vTurn = aTurn;
  gl_Position = uView * vec4(aAt, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vAt;
in vec4 vSkin;
flat in float vTurn;
uniform vec2 uLight;     // chữ đã sáng tới đâu, đèn trong nhà
uniform vec3 uEye;
uniform vec4 uRow[3];
out vec4 color;
void main() {
  // Từng chữ bật sáng nối nhau.
  float on = smoothstep(0.0, 1.0, (uLight.x * 1.2 - vTurn) / 0.2);
  vec3 c;
  if (vSkin.w > 0.5 && vSkin.w < 1.5) {
    c = mix(vec3(0.27, 0.28, 0.30), vec3(1.0, 0.992, 0.972), on);
  } else if (vSkin.w > 1.5) {
    // Bệ thép sơn đen: mặt trên hứng ánh sáng từ hàng chữ.
    float up = max(vSkin.y, 0.0), lit = 0.0;
    for (int i = 0; i < 3; i++) {
      float s = uRow[i].z - vAt.y, h = max(0.03, uRow[i].w + 0.2 - vAt.z);
      if (s > 0.0) lit += s * h / (s * s + h * h) * 0.22 * step(uRow[i].x - 0.2, vAt.x) * step(vAt.x, uRow[i].y + 0.2);
    }
    c = vec3(0.058, 0.063, 0.074) * (0.72 + 0.7 * up) + up * lit * uLight.x * vec3(1.0, 0.98, 0.94);
  } else {
    // Thành chữ sơn sẫm: mặt ngửa bắt ánh trời, phía sau bắt ánh đèn trong tiệm.
    float up = max(vSkin.y, 0.0), down = max(-vSkin.y, 0.0), side = abs(vSkin.x);
    c = vec3(0.105, 0.112, 0.130) * (0.8 + 0.75 * up + 0.12 * side - 0.3 * down);
    c += vec3(0.20, 0.165, 0.12) * smoothstep(0.35, 1.0, vSkin.z) * uLight.y * (0.45 + 0.55 * side);
    c *= 1.0 - 0.4 * (1.0 - smoothstep(0.0, 0.06, vSkin.z));
    c *= 0.75 + 0.25 * on;
  }
  if (vSkin.w < 0.5 || vSkin.w > 1.5) c *= 0.55 + 0.45 * uLight.y;
  color = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012, 1.0);
}`;

const STRIDE = 8;

/** Dựng khối của cả tấm biển thành một mảng điểm. */
function shapeOf(name: SignName) {
  const glyphs = data.glyphs as Record<string, Glyph>, { rows, bars } = data.signs[name] as unknown as { rows: Row[]; bars: Bar[] };
  const out: number[] = [];
  for (const [x0, x1, y0, y1, z0, z1] of bars) {
    const face = (corners: number[][], nx: number, nz: number) => {
      for (const i of [0, 1, 2, 0, 2, 3]) out.push(...corners[i], nx, nz, 0, 2, 0);
    };
    face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 0, 0);
    face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 0, 1);
    face([[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]], -1, 0);
    face([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], 1, 0);
  }
  rows.forEach(({ text, size, x, y, z, deep }, line) => {
    const length = text[text.length - 1][1];
    for (const [letter, at] of text) {
      const { p, c, t } = glyphs[letter], count = p.length / 2;
      const gx = (i: number) => x + (p[i * 2] / 1e4 + at) * size, gz = (i: number) => z + (p[i * 2 + 1] / 1e4) * size;
      const near = Array.from({ length: count }, (_, i) => [gx(i), y, gz(i)]), rear = near.map((point) => [point[0], y + deep, point[2]]);
      const turn = (line + (0.9 * at) / length) / rows.length;
      for (const i of t) out.push(...near[i], 0, 0, 0, 1, turn);
      let start = 0;
      for (const size of c) {
        // Viền ngoài và viền trong của font đi ngược chiều nhau nên pháp tuyến luôn quay ra khoảng trống.
        const point = (k: number) => start + ((k + size) % size);
        const normal = (k: number) => {
          const i = point(k), j = point(k + 1), dx = gx(j) - gx(i), dz = gz(j) - gz(i), long = Math.hypot(dx, dz) || 1;
          return [-dz / long, dx / long];
        };
        for (let k = 0; k < size; k += 1) {
          const own = normal(k), i = point(k), j = point(k + 1);
          // Cung tròn thì tô chuyển mềm giữa các đoạn, góc gãy thì giữ cạnh sắc.
          const soft = (other: number[]) => {
            if (own[0] * other[0] + own[1] * other[1] < 0.8) return own;
            const x = own[0] + other[0], z = own[1] + other[1], long = Math.hypot(x, z);
            return [x / long, z / long];
          };
          const n0 = soft(normal(k - 1)), n1 = soft(normal(k + 1));
          out.push(...near[i], ...n0, 0, 0, turn, ...near[j], ...n1, 0, 0, turn, ...rear[j], ...n1, 1, 0, turn);
          out.push(...near[i], ...n0, 0, 0, turn, ...rear[j], ...n1, 1, 0, turn, ...rear[i], ...n0, 1, 0, turn);
        }
        start += size;
      }
    }
  });
  return new Float32Array(out);
}

/** Từng dòng chữ là một dải đèn, để ánh sáng của nó hắt xuống sân (office.ts). */
export const glowOf = (name: SignName) => {
  const { rows, bars } = data.signs[name] as unknown as { rows: Row[]; bars: Bar[] };
  const glyphs = data.glyphs as Record<string, Glyph>;
  return {
    rows: rows.map(({ text, size, x, y, z }) => {
      const [letter, at] = text[text.length - 1];
      return { from: x, to: x + (at + Math.max(...glyphs[letter].p.filter((_, i) => i % 2 === 0)) / 1e4) * size, y, z, high: size * 0.7 };
    }),
    foot: [Math.min(bars[0][0], bars[1][0]), Math.max(bars[0][1], bars[1][1]), bars[1][2], bars[0][3]] as [number, number, number, number],
  };
};

export function createSign(gl: WebGL2RenderingContext) {
  const program = build(gl, VERTEX, FRAGMENT), body = gl.createVertexArray(), buffer = gl.createBuffer();
  gl.bindVertexArray(body);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (const [slot, size, offset] of [[0, 3, 0], [1, 4, 3], [2, 1, 7]]) {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
  }
  gl.bindVertexArray(null);

  let shown: { name: SignName; count: number; glow: ReturnType<typeof glowOf> } | null = null;
  return {
    get glow() { return shown?.glow ?? null; },
    show(name: SignName) {
      if (shown?.name === name) return;
      const points = shapeOf(name);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
      shown = { name, count: points.length / STRIDE, glow: glowOf(name) };
    },
    draw(view: Mat4, eye: Vec3, on: number, lamps: number) {
      if (!shown) return;
      program.use();
      gl.uniformMatrix4fv(program.at("uView"), false, view);
      gl.uniform2f(program.at("uLight"), on, lamps);
      gl.uniform3f(program.at("uEye"), ...eye);
      for (let i = 0; i < 3; i += 1) {
        const row = shown.glow.rows[i];
        gl.uniform4f(program.at(`uRow[${i}]`), row?.from ?? 0, row?.to ?? 0, row?.y ?? -99, row?.z ?? 0);
      }
      gl.bindVertexArray(body);
      gl.drawArrays(gl.TRIANGLES, 0, shown.count);
      gl.bindVertexArray(null);
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(body);
    },
  };
}
