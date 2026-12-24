import data from "./sign.json";
import rooms from "./rooms.json";

// Biển chữ đèn đứng trên bậc thềm: tiêu đề trang là những hộp đèn thật trong cảnh, đi tới thì thấy thành chữ, thấy nóc chữ.
// Kích thước và chỗ đứng lấy đúng theo ảnh đã duyệt (sign.json: đường viền từng chữ của Mona Sans, tính bằng phần vạn em; vị trí tính bằng mét).
// Mặt chữ dùng ảnh (public/walk/sign-*.webp), thành chữ và bệ tô bằng công thức đo từ ảnh đó.

/** Ngôn ngữ, và khung ngang hay khung dọc (dòng đầu xếp thành hai tầng cho màn hình hẹp). */
export type SignName = keyof typeof data.signs;
type Glyph = { p: number[]; c: number[]; t: number[] };
type Row = { text: [letter: string, at: number][]; size: number; a: number; b: number; z: number; deep: number };
type Bar = [from: number, to: number, b: number, z: number, high: number, deep: number];
type Eye = { x: number; y: number; z: number };
/** Khung nhìn: xNdc = X/Z * kx + ox, yNdc = -(Y/Z * ky + oy). */
export type View = { kx: number; ky: number; ox: number; oy: number };

export type Sign = {
  /** Tên bản đang đứng trong cảnh; null khi chưa tải xong bản nào. */
  readonly name: SignName | null;
  /** Nóc chữ cao bao nhiêu mét so với thềm. */
  readonly top: number;
  show: (name: SignName) => Promise<void>;
  draw: (eye: Eye, view: View, on: number, lamps: number) => void;
};

const VERTEX = `#version 300 es
in vec3 aRest;
in vec4 aSkin;           // hướng mặt (ngang, dọc), độ sâu 0..1, loại: 0 thành chữ, 1 mặt chữ, 2 bệ và thanh đỡ
in float aTurn;          // lượt sáng đèn của chữ, 0..1
uniform vec3 uEye;
uniform vec4 uView;
out vec3 vRest;
out vec4 vSkin;
flat out float vTurn;
void main() {
  vRest = aRest;
  vSkin = aSkin;
  vTurn = aTurn;
  vec3 q = aRest - uEye;
  gl_Position = vec4(q.x * uView.x + q.z * uView.z, -(q.y * uView.y + q.z * uView.w), q.z - 0.12, q.z);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vRest;
in vec4 vSkin;
flat in float vTurn;
uniform sampler2D uImage;
uniform vec3 uLens;
uniform vec4 uBox;
uniform vec2 uLight;     // chữ đã sáng tới đâu, đèn trong nhà
out vec4 color;
void main() {
  // Từng chữ bật sáng nối nhau.
  float on = smoothstep(0.0, 1.0, (uLight.x * 1.2 - vTurn) / 0.2);
  vec3 c;
  if (vSkin.w > 0.5 && vSkin.w < 1.5) {
    vec2 uv = (uLens.x * vRest.xy / vRest.z + uLens.yz - uBox.xy) / uBox.zw;
    c = texture(uImage, uv).rgb * mix(vec3(0.25, 0.26, 0.28), vec3(1.0), on);
  } else if (vSkin.w > 1.5) {
    c = mix(vec3(0.040, 0.044, 0.054), vec3(0.108, 0.103, 0.099), vSkin.z);
  } else {
    // Thép sơn màu đồng sẫm: mặt ngửa bắt đèn mái hiên, mặt úp tối, mép trước tối hơn một chút.
    float up = max(vSkin.y, 0.0), down = max(-vSkin.y, 0.0);
    float level = 0.128 - 0.035 * down + 0.065 * up + 0.155 * pow(up, 5.0) * (0.72 + 0.28 * smoothstep(0.1, 0.5, vSkin.z));
    c = level * mix(vec3(1.0, 0.965, 0.92), vec3(1.0, 0.91, 0.80), up);
    c *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.05, vSkin.z));
    c *= 0.75 + 0.25 * on;
  }
  if (vSkin.w < 0.5 || vSkin.w > 1.5) c *= 0.45 + 0.55 * uLight.y;
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  color = vec4(c + grain * 0.014, 1.0);
}`;

/** Máy ảnh và mép thềm đo được lúc dựng biển: tiêu cự, tâm ảnh, tầm mắt; điểm gốc và hướng chạy của mép thềm. */
const SHOT = { f: 1200, cx: 724, cy: 642, eye: 1.35 };
const EDGE = { x: -0.7168, y: 4.3666, ux: 0.69488, uy: 0.71913 };
const [F, CX, CY] = rooms.office.cam;
const FLOOR = rooms.office.door.floor;
const STRIDE = 8;

/** Điểm trên biển (a mét dọc mép thềm, lùi vào b mét, cao z mét) nằm ở đâu trên ảnh gốc. */
const pixel = (a: number, b: number, z: number) => {
  const x = EDGE.x + EDGE.ux * a - EDGE.uy * b, y = EDGE.y + EDGE.uy * a + EDGE.ux * b;
  return [SHOT.cx + (SHOT.f * x) / y, SHOT.cy + (SHOT.f * (SHOT.eye - z)) / y];
};

/** Mặt đứng cách mép thềm b mét, chuyển sang toạ độ của cảnh đi bộ mà vẫn trùng từng điểm với ảnh. */
const standing = (b: number) => {
  const foot = (a: number) => {
    const [px, py] = pixel(a, b, 0), depth = (F * FLOOR) / (py - CY);
    return [((px - CX) / F) * depth, depth];
  };
  const [x0, z0] = foot(0), [x1, z1] = foot(4), nx = z1 - z0, nz = x0 - x1, far = nx * x0 + nz * z0;
  return (a: number, z: number) => {
    const [px, py] = pixel(a, b, z), u = (px - CX) / F, v = (py - CY) / F, depth = far / (nx * u + nz);
    return [u * depth, v * depth, depth];
  };
};

