// Bộ vẽ các khối đặc có phim chạy ở mặt trước (khu video motion graphic). Mỗi khối là một mảnh của khung phim:
// ráp sát nhau thì thành một khối lớn chiếu trọn phim, mỏng dần thì thành màn hình phẳng đúng chỗ thẻ <video> trên trang.
// Mặt trước và mặt lưng cùng có hình, nên khối lật nửa vòng rồi vẫn khớp; bốn mặt bên là nhựa trơn một màu.
// Không gian tính bằng px, gốc là giữa khung nhìn: khối đứng thẳng ở z = 0 thì trùng khít thẻ HTML cùng chỗ.

import { build, guard, type Program } from "../../gl/kit";
import { place, spin, times, type Mat4, type Quat, type Vec3 } from "../../gl/space";
import { STUDIO } from "../../quote/shaders";

export type Cube = {
  /** Phim nào (thứ tự lúc nạp), và mảnh nào của khung: cột, hàng, số cột, số hàng. */
  clip: number;
  piece: readonly [col: number, row: number, cols: number, rows: number];
  at: Vec3;
  turn: Quat;
  half: Vec3;
  /** Khối lật quanh trục dọc hay trục ngang, để hình ở mặt lưng nằm đúng chiều. */
  flip: "y" | "x";
  /** Độ bo cạnh, px. */
  bend: number;
  /** Khe hở với khối bên cạnh: trái, phải, dưới, trên. */
  free: readonly [number, number, number, number];
  tint: Vec3;
  /** 1: màn hình phẳng, màu y như thẻ video. */
  flat: number;
  /** Bóng dưới sàn. */
  shade: number;
  yaw: number;
};

export type Cubes = {
  /** Ảnh chờ lúc đầu, rồi từng khung hình của video. */
  show(clip: number, frame: TexImageSource): void;
  has(clip: number): boolean;
  resize(width: number, height: number, ratio: number): void;
  /** `tilt`: máy quay cúi xuống bao nhiêu; `floor`: cao độ mặt sàn. */
  draw(cubes: readonly Cube[], tilt: number, floor: number): void;
  dispose(): void;
};

/** Máy quay đứng xa bao nhiêu lần chiều cao khung nhìn. */
const LENS = 1.75;
/** Mỗi cạnh bo chia làm mấy nấc. */
const STEPS = 5;

const HEAD = "#version 300 es\nprecision highp float;\n";

const CUBE_VERTEX = `${HEAD}
layout(location = 0) in vec3 aSide;
layout(location = 1) in vec3 aUp;
uniform mat4 uCamera, uPlace;
uniform vec3 uHalf;
uniform float uBend;
out vec3 vAt, vUp, vWorld, vNormal;
void main() {
  vAt = aSide * (uHalf - uBend) + aUp * uBend;
  vUp = aUp;
  vec4 world = uPlace * vec4(vAt, 1.);
  vWorld = world.xyz;
  vNormal = mat3(uPlace) * aUp;
  gl_Position = uCamera * world;
}`;

