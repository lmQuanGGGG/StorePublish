import { build, guard, picture } from "../../gl/kit";
import type { Mat4, Vec3 } from "../../gl/space";
import { BAND, PITCH, type Column, type Pose } from "./roll";

// Vẽ cuộn phim nhựa: một dải phim dài uốn trong không gian (hình dạng do roll.ts tính), trên đó là các khung cắt từ phim thật.
// Phim nhựa là vật trong: ánh đèn chiếu qua khung hình nên khung tự sáng, mặt phim bóng nên có vệt sáng trôi theo chỗ uốn,
// lỗ răng cưa hai mép là lỗ thật nhìn xuyên qua được. Đoạn xa điểm lấy nét thì nhoè, đoạn đang chạy nhanh thì vệt theo chiều chạy.

const FLOATS = 17;
/** Chừa thêm ngoài mép phim để mép nhoè được. */
const EDGE = 0.07;
const MOST = 700;

const VERTEX = `#version 300 es
layout(location=0) in vec3 at; layout(location=1) in vec3 normal; layout(location=2) in vec3 lie; layout(location=3) in vec2 tex;
layout(location=4) in vec2 edge; layout(location=5) in vec2 part; layout(location=6) in vec2 slide;
uniform mat4 lens;
out vec3 vAt, vNormal, vLie; out vec2 vTex, vEdge; flat out vec2 vPart, vSlide; flat out float vFilm;
void main() {
  vAt = at; vNormal = normal; vLie = lie; vTex = tex; vEdge = edge; vPart = part; vSlide = slide; vFilm = lie.z;
  gl_Position = lens * vec4(at, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D film0, film1, film2, film3, print;
uniform float focus, coc, rush, now, tall, films;
uniform vec3 eye, room;
in vec3 vAt, vNormal, vLie; in vec2 vTex, vEdge; flat in vec2 vPart, vSlide; flat in float vFilm;
out vec4 color;
const float HALF = 0.5 + ${BAND.toFixed(3)}, PITCH = ${PITCH.toFixed(3)};

vec4 frame(vec2 uv, vec2 dx, vec2 dy) {
  if (tall > 0.5) uv.x = clamp(uv.x, vPart.x, vPart.y); else uv = clamp(uv, vec2(vPart.x, 0.002), vec2(vPart.y, 0.998));
  if (vFilm < 0.5) return textureGrad(film0, uv, dx, dy);
  if (vFilm < 1.5) return textureGrad(film1, uv, dx, dy);
  if (vFilm < 2.5) return textureGrad(film2, uv, dx, dy);
  return textureGrad(film3, uv, dx, dy);
}

void main() {
  float u = vLie.x, v = vLie.y, s = u - now, ring = abs(gl_FragCoord.w - 1.0 / focus) * coc;
  vec2 dx = dFdx(vTex), dy = dFdy(vTex);
  float pu = length(vec2(dFdx(u), dFdy(u))), pv = length(vec2(dFdx(v), dFdy(v)));
  float su = pu * (0.7 + ring) + rush * 0.4, sv = pv * (0.7 + ring), soft = max(su, sv);

  // Thân phim và lỗ răng cưa.
  float body = smoothstep(-sv, sv, HALF - abs(v));
  vec2 q = vec2(abs(mod(u, PITCH) - PITCH * 0.5), abs(abs(v) - (0.5 + ${(BAND * 0.56).toFixed(4)}))) - vec2(0.021, 0.0205);
  float hole = 1.0 - smoothstep(-soft, soft, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.0125);
  float across = 1.0 - smoothstep(-sv, sv, abs(abs(v) - (0.5 + ${(BAND * 0.56).toFixed(4)})) - 0.033);
  hole = mix(hole, across * 0.5, smoothstep(PITCH * 0.28, PITCH * 0.6, soft));

  // Mặt đang nhìn: phim trong nên mặt sau cũng thấy hình, tối hơn.
  vec3 view = normalize(eye - vAt), n = normalize(vNormal);
  float front = step(0.0, dot(n, view));
  n = mix(-n, n, front);

  float lamp = exp(-s * s * 0.42);
  vec3 c = vec3(0.034, 0.032, 0.033) * (0.7 + 0.8 * lamp);
  if (vPart.x >= 0.0) {
    vec2 e = vec2(min(vEdge.x, vEdge.y), 0.5 - abs(v)), k = vec2(0.02) - e;
    float inside = 0.02 - (length(max(k, 0.0)) + min(max(k.x, k.y), 0.0)), shown = smoothstep(-soft, soft, inside);
    float wide = max(1.0, ring * 0.75);
    vec2 gx = dx * wide, gy = dy * wide, sx = dx * ring * 0.55, sy = dy * ring * 0.55, go = vSlide * rush;
    float jump = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    int many = rush > 0.004 ? 14 : 6;
    vec4 t = vec4(0.0);
    for (int i = 0; i < many; i += 1) {
      float part = (float(i) + jump) / float(many), a = float(i) * 2.399 + jump * 6.283, r = sqrt(part);
      t += frame(vTex + go * (part - 0.5) + (sx * cos(a) + sy * sin(a)) * r, gx, gy);
    }
    c = mix(c, t.rgb / float(many) * mix(0.62, 1.0, lamp) * mix(0.6, 1.0, front), shown);
  }

  // Dòng chữ in sẵn ở mép phim.
  float line = (HALF - v) / 0.03;
  if (line > 0.0 && line < 1.0) {
    vec2 at = vec2(u / 2.6, (vFilm + line) / films);
    c += vec3(0.86, 0.66, 0.4) * texture(print, at).a * 0.62 / (1.0 + ring * 0.8) * mix(0.4, 1.0, front);
  }

  // Mặt phim bóng: hai dải đèn dài phản chiếu, chỉ hiện ở chỗ uốn; khung đang chiếu thì mặt phim phẳng nên không bị loá.
  vec3 r = reflect(-view, n);
  float rim = 1.0 - max(dot(n, view), 0.0), shine = 1.0 - exp(-s * s * 5.0);
  float light = exp(-pow((r.x + 0.62) / 0.17, 2.0)) * 0.9 + exp(-pow((r.x - 0.74) / 0.12, 2.0)) * 0.55 + smoothstep(0.5, 0.95, r.y) * 0.4;
  c += vec3(0.86, 0.9, 1.0) * light * (0.05 + 0.22 * rim * rim) * shine;
  c += vec3(0.5, 0.53, 0.6) * pow(rim, 5.0) * 0.25;
  c += vec3(0.2) * smoothstep(sv * 1.5 + 0.004, 0.0, abs(HALF - abs(v) - 0.002)) * 0.5;
  c += vec3(0.11, 0.105, 0.1) * hole * (1.0 - hole) * 4.0;

  float far_ = smoothstep(focus * 1.05, focus * 2.3, 1.0 / gl_FragCoord.w);
  c = mix(c, room, far_ * 0.86);
  float a = body * (1.0 - hole);
  color = vec4(c * a, a);
}`;

