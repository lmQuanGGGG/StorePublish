import rooms from "./rooms.json";
import { createSign, type SignName, type View } from "./sign";
import { clamp01, mix, seam, seg, SHOTS, smooth, track } from "./timeline";

// Đi từ ngoài phố vào văn phòng, dựng từ chính bốn tấm ảnh.
// Mỗi ảnh được tách sẵn thành vài lớp (public/walk) rồi chiếu lại lên khối phòng đơn giản: sàn, trần, tường,
// bàn, ghế, cánh cửa (rooms.json). Đứng đúng chỗ chụp thì thấy y như ảnh, máy quay nhích đi thì gần xa lệch nhau như thật.

/** Trang trắng đang trượt lên trong tivi, tính theo phần của khung nhìn (0..1); zoom = 1 khi máy quay vào tới nơi. */
export type Sheet = { left: number; right: number; top: number; bottom: number; edge: number; zoom: number };

/** Khung hình lúc mở trang, lấy theo tấm ảnh nền trong CSS: một điểm ảnh gốc rộng bao nhiêu px, góc trên trái của ảnh nằm ở đâu. */
export type Opening = { unit: number; x: number; y: number };

export type Walk = {
  /** Vẽ một khung hình; trả về vị trí trang trắng trong tivi nếu nó đang hiện. light: đèn trong nhà, on: biển chữ đã sáng tới đâu. */
  render: (p: number, light: number, on: number, pointer: { x: number; y: number }) => Sheet | null;
  resize: (width: number, height: number, opening: Opening) => void;
  /** Đổi biển chữ theo ngôn ngữ và khung màn hình. */
  setSign: (name: SignName) => Promise<void>;
  dispose: () => void;
};

type Options = { canvas: HTMLCanvasElement; sign: SignName; onAsset: () => void; onLost: () => void };
type RoomName = keyof typeof rooms;
type Camera = { x: number; y: number; z: number; focusX: number; focusY: number };
/** Phóng và dời khung hình so với khung bình thường của mỗi phòng (dời tính theo nửa màn hình). */
type Frame = { zoom: number; x: number; y: number };
type Plane = [number, number, number];
type Look = { tint?: number; alpha?: number; sign?: number; hinge?: [x: number, z: number, angle: number]; clip?: Plane[]; solid?: [number, number, number]; page?: number; mirror?: number; tone?: [number, number, number]; glow?: number };

