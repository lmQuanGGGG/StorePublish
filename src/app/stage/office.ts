import { build, picture } from "../gl/kit";
import { times, type Mat4, type Vec3 } from "../gl/space";
import data from "./office.json";

// Văn phòng dựng bằng Blender: khối thật của cả căn nhà, bên ngoài phủ bằng những tấm hình đã dựng kỹ ở từng chặng đường.
// Đứng đúng chỗ dựng hình thì thấy y như hình, máy quay đi giữa hai chặng thì mỗi điểm trên khối lấy màu từ hai hình gần nhất nào
// nhìn thấy nó, nên gần xa lệch nhau như thật mà ánh sáng vẫn là ánh sáng đã tính sẵn.
// Khối và đường đi: office.json, /office/mesh.bin (xuất từ cảnh Blender, mét, z hướng lên, y đi vào nhà).

/** Đường đi và bộ hình cho khung ngang (d) và khung dọc (m). */
export type ShotSet = "d" | "m";
export type Lens = { focal: number; x: number; y: number };
export type Glow = { on: number; rows: { from: number; to: number; y: number; z: number; high: number }[]; foot: [x0: number, x1: number, y0: number, y1: number] };
export type Scene = {
  eye: Vec3;
  /** Thế giới sang khung nhìn. */
  view: Mat4;
  /** Đang ở chặng nào: 2,3 là đi được ba phần mười từ hình 2 sang hình 3. */
  leg: number;
  /** Đèn trong nhà. */
  lamps: number;
  /** Hai cánh cửa đã mở tới đâu. */
  doors: number;
  /** Trang trắng đã trượt lên bao nhiêu phần của tivi. */
  page: number;
  glow: Glow;
};

const NEAR = 0.05, FAR = 260;
const DEEP = `const float A = ${((FAR + NEAR) / (FAR - NEAR)).toFixed(8)}, B = ${((-2 * FAR * NEAR) / (FAR - NEAR)).toFixed(8)};`;
const KINDS = { static: 0, glass: 1, left: 2, right: 3, tv: 4, sky: 5 } as const;
/** Hai hình của chặng đang đi lo gần hết khung hình; bốn hình còn lại (chặng trước, chặng sau, hai hình bù) chỉ hỏi tới ở chỗ khuất. */
const MAIN = 2, LAYERS = 6;
/** Hình phụ chỉ được nói nhỏ chừng này, đủ để lấp chỗ trống mà không lấn hai hình chính. */
const HUSH = 0.0006;

const VERTEX = `#version 300 es
layout(location = 0) in vec3 aAt;
uniform mat4 uNode, uView;
out vec3 vAt;
invariant gl_Position;
void main() {
  vec4 at = uNode * vec4(aAt, 1.0);
  vAt = at.xyz;
  gl_Position = uView * at;
}`;

const DEPTH = `#version 300 es
precision mediump float;
void main() {}`;

// Lá cây, lưng ghế trong hình tủa ra ngoài khối đơn giản của nó: vẽ thêm vài bản lệch ra quanh và lùi về sau một chút,
// để phần tủa ra đó không bị dán lên bức tường phía sau.
const HALO = `#version 300 es
${DEEP}
layout(location = 0) in vec3 aAt;
uniform mat4 uNode, uView;
uniform vec3 uHalo;
void main() {
  gl_Position = uView * (uNode * vec4(aAt, 1.0));
  gl_Position.xy += uHalo.xy;
  gl_Position.z = (A + B / max(gl_Position.w + uHalo.z, 0.05)) * gl_Position.w;
}`;

const each = (line: (k: number) => string, from = 0, to = LAYERS) => Array.from({ length: to - from }, (_, k) => line(from + k)).join("\n");

