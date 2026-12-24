// Khối màu sau lớp kính sọc ở cảnh cuối trang (Finale.tsx), vẽ bằng một shader WebGL nhỏ, không cần ảnh.
// Khối màu là một hộp bo góc: lõi cam, ra tới mép thì qua hồng, tím, lam rồi tan vào nền trắng.
// Mỗi sọc kính phóng to phần nằm sau nó nên hai sọc cạnh nhau lệch hình, giống nhìn qua kính sọc thật.

export type RibState = {
  /** Tâm khối màu, px tính từ góc trên bên trái khung. */
  x: number;
  y: number;
  /** Nửa bề rộng, nửa chiều cao, độ bo góc (px). */
  halfW: number;
  halfH: number;
  round: number;
  /** Màu đi từ lõi ra mép trong bao nhiêu px. */
  depth: number;
  /** 1: mép sắc như viên thuốc. 0: mép tan vào nền. */
  crisp: number;
  /** Dải màu đi được tới đâu: 0,4 dừng ở hồng, 0,75 dừng ở tím, 1 tới hết lam. */
  cool: number;
  /** Bề ngang một sọc kính (px). */
  rib: number;
  /** Mỗi sọc phóng to bao nhiêu lần. */
  lens: number;
  /** Độ cong của dải màu trong từng sọc. */
  bend: number;
  /** Độ so le lên xuống giữa các sọc. */
  sway: number;
  /** Giây, để màu trôi nhẹ. */
  time: number;
};

const VERTEX = "attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }";

const FRAGMENT = `
precision highp float;
uniform vec2 uSize, uCenter, uHalf;
uniform float uDpr, uRound, uDepth, uCrisp, uCool, uRib, uLens, uBend, uSway, uTime;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
float box(vec2 p) { vec2 d = abs(p) - uHalf + uRound; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - uRound; }
vec3 ramp(float t) {
  vec3 c = mix(vec3(.945, .415, .170), vec3(.940, .320, .290), smoothstep(0., .24, t));
  c = mix(c, vec3(.905, .300, .440), smoothstep(.2, .42, t));
  c = mix(c, vec3(.815, .345, .635), smoothstep(.38, .58, t));
  c = mix(c, vec3(.610, .430, .830), smoothstep(.54, .73, t));
  c = mix(c, vec3(.440, .510, .925), smoothstep(.7, .88, t));
  return mix(c, vec3(.660, .735, .985), smoothstep(.88, 1.06, t));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uDpr - uCenter;
  float g = p.x / uRib + .5, i = floor(g), f = g - i - .5;
  vec2 q = vec2((i + f * uLens) * uRib, p.y);
  q.y += (sin(i * 2.1 + uTime * .42) * .62 + sin(i * .83 - uTime * .27) * .38) * uSway;
  float t = 1. + box(q) / uDepth + uBend * (4. * f * f - .34);
  t += (noise(q / (uRib * 2.1) + vec2(uTime * .11, -uTime * .07)) - .5) * .2;
  // Mép sắc lấy theo hình thật, không qua kính, để viền viên thuốc liền một nét; mép mềm thì theo kính.
  float edge = mix((t - .97) * uDepth, box(p), uCrisp), wide = mix(uDepth * .19, .6, uCrisp);
  float alpha = 1. - smoothstep(-wide, wide, edge);
  vec3 c = ramp(clamp(t, 0., 1.1) * uCool);
  // Gờ kính: bên trái mỗi sọc hắt một vệt sáng mảnh, bên phải tối đi chút xíu.
  float px = abs(f + .5) * uRib, pr = (.5 - f) * uRib, glass = min(1., (uLens - 1.) * 2.5);
  c += glass * (.16 * (1. - smoothstep(0., 1.6, px)) + .05 * (1. - smoothstep(0., uRib * .16, px)));
  c *= 1. - glass * .07 * (1. - smoothstep(0., uRib * .12, pr));
  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .022;
  gl_FragColor = vec4(clamp(c, 0., 1.) * alpha, alpha);
}`;

export type Ribs = {
  resize(width: number, height: number): void;
  draw(state: RibState): void;
  dispose(): void;
};

/** Trả về null nếu máy không chạy được WebGL; khi đó Finale dùng nền chuyển màu bằng CSS. */
export function createRibs(canvas: HTMLCanvasElement, onLost: () => void): Ribs | null {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  // Một tam giác phủ kín khung.
  const corner = gl.getAttribLocation(program, "a");
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const at = (name: string) => gl.getUniformLocation(program, name);
  const size = at("uSize"), center = at("uCenter"), half = at("uHalf");
  const single = { round: at("uRound"), depth: at("uDepth"), crisp: at("uCrisp"), cool: at("uCool"), rib: at("uRib"), lens: at("uLens"), bend: at("uBend"), sway: at("uSway"), time: at("uTime") };
  // Màu mềm nên không cần nét như chữ; 1,5 là đủ cho gờ kính mà điện thoại vẫn nhẹ.
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  gl.uniform1f(at("uDpr"), dpr);

  const lost = (event: Event) => {
    event.preventDefault();
    onLost();
  };
  canvas.addEventListener("webglcontextlost", lost);

  return {
    resize(width, height) {
      const w = Math.round(width * dpr), h = Math.round(height * dpr);
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(size, w, h);
    },
    draw(state) {
      gl.uniform2f(center, state.x, state.y);
      gl.uniform2f(half, state.halfW, state.halfH);
      gl.uniform1f(single.round, state.round);
      gl.uniform1f(single.depth, state.depth);
      gl.uniform1f(single.crisp, state.crisp);
      gl.uniform1f(single.cool, state.cool);
      gl.uniform1f(single.rib, state.rib);
      gl.uniform1f(single.lens, state.lens);
      gl.uniform1f(single.bend, state.bend);
      gl.uniform1f(single.sway, state.sway);
      gl.uniform1f(single.time, state.time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", lost);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
