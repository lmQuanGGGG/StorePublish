import { build, guard, picture, type Program } from "../../gl/kit";
import { times, type Mat4, type Vec3 } from "../../gl/space";
import layersOf from "./layers.json";

// Khung phim dựng lại thành không gian. Mỗi khung đã tách thành vài lớp (layers.json, public/films/shots): ảnh của lớp và một lưới
// độ sâu. Mỗi nút lưới bị đẩy ra xa theo đúng tia nhìn của máy quay trong phim, nên máy quay đứng ở gốc toạ độ thì thấy y nguyên
// khung phim, còn nhích đi thì các lớp trượt qua nhau như cảnh thật. Đơn vị là mét, máy quay nhìn về phía -z.

export type ShotName = keyof typeof layersOf;
type Layer = { name: string; box: number[]; grid: number[]; at: number; light?: boolean; cut?: boolean; out?: string; behind?: boolean };

/** Khung chữ nhật trên màn hình, tính bằng điểm ảnh CSS. */
export type Rect = { x: number; y: number; w: number; h: number };

export type Weather = { kind: "snow" | "rain" | "sparks"; much: number; from?: Vec3 };

export type Letters = {
  sheet: string;
  /** Điểm neo theo khung phim (0 tới 1); `align` 0 là chữ bắt đầu từ đó, 0.5 là nằm giữa, 1 là kết thúc ở đó. */
  at: readonly [number, number];
  align: number;
  /** Cỡ chữ so với bề ngang khung phim, và khoảng cách tới máy quay. */
  size: number;
  depth: number;
  /** Chữ đứng ngay sau lớp nào. */
  under: string;
  /** Độ hiện của chữ, và mỗi chữ cái còn chìm xuống bao nhiêu (theo chiều cao chữ). */
  on: number;
  sink?: (glyph: number, count: number) => number;
};

export type View = {
  shot: ShotName;
  eye: Vec3;
  /** Quay phải, ngước lên, nghiêng (radian). */
  turn: Vec3;
  /** Khung phim nằm ở đâu trên màn hình khi máy quay đứng ở gốc; `window` là phần nhìn thấy, bo góc `round`. */
  frame: Rect;
  window: Rect;
  round: number;
  /** Lấy nét ở khoảng cách này, càng xa điểm nét càng nhoè theo `blur`. */
  focus: number;
  blur: number;
  weather?: Weather;
  letters?: readonly Letters[];
  /** Dời riêng một lớp (mét), ví dụ cho nhân vật trồi lên từ mép dưới. */
  move?: { layer: string; by: Vec3 };
};

export type Picture = {
  views: readonly [View] | readonly [View, View];
  /** Cảnh thứ hai đã hiện bao nhiêu. */
  mixed: number;
  /** Loé sáng lúc chuyển cảnh: màu ở giữa, màu ngoài rìa, vùng giữa rộng bao nhiêu, cảnh cháy sáng thêm bao nhiêu, và mức phủ. */
  flash?: { core: Vec3; edge: Vec3; reach: number; burn: number; much: number };
  /** Bóng khung hình trên sàn. */
  floor: number;
  time: number;
};

export type Relief = ReturnType<typeof createRelief>;

const FOLDER = "/films/shots/", ASPECT = 16 / 9, NEAR = 0.2, FAR = 400;
/** Nới lưới ra ngoài mép khung phim bấy nhiêu, phòng khi máy quay liếc quá mép. */
const SPARE = 0.6;
const STILL_HERE: Vec3 = [0, 0, 0];

const SHEET_V = `#version 300 es
layout(location=0) in vec3 at;
uniform mat4 view;
uniform vec3 by;
out vec3 vAt;
out float vDeep;
void main() { gl_Position = view * vec4(at + by, 1.0); vAt = at; vDeep = gl_Position.w; }`;

const COMMON = `
uniform vec4 hole;
uniform float corner;
float inside(vec2 p) {
  vec2 half_ = (hole.zw - hole.xy) * 0.5, q = abs(p - (hole.xy + hole.zw) * 0.5) - half_ + corner;
  return clamp(0.5 - (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner), 0.0, 1.0);
}`;

