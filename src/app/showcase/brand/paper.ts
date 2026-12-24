import { build, guard, picture, type Program } from "../../gl/kit";
import { camera, times, type Mat4, type Vec3 } from "../../gl/space";

// Mặt bàn đón nắng cửa sổ, trên bàn là giấy in: mỗi tờ là một lưới cong được như giấy thật (chỉ uốn theo một hướng, không giãn),
// có bóng đổ mềm, có độ bóng của giấy và lấy nét như ống kính chụp cận.
// Đơn vị là đề-xi-mét. Bàn nằm ở y = 0, máy quay đứng phía z dương, mép trên của tờ giấy quay về phía z âm.

export type Paper = {
  name: string;
  size: readonly [number, number];
  at: Vec3;
  /** Quay trên mặt bàn, ngẩng mép trên, nghiêng sang bên (radian). */
  turn: Vec3;
  /** Giấy cong: hướng cong, chỗ bắt đầu cuộn mép, độ võng cả tờ và độ cuộn mép (một chia cho bán kính). */
  bend: readonly [number, number, number, number];
};

export type Look = {
  /** Điểm máy quay nhìn vào, và vùng quanh đó phải lọt trong khung hình. */
  spot: Vec3;
  frame: readonly [number, number];
  /** Nhìn từ trên xuống bao nhiêu độ, đứng lệch sang bên, nghiêng máy (radian). */
  tilt: number;
  side: number;
  lean: number;
  /** Dời cảnh trong khung hình (theo nửa khung). */
  shift: readonly [number, number];
  /** Điểm lấy nét và độ mở ống kính: càng mở, chỗ ngoài điểm nét càng nhoè. */
  focus: Vec3;
  iris: number;
};

export type Desk = {
  look: Look;
  /** Xếp từ dưới lên trên. */
  papers: readonly Paper[];
  /** Dòng chữ sơn trên mặt bàn: chỗ đứng, bề ngang và độ hiện. */
  words?: { name: string; at: readonly [number, number]; wide: number; on: number };
  time: number;
};

export type Press = ReturnType<typeof createPress>;

export const A3 = [4.2, 2.97] as const;
/** Hai bộ giấy nằm cách nhau bấy nhiêu, cũng là khoảng cách giữa hai ô cửa sổ. */
export const GAP = 11;
const FOLDER = "/brand/", MAP = 1280, DEEP = 14, LENS = 1.9;
const SUN: Vec3 = (() => {
  const l = [-0.62, 1, -0.5], size = Math.hypot(...l);
  return [l[0] / size, l[1] / size, l[2] / size];
})();
/** Nền trang (`--paper` trong showcase.css): mặt bàn tối dần rồi tan hẳn vào màu này. */
const PAGE: Vec3 = [0.039, 0.043, 0.055];

const BEND = `
uniform vec2 size;
uniform float spare;
uniform vec3 where;
uniform mat3 turn;
uniform vec4 bend;
vec2 run(float s, float k, float a) {
  return abs(k) < 1e-4 ? s * vec2(cos(a), sin(a)) : vec2(sin(a + k * s) - sin(a), cos(a) - cos(a + k * s)) / k;
}
// Đi dọc theo hướng cong: khúc đầu võng nhẹ, qua mốc bend.y thì cuộn thêm.
void lay(vec2 p, out vec3 at, out vec3 normal, out float far_) {
  vec2 d = vec2(cos(bend.x), sin(bend.x)), r;
  float s = dot(p, d), q = dot(p, vec2(-d.y, d.x)), a;
  far_ = s - bend.y;
  if (far_ < 0.0) { r = run(s, bend.z, 0.0); a = bend.z * s; }
  else { float from = bend.z * bend.y; r = run(bend.y, bend.z, 0.0) + run(far_, bend.z + bend.w, from); a = from + (bend.z + bend.w) * far_; }
  vec2 f = d * r.x + vec2(-d.y, d.x) * q;
  at = turn * vec3(f.x, r.y, -f.y) + where;
  normal = turn * vec3(-sin(a) * d.x, cos(a), sin(a) * d.y);
}`;