const VERTEX = `#version 300 es
in vec3 aRest;
uniform vec3 uEye;
uniform vec4 uView, uHinge;
out vec3 vRest;
void main() {
  vRest = aRest;
  vec3 q = aRest;
  if (uHinge.w > 0.0) {
    vec2 d = q.xz - uHinge.xy;
    float s = sin(uHinge.z), c = cos(uHinge.z);
    q.xz = uHinge.xy + vec2(c * d.x - s * d.y, s * d.x + c * d.y);
  }
  q -= uEye;
  gl_Position = vec4(q.x * uView.x + q.z * uView.z, -(q.y * uView.y + q.z * uView.w), q.z - 0.12, q.z);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vRest;
uniform sampler2D uImage;
uniform vec3 uLens;      // tiêu cự và tâm của máy đã chụp ảnh
uniform vec4 uBox;       // phần của ảnh gốc mà file này chứa
uniform vec3 uLook;      // độ sáng, độ hiện, biển hiệu
uniform vec4 uSolid;
uniform vec3 uTone;      // chỉnh màu để hai ảnh chụp khác nhau khớp ánh đèn
uniform vec3 uClip[4];
uniform vec2 uScreen;
uniform float uMirror;   // chiều cao ảnh; 0 = lớp này không cần nới; -1 = mặt sàn vẽ sẵn, tính theo mét
uniform float uGlow;     // ánh đèn của biển chữ hắt lên cảnh; âm = lớp thường
out vec4 color;
void main() {
  float depth = vRest.z;
  vec2 at = uLens.x * vRest.xy / depth + uLens.yz;
  // Sàn và trần gần hơn tầm ảnh chụp được: soi gương phần đã chụp cho liền mạch thay vì kéo vệt.
  if (uMirror > 0.0) {
    float reach = vRest.y > 0.0 ? uMirror - 4.0 - uLens.z : uLens.z - 4.0;
    depth = max(depth, 2.0 * uLens.x * abs(vRest.y) / reach - depth);
    at = uLens.x * vRest.xy / depth + uLens.yz;
  } else if (uMirror < 0.0) at = vRest.xz;
  vec2 uv = (at - uBox.xy) / uBox.zw;
  if (uGlow >= 0.0) {
    // Nửa trên của ảnh là phần sáng cộng thêm, nửa dưới là phần bóng làm tối đi.
    vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
    float y = clamp(uv.y, 0.003, 0.997) * 0.5;
    color = vec4(texture(uImage, vec2(uv.x, y)).rgb * uGlow, 1.0 - texture(uImage, vec2(uv.x, y + 0.5)).r) * inside.x * inside.y * uLook.y;
    return;
  }
  vec4 c = texture(uImage, uv);
  // Chữ trên biển hiệu và ô kính nối thêm bên trái tắt rồi sáng dần lúc mở trang.
  float bright = smoothstep(0.22, 0.55, dot(c.rgb, vec3(0.3, 0.59, 0.11)));
  float board = step(470.0, at.x) * step(at.x, 965.0) * step(195.0, at.y) * step(at.y, 420.0) + step(at.x, -200.0) * step(180.0, at.y);
  c.rgb *= mix(1.0, uLook.z, bright * board) * uLook.x * uTone;
  float show = uLook.y;
  vec2 ndc = gl_FragCoord.xy / uScreen * 2.0 - 1.0;
  for (int i = 0; i < 4; i++) {
    float slope = length(uClip[i].xy * 2.0 / uScreen);
    if (slope > 0.0) show *= clamp((dot(uClip[i], vec3(ndc, 1.0))) / slope + 0.5, 0.0, 1.0);
  }
  // Trang trắng trượt lên trong màn hình; uSolid.a là phần đã phủ (0 = chưa có).
  if (uSolid.a > 0.0) {
    c = vec4(uSolid.rgb, 1.0);
    show *= clamp((uv.y - 1.0 + uSolid.a) / fwidth(uv.y) + 0.5, 0.0, 1.0);
  }
  // Hạt mịn như phim, che chỗ ảnh phải phóng to và chống vệt chuyển màu.
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  if (uSolid.a == 0.0) c.rgb += grain * 0.014 * c.a;
  color = c * show;
}`;

/** Đường đi của máy quay (mét). Ngoài phố và khu làm việc nối liền nhau nên dùng chung một đường. */
const PATH = {
  x: track([[0, 0], [0.2, 0.1], [0.29, 0.17], [0.43, 0.42], [0.56, 1.15]]),
  z: track([[0, 0], [0.05, 0.3], [0.15, 3.1], [0.235, 5.9], [0.31, 7.35], [0.44, 7.95], [0.56, 8.2]]),
  lounge: { x: track([[0.45, -1.05], [0.56, -0.1], [0.67, 0.42], [0.78, 1.15]]), z: track([[0.45, 0], [0.56, 0.18], [0.67, 0.72], [0.78, 0.9]]) },
  meeting: { x: track([[0.67, -0.85], [0.78, -0.06], [0.85, 0]]) },
};
/** Vị trí khu làm việc tính từ ngoài phố: cửa kính nằm ngay trước chỗ máy ảnh trong nhà. */
const INDOORS = { x: 0.15, z: 7.15 };
/** Máy quay nâng lên để lướt qua trên nóc biển chữ rồi hạ xuống bước vào cửa (0..1, nhân với độ cao cần nâng). */
const CRANE = track([[0, 0], [0.04, 0], [0.165, 1], [0.215, 1], [0.3, 0]]);
/** Phần ảnh ngoài phố có ánh đèn của biển chữ (public/walk/sign-*-fx.webp). */
const GLOW = [240, 560, 1320, 1086];
const STILL: Frame = { zoom: 1, x: 0, y: 0 };