// Toạ độ ảnh tính lại cho từng điểm từ vị trí trong không gian, nên mặt phẳng nào cũng đúng phối cảnh dù lưới thưa.
const SHEET_F = `#version 300 es
precision highp float;
in vec3 vAt;
in float vDeep;
uniform sampler2D map;
uniform vec4 box;
uniform vec2 lens;
uniform float focus, blur, light, fade;
out vec4 color;
${COMMON}
void main() {
  vec2 uv = vec2(0.5 + vAt.x / (-vAt.z * lens.x), 0.5 - vAt.y / (-vAt.z * lens.y));
  uv = (uv - box.xy) / (box.zw - box.xy);
  float ring = blur * abs(1.0 / vDeep - 1.0 / focus);
  // Độ nghiêng của ảnh phải tính ở ngoài nhánh, nếu không chỗ giáp ranh nét và nhoè sẽ lấm tấm đen.
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  vec4 c = textureGrad(map, uv, dx, dy);
  if (ring > 0.6) {
    vec2 sx = dx * ring * 0.42, sy = dy * ring * 0.42;
    float wide = max(1.0, ring * 0.66);
    vec2 gx = dx * wide, gy = dy * wide;
    vec4 soft = textureGrad(map, uv, gx, gy) * 0.28 + 0.18 * (textureGrad(map, uv + sx * 0.9 + sy * 0.45, gx, gy) + textureGrad(map, uv - sx * 0.9 - sy * 0.45, gx, gy) + textureGrad(map, uv - sx * 0.45 + sy * 0.9, gx, gy) + textureGrad(map, uv + sx * 0.45 - sy * 0.9, gx, gy));
    c = mix(c, soft, smoothstep(0.6, 1.4, ring));
  }
  c *= inside(gl_FragCoord.xy) * smoothstep(0.12, 0.6, vDeep) * fade;
  color = vec4(c.rgb, c.a * (1.0 - light));
}`;

const LETTER_V = `#version 300 es
uniform mat4 view;
uniform vec4 place, part;
uniform float deep;
out vec2 vUv;
void main() {
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = view * vec4(mix(place.xy, place.zw, k), -deep, 1.0);
  vUv = mix(part.xy, part.zw, k);
}`;