const CUBE_FRAGMENT = `${HEAD}
in vec3 vAt, vUp, vWorld, vNormal;
uniform vec3 uEye, uHalf, uTint;
uniform vec4 uPiece, uFree;
uniform vec2 uBack;       // mặt lưng: lật chiều ngang, chiều dọc của hình
uniform vec3 uFloor;      // cao độ sàn, chiều cao để bóng sàn tan, độ phẳng
uniform sampler2D uFilm;
out vec4 color;
${STUDIO}
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
void main() {
  vec3 n = normalize(vNormal), v = normalize(uEye - vWorld);
  vec2 at = vAt.xy / uHalf.xy * (vUp.z > 0. ? vec2(1.) : uBack);
  vec2 uv = (uPiece.xy + clamp(vec2(at.x, -at.y) * .5 + .5, 0., 1.)) / uPiece.zw;
  vec3 raw = texture(uFilm, uv).rgb;
  float wide = max(fwidth(vUp.z), .02), face = smoothstep(.62 - wide, .62 + wide, abs(vUp.z));

  // Khe giữa hai khối càng hẹp thì lòng khe càng tối; sát sàn cũng tối hơn.
  vec4 open = 1. - exp(-uFree / (uHalf.z * .55));
  vec4 lean = max(vec4(-vUp.x, vUp.x, -vUp.y, vUp.y), 0.);
  float ao = 1. - .94 * dot(lean * lean, 1. - open);
  ao *= mix(.62, 1., smoothstep(0., uFloor.y, vWorld.y - uFloor.x));

  float side = clamp(dot(n, v), .001, 1.);
  vec3 bounce = reflect(-v, n);
  vec3 body = uTint * fill(n) * ao + studio(bounce, .42) * (.04 + .5 * pow(1. - side, 5.)) * mix(ao, 1., .2);
  // Mặt có hình: tự sáng như màn chiếu, thêm một lớp bóng rất nhẹ để thấy ánh đèn lướt qua khi khối xoay.
  vec3 lit = linear(raw) * mix(1., .55 + .45 * fill(n).g, .5) * mix(1., ao, .6) + studio(bounce, .3) * (.012 + .3 * pow(1. - side, 5.));
  vec3 c = clamp(film(mix(body, lit, face)), 0., 1.);
  color = vec4(mix(c, raw, uFloor.z), 1.);
}`;

const FLOOR_VERTEX = `${HEAD}
uniform mat4 uCamera, uPlace;
uniform vec4 uBox;        // nửa bề ngang, nửa bề sâu của khối; độ loang; cao độ sàn
out vec2 vAt;
void main() {
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vAt = k * (uBox.xy + uBox.z * 2.4);
  gl_Position = uCamera * uPlace * vec4(vAt.x, 0., vAt.y, 1.);
}`;

const FLOOR_FRAGMENT = `${HEAD}
in vec2 vAt;
uniform vec4 uBox;
uniform float uDark;
out vec4 color;
float erf(float x) { float s = sign(x), a = abs(x); a = 1. + (.278393 + (.230389 + .078108 * a * a) * a) * a; a *= a; return s - s / (a * a); }
float band(float x, float half1, float soft) { return .5 * (erf((x + half1) / soft) - erf((x - half1) / soft)); }
void main() {
  float a = band(vAt.x, uBox.x, uBox.z) * band(vAt.y, uBox.y, uBox.z) * uDark;
  color = vec4(vec3(.07, .07, .1) * a, a);
}`;

/** Hộp bo cạnh: mỗi mặt là một lưới, mép lưới cong dần sang mặt bên cạnh. Kích thước và độ bo tính trong shader nên một hình dùng cho mọi khối. */
function shell() {
  const vertex: number[] = [], index: number[] = [], line = Array.from({ length: STEPS * 2 }, (_, i) => (i < STEPS ? { side: -1, lean: -Math.tan((Math.PI / 4) * (1 - i / (STEPS - 1))) } : { side: 1, lean: Math.tan((Math.PI / 4) * ((i - STEPS) / (STEPS - 1))) }));
  for (let axis = 0; axis < 3; axis += 1) for (const sign of [-1, 1]) {
    const a = (axis + 1) % 3, b = (axis + 2) % 3, from = vertex.length / 6, wide = line.length;
    for (const row of line) for (const col of line) {
      const side = [0, 0, 0], up = [0, 0, 0];
      side[axis] = sign;
      side[a] = col.side;
      side[b] = row.side;
      up[axis] = sign;
      up[a] = col.lean;
      up[b] = row.lean;
      const size = Math.hypot(...up);
      vertex.push(...side, ...up.map((value) => value / size));
    }
    for (let r = 0; r < wide - 1; r += 1) for (let c = 0; c < wide - 1; c += 1) {
      const p = from + r * wide + c, q = p + 1, s = p + wide, t = s + 1;
      index.push(...(sign > 0 ? [p, q, t, p, t, s] : [p, t, q, p, s, t]));
    }
  }
  return { vertex: new Float32Array(vertex), index: new Uint16Array(index) };
}