const SHEET_V = `#version 300 es
precision highp float;
layout(location=0) in vec2 k;
uniform mat4 view;
${BEND}
out vec2 vAt;
out vec3 vPos, vNormal;
out float vDeep, vFar;
void main() {
  vAt = (k - 0.5) * (size + spare * 2.0);
  lay(vAt, vPos, vNormal, vFar);
  gl_Position = view * vec4(vPos, 1.0);
  vDeep = gl_Position.w;
}`;

const CAST_V = `#version 300 es
precision highp float;
layout(location=0) in vec2 k;
uniform mat4 view;
${BEND}
void main() { vec3 at, normal; float far_; lay((k - 0.5) * size, at, normal, far_); gl_Position = view * vec4(at, 1.0); }`;

const CAST_F = `#version 300 es
void main() {}`;

// Nắng chiếu xiên qua cửa sổ: ô cửa và tán lá in xuống bàn, lên cả mặt giấy cong. Bóng của giấy tính từ ảnh độ sâu nhìn từ phía nắng,
// giấy càng ở cao thì bóng càng loang.
const LIGHT = `
uniform highp sampler2DShadow lid;
uniform highp sampler2D deep;
uniform sampler2D window;
uniform mat4 sun;
uniform vec3 toSun, eye;
uniform float cover, time;
const vec3 WARM = vec3(0.545, 0.495, 0.415), SKY = vec3(0.52, 0.545, 0.58), BOUNCE = vec3(0.3, 0.28, 0.26);
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec2 disk(int i, float n, float a) { float r = sqrt((float(i) + 0.5) / n), t = float(i) * 2.399963 + a; return r * vec2(cos(t), sin(t)); }
/** x: phần nắng còn lọt tới, y: bị giấy che phía trên nhiều hay ít. */
vec2 sunlit(vec3 p, vec3 n) {
  float texel = cover * 2.0 / ${MAP}.0;
  vec3 s = (sun * vec4(p + n * texel * 1.6, 1.0)).xyz * 0.5 + 0.5;
  if (any(lessThan(s.xy, vec2(0.01))) || any(greaterThan(s.xy, vec2(0.99)))) return vec2(1.0, 0.0);
  // Mặt giấy nằm nghiêng so với nắng: dò sang bên bao nhiêu thì độ sâu của chính mặt ấy cũng đổi bấy nhiêu, phải trừ ra.
  vec2 slope = vec2(dot(n, vec3(sun[0][0], sun[1][0], sun[2][0])), dot(n, vec3(sun[0][1], sun[1][1], sun[2][1]))) * cover * cover / (max(dot(n, toSun), 0.15) * ${DEEP.toFixed(1)});
  float a = grain(gl_FragCoord.xy) * 6.2832, reach = 0.5 / cover, gap = 0.0, many = 0.0, near = 0.0005;
  for (int i = 0; i < 10; i++) {
    vec2 o = disk(i, 10.0, a) * reach;
    float d = texture(deep, s.xy + o).r, own = s.z + dot(o, slope);
    if (d < own - near) { gap += own - d; many += 1.0; }
  }
  if (many < 0.5) return vec2(1.0, 0.0);
  float wide = clamp(gap / many * ${(DEEP * 2).toFixed(1)} * 0.11 / (cover * 2.0), 0.7 / ${MAP}.0, reach * 0.9), lit = 0.0;
  for (int i = 0; i < 14; i++) { vec2 o = disk(i, 14.0, a) * wide; lit += texture(lid, vec3(s.xy + o, s.z + dot(o, slope) - near * 0.6)); }
  return vec2(lit / 14.0, many / 10.0);
}
float pane(vec3 p) {
  vec2 g = p.xz - toSun.xz * p.y / toSun.y, uv;
  // Mỗi bộ giấy nằm đúng dưới một ô cửa sổ.
  g.x -= ${GAP.toFixed(1)} * floor(g.x / ${GAP.toFixed(1)} + 0.5);
  uv = mat2(0.96, 0.27, -0.27, 0.96) * (g - vec2(0.1, 0.1)) / vec2(10.6, 10.8) + 0.5;
  vec2 sway = 0.006 * vec2(sin(time * 0.55 + uv.y * 7.0) + 0.6 * sin(time * 0.83 + uv.x * 9.0), cos(time * 0.47 + uv.x * 8.0));
  return textureLod(window, uv, 0.0).r * mix(0.26, 1.0, textureLod(window, uv + sway, 0.0).g);
}
vec3 shade(vec3 p, vec3 n, float through, out float ray) {
  float side = dot(n, toSun);
  vec2 s = sunlit(p, side > 0.0 ? n : -n);
  ray = s.x * pane(p);
  return (mix(BOUNCE, SKY, n.y * 0.5 + 0.5) * (1.0 - 0.34 * s.y)) + WARM * ray * (side > 0.0 ? side : -side * through) * 1.12;
}`;