const GLOW_VERTEX = `#version 300 es
layout(location=0) in vec3 at; uniform vec4 spot; uniform float aspect; out vec2 k;
void main() { k = at.xy; gl_Position = vec4(spot.xy + at.xy * spot.zw, 0.0, 1.0); }`;
const GLOW_FRAGMENT = `#version 300 es
precision highp float; in vec2 k; uniform vec3 tint; out vec4 color;
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() { float r = 1.0 - min(1.0, length(k)); color = vec4(tint * (r * r * (3.0 - 2.0 * r)) + (grain(gl_FragCoord.xy) - 0.5) / 255.0, 0.0); }`;

export type Strip = {
  load(film: number, src: string): Promise<void>;
  print(sheet: HTMLCanvasElement, films: number): void;
  resize(width: number, height: number, sharp: number): void;
  draw(pose: Pose): void;
  dispose(): void;
};

export function createStrip(canvas: HTMLCanvasElement, onLost: () => void): Strip | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "high-performance" });
  if (!gl) return null;
  const release = guard(gl, onLost), film = build(gl, VERTEX, FRAGMENT), glow = build(gl, GLOW_VERTEX, GLOW_FRAGMENT);
  const finest = gl.getExtension("EXT_texture_filter_anisotropic");

  const blank = (pixel: number[]) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(pixel));
    return texture;
  };
  const films = [0, 1, 2, 3].map(() => blank([16, 17, 20, 255])), sheet = blank([0, 0, 0, 0]);
  const fill = (texture: WebGLTexture | null, source: TexImageSource, repeat = false) => {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (finest) gl.texParameterf(gl.TEXTURE_2D, finest.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(finest.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number));
  };

  const mesh = gl.createVertexArray(), points = gl.createBuffer(), order = gl.createBuffer();
  const data = new Float32Array(MOST * 4 * FLOATS), index = new Uint16Array(MOST * 6), far = new Float32Array(MOST);
  gl.bindVertexArray(mesh);
  gl.bindBuffer(gl.ARRAY_BUFFER, points);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  let offset = 0;
  [3, 3, 3, 2, 2, 2, 2].forEach((size, location) => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, FLOATS * 4, offset * 4);
    offset += size;
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index.byteLength, gl.DYNAMIC_DRAW);
  const flat = gl.createVertexArray(), corners = gl.createBuffer();
  gl.bindVertexArray(flat);
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  let printed = 1, gone = false;
  const half = 0.5 + BAND + EDGE;

  /** Xếp các đoạn phim từ xa tới gần rồi vẽ đè lên nhau, nhờ vậy mép nhoè và lỗ răng cưa vẫn trong suốt đúng. */
  const lay = (columns: Column[], lens: Mat4, tall: boolean) => {
    let count = 0, write = 0;
    for (let i = 0; i + 1 < columns.length && count < MOST; i += 1) {
      const a = columns[i], b = columns[i + 1];
      if (a.piece !== b.piece) continue;
      const { piece } = a, part = piece.part, x0 = part ? part[0] : 0, x1 = part ? part[0] + part[1] : 0;
      for (const [column, side] of [[a, -1], [b, -1], [a, 1], [b, 1]] as const) {
        const v = side * half, along = (column.u - piece.from) / (piece.to - piece.from);
        const [px, py, pz] = column.at, [bx, by, bz] = column.across, [nx, ny, nz] = column.normal;
        data[write] = px + bx * v; data[write + 1] = py + by * v; data[write + 2] = pz + bz * v;
        data[write + 3] = nx; data[write + 4] = ny; data[write + 5] = nz;
        data[write + 6] = column.u; data[write + 7] = v; data[write + 8] = piece.film;
        data[write + 9] = tall ? x0 + (v + 0.5) * (x1 - x0) : x0 + along * (x1 - x0);
        data[write + 10] = tall ? along : 0.5 - v;
        data[write + 11] = column.u - piece.from; data[write + 12] = piece.to - column.u;
        data[write + 13] = part ? x0 + 0.0006 : -1; data[write + 14] = part ? x1 - 0.0006 : -1;
        data[write + 15] = tall ? 0 : (x1 - x0) / (piece.to - piece.from); data[write + 16] = tall ? 1 / (piece.to - piece.from) : 0;
        write += FLOATS;
      }
      const [x, y, z] = a.at;
      far[count] = lens[3] * x + lens[7] * y + lens[11] * z + lens[15];
      count += 1;
    }
    const sorted = Array.from({ length: count }, (_, i) => i).sort((a, b) => far[b] - far[a]);
    sorted.forEach((segment, i) => index.set([segment * 4, segment * 4 + 1, segment * 4 + 2, segment * 4 + 2, segment * 4 + 1, segment * 4 + 3], i * 6));
    return count;
  };

  return {
    async load(which, src) {
      const image = await picture(src);
      if (!gone) fill(films[which], image);
    },
    print(source, count) {
      printed = count;
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      fill(sheet, source, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    },
    resize(width, height, sharp) {
      canvas.width = Math.max(1, Math.round(width * sharp));
      canvas.height = Math.max(1, Math.round(height * sharp));
    },
    draw(pose) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      glow.use();
      gl.bindVertexArray(flat);
      gl.uniform4fv(glow.at("spot"), pose.glow.spot);
      gl.uniform3fv(glow.at("tint"), pose.glow.tint as unknown as Float32List);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      const count = lay(pose.columns, pose.lens, pose.tall);
      gl.bindVertexArray(mesh);
      gl.bindBuffer(gl.ARRAY_BUFFER, points);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * 4 * FLOATS);
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, index, 0, count * 6);
      film.use();
      films.forEach((texture, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(film.at(`film${unit}`), unit);
      });
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, sheet);
      gl.uniform1i(film.at("print"), 4);
      gl.uniformMatrix4fv(film.at("lens"), false, pose.lens);
      gl.uniform1f(film.at("focus"), pose.focus);
      gl.uniform1f(film.at("coc"), pose.blur * canvas.height);
      gl.uniform1f(film.at("rush"), pose.rush);
      gl.uniform1f(film.at("now"), pose.now);
      gl.uniform1f(film.at("tall"), pose.tall ? 1 : 0);
      gl.uniform1f(film.at("films"), printed);
      gl.uniform3fv(film.at("eye"), pose.eye as unknown as Float32List);
      gl.uniform3fv(film.at("room"), ROOM as unknown as Float32List);
      gl.drawElements(gl.TRIANGLES, count * 6, gl.UNSIGNED_SHORT, 0);
      gl.bindVertexArray(null);
    },
    dispose() {
      gone = true;
      release();
    },
  };
}

/** Màu nền của khu phim (.ai-films), đoạn phim ở xa tan dần vào màu này. */
const ROOM: Vec3 = [0.039, 0.043, 0.055];