/** Lấy màu từ hình thứ k, nếu hình đó nhìn thấy điểm này; gần mép vật che thì nhường cho hình khác để khỏi dính viền. */
const sample = (k: number) => `  {
    vec4 c = uShot[${k}] * vec4(vAt, 1.0);
    vec2 uv = c.xy / c.w * 0.5 + 0.5, side = min(uv, 1.0 - uv);
    ${k < MAIN ? "vec2 dx = dFdx(uv) * 0.75, dy = dFdy(uv) * 0.75;" : ""}
    float inside = smoothstep(0.0, 0.02, min(side.x, side.y));
    if (uShare[${k}] > 0.0 && c.w > 0.06 && inside > 0.0) {
      float z = level(c.w), seen = textureLod(uDeep${k}, vec3(uv, z), 0.0), clear = seen;
      ${[[1.7, 0.6], [-1.7, -0.6], [-0.6, 1.7], [0.6, -1.7]].map(([x, y]) => `clear = min(clear, textureLod(uDeep${k}, vec3(uv + uGrain[${k}] * vec2(${x.toFixed(1)}, ${y.toFixed(1)}), z), 0.0));`).join("\n      ")}
      float w = uShare[${k}] * inside * (seen * 0.004 + clear);
      sum += ${k < MAIN ? `textureGrad(uPhoto${k}, uv, dx, dy)` : `textureLod(uPhoto${k}, uv, 0.5)`}.rgb * w;
      weight += w;
    }
  }`;

/** Chỗ không hình nào thấy (khe sau lưng ghế): mượn màu của cùng mặt phẳng ở quanh đó. */
const borrow = (k: number) => `    if (uShare[${k}] > 0.0) {
      vec4 c = uShot[${k}] * vec4(vAt, 1.0);
      vec2 uv = c.xy / c.w * 0.5 + 0.5;
      float z = level(c.w), z2 = beyond(c.w);
      if (c.w > 0.06) for (int ring = 1; ring < 5; ring++) for (int i = 0; i < 10; i++) {
        float a = (float(i) + turn + 0.37 * float(ring)) * 0.6283, r = 0.011 * float(ring * ring);
        vec2 to = clamp(uv + vec2(cos(a), sin(a) * 1.6) * r, 0.004, 0.996);
        float same = 1.0 - textureLod(uDeep${k}, vec3(to, z2), 0.0);
        float w = textureLod(uDeep${k}, vec3(to, z), 0.0) * (0.02 + same) / float(ring * ring) * uShare[${k}];
        sum += textureLod(uPhoto${k}, to, 2.0 + 0.9 * float(ring)).rgb * w;
        weight += w;
      }
    }`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vAt;
${each((k) => `uniform sampler2D uPhoto${k}; uniform sampler2DShadow uDeep${k};`)}
uniform mat4 uShot[${LAYERS}];
uniform float uShare[${LAYERS}];
uniform vec2 uGrain[${LAYERS}]; // một điểm của bản đồ chiều sâu
uniform vec3 uTone[3];   // màu trung bình của món đồ: chân, giữa, ngọn
uniform vec2 uSpan;      // món đồ cao từ đâu, bao nhiêu mét; 0 = tường, sàn
uniform float uLamps, uPage;
uniform vec2 uScreen;    // mép dưới và chiều cao của màn hình tivi
uniform vec4 uRow[3];    // dòng chữ đèn: trái, phải, y, z
uniform float uHigh[3];
uniform vec4 uFoot;      // bệ biển chữ trên mặt sân
uniform float uGlow;
out vec4 color;

${DEEP}
// Lùi điểm đang xét về phía máy một chút để mặt phẳng không tự che chính nó.
float level(float far) { return (A + B / (far * 0.994 - 0.012)) * 0.5 + 0.5; }
float beyond(float far) { return (A + B / (far * 1.05 + 0.05)) * 0.5 + 0.5; }

vec3 sum = vec3(0.0);
float weight = 0.0;