const LENS_F = `
uniform float focus, iris;
in float vDeep;
float ring() { return iris * abs(1.0 / vDeep - 1.0 / focus); }
/** Đọc ảnh tại uv, nhoè theo vòng nhoè của ống kính (bán kính tính bằng điểm ảnh màn hình). */
vec4 lens(sampler2D map, vec2 uv, vec2 dx, vec2 dy, float r) {
  if (r < 0.75) return textureGrad(map, uv, dx * 0.8, dy * 0.8);
  float wide = max(0.8, r * 0.52), a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 12; i++) {
    float d = sqrt((float(i) + 0.5) / 12.0) * r, t = float(i) * 2.399963 + a;
    sum += textureGrad(map, uv + dx * d * cos(t) + dy * d * sin(t), dx * wide, dy * wide);
  }
  return sum / 12.0;
}`;

const SHEET_F = `#version 300 es
precision highp float;
in vec2 vAt;
in vec3 vPos, vNormal;
in float vFar;
uniform sampler2D map;
uniform vec2 size;
uniform vec4 bend;
uniform float part, lying, come;
out vec4 color;
${LIGHT}
${LENS_F}
void main() {
  if (part * vFar < 0.0) discard;
  vec2 q = abs(vAt) - size * 0.5, uv = vec2(vAt.x / size.x + 0.5, 0.5 - vAt.y / size.y), dx = dFdx(uv), dy = dFdy(uv);
  float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0), px = max(length(vec2(dFdx(edge), dFdy(edge))), 1e-5), r = ring();
  float whole = smoothstep(1.0, -1.0, edge / (px * max(0.75, r)));
  // Khe tối sát mép tờ giấy đang nằm trên mặt bàn hoặc trên tờ khác.
  float crease = lying * 0.42 * exp(-max(edge, 0.0) / 0.035) * smoothstep(0.15, 0.09, edge);
  if (whole + crease < 0.004) discard;
  vec3 n = normalize(vNormal), v = normalize(eye - vPos);
  // Giấy không bao giờ phẳng tuyệt đối: gợn rất nhẹ để ánh sáng chạy trên mặt giấy.
  n = normalize(n + 0.022 * vec3(sin(vAt.x * 1.9 + vAt.y * 0.7), 0.0, cos(vAt.y * 2.3 - vAt.x * 0.8)));
  bool back = dot(n, v) < 0.0;
  if (back) n = -n;
  vec3 ink = lens(map, uv, dx, dy, r).rgb;
  if (back) ink = mix(vec3(0.95, 0.935, 0.9), ink, 0.07);
  float ray;
  vec3 light = shade(vPos, n, 0.42, ray), c = ink * light;
  float shine = pow(max(dot(n, normalize(v + toSun)), 0.0), 46.0) * ray, glance = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  c += WARM * shine * (back ? 0.05 : 0.2) + SKY * glance * (back ? 0.04 : 0.13);
  // Cạnh giấy bắt sáng.
  c *= 1.0 + 0.16 * smoothstep(0.016, 0.0, -edge) * smoothstep(0.012, 0.003, px) * (back ? -1.0 : 1.0);
  color = vec4(min(c, 1.0) * whole, whole + (1.0 - whole) * crease) * come;
}`;

const TABLE_V = `#version 300 es
precision highp float;
uniform mat4 view;
uniform vec4 room;
out vec3 vPos;
out float vDeep;
void main() {
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1), p = mix(room.xy, room.zw, k);
  vPos = vec3(p.x, 0.0, p.y);
  gl_Position = view * vec4(vPos, 1.0);
  vDeep = gl_Position.w;
}`;