const LETTER_F = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D map;
uniform float on, floor_;
out vec4 color;
void main() { color = vec4(0.957, 0.945, 0.918, 1.0) * texture(map, vUv).a * on * step(vUv.y, floor_); }`;

// Tuyết, mưa, tàn lửa: mỗi hạt là một vệt nối vị trí lúc này với vị trí một thoáng sau đó.
const GRAIN_V = `#version 300 es
uniform mat4 view;
uniform vec3 eye, room, drift, from;
uniform vec2 pixel, range;
uniform float time, streak, thick, burst;
out vec2 vAt;
out float vOn;
vec3 random(float n) { return fract(sin(vec3(n * 12.9898, n * 78.233, n * 37.719) + 0.5) * 43758.5453); }
void main() {
  vec3 seed = random(float(gl_InstanceID) + 1.0), more = random(float(gl_InstanceID) * 1.7 + 91.0);
  vec3 p, q;
  vOn = 1.0;
  if (burst > 0.5) {
    float age = fract(seed.x + time * (0.5 + more.x * 0.5)), life = age * 1.1;
    vec3 v = normalize(seed - vec3(0.5, 0.35, 0.4)) * (0.5 + more.y * 1.5);
    p = from + v * life + vec3(0.0, -0.75, 0.0) * life * life;
    q = p + (v + vec3(0.0, -1.5, 0.0) * life) * streak;
    vOn = (1.0 - age) * smoothstep(0.0, 0.05, age);
  } else {
    vec3 middle = eye - vec3(0.0, 0.0, room.z * 0.5), sway = vec3(sin(time * 0.7 + seed.x * 40.0), cos(time * 0.5 + seed.y * 40.0), sin(time * 0.6 + seed.z * 40.0)) * 0.12 * (1.0 - step(6.0, -drift.y));
    p = seed * room + drift * time * (0.75 + more.x * 0.5) + sway;
    p = mod(p - middle + room * 0.5, room) + middle - room * 0.5;
    q = p + drift * (0.75 + more.x * 0.5) * streak;
  }
  vec4 a = view * vec4(p, 1.0), b = view * vec4(q, 1.0);
  if (a.w < max(range.x, 0.25) || a.w > range.y || b.w < 0.1) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0, line = (b.xy / b.w - a.xy / a.w) / pixel;
  float long_ = min(length(line), 90.0), size = clamp(thick * (0.5 + more.z) / a.w, 0.9, 26.0);
  vec2 along = long_ > 0.5 ? line / long_ : vec2(0.0, 1.0), across = vec2(-along.y, along.x);
  vec2 at = a.xy / a.w + along * long_ * (k.y * 0.5 + 0.5) * pixel + (across * k.x + along * k.y) * size * pixel;
  if (burst > 0.5) vOn *= smoothstep(0.7, 1.3, a.w);
  gl_Position = vec4(at, 0.0, 1.0);
  vAt = k;
  vOn *= clamp(thick * (0.5 + more.z) / a.w, 0.25, 1.0) * smoothstep(0.25, 0.9, a.w) * (0.45 + 0.55 * more.y) * min(1.0, 14.0 / size);
}`;

const GRAIN_F = `#version 300 es
precision highp float;
in vec2 vAt;
in float vOn;
uniform vec4 tint;
out vec4 color;
${COMMON}
void main() {
  float d = 1.0 - smoothstep(0.1, 1.0, abs(vAt.x)), e = 1.0 - smoothstep(0.55, 1.0, abs(vAt.y));
  color = vec4(tint.rgb * tint.a * d * e * vOn * inside(gl_FragCoord.xy), 0.0);
}`;

const FULL_V = `#version 300 es
out vec2 vUv;
void main() { vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1); vUv = k * 2.0; gl_Position = vec4(k * 4.0 - 1.0, 0.0, 1.0); }`;

const FULL_F = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D one, two;
uniform float mixed, floor_, time, tall, reach;
uniform vec4 core, edge, hole;
out vec4 color;
float noise(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
void main() {
  vec4 c = texture(one, vUv);
  if (mixed > 0.0) c = mix(c, texture(two, vUv), mixed);
  float under = hole.y - gl_FragCoord.y;
  if (floor_ > 0.0 && under > 0.0) {
    vec2 up = vec2(gl_FragCoord.x, hole.y + under * 1.35);
    float far_ = under / tall, soft = 2.0 + far_ * 22.0;
    vec4 m = textureLod(one, up / vec2(textureSize(one, 0)), min(6.5, soft));
    // Tan hết trước đáy khung, để lúc khung trôi lên không lộ vệt cắt ngang trên nền trang.
    float end = smoothstep(0.0, hole.y * 0.75, gl_FragCoord.y);
    c.rgb += m.rgb * (1.0 - c.a) * floor_ * exp(-far_ * 9.0) * smoothstep(0.0, 0.012, far_) * 0.42 * end;
  }
  if (core.a > 0.0) {
    float far_ = smoothstep(0.0, reach, length((vUv - 0.5) * vec2(1.3, 1.1)));
    c.rgb *= 1.0 + core.a * edge.a * (1.0 - 0.5 * far_);
    c.rgb = mix(c.rgb, mix(core.rgb, edge.rgb, far_) * c.a, smoothstep(0.0, 1.0, core.a));
  }
  c.rgb += (noise(gl_FragCoord.xy) - 0.5) * 0.028 * c.a;
  color = c;
}`;

type Mesh = { layer: Layer; vao: WebGLVertexArrayObject; count: number; map: WebGLTexture };
type Loaded = { t: number; meshes: Mesh[]; ready: boolean; gone: boolean };
type Target = { frame: WebGLFramebuffer; map: WebGLTexture };
export type Alphabet = { canvas: HTMLCanvasElement; glyphs: { part: readonly [number, number, number, number]; x: number; w: number }[]; width: number; top: number; bottom: number };

const WEATHER = {
  snow: { count: 420, drift: [0.5, -0.8, 0.25], room: [16, 9, 16], streak: 0.012, thick: 9, tint: [0.86, 0.93, 1, 0.85] },
  rain: { count: 620, drift: [-1.1, -13, 0.4], room: [20, 13, 22], streak: 0.035, thick: 3.4, tint: [0.62, 0.8, 0.82, 0.3] },
  sparks: { count: 130, drift: [0, 0, 0], room: [1, 1, 1], streak: 0.022, thick: 2.6, tint: [1, 0.42, 0.3, 1] },
} as const;