/** Trả về null nếu máy không chạy được WebGL2; khi đó khu này chỉ có ba màn hình video phẳng. */
export function createCubes(canvas: HTMLCanvasElement, count: number, onLost: () => void): Cubes | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  let cube: Program, floor: Program;
  try {
    cube = build(gl, CUBE_VERTEX, CUBE_FRAGMENT);
    floor = build(gl, FLOOR_VERTEX, FLOOR_FRAGMENT);
  } catch (error) {
    console.error(error);
    return null;
  }
  const release = guard(gl, onLost);

  const { vertex, index } = shell(), body = gl.createVertexArray(), empty = gl.createVertexArray();
  gl.bindVertexArray(body);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertex, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);

  const films = Array.from({ length: count }, () => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { texture, ready: false };
  });

  let width = 1, height = 1;
  const view = (tilt: number): { camera: Mat4; eye: Vec3 } => {
    const lens = height * LENS, near = lens * 0.05, far = lens + Math.max(width, height) * 5;
    const eye = new Float32Array([(2 * lens) / width, 0, 0, 0, 0, (2 * lens) / height, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
    return { camera: times(eye, place([0, 0, -lens], spin([1, 0, 0], tilt))), eye: [0, Math.sin(tilt) * lens, Math.cos(tilt) * lens] };
  };

  return {
    show(clip, frame) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, films[clip].texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame);
      films[clip].ready = true;
    },
    has: (clip) => films[clip].ready,
    resize(nextWidth, nextHeight, ratio) {
      width = nextWidth;
      height = nextHeight;
      const w = Math.round(width * ratio), h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
    },
    draw(cubes, tilt, ground) {
      const { camera, eye } = view(tilt), shown = cubes.filter(({ clip }) => films[clip].ready);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      // Bóng của các khối kề nhau cộng thẳng vào nhau, nên khối ghép kín thì bóng cũng liền một mảng.
      gl.blendFunc(gl.ONE, gl.ONE);
      floor.use();
      gl.bindVertexArray(empty);
      gl.uniformMatrix4fv(floor.at("uCamera"), false, camera);
      for (const { at, half, shade, yaw } of shown) {
        if (shade < 0.01) continue;
        const lift = Math.max(0, at[1] - half[1] - ground), size = Math.min(half[0], half[1]);
        gl.uniformMatrix4fv(floor.at("uPlace"), false, place([at[0], ground, at[2]], spin([0, 1, 0], yaw)));
        // Một lớp bóng sát chân, một lớp loang rộng; khối càng cao khỏi sàn thì bóng càng nhoè và nhạt.
        for (const [soft, dark] of [[size * 0.12 + lift * 0.4, 0.34], [size * 0.62 + lift * 0.7, 0.3]]) {
          gl.uniform4f(floor.at("uBox"), half[0], half[2], soft, ground);
          gl.uniform1f(floor.at("uDark"), (dark * shade) / (1 + (lift / size) * 0.9));
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }

      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      cube.use();
      gl.bindVertexArray(body);
      gl.uniformMatrix4fv(cube.at("uCamera"), false, camera);
      gl.uniform3fv(cube.at("uEye"), eye);
      gl.activeTexture(gl.TEXTURE0);
      let film = -1;
      for (const { clip, piece, at, turn, half, flip, bend, free, tint, flat } of shown) {
        if (film !== clip) gl.bindTexture(gl.TEXTURE_2D, films[(film = clip)].texture);
        gl.uniformMatrix4fv(cube.at("uPlace"), false, place(at, turn));
        gl.uniform3fv(cube.at("uHalf"), half);
        gl.uniform1f(cube.at("uBend"), Math.min(bend, half[0], half[1], half[2]));
        gl.uniform4fv(cube.at("uPiece"), piece);
        gl.uniform4fv(cube.at("uFree"), free);
        gl.uniform2f(cube.at("uBack"), flip === "y" ? -1 : 1, flip === "y" ? 1 : -1);
        gl.uniform3fv(cube.at("uTint"), tint);
        gl.uniform3f(cube.at("uFloor"), ground, half[1] * 1.1, flat);
        gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
      }
    },
    dispose: release,
  };
}