const TABLE_F = `#version 300 es
precision highp float;
in vec3 vPos;
uniform sampler2D map;
uniform vec4 words;
uniform vec2 screen;
uniform float on;
uniform vec3 page;
out vec4 color;
${LIGHT}
${LENS_F}
float speck(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(speck(i), speck(i + vec2(1, 0)), f.x), mix(speck(i + vec2(0, 1)), speck(i + 1.0), f.x), f.y); }
void main() {
  float r = ring(), px = length(fwidth(vPos.xz)) * max(1.0, r), ray;
  // Mặt bàn sơn mờ: hạt mịn hiện ra khi nhìn gần, mảng loang rất nhẹ khi nhìn xa.
  float fine = (cloud(vPos.xz * 42.0) - 0.5) * smoothstep(0.03, 0.006, px) + (cloud(vPos.xz * 13.0) - 0.5) * 0.5 * smoothstep(0.1, 0.02, px);
  float wide = cloud(vPos.xz * 0.55) * 0.6 + cloud(vPos.xz * 1.7) * 0.4;
  vec3 paint = vec3(0.235, 0.222, 0.214) * (0.86 + 0.28 * wide) * (1.0 + 0.2 * fine);
  if (on > 0.0) {
    vec2 uv = (vPos.xz - words.xy) / words.zw, dx = dFdx(uv), dy = dFdy(uv);
    if (all(greaterThan(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)))) paint = mix(paint, vec3(0.93, 0.92, 0.89), lens(map, uv, dx, dy, r).a * on);
  }
  vec3 n = vec3(0.0, 1.0, 0.0), v = normalize(eye - vPos), c = paint * shade(vPos, n, 0.0, ray);
  c += WARM * ray * 0.035 * pow(max(dot(n, normalize(v + toSun)), 0.0), 14.0);
  vec2 s = gl_FragCoord.xy / screen;
  float fade = smoothstep(0.0, 0.2, s.y) * smoothstep(0.0, 0.16, 1.0 - s.y) * smoothstep(-0.12, 0.22, s.x) * smoothstep(-0.12, 0.22, 1.0 - s.x) * smoothstep(46.0, 16.0, vDeep);
  color = vec4(mix(page, c, fade), 1.0);
}`;

const COLS = 48, ROWS = 34;