// Một dòng chữ sáng là một dải đèn nằm ngang, mặt quay ra phố.
float strip(vec4 row, float high, vec3 n) {
  float s = row.z - vAt.y, h = vAt.z - row.w - high * 0.5;
  if (s < 0.0) return 0.0;
  float d2 = s * s + h * h + 0.012, d = sqrt(d2);
  float u0 = row.x - vAt.x, u1 = row.y - vAt.x;
  float run = (u1 / (u1 * u1 + d2) - u0 / (u0 * u0 + d2)) / (2.0 * d2) + (atan(u1, d) - atan(u0, d)) / (2.0 * d2 * d);
  return max(0.0, s * (n.y * s - n.z * h) ) * run * high;
}

void main() {
  vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)));
${each(sample, 0, MAIN)}
  if (weight < 0.01) {
${each(sample, MAIN)}
  }
  if (weight < 0.00001) {
    sum = vec3(0.0);
    weight = 0.0;
    if (uSpan.y > 0.0) {
      // Mặt khuất của ghế, cây: tô bằng màu chung của chính món đó.
      float at = clamp((vAt.z - uSpan.x) / uSpan.y * 3.0 - 0.5, 0.0, 2.0);
      sum = (at < 1.0 ? mix(uTone[0], uTone[1], at) : mix(uTone[1], uTone[2], at - 1.0)) * (0.86 + 0.3 * n.z);
      weight = 1.0;
    } else {
      float turn = fract(sin(dot(gl_FragCoord.xy, vec2(41.3, 289.1))) * 9631.7);
${each(borrow, 0, MAIN)}
    }
  }
  vec3 c = weight > 0.0 ? sum / weight : vec3(0.05);

  // Trong nhà tối rồi lên đèn; ngoài hiên chỉ nhận phần ánh sáng hắt ra.
  float indoor = step(0.02, vAt.y) * step(-7.02, vAt.x) * step(vAt.y, 10.4) * step(vAt.z, 3.4);
  c *= mix(0.62 + 0.38 * uLamps, 0.1 + 0.9 * uLamps, indoor);

  if (uGlow > 0.0 && vAt.y < 0.0) {
    float light = 0.0;
    for (int i = 0; i < 3; i++) light += strip(uRow[i], uHigh[i], n);
    c += c * (1.0 - c) * min(light * 2.4, 2.2) * uGlow * vec3(1.0, 0.985, 0.95);
  }
  if (vAt.z < -0.3 && vAt.y < 0.0) {
    vec2 out2 = max(max(uFoot.xz - vAt.xy, vAt.xy - uFoot.yw), 0.0);
    c *= 0.34 + 0.66 * smoothstep(0.0, 0.34, length(out2));
  }

  if (uPage > 0.0) {
    float up = (vAt.z - uScreen.x) / uScreen.y;
    c = mix(c, vec3(0.9608, 0.9608, 0.9686), clamp((uPage - up) / fwidth(up) + 0.5, 0.0, 1.0));
  } else {
    // Hạt mịn chống vệt chuyển màu trên tường.
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012;
  }
  color = vec4(c, 1.0);
}`;

// Hai cánh cửa không có trong hình (hình dựng để trống lối vào), nên tô thẳng: khung thép sơn đen và tấm kính mỏng.
const LEAF = `#version 300 es
precision highp float;
in vec3 vAt;
uniform vec3 uEye;
uniform float uPane, uLamps;
out vec4 color;
void main() {
  vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt))), to = normalize(uEye - vAt);
  float graze = pow(1.0 - abs(dot(n, to)), 3.0);
  if (uPane > 0.5) {
    vec3 night = mix(vec3(0.05, 0.075, 0.12), vec3(0.16, 0.19, 0.25), clamp(vAt.z / 2.5, 0.0, 1.0));
    float a = 0.045 + 0.5 * graze;
    color = vec4(night * a, a);
    return;
  }
  float up = max(n.z, 0.0), warm = max(n.y, 0.0) * uLamps;
  vec3 c = vec3(0.050, 0.054, 0.064) * (0.75 + 0.5 * abs(n.x) + 0.9 * up) + vec3(0.13, 0.115, 0.095) * warm + vec3(0.10, 0.11, 0.13) * graze * 0.6;
  color = vec4(c, 1.0);
}`;

const zoneOf = (box: number[], planes: number[][]) => planes.every(([a, b, c, d]) => a * (a > 0 ? box[3] : box[0]) + b * (b > 0 ? box[4] : box[1]) + c * (c > 0 ? box[5] : box[2]) + d > 0);
/** Sáu mặt chắn của khung nhìn, để khỏi vẽ những khối nằm ngoài. */
const bounds = (m: Mat4) => {
  const row = (r: number) => [m[r], m[4 + r], m[8 + r], m[12 + r]], w = row(3);
  return [0, 1, 2].flatMap((r) => { const at = row(r); return [w.map((value, i) => value + at[i]), w.map((value, i) => value - at[i])]; });
};

/** Máy đứng ở `eye` nhìn vào `look`, trục z hướng lên. */
export const gaze = (eye: Vec3, look: Vec3): Mat4 => {
  const b = [eye[0] - look[0], eye[1] - look[1], eye[2] - look[2]], size = Math.hypot(b[0], b[1], b[2]);
  const back = b.map((value) => value / size), flat = Math.hypot(back[0], back[1]);
  const right = [-back[1] / flat, back[0] / flat, 0], up = [back[1] * right[2] - back[2] * right[1], back[2] * right[0] - back[0] * right[2], back[0] * right[1] - back[1] * right[0]];
  const along = (axis: number[]) => -(axis[0] * eye[0] + axis[1] * eye[1] + axis[2] * eye[2]);
  return new Float32Array([right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, along(right), along(up), along(back), 1]);
};

/** Ống kính theo tiêu cự và tâm hình, tính bằng px của khung nhìn rộng `w` cao `h`. */
export const lens = ({ focal, x, y }: Lens, w: number, h: number): Mat4 => new Float32Array([
  (2 * focal) / w, 0, 0, 0, 0, (2 * focal) / h, 0, 0,
  1 - (2 * x) / w, (2 * y) / h - 1, (FAR + NEAR) / (NEAR - FAR), -1, 0, 0, (2 * FAR * NEAR) / (NEAR - FAR), 0,
]);

/** Tiêu cự của một bộ hình, tính theo bề ngang của hình. */
type LensName = keyof typeof data.lens;
export const focalOf = (set: LensName) => 0.5 / Math.tan((data.lens[set][0] * Math.PI) / 360);
export const aspectOf = (set: LensName) => data.lens[set][1];

type Shot = { photo: WebGLTexture; deep: WebGLTexture; view: Mat4; grain: [number, number] };
type Node = { mesh: number; kind: number; matrix: Mat4; box: number[]; tone: Float32Array | null; halo: number };

/** Khối gửi về đã xếp lại cho dễ nén: vị trí ghi độ lệch so với đỉnh trước, tam giác ghi khoảng lùi so với đỉnh mới nhất. */
async function unpack(src: string) {
  const answer = await fetch(src);
  if (!answer.ok || !answer.body) throw new Error(`Không tải được ${src}`);
  const raw = new Uint8Array(await new Response(answer.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  let at = 0;
  const column = (size: number) => {
    const low = raw.subarray(at, at + size), high = raw.subarray(at + size, at + 2 * size);
    at += 2 * size;
    return (i: number) => low[i] | (high[i] << 8);
  };
  return data.meshes.map(([points, triangles]) => {
    const place = new Uint16Array(points * 4), corner = new Uint16Array(triangles * 3);
    for (let axis = 0; axis < 3; axis += 1) {
      const step = column(points);
      let now = 0;
      for (let i = 0; i < points; i += 1) {
        const z = step(i);
        now += (z >> 1) ^ -(z & 1);
        place[i * 4 + axis] = now;
      }
    }
    const back = column(corner.length);
    let top = -1;
    for (let i = 0; i < corner.length; i += 1) {
      const point = top + 1 - back(i);
      corner[i] = point;
      if (point > top) top = point;
    }
    return { place, corner };
  });
}

export type Office = Awaited<ReturnType<typeof createOffice>>;

export async function createOffice(gl: WebGL2RenderingContext, folder: string, onAsset: () => void) {
  const meshes = await unpack(`${folder}/mesh.bin`);
  const program = build(gl, VERTEX, FRAGMENT), depth = build(gl, VERTEX, DEPTH), halo = build(gl, HALO, DEPTH), leaf = build(gl, VERTEX, LEAF);
  const buffers: WebGLBuffer[] = [];
  const shapes = meshes.map(({ place, corner }) => {
    const shape = gl.createVertexArray();
    gl.bindVertexArray(shape);
    for (const [target, source] of [[gl.ARRAY_BUFFER, place], [gl.ELEMENT_ARRAY_BUFFER, corner]] as const) {
      const buffer = gl.createBuffer();
      gl.bindBuffer(target, buffer);
      gl.bufferData(target, source, gl.STATIC_DRAW);
      buffers.push(buffer);
    }
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 8, 0);
    return { shape, count: corner.length };
  });
  gl.bindVertexArray(null);

  const nodes: Node[] = data.nodes.map(([mesh, kind, ...m], index) => {
    const [, , x0, y0, z0, x1, y1, z1] = data.meshes[mesh];
    const at = new Float32Array([m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, m[9], m[10], m[11], 1]);
    const matrix = times(at, new Float32Array([x1 - x0, 0, 0, 0, 0, y1 - y0, 0, 0, 0, 0, z1 - z0, 0, x0, y0, z0, 1]));
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < 8; i += 1) for (let axis = 0; axis < 3; axis += 1) {
      const value = matrix[12 + axis] + (i & 1 ? matrix[axis] : 0) + (i & 2 ? matrix[4 + axis] : 0) + (i & 4 ? matrix[8 + axis] : 0);
      box[axis] = Math.min(box[axis], value);
      box[axis + 3] = Math.max(box[axis + 3], value);
    }
    const tone = data.tones[index];
    return { mesh, kind, matrix, box, tone: tone.length ? new Float32Array(tone.map((value) => value / 255)) : null, halo: data.halo[mesh] };
  });
  const solid = nodes.filter(({ kind }) => kind === KINDS.static || kind === KINDS.tv || kind === KINDS.sky);
  const leaves = nodes.filter(({ kind }) => kind === KINDS.left || kind === KINDS.right);
  const tv = nodes.find(({ kind }) => kind === KINDS.tv)?.box ?? [0, 0, 0, 0, 0, 0];

  const paint = (node: Node, matrix = node.matrix, on = program) => {
    const { shape, count } = shapes[node.mesh];
    gl.uniformMatrix4fv(on.at("uNode"), false, matrix);
    gl.bindVertexArray(shape);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
  };

  const last = data.path.d.length - 1;

  // ---- hình của từng chặng
  const nameOf = (set: ShotSet, index: number) => data.names[set][index] ?? "";
  /** Mấy hình bù hợp nhất với chặng này (đo sẵn: chỗ nào các hình chính đều không thấy thì hình nào thấy). */
  const helpers = (set: ShotSet, leg: number) => (data.help as Record<ShotSet, string[][]>)[set][Math.min(last - 1, Math.max(0, Math.floor(leg)))] ?? [];
  const shots = new Map<string, Shot>(), coming = new Set<string>(), wanted = new Set<string>();
  const target = gl.createFramebuffer();
  let gone = false;
  const load = async (name: string) => {
    wanted.add(name);
    if (shots.has(name) || coming.has(name)) return;
    coming.add(name);
    try {
      const image = await picture(`${folder}/${name}.webp`);
      if (gone || !wanted.has(name)) return;
      const at = (data.stand as Record<string, number[]>)[name], kind = name.split("-")[0] as LensName, focal = focalOf(kind), aspect = aspectOf(kind);
      const view = times(lens({ focal, x: 0.5, y: 0.5 / aspect }, 1, 1 / aspect), gaze(at.slice(0, 3) as unknown as Vec3, at.slice(3) as unknown as Vec3));
      const photo = gl.createTexture(), deep = gl.createTexture(), w = Math.round(Math.sqrt(784000 * aspect)), h = Math.round(w / aspect);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, photo);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D, deep);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      // Đứng ở chỗ dựng hình, đo xem mỗi hướng gặp khối nào trước: điểm nào xa hơn là bị che, không lấy màu từ hình này.
      const frame = gl.getParameter(gl.VIEWPORT) as Int32Array;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, deep, 0);
      gl.viewport(0, 0, w, h);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.depthFunc(gl.LEQUAL);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 4);
      depth.use();
      gl.uniformMatrix4fv(depth.at("uView"), false, view);
      const planes = bounds(view);
      const inside = solid.filter(({ box }) => zoneOf(box, planes));
      for (const node of inside) paint(node, node.matrix, depth);
      halo.use();
      gl.uniformMatrix4fv(halo.at("uView"), false, view);
      for (const node of inside) for (let i = 0; node.halo > 0 && i < 8; i += 1) {
        const angle = (i / 8) * 2 * Math.PI, reach = 2 * focal * node.halo;
        gl.uniform3f(halo.at("uHalo"), Math.cos(angle) * reach, Math.sin(angle) * reach * aspect, node.halo * 3 + 0.02);
        paint(node, node.matrix, halo);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(frame[0], frame[1], frame[2], frame[3]);
      shots.set(name, { photo, deep, view, grain: [1 / w, 1 / h] });
      onAsset();
    } finally {
      coming.delete(name);
    }
  };
  const drop = (name: string) => {
    wanted.delete(name);
    const shot = shots.get(name);
    if (!shot) return;
    gl.deleteTexture(shot.photo);
    gl.deleteTexture(shot.deep);
    shots.delete(name);
  };

  return {
    tv,
    last,
    /** Đi tới chặng nào thì nạp sẵn mấy hình quanh đó, bỏ những hình đã xa. Hình đầu giữ luôn để về đầu trang là có ngay. */
    attend(set: ShotSet, leg: number, ahead = 3) {
      const now = Math.floor(leg);
      const near = [0, 1, -1, 2, 3].filter((step) => step <= ahead).map((step) => now + step).filter((index) => index >= 0 && index <= last).map((index) => nameOf(set, index));
      const spare = ahead > 1 ? [...helpers(set, now), ...helpers(set, now + 1)] : [];
      const keep = new Set([...near, ...spare, ...helpers(set, now - 1), ...[0, 1, now - 2, now + 4].map((index) => nameOf(set, index))]);
      for (const name of [...wanted]) if (!keep.has(name)) drop(name);
      return Promise.all([...near, ...spare].map(load));
    },
    has: (set: ShotSet, index: number) => shots.has(nameOf(set, index)),
    draw(set: ShotSet, { eye, view, leg, lamps, doors, page, glow }: Scene) {
      const now = Math.min(last - 1, Math.floor(leg)), t = Math.min(1, leg - now), cross = t * t * (3 - 2 * t);
      const main = [[now, 1 - cross], [now + 1, cross]].map(([index, share]) => ({ shot: shots.get(nameOf(set, index)), share: Math.max(share, 0.002) }));
      const spare = [nameOf(set, now - 1), nameOf(set, now + 2), ...helpers(set, leg)].flatMap((name) => shots.get(name) ?? []);
      // Cuộn nhảy cóc mà hình của chặng chưa về kịp: tạm dùng hình gần nhất đang có.
      const near = main.find(({ shot }) => shot)?.shot ?? spare[0] ?? shots.values().next().value;
      if (!near) return false;
      const ready = [...main.map(({ shot, share }) => ({ shot: shot ?? near, share: shot ? share : 0 })), ...spare.map((shot) => ({ shot, share: HUSH }))];
      if (main.every(({ shot }) => !shot)) ready[0].share = 1;
      const planes = bounds(view), seen = solid.filter(({ box }) => zoneOf(box, planes));
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.depthFunc(gl.LEQUAL);
      gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      // Lượt đầu chỉ đo gần xa, lượt sau mỗi điểm trên màn hình chỉ phải pha màu đúng một lần.
      gl.colorMask(false, false, false, false);
      depth.use();
      gl.uniformMatrix4fv(depth.at("uView"), false, view);
      for (const node of seen) paint(node, node.matrix, depth);
      gl.colorMask(true, true, true, true);

      program.use();
      gl.uniformMatrix4fv(program.at("uView"), false, view);
      gl.uniform1f(program.at("uLamps"), lamps);
      gl.uniform2f(program.at("uScreen"), tv[2], tv[5] - tv[2]);
      gl.uniform1f(program.at("uGlow"), glow.on);
      gl.uniform4f(program.at("uFoot"), ...glow.foot);
      for (let i = 0; i < 3; i += 1) {
        const row = glow.rows[i];
        gl.uniform4f(program.at(`uRow[${i}]`), row?.from ?? 0, row?.to ?? 0, row?.y ?? 99, row?.z ?? 0);
        gl.uniform1f(program.at(`uHigh[${i}]`), row?.high ?? 0);
      }
      for (let k = 0; k < LAYERS; k += 1) {
        const { shot, share } = ready[k] ?? { shot: near, share: 0 };
        gl.uniform1i(program.at(`uPhoto${k}`), k);
        gl.uniform1i(program.at(`uDeep${k}`), LAYERS + k);
        gl.uniform1f(program.at(`uShare[${k}]`), share);
        gl.uniform2f(program.at(`uGrain[${k}]`), ...shot.grain);
        gl.uniformMatrix4fv(program.at(`uShot[${k}]`), false, shot.view);
        gl.activeTexture(gl.TEXTURE0 + k);
        gl.bindTexture(gl.TEXTURE_2D, shot.photo);
        gl.activeTexture(gl.TEXTURE0 + LAYERS + k);
        gl.bindTexture(gl.TEXTURE_2D, shot.deep);
      }
      for (const node of seen) {
        gl.uniform1f(program.at("uPage"), node.kind === KINDS.tv ? page : 0);
        gl.uniform2f(program.at("uSpan"), node.box[2], node.tone ? node.box[5] - node.box[2] : 0);
        if (node.tone) gl.uniform3fv(program.at("uTone[0]"), node.tone);
        paint(node);
      }

      // Cánh cửa quay quanh bản lề ở hai mép lối vào, mở vào trong.
      if (eye[1] < 1.2) {
        leaf.use();
        gl.uniformMatrix4fv(leaf.at("uView"), false, view);
        gl.uniform3f(leaf.at("uEye"), ...eye);
        gl.uniform1f(leaf.at("uLamps"), lamps);
        for (const pane of [false, true]) {
          if (pane) {
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.depthMask(false);
          }
          gl.uniform1f(leaf.at("uPane"), Number(pane));
          for (const node of leaves) {
            if (node.box[4] - node.box[1] < 0.02 !== pane) continue;
            const side = node.kind === KINDS.left ? 1 : -1, x = side * -0.9, y = 0.03, angle = side * doors * 1.52, s = Math.sin(angle), c = Math.cos(angle);
            paint(node, times(new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, x - c * x + s * y, y - s * x - c * y, 0, 1]), node.matrix), leaf);
          }
        }
        gl.disable(gl.BLEND);
        gl.depthMask(true);
      }
      gl.bindVertexArray(null);
      return true;
    },
    dispose() {
      gone = true;
      for (const name of [...shots.keys()]) drop(name);
      buffers.forEach((buffer) => gl.deleteBuffer(buffer));
      gl.deleteFramebuffer(target);
    },
  };
}