/** Dựng khối của cả tấm biển thành một mảng điểm. */
function build(name: SignName) {
  const glyphs = data.glyphs as Record<string, Glyph>, { rows, bars } = data.signs[name] as unknown as { rows: Row[]; bars: Bar[] };
  const out: number[] = [];
  let top = 0;
  for (const [from, to, b, z, high, deep] of bars) {
    const front = standing(b), back = standing(b + deep), end = z + high;
    const face = (corners: number[][], shade: number[]) => {
      for (const i of [0, 1, 2, 0, 2, 3]) out.push(...corners[i], 0, 0, shade[i], 2, 0);
    };
    face([back(from, z), back(from, end), front(from, end), front(from, z)], [0, 0.4, 0.4, 0]);
    face([back(to, z), back(to, end), front(to, end), front(to, z)], [0, 0.4, 0.4, 0]);
    face([back(from, end), back(to, end), front(to, end), front(from, end)], [1, 1, 0.55, 0.55]);
    face([front(from, z), front(to, z), front(to, end), front(from, end)], [0, 0, 0.55, 0.55]);
  }
  rows.forEach(({ text, size, a, b, z, deep }, line) => {
    const front = standing(b), back = standing(b + deep), length = text[text.length - 1][1];
    for (const [letter, at] of text) {
      const { p, c, t } = glyphs[letter], count = p.length / 2;
      const gx = (i: number) => a + (p[i * 2] / 1e4 + at) * size, gy = (i: number) => z + (p[i * 2 + 1] / 1e4) * size;
      const near = Array.from({ length: count }, (_, i) => front(gx(i), gy(i))), rear = near.map((_, i) => back(gx(i), gy(i)));
      const turn = (line + (0.9 * at) / length) / rows.length;
      for (const i of t) out.push(...near[i], 0, 0, 0, 1, turn);
      let start = 0;
      for (const size of c) {
        // Viền ngoài và viền trong của font đi ngược chiều nhau nên pháp tuyến luôn quay ra khoảng trống.
        const point = (k: number) => start + ((k + size) % size);
        const normal = (k: number) => {
          const i = point(k), j = point(k + 1), dx = gx(j) - gx(i), dy = gy(j) - gy(i), long = Math.hypot(dx, dy) || 1;
          return [-dy / long, dx / long];
        };
        for (let k = 0; k < size; k += 1) {
          const own = normal(k), i = point(k), j = point(k + 1);
          // Cung tròn thì tô chuyển mềm giữa các đoạn, góc gãy thì giữ cạnh sắc.
          const soft = (other: number[]) => {
            if (own[0] * other[0] + own[1] * other[1] < 0.8) return own;
            const x = own[0] + other[0], y = own[1] + other[1], long = Math.hypot(x, y);
            return [x / long, y / long];
          };
          const n0 = soft(normal(k - 1)), n1 = soft(normal(k + 1));
          out.push(...near[i], ...n0, 0, 0, turn, ...near[j], ...n1, 0, 0, turn, ...rear[j], ...n1, 1, 0, turn);
          out.push(...near[i], ...n0, 0, 0, turn, ...rear[j], ...n1, 1, 0, turn, ...rear[i], ...n0, 1, 0, turn);
        }
        start += size;
      }
      for (let i = 0; i < count; i += 1) top = Math.max(top, gy(i));
    }
  });
  return { points: new Float32Array(out), top };
}

export function createSign(gl: WebGL2RenderingContext, link: (vertex: string, fragment: string) => WebGLProgram, load: (name: string) => Promise<WebGLTexture | null>): Sign {
  const program = link(VERTEX, FRAGMENT);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const uniform = { eye: at("uEye"), view: at("uView"), lens: at("uLens"), box: at("uBox"), light: at("uLight") };
  const body = gl.createVertexArray(), buffer = gl.createBuffer();
  gl.bindVertexArray(body);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (const [name, size, offset] of [["aRest", 3, 0], ["aSkin", 4, 3], ["aTurn", 1, 7]] as const) {
    const slot = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
  }
  gl.bindVertexArray(null);

  let shown: { name: SignName; image: WebGLTexture; count: number; top: number } | null = null, wanted: SignName | null = null;
  return {
    get name() { return shown?.name ?? null; },
    get top() { return shown?.top ?? 0; },
    show: async (name) => {
      wanted = name;
      if (shown?.name === name) return;
      const [image] = await Promise.all([load(`sign-${name}`), load(`sign-${name}-fx`)]);
      // Đổi ngôn ngữ liên tiếp thì chỉ dựng bản sau cùng.
      if (!image || wanted !== name) return;
      const { points, top } = build(name);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
      shown = { name, image, count: points.length / STRIDE, top };
    },
    draw: (eye, view, on, lamps) => {
      if (!shown) return;
      const [left, up, right, down] = data.boxes[shown.name];
      gl.useProgram(program);
      gl.bindVertexArray(body);
      gl.bindTexture(gl.TEXTURE_2D, shown.image);
      gl.uniform3f(uniform.eye, eye.x, eye.y, eye.z);
      gl.uniform4f(uniform.view, view.kx, view.ky, view.ox, view.oy);
      gl.uniform3f(uniform.lens, F, CX, CY);
      gl.uniform4f(uniform.box, left, up, right - left, down - up);
      gl.uniform2f(uniform.light, on, lamps);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.drawArrays(gl.TRIANGLES, 0, shown.count);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(null);
    },
  };
}