export function createPress(canvas: HTMLCanvasElement, small: boolean, onLost: () => void) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const release = guard(gl, onLost);
  let sheet: Program, cast: Program, table: Program;
  try {
    sheet = build(gl, SHEET_V, SHEET_F);
    cast = build(gl, CAST_V, CAST_F);
    table = build(gl, TABLE_V, TABLE_F);
  } catch (error) {
    if (process.env.NODE_ENV !== "production") console.error(error);
    release();
    return null;
  }

  const grid = gl.createVertexArray(), none = gl.createVertexArray();
  gl.bindVertexArray(grid);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(Array.from({ length: (COLS + 1) * (ROWS + 1) }, (_, i) => [(i % (COLS + 1)) / COLS, Math.floor(i / (COLS + 1)) / ROWS]).flat()), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(Array.from({ length: COLS * ROWS }, (_, i) => {
    const a = Math.floor(i / COLS) * (COLS + 1) + (i % COLS), b = a + COLS + 1;
    return [a, a + 1, b, a + 1, b + 1, b];
  }).flat()), gl.STATIC_DRAW);

  // Ảnh độ sâu nhìn từ phía nắng, đọc bằng hai cách: so sánh (cho bóng mềm) và lấy thẳng độ sâu (để biết giấy che ở cao bao nhiêu).
  const shadow = gl.createTexture(), dark = gl.createFramebuffer(), plain = gl.createSampler(), compare = gl.createSampler();
  gl.bindTexture(gl.TEXTURE_2D, shadow);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, MAP, MAP);
  for (const sampler of [plain, compare]) {
    gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.samplerParameteri(sampler, gl.TEXTURE_MIN_FILTER, sampler === plain ? gl.NEAREST : gl.LINEAR);
    gl.samplerParameteri(sampler, gl.TEXTURE_MAG_FILTER, sampler === plain ? gl.NEAREST : gl.LINEAR);
  }
  gl.samplerParameteri(compare, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.samplerParameteri(compare, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  gl.bindFramebuffer(gl.FRAMEBUFFER, dark);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadow, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  const textures = new Map<string, WebGLTexture>(), tall = new Map<string, number>(), born = new Map<string, number>();
  const keep = (name: string, source: TexImageSource, wrap: number = gl.CLAMP_TO_EDGE) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, small ? 4 : 8);
    const old = textures.get(name);
    if (old) gl.deleteTexture(old);
    else born.set(name, performance.now());
    textures.set(name, texture);
  };
  const flat = (r: number, g: number, b: number, a: number) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([r, g, b, a]));
    return texture;
  };
  const noon = flat(0, 0, 0, 255);
  /** Tệp đã xin cho từng tên; xin hỏng thì thôi không vẽ tờ đó, đi xa rồi quay lại mới xin lần nữa. */
  const asked = new Map<string, string>();
  const load = async (name: string, file: string, wrap?: number) => {
    if (asked.get(name) === file) return;
    asked.set(name, file);
    const image = await picture(`${FOLDER}${file}.webp`).catch(() => null);
    if (image && asked.get(name) === file) keep(name, image, wrap);
  };
  void load("window", "window", gl.REPEAT);

  let width = 1, height = 1, scale = 1;
  const eyeOf = ({ spot, tilt, side }: Look, far: number): Vec3 => [spot[0] + far * Math.sin(side) * Math.cos(tilt), spot[1] + far * Math.sin(tilt), spot[2] + far * Math.cos(side) * Math.cos(tilt)];

  /** Ma trận nhìn của máy quay, để trang biết điểm nào trên bàn rơi vào đâu trên màn hình. */
  const sight = (look: Look) => {
    const long = LENS * Math.sqrt(width * height), far = long / Math.min(width / look.frame[0], height / look.frame[1]), eye = eyeOf(look, far);
    const c = Math.cos(look.lean), s = Math.sin(look.lean), wide = width / height;
    const lean = new Float32Array([c, s * wide, 0, 0, -s / wide, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    return { eye, long, view: times(lean, camera(eye, look.spot, 2 * Math.atan(height / 2 / long), wide, look.shift)) };
  };

  const sunView = (look: Look): { matrix: Mat4; cover: number } => {
    const cover = Math.min(9.5, Math.max(1.4, Math.max(...look.frame) * 0.92)), [x, y, z] = SUN, size = Math.hypot(x, y);
    const right: Vec3 = [y / size, -x / size, 0], up: Vec3 = [z * right[1] * -1, z * right[0], x * right[1] - y * right[0]];
    const c: Vec3 = [look.spot[0], 0, look.spot[2]], dot = (a: Vec3) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
    return {
      cover,
      matrix: new Float32Array([right[0] / cover, up[0] / cover, -x / DEEP, 0, right[1] / cover, up[1] / cover, -y / DEEP, 0, right[2] / cover, up[2] / cover, -z / DEEP, 0, -dot(right) / cover, -dot(up) / cover, dot(SUN) / DEEP, 1]),
    };
  };

  const turned = ([yaw, pitch, roll]: Vec3) => {
    const [a, b, c] = [yaw, pitch, roll].map(Math.cos), [p, q, r] = [yaw, pitch, roll].map(Math.sin);
    // Ry(yaw) · Rx(pitch) · Rz(roll), xếp theo cột.
    return new Float32Array([a * c + p * q * r, b * r, -p * c + a * q * r, -a * r + p * q * c, b * c, p * r + a * q * c, p * b, -q, a * b]);
  };

  return {
    resize(w: number, h: number, by: number) {
      width = w;
      height = h;
      scale = by;
      canvas.width = Math.round(w * by);
      canvas.height = Math.round(h * by);
    },
    /** Nạp một tờ: bản nhẹ trước cho có hình ngay, tờ nào máy quay bay sát thì sau đó thay bằng bản nét. */
    load(name: string, close: boolean) {
      if (!asked.has(name)) void load(name, name);
      else if (close && !small && textures.has(name)) void load(name, `full/${name}`);
    },
    say: keep,
    ready: (name: string) => Boolean(textures.get(name)),
    drop(name: string) {
      const texture = textures.get(name);
      if (texture) gl.deleteTexture(texture);
      textures.delete(name);
      asked.delete(name);
    },
    sight,
    draw({ look, papers: wanted, words, time }: Desk) {
      // Tờ nào hình chưa về thì chưa đặt lên bàn, về rồi mới hiện dần; không bao giờ bày giấy trắng.
      const papers = wanted.filter(({ name }) => textures.has(name)), now = performance.now();
      const { eye, long, view } = sight(look), { matrix, cover } = sunView(look);
      const lay = (program: Program, paper: Paper, spare: number) => {
        gl.uniform2f(program.at("size"), paper.size[0], paper.size[1]);
        gl.uniform1f(program.at("spare"), spare);
        gl.uniform3f(program.at("where"), ...paper.at);
        gl.uniformMatrix3fv(program.at("turn"), false, turned(paper.turn));
        gl.uniform4f(program.at("bend"), ...paper.bend);
      };

      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.bindVertexArray(grid);
      gl.bindFramebuffer(gl.FRAMEBUFFER, dark);
      gl.viewport(0, 0, MAP, MAP);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      cast.use();
      gl.uniformMatrix4fv(cast.at("view"), false, matrix);
      for (const paper of papers) {
        lay(cast, paper, 0);
        gl.drawElements(gl.TRIANGLES, COLS * ROWS * 6, gl.UNSIGNED_SHORT, 0);
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      for (const [unit, sampler] of [[1, compare], [2, plain]] as const) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, shadow);
        gl.bindSampler(unit, sampler);
      }
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, textures.get("window") ?? noon);
      gl.activeTexture(gl.TEXTURE0);
      const [fx, fy, fz] = look.focus, focus = view[3] * fx + view[7] * fy + view[11] * fz + view[15];
      const common = (program: Program) => {
        program.use();
        gl.uniformMatrix4fv(program.at("view"), false, view);
        gl.uniformMatrix4fv(program.at("sun"), false, matrix);
        gl.uniform3f(program.at("toSun"), ...SUN);
        gl.uniform3f(program.at("eye"), ...eye);
        gl.uniform1f(program.at("cover"), cover);
        gl.uniform1f(program.at("time"), time);
        gl.uniform1f(program.at("focus"), Math.max(0.6, focus));
        gl.uniform1f(program.at("iris"), look.iris * long * scale);
        for (const [name, unit] of [["map", 0], ["lid", 1], ["deep", 2], ["window", 3]] as const) gl.uniform1i(program.at(name), unit);
      };

      common(table);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(none);
      gl.uniform4f(table.at("room"), look.spot[0] - 40, look.spot[2] - 60, look.spot[0] + 40, look.spot[2] + 30);
      gl.uniform2f(table.at("screen"), canvas.width, canvas.height);
      gl.uniform3f(table.at("page"), ...PAGE);
      const written = words && textures.get(words.name);
      gl.bindTexture(gl.TEXTURE_2D, written || noon);
      gl.uniform1f(table.at("on"), written ? words.on : 0);
      if (words) gl.uniform4f(table.at("words"), words.at[0], words.at[1], words.wide, words.wide * (tall.get(words.name) ?? 1));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      common(sheet);
      gl.bindVertexArray(grid);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const paper of papers) {
        // Tờ nào vẽ sau thì nằm trên: độ sâu chỉ dùng cho chỗ tờ giấy tự che chính nó.
        gl.clear(gl.DEPTH_BUFFER_BIT);
        lay(sheet, paper, 0.16);
        gl.uniform1f(sheet.at("lying"), Math.max(0, 1 - Math.max(0, paper.at[1] - 0.06) / 0.25));
        gl.bindTexture(gl.TEXTURE_2D, textures.get(paper.name)!);
        gl.uniform1f(sheet.at("come"), Math.min(1, (now - born.get(paper.name)!) / 420));
        // Tờ nào có mép cuộn thì vẽ phần phẳng trước, phần cuộn sau, để mép cuộn nhoè đè đúng lên phần nằm dưới nó.
        const curled = paper.bend[3] !== 0;
        for (const part of curled ? [-1, 1] : [0]) {
          gl.uniform1f(sheet.at("part"), part);
          gl.drawElements(gl.TRIANGLES, COLS * ROWS * 6, gl.UNSIGNED_SHORT, 0);
        }
      }
      for (const unit of [1, 2]) gl.bindSampler(unit, null);
    },
    /** Chữ sơn trên bàn: ghi lại tỉ lệ cao trên rộng của tấm chữ. */
    write(name: string, source: HTMLCanvasElement) {
      tall.set(name, source.height / source.width);
      keep(name, source);
    },
    dispose: release,
  };
}