export async function createWalk({ canvas, sign: firstSign, onAsset, onLost }: Options): Promise<Walk> {
  const context = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "low-power" });
  if (!context) throw new Error("Trình duyệt không chạy được WebGL2");
  const gl = context;

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("Không tạo được shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "Shader lỗi");
    return shader;
  };
  const link = (vertex: string, fragment: string) => {
    const made = gl.createProgram();
    gl.attachShader(made, compile(gl.VERTEX_SHADER, vertex));
    gl.attachShader(made, compile(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made) ?? "Chương trình vẽ lỗi");
    return made;
  };
  const program = link(VERTEX, FRAGMENT);
  gl.useProgram(program);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const uniform = { eye: at("uEye"), view: at("uView"), hinge: at("uHinge"), lens: at("uLens"), box: at("uBox"), look: at("uLook"), solid: at("uSolid"), tone: at("uTone"), clip: at("uClip"), screen: at("uScreen"), mirror: at("uMirror"), glow: at("uGlow") };

  // Gom hết hình khối vào một bộ đệm; mỗi lớp nhớ chỗ bắt đầu của mình.
  type Layer = { image: string; box: number[]; start: number; count: number };
  const points: number[] = [];
  const add = (image: string, box: number[], xyz: number[]): Layer => {
    const layer = { image, box, start: points.length / 3, count: xyz.length / 3 };
    points.push(...xyz);
    return layer;
  };
  const layers = Object.fromEntries(
    (Object.keys(rooms) as RoomName[]).map((name) => [name, new Map(rooms[name].layers.map((layer) => [layer.part, add(layer.image, layer.box, layer.xyz)]))]),
  ) as Record<RoomName, Map<string, Layer>>;
  const [tvLeft, tvTop, tvRight, tvBottom, tvDepth] = rooms.meeting.tv;
  const [lensF, lensX, lensY] = rooms.meeting.cam;
  const tvX = [tvLeft, tvRight].map((x) => ((x - lensX) / lensF) * tvDepth), tvY = [tvTop, tvBottom].map((y) => ((y - lensY) / lensF) * tvDepth);
  const tv = add("meeting", [tvLeft, tvTop, tvRight, tvBottom], [tvX[0], tvY[0], tvDepth, tvX[1], tvY[0], tvDepth, tvX[1], tvY[1], tvDepth, tvX[0], tvY[0], tvDepth, tvX[1], tvY[1], tvDepth, tvX[0], tvY[1], tvDepth]);
  // Ánh đèn biển chữ phủ lên mặt tiền, bậc thềm và cả ô cửa.
  const { left: hingeL, right: hingeR, top: lintel, floor: ground } = rooms.office.door;
  const porch = add("", GLOW, [hingeL[0], lintel, hingeL[1], hingeR[0], lintel, hingeR[1], hingeR[0], ground, hingeR[1], hingeL[0], lintel, hingeL[1], hingeR[0], ground, hingeR[1], hingeL[0], ground, hingeL[1]]);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  const slot = gl.getAttribLocation(program, "aRest");
  gl.enableVertexAttribArray(slot);
  gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.SCISSOR_TEST);

  let gone = false;
  const textures = new Map<string, WebGLTexture>();
  const load = async (name: string) => {
    const ready = textures.get(name);
    if (ready) return ready;
    const image = new Image();
    image.src = `/walk/${name}.webp`;
    await image.decode();
    if (gone) return null;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    // Ảnh ánh đèn ghép hai nửa trên dưới nên không thu nhỏ được, sẽ lem sang nhau.
    if (!name.endsWith("-fx")) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, name.endsWith("-fx") ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
    // Ngoài mép ảnh nền thì soi gương; lớp đồ vật trong suốt ở mép nên không ảnh hưởng.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    textures.set(name, texture);
    return texture;
  };
  const sign = createSign(gl, link, load);
  const loadRoom = (name: RoomName) => Promise.all([...new Set(rooms[name].layers.map((layer) => layer.image))].map(load));

  let width = 1, height = 1;
  /** Khung lúc mở trang, tính bằng điểm ảnh của canvas. */
  let opening: Opening = { unit: 0, x: 0, y: 0 };
  const fit = (room: RoomName, camera: Pick<Camera, "focusX" | "focusY">) => {
    const [, , , w, h] = rooms[room].cam;
    // Ảnh phủ kín khung nhìn, dư 3% để rê chuột không hở mép.
    const scale = Math.max(width / w, height / h) * 1.03;
    const halfX = width / 2 / scale, halfY = height / 2 / scale;
    return { scale, focusX: Math.min(w - halfX, Math.max(halfX, camera.focusX)), focusY: Math.min(h - halfY, Math.max(halfY, camera.focusY)) };
  };
  const look = (room: RoomName, camera: Camera, frame = STILL): View => {
    const [f, cx, cy] = rooms[room].cam, { scale, focusX, focusY } = fit(room, camera), { zoom } = frame;
    const view = { kx: (2 * f * scale * zoom) / width, ky: (2 * f * scale * zoom) / height, ox: (-2 * (focusX - cx) * scale * zoom) / width + frame.x, oy: (-2 * (focusY - cy) * scale * zoom) / height + frame.y };
    gl.uniform3f(uniform.eye, camera.x, camera.y, camera.z);
    gl.uniform4f(uniform.view, view.kx, view.ky, view.ox, view.oy);
    gl.uniform3f(uniform.lens, f, cx, cy);
    return view;
  };
  const NO_CLIP = new Float32Array(12);
  const draw = (layer: Layer | undefined, { tint = 1, alpha = 1, sign = 1, hinge, clip, solid, page = 0, mirror = 0, tone = [1, 1, 1], glow = -1 }: Look = {}) => {
    const texture = layer && textures.get(layer.image);
    if (!layer || !texture || alpha <= 0) return;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform4f(uniform.box, layer.box[0], layer.box[1], layer.box[2] - layer.box[0], layer.box[3] - layer.box[1]);
    gl.uniform3f(uniform.look, tint, alpha, sign);
    gl.uniform4f(uniform.hinge, hinge?.[0] ?? 0, hinge?.[1] ?? 0, hinge?.[2] ?? 0, hinge ? 1 : 0);
    gl.uniform4f(uniform.solid, solid?.[0] ?? 0, solid?.[1] ?? 0, solid?.[2] ?? 0, page);
    gl.uniform1f(uniform.mirror, mirror);
    gl.uniform1f(uniform.glow, glow);
    gl.uniform3f(uniform.tone, ...tone);
    gl.uniform3fv(uniform.clip, clip ? new Float32Array(clip.flat()) : NO_CLIP);
    gl.drawArrays(gl.TRIANGLES, layer.start, layer.count);
  };

  /** Bốn mặt cắt đi qua mắt và bốn cạnh cửa: chỉ vẽ trong nhà ở phần nhìn lọt qua cửa. */
  const doorway = (camera: Camera, view: View): Plane[] => {
    const { left, right, top, floor } = rooms.office.door;
    const corner = ([x, z]: number[], y: number): Plane => [x - camera.x, y - camera.y, z - camera.z];
    const corners = [corner(left, top), corner(right, top), corner(right, floor), corner(left, floor)];
    const middle = corners.reduce<Plane>((sum, p) => [sum[0] + p[0], sum[1] + p[1], sum[2] + p[2]], [0, 0, 0]);
    return corners.map((a, i) => {
      const b = corners[(i + 1) % 4];
      const n: Plane = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const side = Math.sign(n[0] * middle[0] + n[1] * middle[1] + n[2] * middle[2]) || 1;
      return [(side * n[0]) / view.kx, (-side * n[1]) / view.ky, side * (n[2] - (n[0] * view.ox) / view.kx - (n[1] * view.oy) / view.ky)];
    });
  };

  const drawStreet = (p: number, light: number, on: number, sway: { x: number; y: number }) => {
    const tall = height > width * 1.15;
    // Biển hai tầng cao ngang tầm mắt nên máy quay phải nâng lên mới lướt qua được.
    const rise = Math.max(0, sign.top + 0.42 - rooms.office.door.floor) * CRANE(p);
    const z = PATH.z(p), camera: Camera = { x: PATH.x(p) + sway.x, y: sway.y - rise, z, focusX: tall ? 752 : 732, focusY: tall ? 560 : 566 };
    const near = smooth(seg(p, SHOTS.inside)), open = smooth(seg(p, SHOTS.doors)), start = 1 - smooth(seg(p, SHOTS.frame));
    const office = layers.office, work = layers.workspace, { left, right } = rooms.office.door;
    // Mở trang thì khung hình trùng với tấm ảnh nền, đi tới thì trở về khung bình thường.
    const { scale, focusX, focusY } = fit("office", camera);
    const frame: Frame = {
      zoom: mix(1, opening.unit / scale, start),
      x: ((opening.x + opening.unit * focusX) * 2 / width - 1) * start,
      y: ((opening.y + opening.unit * focusY) * 2 / height - 1) * start,
    };
    // Khoảng cách từ mắt tới mặt cửa (mét); còn dưới một gang tay là coi như đã bước qua.
    const across = [right[0] - left[0], right[1] - left[1]], span = Math.hypot(across[0], across[1]);
    const outside = ((camera.x - left[0]) * across[1] - (z - left[1]) * across[0]) / span;
    // Lúc mở trang đèn trong nhà dịu đi một chút cho biển chữ nổi lên.
    const calm = 1 - 0.113 * start;
    // Hai tấm ảnh chụp khác nhau: nhìn từ ngoài thì trong nhà vàng và sáng hơn, vào tới nơi thì dịu lại.
    const indoors: Look["tone"] = [(1.34 - 0.34 * near) * calm, (1.32 - 0.32 * near) * calm, (1.16 - 0.16 * near) * calm];
    const beside: Look["tone"] = [(1 - 0.27 * near) * calm, (1 - 0.32 * near) * calm, (1 - 0.3 * near) * calm];
    const drawWork = (clip?: Plane[]) => {
      look("workspace", { x: camera.x - INDOORS.x, y: camera.y, z: z - INDOORS.z, focusX: tall ? 905 : 768, focusY: 470 }, frame);
      for (const [part, layer] of work) draw(layer, { clip, tint: 0.1 + 0.9 * light, tone: indoors, mirror: part === "bg" ? rooms.workspace.cam[4] : part === "floor" ? -1 : 0 });
    };
    if (outside < 0.14) return drawWork();
    const view = look("office", camera, frame);
    // Qua ô cửa là khu làm việc thật (đi vào được); các ô kính bên cạnh giữ nguyên hình của ảnh ngoài phố.
    for (const part of ["in", "desk"]) draw(office.get(part), { tint: 0.1 + 0.9 * light, tone: beside });
    drawWork(doorway(camera, view));
    look("office", camera, frame);
    draw(office.get("left"), { hinge: [left[0], left[1], open * 1.72] });
    draw(office.get("right"), { hinge: [right[0], right[1], -open * 2.25] });
    const front = office.get("front");
    draw(front, { sign: 0.1 + 0.9 * light, tint: 0.72 + 0.28 * light, mirror: rooms.office.cam[4] });
    if (sign.name && front) {
      const image = `sign-${sign.name}-fx`;
      draw({ ...front, image, box: GLOW }, { glow: on });
      draw({ ...porch, image }, { glow: on, alpha: 1 - open });
      sign.draw(camera, view, on, light);
      gl.useProgram(program);
    }
    if (z < 4.5) for (const part of ["tree", "bushR", "bushL"]) draw(office.get(part), { mirror: part === "tree" ? 0 : rooms.office.cam[4] });
  };

  const drawLounge = (p: number, sway: { x: number; y: number }) => {
    const tall = height > width * 1.15;
    look("lounge", { x: PATH.lounge.x(p) + sway.x, y: sway.y, z: PATH.lounge.z(p), focusX: tall ? 470 + 420 * smooth(seg(p, [0.55, 0.7])) : 768, focusY: 474 });
    for (const [part, layer] of layers.lounge) draw(layer, { mirror: part === "bg" ? rooms.lounge.cam[4] : 0 });
  };

  const drawMeeting = (p: number, sway: { x: number; y: number }): Sheet | null => {
    const [f, cx, cy, w, h] = rooms.meeting.cam;
    // Dừng khi màn hình TV vừa phủ kín khung nhìn, cỡ cửa sổ nào cũng vậy.
    const scale = Math.max(width / w, height / h) * 1.03;
    const near = Math.min(((tvX[1] - tvX[0]) * f * scale) / width, ((tvY[1] - tvY[0]) * f * scale) / height) * 0.94;
    const run = seg(p, [0.67, SHOTS.white[0] + 0.012]), end = tvDepth - near;
    const z = end * (0.05 * smooth(clamp01(run * 2.6)) + 0.95 * Math.pow(smooth(run), 1.9));
    // Càng gần càng canh đúng giữa màn hình và thôi đung đưa theo chuột, để chữ trên trang trắng nằm chính giữa.
    const settle = smooth(seg(p, [0.79, 0.91]));
    const x = mix(PATH.meeting.x(p) + sway.x, (tvX[0] + tvX[1]) / 2, settle), y = mix(sway.y, (tvY[0] + tvY[1]) / 2, settle);
    const view = look("meeting", { x, y, z, focusX: cx + 6 * (1 - settle), focusY: cy + 14 * (1 - settle) });
    const room = layers.meeting;
    draw(room.get("bg"), { mirror: h });
    const on = smooth(seg(p, SHOTS.screen));
    if (on > 0) draw(tv, { solid: [0.961, 0.961, 0.969], page: on });
    for (const [part, layer] of room) if (part !== "bg") draw(layer);
    if (on <= 0) return null;
    const depth = tvDepth - z;
    const [left, right] = tvX.map((at) => ((at - x) / depth * view.kx + view.ox + 1) / 2);
    const [top, bottom] = tvY.map((at) => ((at - y) / depth * view.ky + view.oy + 1) / 2);
    return { left, right, top, bottom, edge: bottom - on * (bottom - top), zoom: near / depth };
  };

  const render: Walk["render"] = (p, light, on, pointer) => {
    gl.uniform2f(uniform.screen, width, height);
    const sway = { x: pointer.x * 0.16, y: pointer.y * 0.07 };
    const cuts = [0, ...SHOTS.wipes.map((span) => clamp01(seam(p, span))), 1];
    // Trái khung cửa là phòng cũ, phải là phòng mới; hai khung cửa không bao giờ cùng trên màn hình.
    let sheet: Sheet | null = null;
    const strips: [from: number, to: number, paint: () => void][] = [
      [cuts[0], cuts[1], () => drawStreet(p, light, on, sway)],
      [cuts[1], cuts[2], () => drawLounge(p, sway)],
      [cuts[2], cuts[3], () => { sheet = drawMeeting(p, sway); }],
    ];
    for (const [from, to, paint] of strips) {
      const x = Math.round(from * width), end = Math.round(to * width);
      if (end <= x) continue;
      gl.scissor(x, 0, end - x, height);
      gl.clearColor(0.02, 0.02, 0.025, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      paint();
    }
    return sheet;
  };

  const onContextLost = (event: Event) => {
    event.preventDefault();
    if (!gone) onLost();
  };
  canvas.addEventListener("webglcontextlost", onContextLost);

  // Có cảnh ngoài phố là mở màn được; các phòng sau tải tiếp theo thứ tự đi qua.
  await Promise.all([loadRoom("office"), loadRoom("workspace"), sign.show(firstSign)]);
  void (async () => {
    for (const name of ["lounge", "meeting"] as const) {
      await loadRoom(name);
      if (gone) return;
      onAsset();
    }
  })().catch(() => undefined);

  return {
    render,
    setSign: sign.show,
    resize: (cssWidth, cssHeight, { unit, x, y }) => {
      // Ảnh gốc rộng khoảng 1500 điểm nên vẽ dày hơn nữa cũng không nét thêm.
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3_400_000 / Math.max(1, cssWidth * cssHeight)));
      width = canvas.width = Math.max(1, Math.round(cssWidth * ratio));
      height = canvas.height = Math.max(1, Math.round(cssHeight * ratio));
      gl.viewport(0, 0, width, height);
      const dense = width / cssWidth;
      opening = { unit: unit * dense, x: x * dense, y: y * dense };
    },
    dispose: () => {
      gone = true;
      canvas.removeEventListener("webglcontextlost", onContextLost);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