export function createRelief(canvas: HTMLCanvasElement, small: boolean, onLost: () => void) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "high-performance" });
  if (!gl) return null;
  let sheet: Program, letter: Program, grain: Program, full: Program;
  try {
    sheet = build(gl, SHEET_V, SHEET_F);
    letter = build(gl, LETTER_V, LETTER_F);
    grain = build(gl, GRAIN_V, GRAIN_F);
    full = build(gl, FULL_V, FULL_F);
  } catch {
    return null;
  }
  const letGo = guard(gl, onLost);
  const shots = new Map<ShotName, Loaded>(), alphabets = new Map<string, Alphabet & { map: WebGLTexture }>();
  const empty = gl.createVertexArray();
  let width = 1, height = 1, ratio = 1, targets: Target[] = [];

  const texture = (wrap: number, mips: boolean) => {
    const map = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    return map;
  };
  const upload = (source: TexImageSource, wrap: number) => {
    const map = texture(wrap, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    return map;
  };

  const mesh = (layer: Layer, codes: Uint16Array, t: number) => {
    const [cols, rows] = layer.grid, [x0, y0, x1, y1] = layer.box, wide = 2 * t * ASPECT, tall = 2 * t;
    // Lớp chạm mép khung phim thì nới thêm một vòng, độ sâu kéo dài theo đúng mặt phẳng đang có.
    const spare = [x0 < 0.001, y0 < 0.001, x1 > 0.999, y1 > 0.999].map((touch) => touch && !layer.cut);
    const near = (c: number, r: number) => 1 / Math.exp((codes[layer.at + r * (cols + 1) + c] / 65535) * Math.log(FAR / NEAR) + Math.log(NEAR));
    const inverse = (c: number, r: number): number => {
      const cc = Math.min(cols, Math.max(0, c)), rr = Math.min(rows, Math.max(0, r)), here = near(cc, rr);
      let slope = 0;
      if (c !== cc) slope += (here - near(cc + (c < 0 ? 1 : -1), rr)) * stepsOut(c < 0 ? x0 : 1 - x1, (x1 - x0) / cols);
      if (r !== rr) slope += (here - near(cc, rr + (r < 0 ? 1 : -1))) * stepsOut(r < 0 ? y0 : 1 - y1, (y1 - y0) / rows);
      return Math.min(here * 2.4, Math.max(here * 0.3, 1 / FAR, here + slope));
    };
    const stepsOut = (_: number, cell: number) => SPARE / cell;
    const c0 = spare[0] ? -1 : 0, c1 = spare[2] ? cols + 1 : cols, r0 = spare[1] ? -1 : 0, r1 = spare[3] ? rows + 1 : rows;
    const at: number[] = [], index: number[] = [], line = c1 - c0 + 1;
    for (let r = r0; r <= r1; r += 1) for (let c = c0; c <= c1; c += 1) {
      const u = c < 0 ? x0 - SPARE : c > cols ? x1 + SPARE : x0 + ((x1 - x0) * c) / cols;
      const v = r < 0 ? y0 - SPARE : r > rows ? y1 + SPARE : y0 + ((y1 - y0) * r) / rows;
      const deep = 1 / inverse(c, r);
      at.push((u - 0.5) * wide * deep, (0.5 - v) * tall * deep, -deep);
      if (c < c1 && r < r1) {
        const k = (r - r0) * line + (c - c0);
        index.push(k, k + line, k + 1, k + 1, k + line, k + line + 1);
      }
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(at), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: index.length };
  };

  const drop = (name: ShotName) => {
    const had = shots.get(name);
    if (!had) return;
    had.gone = true;
    for (const { vao, map } of had.meshes) {
      gl.deleteVertexArray(vao);
      gl.deleteTexture(map);
    }
    shots.delete(name);
  };

  /** Nạp một cảnh; gọi lại nhiều lần cũng không sao. */
  const load = async (name: ShotName) => {
    if (shots.has(name)) return;
    const { t, layers } = layersOf[name] as { t: number; layers: Layer[] }, mine: Loaded = { t, meshes: [], ready: false, gone: false };
    shots.set(name, mine);
    try {
      const [codes, ...pictures] = await Promise.all([
        fetch(`${FOLDER}${name}/depth.bin`).then((answer) => (answer.ok ? answer.arrayBuffer() : Promise.reject(new Error("depth")))),
        ...layers.map((layer) => picture(`${FOLDER}${name}/${layer.name}${small ? "-m" : ""}.webp`)),
      ]);
      for (const [index, layer] of layers.entries()) {
        if (mine.gone) return;
        mine.meshes.push({ layer, map: upload(pictures[index], gl.MIRRORED_REPEAT), ...mesh(layer, new Uint16Array(codes), t) });
        // Mỗi khung hình chỉ nạp một lớp, khỏi giật lúc đang cuộn.
        await new Promise(requestAnimationFrame);
      }
      mine.ready = true;
    } catch {
      if (!mine.gone) shots.delete(name);
    }
  };

  const lensOf = (view: View, t: number): Mat4 => {
    const { frame, eye: [ex, ey, ez], turn: [yaw, pitch, roll] } = view, n = 0.05, f = 900;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    const ahead: Vec3 = [sy * cp, sp, -cy * cp], right0: Vec3 = [cy, 0, sy], up0: Vec3 = [-sy * sp, cp, cy * sp];
    const right = right0.map((value, i) => value * cr + up0[i] * sr), up = up0.map((value, i) => value * cr - right0[i] * sr);
    const dot = (a: readonly number[]) => a[0] * ex + a[1] * ey + a[2] * ez;
    const stand = new Float32Array([right[0], up[0], -ahead[0], 0, right[1], up[1], -ahead[1], 0, right[2], up[2], -ahead[2], 0, -dot(right), -dot(up), dot(ahead), 1]);
    const x = (2 * (frame.x + frame.w / 2)) / width - 1, y = 1 - (2 * (frame.y + frame.h / 2)) / height;
    const lens = new Float32Array([frame.w / (width * t * ASPECT), 0, 0, 0, 0, frame.h / (height * t), 0, 0, -x, -y, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]);
    return times(lens, stand);
  };

  const holeOf = ({ x, y, w, h }: Rect, out = "") => {
    // Lớp được phép nhô khỏi khung ở phía nào thì nới cửa sổ ra vô tận ở phía ấy.
    const big = 1e5;
    return [out.includes("l") ? -big : x * ratio, out.includes("b") ? -big : (height - y - h) * ratio, out.includes("r") ? big : (x + w) * ratio, out.includes("t") ? big : (height - y) * ratio];
  };

  const weather = (view: View, lens: Mat4, time: number, range: readonly [number, number]) => {
    if (!view.weather || view.weather.much <= 0.01) return;
    const { kind, much, from = [0, 0, -1] } = view.weather, kit = WEATHER[kind];
    grain.use();
    gl.uniformMatrix4fv(grain.at("view"), false, lens);
    gl.uniform3fv(grain.at("eye"), view.eye);
    gl.uniform3fv(grain.at("room"), kit.room);
    gl.uniform3fv(grain.at("drift"), kit.drift);
    gl.uniform3fv(grain.at("from"), from);
    gl.uniform2f(grain.at("pixel"), 2 / (width * ratio), 2 / (height * ratio));
    gl.uniform2fv(grain.at("range"), range);
    gl.uniform1f(grain.at("time"), time);
    gl.uniform1f(grain.at("streak"), kit.streak);
    gl.uniform1f(grain.at("thick"), kit.thick * ratio * (view.frame.w / 1440));
    gl.uniform1f(grain.at("burst"), kind === "sparks" ? 1 : 0);
    gl.uniform4f(grain.at("tint"), kit.tint[0], kit.tint[1], kit.tint[2], kit.tint[3] * much);
    gl.uniform4fv(grain.at("hole"), holeOf(view.window));
    gl.uniform1f(grain.at("corner"), view.round * ratio);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    gl.bindVertexArray(empty);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(kit.count * (small ? 0.55 : 1)));
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };

  const write = (letters: Letters, t: number, lens: Mat4) => {
    const kit = alphabets.get(letters.sheet);
    if (!kit || letters.on <= 0) return;
    letter.use();
    gl.uniformMatrix4fv(letter.at("view"), false, lens);
    gl.uniform1f(letter.at("deep"), letters.depth);
    gl.uniform1i(letter.at("map"), 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, kit.map);
    gl.bindVertexArray(empty);
    const wide = 2 * t * ASPECT * letters.depth, em = letters.size * wide;
    const x = (letters.at[0] - 0.5) * wide - kit.width * em * letters.align, y = (0.5 - letters.at[1]) * 2 * t * letters.depth;
    const high = (kit.top - kit.bottom) * em, middle = y - ((kit.top + kit.bottom) / 2) * em;
    kit.glyphs.forEach((glyph, index) => {
      const sink = letters.sink?.(index, kit.glyphs.length) ?? 0;
      if (sink >= 1) return;
      const low = middle + kit.bottom * em - sink * high;
      gl.uniform4f(letter.at("place"), x + glyph.x * em, low, x + (glyph.x + glyph.w) * em, low + high);
      gl.uniform4f(letter.at("part"), glyph.part[0], glyph.part[3], glyph.part[2], glyph.part[1]);
      gl.uniform1f(letter.at("floor_"), glyph.part[3] - (glyph.part[3] - glyph.part[1]) * sink);
      gl.uniform1f(letter.at("on"), letters.on);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
  };

  const shoot = (view: View, target: Target, time: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.frame);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const shot = shots.get(view.shot);
    if (!shot?.ready) return;
    const lens = lensOf(view, shot.t), far = shot.meshes.findIndex(({ layer }) => layer.cut);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    shot.meshes.forEach(({ layer, vao, count, map }, index) => {
      if (index === far) weather(view, lens, time, [6, 30]);
      sheet.use();
      gl.uniformMatrix4fv(sheet.at("view"), false, lens);
      gl.uniform3fv(sheet.at("by"), view.move?.layer === layer.name ? view.move.by : STILL_HERE);
      gl.uniform4fv(sheet.at("box"), layer.box);
      gl.uniform2f(sheet.at("lens"), 2 * shot.t * ASPECT, 2 * shot.t);
      gl.uniform1f(sheet.at("focus"), view.focus);
      gl.uniform1f(sheet.at("blur"), view.blur * ratio * (view.frame.w / 1440));
      gl.uniform1f(sheet.at("light"), layer.light ? 1 : 0);
      gl.uniform1f(sheet.at("fade"), 1);
      gl.uniform4fv(sheet.at("hole"), holeOf(view.window, layer.out));
      gl.uniform1f(sheet.at("corner"), layer.out ? 0 : view.round * ratio);
      gl.uniform1i(sheet.at("map"), 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, map);
      if (layer.light) gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      gl.bindVertexArray(vao);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      if (layer.light) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const line of view.letters ?? []) if (line.under === layer.name) write(line, shot.t, lens);
    });
    weather(view, lens, time, view.weather?.kind === "sparks" ? [0, 90] : [0, 6]);
  };

  return {
    load,
    drop,
    ready: (name: ShotName) => shots.get(name)?.ready ?? false,

    /** Nhận bộ chữ đã viết sẵn (letters.ts). */
    say(name: string, alphabet: Alphabet) {
      const had = alphabets.get(name);
      if (had) gl.deleteTexture(had.map);
      alphabets.set(name, { ...alphabet, map: upload(alphabet.canvas, gl.CLAMP_TO_EDGE) });
    },

    resize(w: number, h: number, sharp: number) {
      width = w;
      height = h;
      ratio = sharp;
      canvas.width = Math.round(w * sharp);
      canvas.height = Math.round(h * sharp);
      for (const { frame, map } of targets) {
        gl.deleteFramebuffer(frame);
        gl.deleteTexture(map);
      }
      targets = [0, 1].map(() => {
        const map = texture(gl.CLAMP_TO_EDGE, true), frame = gl.createFramebuffer();
        gl.texStorage2D(gl.TEXTURE_2D, 8, gl.RGBA8, canvas.width, canvas.height);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
        return { frame, map };
      });
    },

    draw({ views, mixed, flash, floor, time }: Picture) {
      if (!targets.length) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      const second = views[1] && mixed > 0;
      shoot(views[0], targets[0], time);
      if (second) shoot(views[1]!, targets[1], time);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.BLEND);
      full.use();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, targets[0].map);
      if (floor > 0) gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1i(full.at("one"), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, targets[second ? 1 : 0].map);
      gl.uniform1i(full.at("two"), 1);
      gl.uniform1f(full.at("mixed"), second ? mixed : 0);
      gl.uniform1f(full.at("floor_"), floor);
      gl.uniform1f(full.at("time"), time % 10);
      gl.uniform1f(full.at("tall"), canvas.height);
      gl.uniform4f(full.at("core"), ...(flash?.core ?? STILL_HERE), flash?.much ?? 0);
      gl.uniform4f(full.at("edge"), ...(flash?.edge ?? STILL_HERE), flash?.burn ?? 0);
      gl.uniform1f(full.at("reach"), flash?.reach ?? 1);
      gl.uniform4fv(full.at("hole"), holeOf(views[0].window));
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.activeTexture(gl.TEXTURE0);
    },

    dispose() {
      for (const name of [...shots.keys()]) drop(name);
      letGo();
    },
  };
}
